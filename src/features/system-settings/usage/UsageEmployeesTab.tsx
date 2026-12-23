import React, { useEffect, useMemo, useState } from 'react';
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
import { EmptyState, ErrorState, Pagination } from '@/components/common';
import { Button, Card, Select, Skeleton, Tooltip } from '@/components/ui';
import { getAiSettingsErrorMessage } from '@/services/aiSettingsService';
import { aiUsageService, type AiUsageFilterParams } from '@/services/aiUsageService';
import { formatDateTime } from '@/utils/format';
import {
  formatNullableInteger,
  formatNullableTokens,
  getCacheDisplayInfo,
  PAGE_SIZE_OPTIONS,
  TOKEN_HEADER_TOOLTIPS,
} from './usageFormatters';

export interface UsageEmployeesTabProps {
  filters: AiUsageFilterParams;
  refreshNonce: number;
  onViewEmployeeLogs: (employeeCode: string) => void;
  onDataUpdated: (timestamp: number) => void;
}

export const UsageEmployeesTab: React.FC<UsageEmployeesTabProps> = ({
  filters,
  refreshNonce,
  onViewEmployeeLogs,
  onDataUpdated,
}) => {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  useEffect(() => {
    setPage(1);
  }, [filters]);

  const employeesQuery = useQuery({
    queryKey: ['ai-usage-employees', filters, page, pageSize, refreshNonce],
    queryFn: () => aiUsageService.getEmployees({ ...filters, page, pageSize }),
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (employeesQuery.dataUpdatedAt > 0) {
      onDataUpdated(employeesQuery.dataUpdatedAt);
    }
  }, [employeesQuery.dataUpdatedAt, onDataUpdated]);

  const paged = employeesQuery.data;
  const rows = useMemo(() => paged?.items ?? [], [paged]);

  // Only render a ranking chart when the entire dataset fits on 1 page so we never rank globally from a partial page
  const canShowTopChart = Boolean(paged && paged.totalPages === 1 && rows.length > 0);
  const topChartData = useMemo(() => {
    if (!canShowTopChart) return [];
    return [...rows]
      .filter((r) => r.totalTokens !== null && r.employeeCode)
      .sort((a, b) => (b.totalTokens ?? 0) - (a.totalTokens ?? 0))
      .slice(0, 10)
      .map((r) => ({
        employeeCode: r.employeeCode ?? '—',
        totalTokens: r.totalTokens ?? 0,
      }));
  }, [canShowTopChart, rows]);

  if (employeesQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (employeesQuery.isError) {
    return (
      <ErrorState
        message={getAiSettingsErrorMessage(
          employeesQuery.error,
          'Không thể tải thống kê sử dụng AI theo nhân viên.',
        )}
        onRetry={() => void employeesQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-4">
      {topChartData.length > 0 && (
        <Card className="space-y-3 p-4 sm:p-5">
          <div>
            <h3 className="text-sm font-semibold text-content-primary sm:text-base">
              Top nhân viên sử dụng nhiều Token nhất
            </h3>
            <p className="text-xs text-content-secondary">
              Hiển thị khi toàn bộ dữ liệu trong kỳ nằm gọn trên 1 trang kết quả
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topChartData} margin={{ top: 8, right: 16, left: 4, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.12} />
                <XAxis dataKey="employeeCode" tick={{ fontSize: 11 }} />
                <YAxis
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v: number) => formatNullableInteger(v)}
                  width={72}
                />
                <RechartsTooltip
                  formatter={(value: unknown) => [
                    typeof value === 'number' ? formatNullableTokens(value) : '—',
                    'Tổng Token',
                  ]}
                />
                <Bar dataKey="totalTokens" fill="#0f546c" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      <Card className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div>
            <h3 className="text-sm font-semibold text-content-primary">
              Thống kê theo nhân viên
            </h3>
            <p className="text-xs text-content-secondary">
              Hiển thị mã và họ tên nhân viên từ dữ liệu thống kê do Backend trả về
            </p>
          </div>
          <div className="w-40">
            <Select
              aria-label="Số dòng mỗi trang"
              options={PAGE_SIZE_OPTIONS}
              value={String(pageSize)}
              onChange={(val) => {
                setPageSize(Number(val) || 20);
                setPage(1);
              }}
            />
          </div>
        </div>

        {rows.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="Chưa có dữ liệu nhân viên"
              description="Không có lượt sử dụng AI nào khớp với bộ lọc hiện tại."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1060px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-background/70 text-content-secondary">
                  <th className="px-3 py-3 text-center font-semibold">STT</th>
                  <th className="px-3 py-3 text-center font-semibold whitespace-nowrap">Mã nhân viên</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">Họ và tên</th>
                  <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">Số lượt gọi AI</th>
                  <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">Số cuộc hội thoại</th>
                  <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">
                    <span className="inline-flex items-center justify-end gap-1">
                      <span>Đầu vào</span>
                      <Tooltip content={TOKEN_HEADER_TOOLTIPS.input} position="top">
                        <button
                          type="button"
                          aria-label="Giải thích cột Đầu vào"
                          className="inline-flex text-content-secondary/70 hover:text-primary"
                        >
                          <HelpCircle className="h-3.5 w-3.5" />
                        </button>
                      </Tooltip>
                    </span>
                  </th>
                  <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">
                    <span className="inline-flex items-center justify-end gap-1">
                      <span>Đầu ra</span>
                      <Tooltip content={TOKEN_HEADER_TOOLTIPS.output} position="top">
                        <button
                          type="button"
                          aria-label="Giải thích cột Đầu ra"
                          className="inline-flex text-content-secondary/70 hover:text-primary"
                        >
                          <HelpCircle className="h-3.5 w-3.5" />
                        </button>
                      </Tooltip>
                    </span>
                  </th>
                  <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">
                    <span className="inline-flex items-center justify-end gap-1">
                      <span>Cache</span>
                      <Tooltip content={TOKEN_HEADER_TOOLTIPS.cache} position="top">
                        <button
                          type="button"
                          aria-label="Giải thích cột Cache"
                          className="inline-flex text-content-secondary/70 hover:text-primary"
                        >
                          <HelpCircle className="h-3.5 w-3.5" />
                        </button>
                      </Tooltip>
                    </span>
                  </th>
                  <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">
                    <span className="inline-flex items-center justify-end gap-1">
                      <span>Tổng Token</span>
                      <Tooltip content={TOKEN_HEADER_TOOLTIPS.total} position="top">
                        <button
                          type="button"
                          aria-label="Giải thích cột Tổng Token"
                          className="inline-flex text-content-secondary/70 hover:text-primary"
                        >
                          <HelpCircle className="h-3.5 w-3.5" />
                        </button>
                      </Tooltip>
                    </span>
                  </th>
                  <th className="px-3 py-3 text-center font-semibold whitespace-nowrap">Lần sử dụng gần nhất</th>
                  <th className="px-3 py-3 text-center font-semibold whitespace-nowrap">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((row, idx) => {
                  const stt = (page - 1) * pageSize + idx + 1;
                  const cacheInfo = getCacheDisplayInfo(
                    row.totalCacheReadTokens,
                    row.totalCacheWriteTokens,
                  );
                  return (
                    <tr
                      key={`${row.employeeCode ?? 'unknown'}-${stt}`}
                      className="transition-colors hover:bg-background/50"
                    >
                      <td className="px-3 py-3 text-center tabular-nums text-content-secondary">
                        {stt}
                      </td>
                      <td className="px-3 py-3 text-center font-semibold text-content-primary whitespace-nowrap">
                        {row.employeeCode ?? '—'}
                      </td>
                      <td className="px-3 py-3 text-content-primary whitespace-nowrap">
                        {row.employeeFullName ?? '—'}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-content-primary">
                        {formatNullableInteger(row.totalRequests)}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-content-primary">
                        {formatNullableInteger(row.conversationCount)}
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
                      <td className="px-3 py-3 text-center tabular-nums text-content-secondary whitespace-nowrap">
                        {row.lastUsedAt ? formatDateTime(row.lastUsedAt) : '—'}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={!row.employeeCode}
                          onClick={() => row.employeeCode && onViewEmployeeLogs(row.employeeCode)}
                          leftIcon={<Eye className="h-3.5 w-3.5" />}
                        >
                          Xem chi tiết
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {paged && paged.totalCount > 0 && (
          <Pagination
            page={paged.page}
            pageSize={paged.pageSize}
            total={paged.totalCount}
            onPageChange={setPage}
          />
        )}
      </Card>
    </div>
  );
};
