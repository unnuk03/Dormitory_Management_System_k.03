import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Database, RefreshCw, Server, ServerOff } from 'lucide-react';
import { BackendHealthSnapshot, checkBackendHealth } from '../api/health';
import { useLanguage } from '../i18n/LanguageContext';

export const BackendStatusBadge: React.FC = () => {
  const { dict } = useLanguage();
  const [snapshot, setSnapshot] = useState<BackendHealthSnapshot>({
    state: 'checking',
    apiReachable: false,
    databaseReachable: false,
    checkedAtUtc: '',
    summaryText: dict.health.checkingSummary,
  });
  const [isRefreshing, setIsRefreshing] = useState<boolean>(true);
  const activeControllerRef = useRef<AbortController | null>(null);

  const runHealthCheck = useCallback(async () => {
    activeControllerRef.current?.abort();
    const controller = new AbortController();
    activeControllerRef.current = controller;

    setIsRefreshing(true);
    try {
      const next = await checkBackendHealth(controller.signal);
      if (!controller.signal.aborted) {
        setSnapshot(next);
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return;
      }
      if (!controller.signal.aborted) {
        setSnapshot({
          state: 'api_unavailable',
          apiReachable: false,
          databaseReachable: false,
          checkedAtUtc: new Date().toISOString(),
          summaryText: dict.health.apiUnavailableSummary,
        });
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsRefreshing(false);
      }
    }
  }, [dict.health.apiUnavailableSummary]);

  useEffect(() => {
    void runHealthCheck();
    return () => {
      activeControllerRef.current?.abort();
    };
  }, [runHealthCheck]);

  const badgeConfig = (() => {
    switch (snapshot.state) {
      case 'healthy':
        return {
          container: 'bg-emerald-50 text-emerald-800 border-emerald-200',
          dot: 'bg-emerald-500',
          icon: <Database className="w-3.5 h-3.5 text-emerald-600 shrink-0" />,
          label: dict.health.healthy,
        };
      case 'database_unavailable':
        return {
          container: 'bg-amber-50 text-amber-800 border-amber-200',
          dot: 'bg-amber-500',
          icon: <Server className="w-3.5 h-3.5 text-amber-600 shrink-0" />,
          label: dict.health.dbUnavailable,
        };
      case 'api_unavailable':
        return {
          container: 'bg-slate-100 text-slate-600 border-slate-200',
          dot: 'bg-rose-500',
          icon: <ServerOff className="w-3.5 h-3.5 text-slate-500 shrink-0" />,
          label: dict.health.apiUnavailable,
        };
      default:
        return {
          container: 'bg-slate-50 text-slate-600 border-slate-200',
          dot: 'bg-slate-400 animate-pulse',
          icon: <Server className="w-3.5 h-3.5 text-slate-400 shrink-0" />,
          label: dict.health.checking,
        };
    }
  })();

  return (
    <div
      className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-lg border text-[11px] font-medium ${badgeConfig.container}`}
      title={snapshot.state === 'checking' ? dict.health.checkingSummary : snapshot.state === 'api_unavailable' ? dict.health.apiUnavailableSummary : snapshot.summaryText}
      data-testid="backend-health-status"
      data-health-state={snapshot.state}
    >
      <span className={`w-2 h-2 rounded-full shrink-0 ${badgeConfig.dot}`} />
      {badgeConfig.icon}
      <span className="whitespace-nowrap">{badgeConfig.label}</span>
      <button
        type="button"
        onClick={() => void runHealthCheck()}
        disabled={isRefreshing}
        title={dict.health.refreshTitle}
        aria-label={dict.health.refreshTitle}
        className="ml-0.5 p-0.5 rounded hover:bg-black/5 disabled:opacity-50 transition-colors"
      >
        <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
      </button>
    </div>
  );
};
