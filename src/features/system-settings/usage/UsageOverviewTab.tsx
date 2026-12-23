import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  Cpu,
  Gauge,
  HelpCircle,
  MessageSquare,
  ShieldCheck,
  Users,
  Zap,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState, ErrorState } from '@/components/common';
import { Badge, Card, Skeleton, Tooltip } from '@/components/ui';
import { getAiSettingsErrorMessage } from '@/services/aiSettingsService';
import {
  aiUsageService,
  type AiUsageFilterParams,
  type AiUsageGranularity,
} from '@/services/aiUsageService';
import { cn } from '@/utils/cn';
import {
  formatNullableDurationMs,
  formatNullableInteger,
  formatNullablePercent,
  formatNullableTokens,
  formatTimelineTick,
  isHourlyGranularityAllowed,
} from './usageFormatters';

export interface UsageOverviewTabProps {
  filters: AiUsageFilterParams;
  refreshNonce: number;
  onDataUpdated: (timestamp: number) => void;
}

const GRANULARITY_OPTIONS: Array<{ value: AiUsageGranularity; label: string }> = [
  { value: 'hour', label: 'Theo giờ' },
  { value: 'day', label: 'Theo ngày' },
  { value: 'month', label: 'Theo tháng' },
];

const STATUS_COLORS = {
  Succeeded: '#10b981',
  Failed: '#ef4444',
  Cancelled: '#f59e0b',
};

interface KpiCardProps {
  label: string;
  value: string;
  tooltip: string;
  icon: React.ReactNode;
}

const KpiCard: React.FC<KpiCardProps> = ({ label, value, tooltip, icon }) => (
  <Card className="flex flex-col justify-between gap-2 p-4">
    <div className="flex items-start justify-between gap-2">
      <div className="flex items-center gap-1.5 text-xs font-medium text-content-secondary">
        <span className="whitespace-normal break-words">{label}</span>
        <Tooltip content={tooltip} position="top">
          <button
            type="button"
            aria-label={`Giải thích: ${label}`}
            className="inline-flex text-content-secondary/70 transition hover:text-primary"
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </button>
        </Tooltip>
      </div>
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary">
        {icon}
      </div>
    </div>
    <p className="text-lg font-bold tracking-tight text-content-primary tabular-nums sm:text-xl whitespace-normal break-words">
      {value}
    </p>
  </Card>
);

