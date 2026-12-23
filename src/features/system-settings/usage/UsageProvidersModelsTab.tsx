import React, { useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Eye, HelpCircle } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState, ErrorState } from '@/components/common';
import { Button, Card, Skeleton, Tooltip } from '@/components/ui';
import { getAiSettingsErrorMessage } from '@/services/aiSettingsService';
import { aiUsageService, type AiUsageFilterParams } from '@/services/aiUsageService';
import {
  formatNullableInteger,
  formatNullablePercent,
  formatNullableTokens,
  getCacheDisplayInfo,
  TOKEN_HEADER_TOOLTIPS,
} from './usageFormatters';

export interface UsageProvidersModelsTabProps {
  filters: AiUsageFilterParams;
  refreshNonce: number;
  onViewProviderLogs: (providerCode: string) => void;
  onViewModelLogs: (providerCode: string | null, modelCode: string) => void;
  onDataUpdated: (timestamp: number) => void;
}

export const UsageProvidersModelsTab: React.FC<UsageProvidersModelsTabProps> = ({
  filters,
  refreshNonce,
  onViewProviderLogs,
  onViewModelLogs,
  onDataUpdated,
}) => {
  const providersQuery = useQuery({
    queryKey: ['ai-usage-providers', filters, refreshNonce],
    queryFn: () => aiUsageService.getProviders(filters),
    refetchOnWindowFocus: false,
  });

  const modelsQuery = useQuery({
    queryKey: ['ai-usage-models', filters, refreshNonce],
    queryFn: () => aiUsageService.getModels(filters),
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    const latest = Math.max(
      providersQuery.dataUpdatedAt || 0,
      modelsQuery.dataUpdatedAt || 0,
    );
    if (latest > 0) onDataUpdated(latest);
  }, [providersQuery.dataUpdatedAt, modelsQuery.dataUpdatedAt, onDataUpdated]);

  const providers = useMemo(() => providersQuery.data ?? [], [providersQuery.data]);
  const models = useMemo(() => modelsQuery.data ?? [], [modelsQuery.data]);

  const providerChartData = useMemo(
    () =>
      providers.map((p) => ({
        name: p.providerName || p.providerCode || '—',
        inputTokens: p.totalInputTokens,
        outputTokens: p.totalOutputTokens,
        totalTokens: p.totalTokens,
      })),
    [providers],
  );

  const modelChartData = useMemo(
    () =>
      models.slice(0, 12).map((m) => ({
        name: m.modelDisplayName || m.modelCode || m.externalModelId || '—',
        inputTokens: m.totalInputTokens,
        outputTokens: m.totalOutputTokens,
        totalTokens: m.totalTokens,
      })),
    [models],
  );

  const computeSharePercent = (
    itemShare: number | null,
    itemTokens: number | null,
    allTokens: Array<number | null>,
  ): number | null => {
    if (itemShare !== null) return itemShare;
    if (itemTokens === null) return null;
    if (allTokens.some((v) => v === null)) return null;
    const sum = allTokens.reduce<number>((acc, v) => acc + (v ?? 0), 0);
    if (sum <= 0) return null;
    return (itemTokens / sum) * 100;
  };

  if (providersQuery.isLoading || modelsQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-64 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (providersQuery.isError || modelsQuery.isError) {
    const err = providersQuery.error ?? modelsQuery.error;
    return (
      <ErrorState
        message={getAiSettingsErrorMessage(
          err,
          'Không thể tải thống kê theo nhà cung cấp và mô hình.',
        )}
        onRetry={() => {
          void providersQuery.refetch();
          void modelsQuery.refetch();
        }}
      />
    );
  }

  const providerAllTokens = providers.map((p) => p.totalTokens);
  const modelAllTokens = models.map((m) => m.totalTokens);

  return (
    <div className="space-y-5">
      {/* Providers section */}
      <Card className="overflow-hidden p-0">
        <div className="border-b border-border px-4 py-3">
          <h3 className="text-sm font-semibold text-content-primary sm:text-base">
            So sánh theo nhà cung cấp AI
          </h3>
          <p className="text-xs text-content-secondary">
            Lưu lượng và số lượng Token theo từng nhà cung cấp AI đã ghi nhận
          </p>
        </div>

        {providers.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="Chưa có dữ liệu nhà cung cấp"
              description="Không có lượt sử dụng AI nào theo nhà cung cấp trong kỳ đã chọn."
            />
          </div>
        ) : (
          <div className="space-y-4 p-4">
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={providerChartData} margin={{ top: 8, right: 16, left: 4, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.12} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v: number) => formatNullableInteger(v)}
                    width={72}
                  />
                  <RechartsTooltip
                    formatter={(value: unknown, name: string) => [
                      typeof value === 'number' ? formatNullableTokens(value) : '—',
                      name,
                    ]}
                  />
                  <Bar dataKey="inputTokens" name="Token đầu vào" fill="#0f546c" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="outputTokens" name="Token đầu ra" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full min-w-[860px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-background/70 text-content-secondary">
                    <th className="px-3 py-3 font-semibold">Nhà cung cấp AI</th>
                    <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">Tổng lượt sử dụng</th>
                    <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">
                      <span className="inline-flex items-center justify-end gap-1">
                        <span>Đầu vào</span>
                        <Tooltip content={TOKEN_HEADER_TOOLTIPS.input} position="top">
                          <button type="button" aria-label="Giải thích cột Đầu vào" className="inline-flex text-content-secondary/70 hover:text-primary">
                            <HelpCircle className="h-3.5 w-3.5" />
                          </button>
                        </Tooltip>
                      </span>
                    </th>
                    <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">
                      <span className="inline-flex items-center justify-end gap-1">
                        <span>Đầu ra</span>
                        <Tooltip content={TOKEN_HEADER_TOOLTIPS.output} position="top">
                          <button type="button" aria-label="Giải thích cột Đầu ra" className="inline-flex text-content-secondary/70 hover:text-primary">
                            <HelpCircle className="h-3.5 w-3.5" />
                          </button>
                        </Tooltip>
                      </span>
                    </th>
                    <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">
                      <span className="inline-flex items-center justify-end gap-1">
                        <span>Cache</span>
                        <Tooltip content={TOKEN_HEADER_TOOLTIPS.cache} position="top">
                          <button type="button" aria-label="Giải thích cột Cache" className="inline-flex text-content-secondary/70 hover:text-primary">
                            <HelpCircle className="h-3.5 w-3.5" />
                          </button>
                        </Tooltip>
                      </span>
                    </th>
                    <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">
                      <span className="inline-flex items-center justify-end gap-1">
                        <span>Tổng Token</span>
                        <Tooltip content={TOKEN_HEADER_TOOLTIPS.total} position="top">
                          <button type="button" aria-label="Giải thích cột Tổng Token" className="inline-flex text-content-secondary/70 hover:text-primary">
                            <HelpCircle className="h-3.5 w-3.5" />
                          </button>
                        </Tooltip>
                      </span>
                    </th>
                    <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">Tỷ trọng</th>
                    <th className="px-3 py-3 text-center font-semibold whitespace-nowrap">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {providers.map((row, idx) => {
                    const share = computeSharePercent(
                      row.sharePercent,
                      row.totalTokens,
                      providerAllTokens,
                    );
                    const cacheInfo = getCacheDisplayInfo(
                      row.totalCacheReadTokens,
                      row.totalCacheWriteTokens,
                    );
                    return (
                      <tr
                        key={`${row.providerCode ?? 'provider'}-${idx}`}
                        className="hover:bg-background/50"
                      >
                        <td className="px-3 py-3 whitespace-normal break-words">
                          <p className="font-semibold text-content-primary">
                            {row.providerName || row.providerCode || '—'}
                          </p>
                          {row.providerCode && row.providerName && (
                            <p className="text-[11px] text-content-secondary">{row.providerCode}</p>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums text-content-primary">
                          {formatNullableInteger(row.totalRequests)}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums text-content-primary">
                          {formatNullableInteger(row.totalInputTokens)}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums text-content-primary">
                          {formatNullableInteger(row.totalOutputTokens)}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums text-content-primary">
                          <Tooltip content={cacheInfo.tooltip} position="top">
                            <span
                              className={`cursor-help border-b border-dotted border-content-secondary/50 ${
                                cacheInfo.isPartial ? 'text-warning' : ''
                              }`}
                            >
                              {cacheInfo.display}
                            </span>
                          </Tooltip>
                        </td>
                        <td className="px-3 py-3 text-right font-bold tabular-nums text-content-primary">
                          {formatNullableInteger(row.totalTokens)}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums text-content-secondary">
                          {formatNullablePercent(share)}
                        </td>
                        <td className="px-3 py-3 text-center">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={!row.providerCode}
                            onClick={() =>
                              row.providerCode && onViewProviderLogs(row.providerCode)
                            }
                            leftIcon={<Eye className="h-3.5 w-3.5" />}
                          >
                            Xem nhật ký
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Card>

      {/* Models section */}
      <Card className="overflow-hidden p-0">
        <div className="border-b border-border px-4 py-3">
          <h3 className="text-sm font-semibold text-content-primary sm:text-base">
            So sánh theo mô hình AI
          </h3>
          <p className="text-xs text-content-secondary">
            Chi tiết lượt sử dụng và Token theo từng mô hình AI
          </p>
        </div>

        {models.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="Chưa có dữ liệu mô hình"
              description="Không có lượt sử dụng AI nào theo mô hình trong kỳ đã chọn."
            />
          </div>
        ) : (
          <div className="space-y-4 p-4">
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={modelChartData} margin={{ top: 8, right: 16, left: 4, bottom: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.12} />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-12} textAnchor="end" height={48} />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v: number) => formatNullableInteger(v)}
                    width={72}
                  />
                  <RechartsTooltip
                    formatter={(value: unknown, name: string) => [
                      typeof value === 'number' ? formatNullableTokens(value) : '—',
                      name,
                    ]}
                  />
                  <Bar dataKey="inputTokens" name="Token đầu vào" fill="#0f546c" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="outputTokens" name="Token đầu ra" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full min-w-[940px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-background/70 text-content-secondary">
                    <th className="px-3 py-3 font-semibold">Nhà cung cấp AI</th>
                    <th className="px-3 py-3 font-semibold">Mô hình AI</th>
                    <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">Tổng lượt sử dụng</th>
                    <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">
                      <span className="inline-flex items-center justify-end gap-1">
                        <span>Đầu vào</span>
                        <Tooltip content={TOKEN_HEADER_TOOLTIPS.input} position="top">
                          <button type="button" aria-label="Giải thích cột Đầu vào" className="inline-flex text-content-secondary/70 hover:text-primary">
                            <HelpCircle className="h-3.5 w-3.5" />
                          </button>
                        </Tooltip>
                      </span>
                    </th>
                    <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">
                      <span className="inline-flex items-center justify-end gap-1">
                        <span>Đầu ra</span>
                        <Tooltip content={TOKEN_HEADER_TOOLTIPS.output} position="top">
                          <button type="button" aria-label="Giải thích cột Đầu ra" className="inline-flex text-content-secondary/70 hover:text-primary">
                            <HelpCircle className="h-3.5 w-3.5" />
                          </button>
                        </Tooltip>
                      </span>
                    </th>
                    <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">
                      <span className="inline-flex items-center justify-end gap-1">
                        <span>Cache</span>
                        <Tooltip content={TOKEN_HEADER_TOOLTIPS.cache} position="top">
                          <button type="button" aria-label="Giải thích cột Cache" className="inline-flex text-content-secondary/70 hover:text-primary">
                            <HelpCircle className="h-3.5 w-3.5" />
                          </button>
                        </Tooltip>
                      </span>
                    </th>
                    <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">
                      <span className="inline-flex items-center justify-end gap-1">
                        <span>Tổng Token</span>
                        <Tooltip content={TOKEN_HEADER_TOOLTIPS.total} position="top">
                          <button type="button" aria-label="Giải thích cột Tổng Token" className="inline-flex text-content-secondary/70 hover:text-primary">
                            <HelpCircle className="h-3.5 w-3.5" />
                          </button>
                        </Tooltip>
                      </span>
                    </th>
                    <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">Tỷ trọng</th>
                    <th className="px-3 py-3 text-center font-semibold whitespace-nowrap">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {models.map((row, idx) => {
                    const share = computeSharePercent(
                      row.sharePercent,
                      row.totalTokens,
                      modelAllTokens,
                    );
                    const cacheInfo = getCacheDisplayInfo(
                      row.totalCacheReadTokens,
                      row.totalCacheWriteTokens,
                    );
                    return (
                      <tr
                        key={`${row.providerCode ?? 'p'}-${row.modelCode ?? row.externalModelId ?? idx}`}
                        className="hover:bg-background/50"
                      >
                        <td className="px-3 py-3 whitespace-normal break-words">
                          {row.providerName || row.providerCode || '—'}
                        </td>
                        <td className="px-3 py-3 whitespace-normal break-words">
                          <p className="font-semibold text-content-primary">
                            {row.modelDisplayName || row.modelCode || row.externalModelId || '—'}
                          </p>
                          {(row.modelCode || row.externalModelId) && (
                            <p className="text-[11px] text-content-secondary">
                              {row.modelCode || row.externalModelId}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums text-content-primary">
                          {formatNullableInteger(row.totalRequests)}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums text-content-primary">
                          {formatNullableInteger(row.totalInputTokens)}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums text-content-primary">
                          {formatNullableInteger(row.totalOutputTokens)}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums text-content-primary">
                          <Tooltip content={cacheInfo.tooltip} position="top">
                            <span
                              className={`cursor-help border-b border-dotted border-content-secondary/50 ${
                                cacheInfo.isPartial ? 'text-warning' : ''
                              }`}
                            >
                              {cacheInfo.display}
                            </span>
                          </Tooltip>
                        </td>
                        <td className="px-3 py-3 text-right font-bold tabular-nums text-content-primary">
                          {formatNullableInteger(row.totalTokens)}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums text-content-secondary">
                          {formatNullablePercent(share)}
                        </td>
                        <td className="px-3 py-3 text-center">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={!row.modelCode}
                            onClick={() =>
                              row.modelCode && onViewModelLogs(row.providerCode, row.modelCode)
                            }
                            leftIcon={<Eye className="h-3.5 w-3.5" />}
                          >
                            Xem nhật ký
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
};
