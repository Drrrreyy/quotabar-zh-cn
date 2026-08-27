import { useEffect, useState, useCallback } from 'react';
import { backend } from '../services/backend';
import CostSummarySection from './CostSummarySection';
import ProviderDetailHeader from './ProviderDetailHeader';
import ResetTimeline from './ResetTimeline';
import SmartTip from './SmartTip';
import type { CursorData } from '../types/models';
import { buildCursorQuotaWindows, sortMostConstrained, type QuotaWindowSummary } from '../services/provider_summary';
import { getHighUsageTip } from '../services/detail_helpers';
import { formatPlanType, getProgressStyle } from '../utils/quota_format';
import { defaultPanelSections, type PanelSectionVisibility } from '../services/panel_sections';
import { useLatestRequestGeneration } from '../hooks/use_latest_request_generation';
import { localizeErrorMessage } from '../services/localize_error';

interface CursorPanelProps {
  onConnectionChange?: (connected: boolean) => void;
  onUsageChange?: (usedPercent: number | null) => void;
  autoRefreshIntervalMs?: number;
  manualRefreshNonce?: number;
  onLoadingChange?: (loading: boolean) => void;
  onQuotaWindowsChange?: (windows: QuotaWindowSummary[]) => void;
  showCostSummary?: boolean;
  sections?: PanelSectionVisibility;
}

function formatResetDate(resetAt?: string): string {
  if (!resetAt) return '';
  try {
    const date = new Date(resetAt);
    if (Number.isNaN(date.getTime())) return '';
    const now = new Date();
    const diff = date.getTime() - now.getTime();
    if (diff <= 0) return '即将重置';
    const days = Math.round(diff / (1000 * 60 * 60 * 24));
    if (days >= 2) return `${days} 天后重置`;
    const hours = Math.round(diff / (1000 * 60 * 60));
    return `${hours} 小时后重置`;
  } catch {
    return '';
  }
}

export default function CursorPanel({
  onConnectionChange,
  onUsageChange,
  autoRefreshIntervalMs = 60 * 1000,
  manualRefreshNonce = 0,
  onLoadingChange,
  onQuotaWindowsChange,
  showCostSummary = true,
  sections = defaultPanelSections(),
}: CursorPanelProps) {
  const [cursorData, setCursorData] = useState<CursorData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const request_generation = useLatestRequestGeneration();

  const fetchData = useCallback(async () => {
    const generation = request_generation.begin();
    try {
      setLoading(true);
      setError(null);
      const data = await backend.getCursorInfo();
      if (!request_generation.isCurrent(generation)) return;
      setCursorData(data);
      if (data.error) {
        setError(localizeErrorMessage(data.error));
      }
      onConnectionChange?.(data.connected);
      onUsageChange?.(data.percentage ?? null);
      onQuotaWindowsChange?.(buildCursorQuotaWindows(data));
    } catch (err) {
      if (!request_generation.isCurrent(generation)) return;
      const message = err instanceof Error ? localizeErrorMessage(err.message) : '无法获取 Cursor 数据';
      setError(message);
      onConnectionChange?.(false);
      onUsageChange?.(null);
      onQuotaWindowsChange?.([]);
    } finally {
      if (request_generation.isCurrent(generation)) {
        setLoading(false);
      }
    }
  }, [onConnectionChange, onQuotaWindowsChange, onUsageChange, request_generation]);

  useEffect(() => {
    fetchData();
    // 0 pauses background polling.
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

  if (loading && !cursorData) {
    return (
      <div className="codex-panel">
        <div className="loading-state">正在加载 Cursor 信息...</div>
      </div>
    );
  }

  const percentage = cursorData?.percentage ?? null;
  const resetLabel = formatResetDate(cursorData?.resetAt);
  const windows = buildCursorQuotaWindows(cursorData);
  const topWindow = sortMostConstrained(windows)[0];

  return (
    <div className="codex-panel">
      {error && (
        <div className="error-banner">
          <span className="error-icon">!</span>
          <span className="error-text">{error}</span>
        </div>
      )}

      {cursorData?.connected && (
        <div className="codex-content">
          <ProviderDetailHeader
            service="cursor"
            status="已连接"
            plan={`Cursor ${formatPlanType(cursorData.planType, '未知')}`}
            usedPercent={topWindow?.usedPercent ?? null}
          />

          <div className="section">
            <div className="section-title">用量</div>

            <div className="quota-group">
              {cursorData.fastUsed != null && cursorData.fastLimit != null && (
                <div className="quota-card">
                  <div className="quota-header">
                    <span className="quota-label">套餐内请求</span>
                    <span className="quota-value">
                      {percentage != null ? `${Math.round(percentage)}%` : `${cursorData.fastUsed} / ${cursorData.fastLimit}`}
                    </span>
                  </div>
                  {percentage != null && (
                    <div className="progress-bar">
                      <div className="progress-fill" style={getProgressStyle(percentage)} />
                    </div>
                  )}
                  {resetLabel && <div className="reset-time">{resetLabel}</div>}
                </div>
              )}

              {cursorData.slowUsed != null && cursorData.slowUsed > 0 && (
                <div className="quota-card">
                  <div className="quota-header">
                    <span className="quota-label">慢速请求</span>
                    <span className="quota-value">{cursorData.slowUsed}</span>
                  </div>
                </div>
              )}

              {cursorData.email && (
                <div className="quota-card">
                  <div className="quota-header">
                    <span className="quota-label">账户</span>
                    <span className="quota-value email">{cursorData.email}</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {sections.tips && <SmartTip message={getHighUsageTip(windows)} />}

          {sections.timeline && <ResetTimeline windows={windows} />}

          {sections.cost && showCostSummary && (
            <CostSummarySection source="cursor" refreshKey={manualRefreshNonce} showTrend={sections.trend} />
          )}
        </div>
      )}

      {!cursorData?.connected && !error && (
        <div className="empty-state">
          <p>Cursor 未连接</p>
          <p className="hint">请打开 Cursor 登录，或设置 CURSOR_SESSION_TOKEN</p>
        </div>
      )}
    </div>
  );
}
