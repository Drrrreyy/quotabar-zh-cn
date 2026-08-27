import { useEffect, useState, useCallback } from 'react';
import { backend } from '../services/backend';
import CostSummarySection from './CostSummarySection';
import ProviderDetailHeader from './ProviderDetailHeader';
import ResetTimeline from './ResetTimeline';
import SmartTip from './SmartTip';
import type {
  CodexData,
  CodexRateLimitWindow,
  CodexRateLimits,
  CodexResetCredit,
  CodexResetCredits,
  CodexWeeklyQuota,
} from '../types/models';
import { buildCodexQuotaWindows, sortMostConstrained, type QuotaWindowSummary } from '../services/provider_summary';
import { getAvailableResetCredits, getHighUsageTip } from '../services/detail_helpers';
import { formatPaceText, formatPlanType, formatResetTime, getProgressStyle } from '../utils/quota_format';
import { defaultPanelSections, type PanelSectionVisibility } from '../services/panel_sections';
import { useLatestRequestGeneration } from '../hooks/use_latest_request_generation';
import { localizeErrorMessage } from '../services/localize_error';

interface CodexPanelProps {
  onConnectionChange?: (connected: boolean) => void;
  onUsageChange?: (usedPercent: number | null) => void;
  autoRefreshIntervalMs?: number;
  manualRefreshNonce?: number;
  onLoadingChange?: (loading: boolean) => void;
  onQuotaWindowsChange?: (windows: QuotaWindowSummary[]) => void;
  showCostSummary?: boolean;
  sections?: PanelSectionVisibility;
  onBonusExpiring?: (daysLeft: number) => void;
}