export const UsageOverviewTab: React.FC<UsageOverviewTabProps> = ({
  filters,
  refreshNonce,
  onDataUpdated,
}) => {
  const hourlyAllowed = isHourlyGranularityAllowed(filters.fromDate, filters.toDate);
  const [granularity, setGranularity] = useState<AiUsageGranularity>('day');

  useEffect(() => {
    if (!hourlyAllowed && granularity === 'hour') {
      setGranularity('day');
    }
  }, [hourlyAllowed, granularity]);

  const overviewQuery = useQuery({
    queryKey: ['ai-usage-overview', filters, refreshNonce],
    queryFn: () => aiUsageService.getOverview(filters),
    refetchOnWindowFocus: false,
  });

  const timelineQuery = useQuery({
    queryKey: ['ai-usage-timeline', filters, granularity, refreshNonce],
    queryFn: () => aiUsageService.getTimeline({ ...filters, granularity }),
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    const latest = Math.max(
      overviewQuery.dataUpdatedAt || 0,
      timelineQuery.dataUpdatedAt || 0,
    );
    if (latest > 0) onDataUpdated(latest);
  }, [overviewQuery.dataUpdatedAt, timelineQuery.dataUpdatedAt, onDataUpdated]);

  const overview = overviewQuery.data;

  const chartBuckets = useMemo(() => {
    const raw = timelineQuery.data?.buckets ?? [];
    return raw.map((b) => ({
      tick: formatTimelineTick(b.label, b.bucketStart, timelineQuery.data?.granularity ?? granularity),
      inputTokens: b.inputTokens,
      outputTokens: b.outputTokens,
      totalTokens: b.totalTokens,
      requestCount: b.requestCount,
    }));
  }, [timelineQuery.data, granularity]);

  const hasTotalTokensInTimeline = useMemo(
    () => chartBuckets.some((b) => b.totalTokens !== null),
    [chartBuckets],
  );

  const statusChartData = useMemo(() => {
    if (!overview) return [];
    const total = overview.totalRequests;
    const rows = [
      { key: 'Succeeded', name: 'Thành công', value: overview.succeededRequests, color: STATUS_COLORS.Succeeded },
      { key: 'Failed', name: 'Thất bại', value: overview.failedRequests, color: STATUS_COLORS.Failed },
      { key: 'Cancelled', name: 'Đã hủy', value: overview.cancelledRequests, color: STATUS_COLORS.Cancelled },
    ];
    return rows.map((row) => ({
      ...row,
      numericValue: row.value ?? 0,
      percent:
        row.value !== null && total !== null && total > 0 ? (row.value / total) * 100 : null,
    }));
  }, [overview]);

  const successRatePercent = useMemo(() => {
    if (!overview) return null;
    if (
      overview.succeededRequests === null ||
      overview.totalRequests === null ||
      overview.totalRequests === 0
    ) {
      return null;
    }
    return (overview.succeededRequests / overview.totalRequests) * 100;
  }, [overview]);

  const hasIncompleteUsageWarning =
    (overview?.unavailableUsageCount !== null &&
      overview?.unavailableUsageCount !== undefined &&
      overview.unavailableUsageCount > 0) ||
    (overview?.partialUsageCount !== null &&
      overview?.partialUsageCount !== undefined &&
      overview.partialUsageCount > 0);

  if (overviewQuery.isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-80 w-full rounded-xl" />
      </div>
    );
  }

  if (overviewQuery.isError) {
    return (
      <ErrorState
        message={getAiSettingsErrorMessage(
          overviewQuery.error,
          'Không thể tải tổng quan thống kê sử dụng AI.',
        )}
        onRetry={() => {
          void overviewQuery.refetch();
          void timelineQuery.refetch();
        }}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <KpiCard
          label="Tổng Token đã ghi nhận"
          value={formatNullableTokens(overview?.totalTokens)}
          tooltip="Tổng số Token do Backend ghi nhận từ nhà cung cấp AI (không bao gồm Cache Token)."
          icon={<Cpu className="h-4 w-4" />}
        />
        <KpiCard
          label="Token đầu vào"
          value={formatNullableTokens(overview?.totalInputTokens)}
          tooltip="Số lượng Token của câu hỏi, chỉ dẫn hệ thống và ngữ cảnh gửi tới mô hình AI."
          icon={<ArrowUpRight className="h-4 w-4" />}
        />
        <KpiCard
          label="Token đầu ra"
          value={formatNullableTokens(overview?.totalOutputTokens)}
          tooltip="Số lượng Token do mô hình AI sinh ra trong câu trả lời."
          icon={<ArrowDownLeft className="h-4 w-4" />}
        />
        <KpiCard
          label="Tổng lượt gọi AI"
          value={formatNullableInteger(overview?.totalRequests)}
          tooltip="Tổng số yêu cầu gọi tới hệ thống AI trong khoảng thời gian đã chọn."
          icon={<Activity className="h-4 w-4" />}
        />
        <KpiCard
          label="Số nhân viên sử dụng"
          value={formatNullableInteger(overview?.uniqueEmployees)}
          tooltip="Số lượng mã nhân viên duy nhất có phát sinh lượt sử dụng AI."
          icon={<Users className="h-4 w-4" />}
        />
        <KpiCard
          label="Số cuộc hội thoại"
          value={formatNullableInteger(overview?.uniqueConversations)}
          tooltip="Số lượng cuộc hội thoại duy nhất có phát sinh lượt gọi AI."
          icon={<MessageSquare className="h-4 w-4" />}
        />
      </div>

      {/* Token Usage Timeline */}
      <Card className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-content-primary sm:text-base">
              Biểu đồ mức tiêu thụ Token
            </h3>
            <p className="text-xs text-content-secondary">
              Múi giờ hiển thị: {timelineQuery.data?.timeZone || 'Asia/Ho_Chi_Minh (UTC+7)'}
            </p>
          </div>

          <div className="inline-flex items-center gap-1 rounded-md border border-border bg-background p-1">
            {GRANULARITY_OPTIONS.map((opt) => {
              const disabled = opt.value === 'hour' && !hourlyAllowed;
              const isActive = granularity === opt.value;
              const btn = (
                <button
                  key={opt.value}
                  type="button"
                  disabled={disabled}
                  onClick={() => setGranularity(opt.value)}
                  className={cn(
                    'rounded-sm px-2.5 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45',
                    isActive
                      ? 'bg-primary text-white'
                      : 'text-content-secondary hover:bg-surface hover:text-content-primary',
                  )}
                >
                  {opt.label}
                </button>
              );

              return disabled ? (
                <Tooltip
                  key={opt.value}
                  content="Xem theo giờ chỉ áp dụng cho khoảng thời gian tối đa 7 ngày."
                  position="top"
                >
                  <span>{btn}</span>
                </Tooltip>
              ) : (
                btn
              );
            })}
          </div>
        </div>

        {timelineQuery.isLoading ? (
          <Skeleton className="h-72 w-full rounded-lg" />
        ) : timelineQuery.isError ? (
          <ErrorState
            message={getAiSettingsErrorMessage(
              timelineQuery.error,
              'Không thể tải biểu đồ tiêu thụ Token.',
            )}
            onRetry={() => void timelineQuery.refetch()}
          />
        ) : chartBuckets.length === 0 ? (
          <EmptyState
            title="Chưa có dữ liệu biểu đồ"
            description="Không ghi nhận lưu lượng Token trong khoảng thời gian và bộ lọc hiện tại."
          />
        ) : (
          <div className="h-72 w-full sm:h-80">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartBuckets} margin={{ top: 8, right: 16, left: 4, bottom: 4 }}>
                <defs>
                  <linearGradient id="vaiUsageInputGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0f546c" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#0f546c" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="vaiUsageOutputGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.26} />
                    <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.12} />
                <XAxis dataKey="tick" tick={{ fontSize: 11 }} />
                <YAxis
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v: number) => formatNullableInteger(v)}
                  width={72}
                />
                <RechartsTooltip
                  contentStyle={{
                    borderRadius: '0.5rem',
                    borderColor: 'rgba(148,163,184,0.35)',
                    fontSize: '12px',
                  }}
                  formatter={(value: unknown, name: string) => [
                    typeof value === 'number' ? formatNullableTokens(value) : '—',
                    name,
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="inputTokens"
                  name="Token đầu vào"
                  stroke="#0f546c"
                  strokeWidth={2}
                  fill="url(#vaiUsageInputGrad)"
                  connectNulls={false}
                />
                <Area
                  type="monotone"
                  dataKey="outputTokens"
                  name="Token đầu ra"
                  stroke="#0ea5e9"
                  strokeWidth={2}
                  fill="url(#vaiUsageOutputGrad)"
                  connectNulls={false}
                />
                {hasTotalTokensInTimeline && (
                  <Area
                    type="monotone"
                    dataKey="totalTokens"
                    name="Tổng Token"
                    stroke="#10b981"
                    strokeWidth={2}
                    fill="none"
                    connectNulls={false}
                  />
                )}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      {/* Bottom 2-column grid: Status breakdown + Performance & Completeness */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* Request status breakdown */}
        <Card className="space-y-4 p-4 sm:p-5">
          <div>
            <h3 className="text-sm font-semibold text-content-primary sm:text-base">
              Trạng thái yêu cầu
            </h3>
            <p className="text-xs text-content-secondary">
              Phân bổ lượt gọi AI theo kết quả xử lý
            </p>
          </div>

          {!overview || overview.totalRequests === null || overview.totalRequests === 0 ? (
            <EmptyState
              title="Chưa có dữ liệu trạng thái"
              description="Chưa có lượt gọi AI nào trong khoảng thời gian đã chọn."
            />
          ) : (
            <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusChartData}
                      dataKey="numericValue"
                      nameKey="name"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={2}
                    >
                      {statusChartData.map((entry) => (
                        <Cell key={entry.key} fill={entry.color} />
                      ))}
                    </Pie>
                    <RechartsTooltip
                      formatter={(value: unknown, name: string) => [
                        typeof value === 'number' ? formatNullableInteger(value) : '—',
                        name,
                      ]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-2.5">
                {statusChartData.map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background/60 px-3 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="font-medium text-content-primary">{item.name}</span>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className="font-semibold text-content-primary">
                        {formatNullableInteger(item.value)}
                      </p>
                      <p className="text-[11px] text-content-secondary">
                        {formatNullablePercent(item.percent)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>

        {/* System performance & Usage completeness */}
        <div className="flex flex-col gap-4">
          <Card className="space-y-3 p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <Gauge className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold text-content-primary sm:text-base">
                Hiệu suất hệ thống
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-border bg-background/60 p-3">
                <p className="flex items-center gap-1 text-[11px] text-content-secondary">
                  <Clock className="h-3 w-3 shrink-0" />
                  <span>Phản hồi trung bình</span>
                </p>
                <p className="mt-1.5 text-sm font-bold text-content-primary tabular-nums">
                  {formatNullableDurationMs(overview?.averageDurationMs)}
                </p>
              </div>

              <div className="rounded-lg border border-border bg-background/60 p-3">
                <p className="flex items-center gap-1 text-[11px] text-content-secondary">
                  <Zap className="h-3 w-3 shrink-0" />
                  <span>Nội dung đầu tiên</span>
                </p>
                <p className="mt-1.5 text-sm font-bold text-content-primary tabular-nums">
                  {formatNullableDurationMs(overview?.averageFirstTokenLatencyMs)}
                </p>
              </div>

              <div className="rounded-lg border border-border bg-background/60 p-3">
                <p className="flex items-center gap-1 text-[11px] text-content-secondary">
                  <ShieldCheck className="h-3 w-3 shrink-0" />
                  <span>Tỷ lệ thành công</span>
                </p>
                <p className="mt-1.5 text-sm font-bold text-content-primary tabular-nums">
                  {formatNullablePercent(successRatePercent)}
                </p>
              </div>
            </div>
          </Card>

          <Card className="space-y-3 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-content-primary sm:text-base">
                Mức độ đầy đủ dữ liệu Token
              </h3>
              <Badge variant={hasIncompleteUsageWarning ? 'warning' : 'success'}>
                {formatNullablePercent(overview?.fullUsageRatePercent)} đầy đủ
              </Badge>
            </div>

            {hasIncompleteUsageWarning && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-300/70 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span className="whitespace-normal break-words">
                  Một số lượt gọi AI không nhận được đầy đủ thông tin Usage từ nhà cung cấp, do đó số liệu Token thống kê có thể thấp hơn thực tế.
                </span>
              </div>
            )}

            <dl className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-3">
              <div className="rounded-lg border border-border bg-background/60 p-2.5">
                <dt className="text-content-secondary">Thiếu một phần</dt>
                <dd className="mt-1 font-semibold text-content-primary tabular-nums">
                  {formatNullableInteger(overview?.partialUsageCount)}
                </dd>
              </div>
              <div className="rounded-lg border border-border bg-background/60 p-2.5">
                <dt className="text-content-secondary">Không có dữ liệu</dt>
                <dd className="mt-1 font-semibold text-content-primary tabular-nums">
                  {formatNullableInteger(overview?.unavailableUsageCount)}
                </dd>
              </div>
              <div className="rounded-lg border border-border bg-background/60 p-2.5">
                <dt className="text-content-secondary">Cache Read Token</dt>
                <dd className="mt-1 font-semibold text-content-primary tabular-nums">
                  {formatNullableInteger(overview?.totalCacheReadTokens)}
                </dd>
              </div>
              <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:col-span-2">
                <dt className="text-content-secondary">Cache Write Token</dt>
                <dd className="mt-1 font-semibold text-content-primary tabular-nums">
                  {formatNullableInteger(overview?.totalCacheWriteTokens)}
                </dd>
              </div>
            </dl>
          </Card>
        </div>
      </div>
    </div>
  );
};
