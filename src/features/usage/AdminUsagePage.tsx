import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, Skeleton, Tabs } from '@/components/ui';
import {
  DataTable,
  DateRangePicker,
  ErrorState,
  PageHeader,
  type DataTableColumn,
  type DateRangePreset,
} from '@/components/common';
import { governanceService } from '@/services/governanceService';
import { APP_CONFIG } from '@/lib/config';
import {
  formatCompactNumber,
  formatCurrencyVnd,
  formatNumber,
} from '@/utils/format';
import type { BreakdownMetricItem } from '@/types';

export const AdminUsagePage: React.FC = () => {
  const [dateRange, setDateRange] = useState<DateRangePreset>('this_month');
  const [activeTab, setActiveTab] = useState<'byUser' | 'byAgent' | 'byProvider' | 'byApplication'>(
    'byUser',
  );

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-usage', dateRange],
    queryFn: () => governanceService.getUsageAnalytics(dateRange),
  });

  if (isError) {
    return (
      <ErrorState
        message={error instanceof Error ? error.message : undefined}
        onRetry={() => refetch()}
      />
    );
  }

  const columns: DataTableColumn<BreakdownMetricItem>[] = [
    {
      key: 'name',
      header: 'Đối tượng thống kê',
      render: (row) => <span className="font-semibold text-content-primary">{row.name}</span>,
    },
    {
      key: 'requests',
      header: 'Tổng Requests',
      render: (row) => formatNumber(row.requests),
    },
    {
      key: 'inputTokens',
      header: 'Input Tokens',
      render: (row) => formatNumber(row.inputTokens),
    },
    {
      key: 'outputTokens',
      header: 'Output Tokens',
      render: (row) => formatNumber(row.outputTokens),
    },
    {
      key: 'totalTokens',
      header: 'Total Tokens',
      render: (row) => (
        <span className="font-medium text-content-primary">{formatNumber(row.totalTokens)}</span>
      ),
    },
    {
      key: 'cost',
      header: APP_CONFIG.useMockApi ? 'Chi phí ước tính (Mô phỏng)' : 'Chi phí API ước tính',
      render: (row) => (
        <div className="flex items-center gap-2">
          <span className="font-semibold text-primary">{formatCurrencyVnd(row.costVnd)}</span>
          <span className="text-xs text-content-secondary">({row.percentage}%)</span>
        </div>
      ),
    },
  ];

  const activeRows: BreakdownMetricItem[] = data ? data[activeTab] : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Thống kê Sử dụng & Chi phí AI"
        subtitle="Phân tích chi tiết lưu lượng Requests, Input/Output Tokens và chi phí ước tính theo người dùng, Agent, Provider và ứng dụng."
        badgeText={APP_CONFIG.useMockApi ? 'Dữ liệu mô phỏng' : 'Dữ liệu thực tế'}
        actions={<DateRangePicker value={dateRange} onChange={setDateRange} />}
      />

      {/* 5 Summary KPIs */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        {isLoading || !data ? (
          Array.from({ length: 5 }).map((_, i) => (
            <Card key={i} padding="sm">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="mt-2 h-7 w-28" />
            </Card>
          ))
        ) : (
          <>
            <Card padding="sm">
              <div className="text-xs text-content-secondary">Tổng Requests</div>
              <div className="mt-1.5 text-xl font-bold">{formatNumber(data.summary.totalRequests)}</div>
            </Card>
            <Card padding="sm">
              <div className="text-xs text-content-secondary">Input Tokens</div>
              <div className="mt-1.5 text-xl font-bold">
                {formatCompactNumber(data.summary.inputTokens)}
              </div>
            </Card>
            <Card padding="sm">
              <div className="text-xs text-content-secondary">Output Tokens</div>
              <div className="mt-1.5 text-xl font-bold">
                {formatCompactNumber(data.summary.outputTokens)}
              </div>
            </Card>
            <Card padding="sm">
              <div className="text-xs text-content-secondary">Total Tokens</div>
              <div className="mt-1.5 text-xl font-bold">
                {formatCompactNumber(data.summary.totalTokens)}
              </div>
            </Card>
            <Card padding="sm">
              <div className="text-xs text-content-secondary">Estimated Cost</div>
              <div className="mt-1.5 text-xl font-bold text-primary">
                {formatCurrencyVnd(data.summary.estimatedCostVnd)}
              </div>
              {!APP_CONFIG.useMockApi && (
                <div className="mt-1 text-[11px] text-content-secondary">
                  Chat: {formatCurrencyVnd(data.summary.chatCostVnd ?? 0)} · Index:{' '}
                  {formatCurrencyVnd(data.summary.documentIndexingCostVnd ?? 0)} · Query:{' '}
                  {formatCurrencyVnd(data.summary.queryEmbeddingCostVnd ?? 0)}
                </div>
              )}
            </Card>
          </>
        )}
      </div>

      {/* Daily Cost Chart */}
      {data && (
        <Card>
          <h3 className="mb-3 text-sm font-semibold text-content-primary">
            {APP_CONFIG.useMockApi
              ? 'Biểu đồ chi phí AI theo ngày (VNĐ - Mô phỏng)'
              : 'Biểu đồ chi phí AI theo ngày (VNĐ - Ước tính API)'}
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.dailyCost}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <RechartsTooltip
                  formatter={(v: number) => [formatCurrencyVnd(v), 'Chi phí ước tính']}
                />
                <Bar dataKey="costVnd" fill="#0E6481" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {/* Breakdown Tabs + Table */}
      <div className="space-y-4">
        <Tabs
          activeKey={activeTab}
          onChange={(k) =>
            setActiveTab(k as 'byUser' | 'byAgent' | 'byProvider' | 'byApplication')
          }
          items={[
            { key: 'byUser', label: 'Chi phí theo Người dùng' },
            { key: 'byAgent', label: 'Chi phí theo AI Agent' },
            { key: 'byProvider', label: 'Chi phí theo Provider' },
            { key: 'byApplication', label: 'Chi phí theo Ứng dụng' },
          ]}
        />

        <DataTable
          columns={columns}
          data={activeRows}
          rowKey={(r) => r.name}
          isLoading={isLoading}
        />
      </div>
    </div>
  );
};
