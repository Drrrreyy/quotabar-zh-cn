import { useEffect, useState, useCallback } from 'react';
import { backend } from '../services/backend';
import type { AntigravityData } from '../types/models';
import ProviderDetailHeader from './ProviderDetailHeader';
import { useLatestRequestGeneration } from '../hooks/use_latest_request_generation';
import { localizeErrorMessage } from '../services/localize_error';

interface AntigravityPanelProps {
  onConnectionChange?: (connected: boolean) => void;
  autoRefreshIntervalMs?: number;
  manualRefreshNonce?: number;
  onLoadingChange?: (loading: boolean) => void;
}

export default function AntigravityPanel({
  onConnectionChange,
  autoRefreshIntervalMs = 5 * 60 * 1000,
  manualRefreshNonce = 0,
  onLoadingChange,
}: AntigravityPanelProps) {
  const [data, setData] = useState<AntigravityData | null>(null);
  const [loading, setLoading] = useState(true);
  const request_generation = useLatestRequestGeneration();

  const fetchData = useCallback(async () => {
    const generation = request_generation.begin();
    try {
      setLoading(true);
      const info = await backend.getAntigravityInfo();
      if (!request_generation.isCurrent(generation)) return;
      setData(info);
      onConnectionChange?.(info.connected);
    } catch (err) {
      if (!request_generation.isCurrent(generation)) return;
      const message = err instanceof Error ? localizeErrorMessage(err.message) : '无法加载 Antigravity 状态';
      setData({ connected: false, status: 'error', error: message });
      onConnectionChange?.(false);
    } finally {
      if (request_generation.isCurrent(generation)) {
        setLoading(false);
      }
    }
  }, [onConnectionChange, request_generation]);

  useEffect(() => {
    fetchData();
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

  return (
    <div className="codex-panel">
      <ProviderDetailHeader
        service="antigravity"
        status={data?.connected ? '预览' : '等待支持'}
        plan="Antigravity"
        usedPercent={null}
      />

      <div className="offline-panel">
        <div className="offline-tile">Ag</div>
        <div className="offline-title">Antigravity 未连接</div>
        <div className="offline-hint">
          Antigravity 配额跟踪仍在等待服务支持。请在下方检查登录状态。
        </div>
        <div className="offline-command">
          <span>antigravity status</span>
          <span className="offline-copy">⧉</span>
        </div>
      </div>

      {data?.error && !loading && (
        <p className="hint" style={{ marginTop: 12, fontSize: 11, opacity: 0.6 }}>
          后端状态：{data.error}
        </p>
      )}
    </div>
  );
}