function formatSubscriptionDate(dateStr?: string): string {
  if (!dateStr) return '未知';
  try {
    const date = new Date(dateStr);
    return date.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

function formatCodexPlan(planType?: string): string {
  return `ChatGPT ${formatPlanType(planType, 'Pro')}`;
}

function formatWindowLabel(minutes?: number, kind: 'primary' | 'secondary' = 'primary'): string {
  if (!minutes) return '用量限制';
  if (minutes >= 1440) {
    const days = Math.round(minutes / 1440);
    if (days === 7) return kind === 'secondary' ? '每周限制' : '7 天窗口';
    return `${days} 天${kind === 'secondary' ? '限制' : '窗口'}`;
  }
  if (minutes >= 60) {
    const hours = Math.round(minutes / 60);
    return `${hours} 小时窗口`;
  }
  return `${minutes} 分钟`;
}

function formatResetAt(value?: number): string {
  if (!value) return '';
  const date = new Date(value * 1000);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  const time = date.toLocaleTimeString('zh-CN', {
    hour: 'numeric',
    minute: '2-digit',
  });
  if (sameDay) return `今天 ${time}`;
  const day = date.toLocaleDateString('zh-CN', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  return `${day} ${time}`;
}

function formatGrantDate(value?: string): string {
  if (!value) return '未知';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('zh-CN', {
    month: 'short',
    day: 'numeric',
  });
}

function formatWeeklyQuotaStatus(status: CodexWeeklyQuota['status']): string {
  switch (status) {
    case 'on_track':
      return '进度正常';
    case 'watch':
      return '注意使用速度';
    case 'likely_exhausted':
      return '可能提前用尽';
    case 'exhausted':
      return '已用尽';
  }
}

function formatProjectionTime(value?: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString('zh-CN', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function validateWeeklyQuotaWindow(
  quota: CodexWeeklyQuota,
  official?: CodexRateLimits['secondary'],
): string | null {
  if (!official) return '官方每周配额窗口不可用。';
  if (!Number.isFinite(official.windowMinutes) || (official.windowMinutes ?? 0) <= 0) {
    return '官方每周窗口长度不可用。';
  }
  if (official.windowMinutes !== quota.windowMinutes) {
    return '本地使用速度快照与官方每周窗口不匹配。';
  }
  const officialReset = official.resetsAt;
  if (!Number.isFinite(officialReset) || (officialReset ?? 0) <= 0) {
    return '官方每周重置时间不可用。';
  }
  const localReset = Date.parse(quota.resetsAt) / 1000;
  if (!Number.isFinite(localReset) || localReset <= 0) {
    return '本地使用速度快照的重置时间无效。';
  }
  if (Math.abs(localReset - (officialReset ?? 0)) > 5 * 60) {
    return '本地使用速度快照与当前官方重置时间不匹配。';
  }
  const observedAt = Date.parse(quota.observedAt);
  const now = Date.now();
  if (!Number.isFinite(observedAt)) {
    return '本地使用速度快照的记录时间无效。';
  }
  if (observedAt > now + 5 * 60 * 1000) {
    return '本地使用速度快照的时间晚于当前时间。';
  }
  if (now - observedAt > 30 * 60 * 1000) {
    return '本地使用速度快照已超过 30 分钟。';
  }
  if (Math.abs(quota.usedPct - official.usedPercent) > 1) {
    return '本地使用速度与当前官方用量不匹配。';
  }
  return null;
}

function selectOfficialWeeklyWindow(
  limits: CodexRateLimits | null,
  quota: CodexWeeklyQuota | null,
): CodexRateLimitWindow | undefined {
  const candidates = [limits?.secondary, limits?.primary].filter(
    (window): window is CodexRateLimitWindow => window != null,
  );
  if (quota) {
    const exact = candidates.find((window) => window.windowMinutes === quota.windowMinutes);
    if (exact) return exact;
  }
  return candidates.find((window) => window.windowMinutes === 10_080)
    ?? limits?.secondary
    ?? limits?.primary;
}

const BONUS_EXPIRY_REMINDER_DAYS = 3;

function getDaysLeft(value?: string): number | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return Math.max(0, Math.ceil((date.getTime() - Date.now()) / 86_400_000));
}

interface BonusGrantGroup {
  key: string;
  count: number;
  grantedAt?: string;
  expiresAt?: string;
}

function buildBonusGrantGroups(credits: CodexResetCredit[]): BonusGrantGroup[] {
  const groups = new Map<string, BonusGrantGroup>();
  for (const credit of credits) {
    const key = `${credit.grantedAt ?? 'unknown'}-${credit.expiresAt ?? 'unknown'}`;
    const existing = groups.get(key);
    if (existing) {
      existing.count += 1;
      continue;
    }
    groups.set(key, {
      key,
      count: 1,
      grantedAt: credit.grantedAt,
      expiresAt: credit.expiresAt,
    });
  }
  return Array.from(groups.values());
}

function getTrayUsedPercent(limits: CodexRateLimits): number | null {
  if (limits.secondary?.usedPercent != null) {
    return limits.secondary.usedPercent;
  }
  if (limits.primary?.usedPercent != null) {
    return limits.primary.usedPercent;
  }
  return null;
}

export default function CodexPanel({
  onConnectionChange,
  onUsageChange,
  autoRefreshIntervalMs = 60 * 1000,
  manualRefreshNonce = 0,
  onLoadingChange,
  onQuotaWindowsChange,
  showCostSummary = true,
  sections = defaultPanelSections(),
  onBonusExpiring,
}: CodexPanelProps) {
  const [codexData, setCodexData] = useState<CodexData | null>(null);
  const [rateLimits, setRateLimits] = useState<CodexRateLimits | null>(null);
  const [resetCredits, setResetCredits] = useState<CodexResetCredits | null>(null);
  const [weeklyQuota, setWeeklyQuota] = useState<CodexWeeklyQuota | null>(null);
  const [weeklyQuotaError, setWeeklyQuotaError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const request_generation = useLatestRequestGeneration();
  const weekly_request_generation = useLatestRequestGeneration();

  const fetchWeeklyQuota = useCallback(async () => {
    const generation = weekly_request_generation.begin();
    try {
      const weekly = await backend.getCodexWeeklyQuota();
      if (!weekly_request_generation.isCurrent(generation)) return;
      setWeeklyQuota(weekly.quota ?? null);
      setWeeklyQuotaError(weekly.error ? localizeErrorMessage(weekly.error) : null);
    } catch (err) {
      if (!weekly_request_generation.isCurrent(generation)) return;
      setWeeklyQuota(null);
      setWeeklyQuotaError(
        err instanceof Error ? localizeErrorMessage(err.message) : '无法加载本地每周使用速度',
      );
    }
  }, [weekly_request_generation]);

  const fetchData = useCallback(async () => {
    const generation = request_generation.begin();
    try {
      setLoading(true);
      setError(null);
      void fetchWeeklyQuota();

      const [info, limits, credits] = await Promise.all([
        backend.getCodexInfo(),
        backend.getCodexRateLimits(),
        backend.getCodexResetCredits(),
      ]);
      if (!request_generation.isCurrent(generation)) return;

      setCodexData(info);
      setRateLimits(limits);
      onQuotaWindowsChange?.(buildCodexQuotaWindows(limits));
      setResetCredits(credits);

      if (limits.error) {
        setError(localizeErrorMessage(limits.error));
      } else if (info.error) {
        setError(localizeErrorMessage(info.error));
      }

      // Notify parent about connection status change
      const isConnected = limits.connected || info.connected;
      onConnectionChange?.(isConnected);

      // Use weekly usage for tray when available (secondary window).
      onUsageChange?.(getTrayUsedPercent(limits));
    } catch (err) {
      if (!request_generation.isCurrent(generation)) return;
      setError(err instanceof Error ? localizeErrorMessage(err.message) : '无法获取 Codex 数据');
      onConnectionChange?.(false);
      onUsageChange?.(null);
      onQuotaWindowsChange?.([]);
    } finally {
      if (request_generation.isCurrent(generation)) {
        setLoading(false);
      }
    }
  }, [fetchWeeklyQuota, onConnectionChange, onQuotaWindowsChange, onUsageChange, request_generation]);

  useEffect(() => {
    fetchData();
    // Refresh in background at configured interval; 0 pauses polling.
    if (autoRefreshIntervalMs <= 0) return;
    const interval = setInterval(fetchData, autoRefreshIntervalMs);
    return () => clearInterval(interval);
  }, [fetchData, autoRefreshIntervalMs]);

  useEffect(() => {
    onLoadingChange?.(loading);
  }, [loading, onLoadingChange]);

  useEffect(() => {
    if (manualRefreshNonce > 0) {
      fetchData();
    }
  }, [manualRefreshNonce, fetchData]);

  useEffect(() => {
    if (!onBonusExpiring) return;
    for (const group of buildBonusGrantGroups(getAvailableResetCredits(resetCredits))) {
      const daysLeft = getDaysLeft(group.expiresAt);
      if (daysLeft != null && daysLeft <= BONUS_EXPIRY_REMINDER_DAYS) {
        onBonusExpiring(daysLeft);
      }
    }
  }, [resetCredits, onBonusExpiring]);

  if (loading && !codexData && !rateLimits) {
    return (
      <div className="codex-panel">
        <div className="loading-state">正在加载 Codex 信息...</div>
      </div>
    );
  }

  const hasRateLimits = rateLimits?.primary || rateLimits?.secondary;
  const connected = rateLimits?.connected || codexData?.connected;
  const planType = rateLimits?.planType || codexData?.planType;
  const windows = buildCodexQuotaWindows(rateLimits);
  const topWindow = sortMostConstrained(windows)[0];
  const availableResetCredits = getAvailableResetCredits(resetCredits);
  const bonusGrantGroups = buildBonusGrantGroups(availableResetCredits);
  const officialWeeklyWindow = selectOfficialWeeklyWindow(rateLimits, weeklyQuota);
  const weeklyQuotaValidationError = weeklyQuota
    ? validateWeeklyQuotaWindow(weeklyQuota, officialWeeklyWindow)
    : null;
  const displayedWeeklyQuota = weeklyQuotaValidationError ? null : weeklyQuota;
  const displayedWeeklyQuotaError = weeklyQuotaValidationError ?? weeklyQuotaError;
  const renderWeeklyPace = (window: CodexRateLimitWindow) => {
    if (window !== officialWeeklyWindow) return null;
    const depletionTime = formatProjectionTime(displayedWeeklyQuota?.estimatedDepletionAt);
    return (
      <>
        {displayedWeeklyQuota && (
          <>
            <span className={`quota-pace ${displayedWeeklyQuota.status !== 'on_track' ? 'warning' : ''}`}>
              本地速度：{formatWeeklyQuotaStatus(displayedWeeklyQuota.status)} · 预计重置时为{' '}
              {Math.round(displayedWeeklyQuota.projectedPctAtReset)}%
            </span>
            {depletionTime && (
              <span className="quota-pace warning">
                预计用尽时间：{depletionTime}
              </span>
            )}
          </>
        )}
        {!displayedWeeklyQuota && displayedWeeklyQuotaError && (
          <span className="quota-pace warning">
            本地使用速度不可用：{displayedWeeklyQuotaError}
          </span>
        )}
      </>
    );
  };

  return (
    <div className="codex-panel">
      {error && (
        <div className="error-banner">
          <span className="error-icon">!</span>
          <span className="error-text">{error}</span>
        </div>
      )}

      {connected && (
        <div className="codex-content">
          <ProviderDetailHeader
            service="codex"
            status={connected ? '已连接' : '离线'}
            plan={formatCodexPlan(planType)}
            usedPercent={topWindow?.usedPercent ?? null}
          />

          {/* Rate Limits Section */}
          {hasRateLimits && (
            <div className="section">
              <div className="section-title">用量</div>

              <div className="quota-group">
                {rateLimits?.primary && (
                  <div className="quota-card">
                    <div className="quota-header">
                      <span className="quota-label">
                        {formatWindowLabel(rateLimits.primary.windowMinutes, 'primary')}
                      </span>
                      <span className="quota-value">
                        {Math.round(rateLimits.primary.usedPercent)}%
                      </span>
                    </div>
                    <div className="progress-bar">
                      <div
                        className="progress-fill"
                        style={getProgressStyle(rateLimits.primary.usedPercent)}
                      />
                    </div>
                    {rateLimits.primary.resetsAt && (
                      <div className="reset-time">
                        <span>将在 {formatResetTime(rateLimits.primary.resetsAt)} 后重置</span>
                        <span>{formatResetAt(rateLimits.primary.resetsAt)}</span>
                      </div>
                    )}
                    {(() => {
                      const pace = formatPaceText(
                        rateLimits.primary.usedPercent,
                        rateLimits.primary.resetsAt,
                        rateLimits.primary.windowMinutes,
                      );
                      return pace ? (
                        <span className={`quota-pace ${rateLimits.primary.usedPercent >= 50 ? 'warning' : ''}`}>
                          {pace}
                        </span>
                      ) : null;
                    })()}
                    {renderWeeklyPace(rateLimits.primary)}
                  </div>
                )}

                {rateLimits?.secondary && (
                  <div className="quota-card">
                    <div className="quota-header">
                      <span className="quota-label">
                        {formatWindowLabel(rateLimits.secondary.windowMinutes, 'secondary')}
                      </span>
                      <span className="quota-value">
                        {Math.round(rateLimits.secondary.usedPercent)}%
                      </span>
                    </div>
                    <div className="progress-bar">
                      <div
                        className="progress-fill"
                        style={getProgressStyle(rateLimits.secondary.usedPercent)}
                      />
                    </div>
                    {rateLimits.secondary.resetsAt && (
                      <div className="reset-time">
                        <span>将在 {formatResetTime(rateLimits.secondary.resetsAt)} 后重置</span>
                        <span>{formatResetAt(rateLimits.secondary.resetsAt)}</span>
                      </div>
                    )}
                    {renderWeeklyPace(rateLimits.secondary)}
                  </div>
                )}

                {rateLimits?.credits?.hasCredits && (
                  <div className="quota-card">
                    <div className="quota-header">
                      <span className="quota-label">点数</span>
                      <span className="quota-value">
                        {rateLimits.credits.unlimited
                          ? '无限制'
                          : rateLimits.credits.balance || '0'}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {sections.tips && <SmartTip message={getHighUsageTip(windows)} />}

          {/* Bonus Reset Credits Section */}
          {availableResetCredits.length > 0 && (
            <div className="bonus-panel">
              <div className="bonus-header">
                <div className="bonus-title-row">
                  <span className="bonus-title">额外重置次数</span>
                  <span className="bonus-badge">赠送</span>
                </div>
                <span className="bonus-count">可用 {availableResetCredits.length} 次</span>
              </div>
              <div className="bonus-grants">
                {bonusGrantGroups.map((group) => {
                  const daysLeft = getDaysLeft(group.expiresAt);
                  return (
                  <div className="bonus-grant-row" key={group.key}>
                    <span className="bonus-grant-left">
                      <span className="bonus-dot" />
                      <span className="bonus-grant-label">
                        +{group.count} · 赠送于 {formatGrantDate(group.grantedAt)}
                      </span>
                    </span>
                    <span className={`bonus-grant-right ${daysLeft != null && daysLeft <= 10 ? 'warning' : ''}`}>
                      {daysLeft == null ? '到期时间未知' : `剩余 ${daysLeft} 天 · ${formatGrantDate(group.expiresAt)}`}
                    </span>
                  </div>
                  );
                })}
              </div>
              <div className="bonus-note">不定期赠送 · 无上限 · 每次赠送有效期 30 天</div>
            </div>
          )}

          {sections.timeline && <ResetTimeline windows={windows} />}

          {/* Subscription Section (only if no rate limits) */}
          {!hasRateLimits && codexData && (
            <div className="section">
              <div className="section-title">订阅</div>
              <div className="quota-group">
                <div className="quota-card">
                  <div className="quota-header">
                    <span className="quota-label">套餐</span>
                    <span className="quota-value plan-badge">
                      {formatPlanType(planType)}
                    </span>
                  </div>
                </div>
                <div className="quota-card">
                  <div className="quota-header">
                    <span className="quota-label">有效期至</span>
                    <span className="quota-value">
                      {formatSubscriptionDate(codexData.subscriptionUntil)}
                    </span>
                  </div>
                </div>
                {codexData.email && (
                  <div className="quota-card">
                    <div className="quota-header">
                      <span className="quota-label">账户</span>
                      <span className="quota-value email">{codexData.email}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {sections.cost && showCostSummary && (
            <CostSummarySection source="codex" refreshKey={manualRefreshNonce} showTrend={sections.trend} />
          )}

        </div>
      )}

      {!connected && !error && (
        <div className="empty-state">
          <p>Codex 未连接</p>
          <p className="hint">请在终端运行 'codex' 完成登录</p>
        </div>
      )}
    </div>
  );
}
