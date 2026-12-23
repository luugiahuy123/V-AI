import React, { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BarChart3, Clock, FileText, Layers, RefreshCw, Users } from 'lucide-react';
import { Button, Skeleton, Tabs, type TabItem } from '@/components/ui';
import type { AiUsageFilterParams } from '@/services/aiUsageService';
import { formatDateTime } from '@/utils/format';
import { UsageFilterBar } from '../usage/UsageFilterBar';
import { getPresetDateRange, type UsageDatePreset } from '../usage/usageFormatters';

const UsageOverviewTab = lazy(() =>
  import('../usage/UsageOverviewTab').then((m) => ({ default: m.UsageOverviewTab })),
);
const UsageEmployeesTab = lazy(() =>
  import('../usage/UsageEmployeesTab').then((m) => ({ default: m.UsageEmployeesTab })),
);
const UsageProvidersModelsTab = lazy(() =>
  import('../usage/UsageProvidersModelsTab').then((m) => ({
    default: m.UsageProvidersModelsTab,
  })),
);
const UsageLogsTab = lazy(() =>
  import('../usage/UsageLogsTab').then((m) => ({ default: m.UsageLogsTab })),
);

type UsageTabKey = 'overview' | 'employees' | 'providers-models' | 'logs';

const VALID_TABS: UsageTabKey[] = ['overview', 'employees', 'providers-models', 'logs'];

const TAB_ITEMS: TabItem[] = [
  { key: 'overview', label: 'Tổng quan', icon: <BarChart3 className="h-4 w-4" /> },
  { key: 'employees', label: 'Thống kê nhân viên', icon: <Users className="h-4 w-4" /> },
  {
    key: 'providers-models',
    label: 'Nhà cung cấp & mô hình',
    icon: <Layers className="h-4 w-4" />,
  },
  { key: 'logs', label: 'Nhật ký sử dụng', icon: <FileText className="h-4 w-4" /> },
];

function getDefaultFilters(): AiUsageFilterParams {
  return getPresetDateRange('this_month');
}

export const AiUsageDashboardPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab') as UsageTabKey | null;
  const activeTab: UsageTabKey =
    rawTab && VALID_TABS.includes(rawTab) ? rawTab : 'overview';

  const rawOperationType = searchParams.get('operationType')?.trim() || undefined;

  const [activePreset, setActivePreset] = useState<UsageDatePreset>('this_month');
  const [appliedFilters, setAppliedFilters] = useState<AiUsageFilterParams>(() => ({
    ...getDefaultFilters(),
    ...(rawOperationType ? { operationType: rawOperationType } : {}),
  }));
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);

  useEffect(() => {
    if (!rawOperationType) return;
    setAppliedFilters((prev) =>
      prev.operationType === rawOperationType
        ? prev
        : { ...prev, operationType: rawOperationType },
    );
  }, [rawOperationType]);

  const handleTabChange = useCallback(
    (key: string) => {
      const next = VALID_TABS.includes(key as UsageTabKey) ? (key as UsageTabKey) : 'overview';
      const params = new URLSearchParams(searchParams);
      params.set('tab', next);
      setSearchParams(params, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const handleApplyFilters = useCallback(
    (filters: AiUsageFilterParams, preset: UsageDatePreset) => {
      setAppliedFilters({ ...filters });
      setActivePreset(preset);
      const params = new URLSearchParams(searchParams);
      const nextOp = filters.operationType?.trim();
      if (nextOp) {
        params.set('operationType', nextOp);
      } else {
        params.delete('operationType');
      }
      setSearchParams(params, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const handleResetFilters = useCallback(() => {
    setActivePreset('this_month');
    setAppliedFilters(getDefaultFilters());
    if (searchParams.has('operationType')) {
      const params = new URLSearchParams(searchParams);
      params.delete('operationType');
      setSearchParams(params, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const handleDataUpdated = useCallback((timestamp: number) => {
    setLastUpdatedAt((prev) => (prev === null || timestamp > prev ? timestamp : prev));
  }, []);

  const handleViewEmployeeLogs = useCallback(
    (employeeCode: string) => {
      setAppliedFilters((prev) => ({ ...prev, employeeCode }));
      handleTabChange('logs');
    },
    [handleTabChange],
  );

  const handleViewProviderLogs = useCallback(
    (providerCode: string) => {
      setAppliedFilters((prev) => ({ ...prev, providerCode, modelCode: undefined }));
      handleTabChange('logs');
    },
    [handleTabChange],
  );

  const handleViewModelLogs = useCallback(
    (providerCode: string | null, modelCode: string) => {
      setAppliedFilters((prev) => ({
        ...prev,
        providerCode: providerCode ?? prev.providerCode,
        modelCode,
      }));
      handleTabChange('logs');
    },
    [handleTabChange],
  );

  const formattedLastUpdated = useMemo(
    () => (lastUpdatedAt ? formatDateTime(new Date(lastUpdatedAt).toISOString()) : 'Chưa có dữ liệu'),
    [lastUpdatedAt],
  );

  return (
    <div className="space-y-5">
      {/* Header & refresh controls */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h2 className="text-base font-semibold text-content-primary sm:text-lg">
            Thống kê sử dụng AI
          </h2>
          <p className="text-sm leading-relaxed text-content-secondary whitespace-normal break-words">
            Theo dõi lưu lượng gọi AI, mức tiêu thụ Token, hiệu suất hệ thống và nhật ký sử dụng toàn công ty (UTC+7).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-2 text-xs text-content-secondary tabular-nums">
            <Clock className="h-3.5 w-3.5 shrink-0" />
            <span>Cập nhật: {formattedLastUpdated}</span>
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setRefreshNonce((n) => n + 1)}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            className="min-h-[38px]"
          >
            Làm mới dữ liệu
          </Button>
        </div>
      </div>

      {/* Shared filter bar */}
      <UsageFilterBar
        appliedFilters={appliedFilters}
        activePreset={activePreset}
        onApply={handleApplyFilters}
        onReset={handleResetFilters}
      />

      {/* Section tabs */}
      <Tabs items={TAB_ITEMS} activeKey={activeTab} onChange={handleTabChange} />

      {/* Active tab content (lazy loaded) */}
      <Suspense
        fallback={
          <div className="space-y-4">
            <Skeleton className="h-32 w-full rounded-xl" />
            <Skeleton className="h-72 w-full rounded-xl" />
          </div>
        }
      >
        {activeTab === 'overview' && (
          <UsageOverviewTab
            filters={appliedFilters}
            refreshNonce={refreshNonce}
            onDataUpdated={handleDataUpdated}
          />
        )}
        {activeTab === 'employees' && (
          <UsageEmployeesTab
            filters={appliedFilters}
            refreshNonce={refreshNonce}
            onViewEmployeeLogs={handleViewEmployeeLogs}
            onDataUpdated={handleDataUpdated}
          />
        )}
        {activeTab === 'providers-models' && (
          <UsageProvidersModelsTab
            filters={appliedFilters}
            refreshNonce={refreshNonce}
            onViewProviderLogs={handleViewProviderLogs}
            onViewModelLogs={handleViewModelLogs}
            onDataUpdated={handleDataUpdated}
          />
        )}
        {activeTab === 'logs' && (
          <UsageLogsTab
            filters={appliedFilters}
            refreshNonce={refreshNonce}
            onDataUpdated={handleDataUpdated}
          />
        )}
      </Suspense>
    </div>
  );
};
