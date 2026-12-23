import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, Filter, RotateCcw, Search } from 'lucide-react';
import { Badge, Button, Card, DatePicker, Input, Select } from '@/components/ui';
import { aiSettingsService } from '@/services/aiSettingsService';
import type { AiUsageFilterParams } from '@/services/aiUsageService';
import { cn } from '@/utils/cn';
import {
  getPresetDateRange,
  OPERATION_TYPE_OPTIONS,
  STATUS_OPTIONS,
  USAGE_DATE_PRESETS,
  validateDateRange,
  type UsageDatePreset,
} from './usageFormatters';

export interface UsageFilterBarProps {
  appliedFilters: AiUsageFilterParams;
  activePreset: UsageDatePreset;
  onApply: (filters: AiUsageFilterParams, preset: UsageDatePreset) => void;
  onReset: () => void;
}

export const UsageFilterBar: React.FC<UsageFilterBarProps> = ({
  appliedFilters,
  activePreset,
  onApply,
  onReset,
}) => {
  const [draft, setDraft] = useState<AiUsageFilterParams>(appliedFilters);
  const [preset, setPreset] = useState<UsageDatePreset>(activePreset);
  const [advancedOpen, setAdvancedOpen] = useState(() =>
    Boolean(appliedFilters.operationType?.trim()),
  );
  const [dateError, setDateError] = useState<string | null>(null);

  // Sync draft when parent triggers drill-down (e.g., from Employees or Providers tab)
  React.useEffect(() => {
    setDraft(appliedFilters);
    setPreset(activePreset);
    if (appliedFilters.operationType?.trim()) {
      setAdvancedOpen(true);
    }
  }, [appliedFilters, activePreset]);

  const providersQuery = useQuery({
    queryKey: ['ai-settings-providers-all'],
    queryFn: () => aiSettingsService.getAllProviders(),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const modelsQuery = useQuery({
    queryKey: ['ai-settings-models-all'],
    queryFn: () => aiSettingsService.getAllModels(),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const providerOptions = useMemo(
    () => [
      { value: '', label: 'Tất cả nhà cung cấp' },
      ...(providersQuery.data?.items ?? [])
        .filter((p) => Boolean(p.code))
        .map((p) => ({
          value: p.code ?? '',
          label: p.name ? `${p.name} (${p.code})` : (p.code ?? ''),
        })),
    ],
    [providersQuery.data],
  );

  const modelOptions = useMemo(() => {
    const allModels = modelsQuery.data?.items ?? [];
    const filtered = draft.providerCode
      ? allModels.filter((m) => m.providerCode === draft.providerCode)
      : allModels;
    return [
      { value: '', label: 'Tất cả mô hình' },
      ...filtered
        .filter((m) => Boolean(m.code))
        .map((m) => ({
          value: m.code ?? '',
          label: m.displayName ? `${m.displayName} (${m.code})` : (m.code ?? ''),
        })),
    ];
  }, [modelsQuery.data, draft.providerCode]);

  const activeAdvancedCount = useMemo(() => {
    let count = 0;
    if (appliedFilters.employeeCode?.trim()) count += 1;
    if (appliedFilters.providerCode?.trim()) count += 1;
    if (appliedFilters.modelCode?.trim()) count += 1;
    if (appliedFilters.operationType?.trim()) count += 1;
    if (appliedFilters.status?.trim()) count += 1;
    return count;
  }, [appliedFilters]);

  const handlePresetClick = (nextPreset: UsageDatePreset) => {
    setPreset(nextPreset);
    setDateError(null);
    if (nextPreset === 'custom') {
      return;
    }
    const range = getPresetDateRange(nextPreset);
    const nextFilters: AiUsageFilterParams = { ...draft, ...range };
    setDraft(nextFilters);
    onApply(nextFilters, nextPreset);
  };

  const handleApplyClick = () => {
    const err = validateDateRange(draft.fromDate, draft.toDate);
    if (err) {
      setDateError(err);
      return;
    }
    setDateError(null);
    onApply(draft, preset);
  };

  const handleResetClick = () => {
    setDateError(null);
    onReset();
  };

  return (
    <Card className="space-y-4 p-4">
      {/* Preset range bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {USAGE_DATE_PRESETS.map((item) => {
            const isActive = preset === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => handlePresetClick(item.value)}
                className={cn(
                  'min-h-[34px] rounded-md px-3 text-xs font-medium transition-colors',
                  isActive
                    ? 'bg-primary text-white shadow-xs'
                    : 'bg-background text-content-secondary hover:bg-primary-light hover:text-primary',
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setAdvancedOpen((prev) => !prev)}
            leftIcon={<Filter className="h-3.5 w-3.5" />}
            rightIcon={
              <ChevronDown
                className={cn(
                  'h-3.5 w-3.5 transition-transform duration-150',
                  advancedOpen && 'rotate-180',
                )}
              />
            }
          >
            <span>Bộ lọc nâng cao</span>
            {activeAdvancedCount > 0 && (
              <Badge variant="primary" className="ml-1">
                {activeAdvancedCount}
              </Badge>
            )}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleResetClick}
            leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
          >
            Đặt lại
          </Button>
        </div>
      </div>

      {/* Custom date range row */}
      {preset === 'custom' && (
        <div className="grid grid-cols-1 gap-3 border-t border-border pt-3 sm:grid-cols-2 lg:grid-cols-3">
          <DatePicker
            label="Từ ngày (UTC+7)"
            value={draft.fromDate ?? null}
            onChange={(val) => {
              setDraft((prev) => ({ ...prev, fromDate: val ?? undefined }));
              setDateError(null);
            }}
          />
          <DatePicker
            label="Đến ngày (UTC+7)"
            value={draft.toDate ?? null}
            onChange={(val) => {
              setDraft((prev) => ({ ...prev, toDate: val ?? undefined }));
              setDateError(null);
            }}
          />
          <div className="flex items-end">
            <Button
              variant="primary"
              size="sm"
              onClick={handleApplyClick}
              className="h-9 w-full sm:w-auto"
              leftIcon={<Search className="h-3.5 w-3.5" />}
            >
              Áp dụng khoảng ngày
            </Button>
          </div>
        </div>
      )}

      {dateError && (
        <p role="alert" className="text-xs font-medium text-danger">
          {dateError}
        </p>
      )}

      {/* Collapsible advanced filters */}
      {advancedOpen && (
        <div className="space-y-3 border-t border-border pt-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            <Input
              label="Mã nhân viên"
              placeholder="Ví dụ: VGNV00162"
              value={draft.employeeCode ?? ''}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, employeeCode: e.target.value }))
              }
            />
            <Select
              label="Nhà cung cấp"
              options={providerOptions}
              value={draft.providerCode ?? ''}
              loading={providersQuery.isLoading}
              onChange={(val) =>
                setDraft((prev) => ({
                  ...prev,
                  providerCode: val || undefined,
                  modelCode: undefined,
                }))
              }
            />
            <Select
              label="Mô hình"
              options={modelOptions}
              value={draft.modelCode ?? ''}
              loading={modelsQuery.isLoading}
              onChange={(val) =>
                setDraft((prev) => ({ ...prev, modelCode: val || undefined }))
              }
            />
            <Select
              label="Loại tác vụ"
              options={OPERATION_TYPE_OPTIONS}
              value={draft.operationType ?? ''}
              onChange={(val) =>
                setDraft((prev) => ({ ...prev, operationType: val || undefined }))
              }
            />
            <Select
              label="Trạng thái"
              options={STATUS_OPTIONS}
              value={draft.status ?? ''}
              onChange={(val) =>
                setDraft((prev) => ({ ...prev, status: val || undefined }))
              }
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button variant="outline" size="sm" onClick={handleResetClick}>
              Đặt lại
            </Button>
            <Button variant="primary" size="sm" onClick={handleApplyClick}>
              Áp dụng
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
};
