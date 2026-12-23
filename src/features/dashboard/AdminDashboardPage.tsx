import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AppWindow,
  Bot,
  Coins,
  Cpu,
  MessageSquare,
  PiggyBank,
  UserCheck,
  Users,
  Zap,
} from 'lucide-react';
import { Card, Skeleton } from '@/components/ui';
import {
  DateRangePicker,
  ErrorState,
  PageHeader,
  StatusBadge,
  type DateRangePreset,
} from '@/components/common';
import { governanceService } from '@/services/governanceService';
import { APP_CONFIG } from '@/lib/config';
import {
  formatCompactNumber,
  formatCurrencyVnd,
  formatDateTime,
  formatNumber,
} from '@/utils/format';

const CHART_COLORS = ['#0E6481', '#1488AD', '#2563EB', '#16A34A', '#D97706', '#64748B'];

export const AdminDashboardPage: React.FC = () => {
  const [dateRange, setDateRange] = useState<DateRangePreset>('this_month');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-dashboard', dateRange],
    queryFn: () => governanceService.getDashboardOverview(dateRange),
  });

  if (isError) {
    return (
      <ErrorState
        message={error instanceof Error ? error.message : undefined}
        onRetry={() => refetch()}
      />
    );
  }

  const kpis = data?.kpis;

  const kpiCards = [
    {
      label: 'Tổng người dùng',
      value: kpis ? formatNumber(kpis.totalUsers) : '—',
      sub: 'Tài khoản nội bộ Vinh Gia',
      icon: Users,
    },
    {
      label: 'Người dùng hoạt động',
      value: kpis ? formatNumber(kpis.activeUsers) : '—',
      sub: 'Có tương tác trong kỳ',
      icon: UserCheck,
    },
    {
      label: 'Tổng cuộc trò chuyện',
      value: kpis ? formatNumber(kpis.totalConversations) : '—',
      sub: 'Phiên hội thoại lưu trữ',
      icon: MessageSquare,
    },
    {
      label: 'Tổng AI Requests',
      value: kpis ? formatNumber(kpis.totalAiRequests) : '—',
      sub: 'Yêu cầu xử lý qua V-AI',
      icon: Zap,
    },
    {
      label: 'Tổng Input Tokens',
      value: kpis ? formatCompactNumber(kpis.totalInputTokens) : '—',
      sub: `${kpis ? formatNumber(kpis.totalInputTokens) : 0} tokens`,
      icon: Cpu,
    },
    {
      label: 'Tổng Output Tokens',
      value: kpis ? formatCompactNumber(kpis.totalOutputTokens) : '—',
      sub: `${kpis ? formatNumber(kpis.totalOutputTokens) : 0} tokens`,
      icon: Activity,
    },
    {
      label: 'Chi phí AI tháng này',
      value: kpis ? formatCurrencyVnd(kpis.monthlyCostVnd) : '—',
      sub: APP_CONFIG.useMockApi ? 'Định mức mô phỏng nội bộ' : 'Chi phí API ước tính',
      icon: Coins,
    },
    {
      label: 'Ngân sách còn lại',
      value: kpis ? formatCurrencyVnd(kpis.remainingBudgetVnd) : '—',
      sub: 'Trên hạn mức 500.000 ₫/tháng',
      icon: PiggyBank,
    },
    {
      label: 'Số AI Agents',
      value: kpis ? String(kpis.totalAgents) : '—',
      sub: 'Trợ lý chuyên môn hóa',
      icon: Bot,
    },
    {
      label: 'Số ứng dụng kết nối',
      value: kpis ? String(kpis.connectedAppsCount) : '—',
      sub: 'Hệ thống phần mềm Vinh Gia',
      icon: AppWindow,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard Quản trị Enterprise AI"
        subtitle="Giám sát tập trung lưu lượng sử dụng, ngân sách, trạng thái AI Providers và ứng dụng kết nối."
        badgeText={APP_CONFIG.useMockApi ? 'Dữ liệu mô phỏng (Phase 01)' : 'Dữ liệu thực tế'}
        actions={<DateRangePicker value={dateRange} onChange={setDateRange} />}
      />

      {/* 10 KPI Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        {isLoading
          ? Array.from({ length: 10 }).map((_, idx) => (
              <Card key={idx} padding="sm" className="space-y-2">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-7 w-24" />
                <Skeleton className="h-3 w-36" />
              </Card>
            ))
          : kpiCards.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.label} padding="sm" className="flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-content-secondary">{item.label}</span>
                    <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary-light text-primary">
                      <Icon className="h-4 w-4" />
                    </div>
                  </div>
                  <div className="mt-2 text-xl font-bold text-content-primary">{item.value}</div>
                  <div className="mt-1 text-[11px] text-content-secondary">{item.sub}</div>
                </Card>
              );
            })}
      </div>

      {/* 6 Charts Grid */}
      {data && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* 1. AI Requests theo ngày */}
          <Card>
            <h3 className="mb-3 text-sm font-semibold text-content-primary">
              {APP_CONFIG.useMockApi ? 'AI Requests theo ngày (Mô phỏng)' : 'AI Requests theo ngày'}
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.dailyMetrics}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <RechartsTooltip />
                  <Area
                    type="monotone"
                    dataKey="requests"
                    name="Requests"
                    stroke="#0E6481"
                    fill="#E8F4F8"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* 2. Chi phí AI theo ngày */}
          <Card>
            <h3 className="mb-3 text-sm font-semibold text-content-primary">
              {APP_CONFIG.useMockApi
                ? 'Chi phí AI theo ngày (VNĐ - Mô phỏng)'
                : 'Chi phí AI theo ngày (VNĐ - Ước tính API)'}
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.dailyMetrics}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <RechartsTooltip
                    formatter={(val: number) => [formatCurrencyVnd(val), 'Chi phí']}
                  />
                  <Line
                    type="monotone"
                    dataKey="costVnd"
                    name="Chi phí (VNĐ)"
                    stroke="#0E6481"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* 3. Token Usage theo Provider */}
          <Card>
            <h3 className="mb-3 text-sm font-semibold text-content-primary">
              Token Usage theo Provider
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.tokenByProvider}
                    dataKey="totalTokens"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={84}
                    paddingAngle={3}
                  >
                    {data.tokenByProvider.map((entry, idx) => (
                      <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <RechartsTooltip
                    formatter={(val: number) => [`${formatNumber(val)} tokens`, 'Tổng Tokens']}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* 4. Chi phí theo ứng dụng */}
          <Card>
            <h3 className="mb-3 text-sm font-semibold text-content-primary">
              Chi phí theo ứng dụng kết nối (VNĐ)
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.costByApplication}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <RechartsTooltip
                    formatter={(val: number) => [formatCurrencyVnd(val), 'Chi phí']}
                  />
                  <Bar dataKey="costVnd" name="Chi phí (VNĐ)" fill="#0E6481" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* 5. Top AI Agents */}
          <Card>
            <h3 className="mb-3 text-sm font-semibold text-content-primary">
              Top AI Agents sử dụng nhiều nhất
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.topAgents} layout="vertical" margin={{ left: 24 }}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis dataKey="name" type="category" width={120} tick={{ fontSize: 11 }} />
                  <RechartsTooltip />
                  <Bar dataKey="requests" name="Số Requests" fill="#1488AD" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* 6. Top phòng ban sử dụng AI */}
          <Card>
            <h3 className="mb-3 text-sm font-semibold text-content-primary">
              Top phòng ban sử dụng AI
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.topDepartments} layout="vertical" margin={{ left: 28 }}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis dataKey="name" type="category" width={135} tick={{ fontSize: 11 }} />
                  <RechartsTooltip />
                  <Bar dataKey="requests" name="Số Requests" fill="#16A34A" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      {/* 4 Tables */}
      {data && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {/* Table 1: AI Activity gần đây */}
          <Card padding="none">
            <div className="border-b border-border px-4 py-3.5">
              <h3 className="text-sm font-semibold text-content-primary">AI Activity gần đây</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-background/70 text-content-secondary">
                  <tr>
                    <th className="px-4 py-2.5">Người dùng</th>
                    <th className="px-4 py-2.5">Agent / Model</th>
                    <th className="px-4 py-2.5">Tokens</th>
                    <th className="px-4 py-2.5">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.recentActivities.map((act) => (
                    <tr key={act.id}>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-content-primary">{act.userFullName}</div>
                        <div className="text-[11px] text-content-secondary">{act.department}</div>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-content-primary">{act.agentName}</div>
                        <div className="text-[11px] text-content-secondary">{act.modelName}</div>
                      </td>
                      <td className="px-4 py-2.5">
                        {formatNumber(act.inputTokens + act.outputTokens)}
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={act.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Table 2: Các cảnh báo hệ thống */}
          <Card padding="none">
            <div className="border-b border-border px-4 py-3.5">
              <h3 className="text-sm font-semibold text-content-primary">Các cảnh báo hệ thống</h3>
            </div>
            <div className="divide-y divide-border">
              {data.systemAlerts.map((alt) => (
                <div key={alt.id} className="flex items-start justify-between gap-3 px-4 py-3">
                  <div className="space-y-0.5">
                    <div className="text-xs font-medium text-content-primary">{alt.title}</div>
                    <div className="text-[11px] text-content-secondary">
                      {alt.source} • {formatDateTime(alt.createdAt)}
                    </div>
                  </div>
                  <StatusBadge status={alt.severity} />
                </div>
              ))}
            </div>
          </Card>

          {/* Table 3: Trạng thái AI Providers */}
          <Card padding="none">
            <div className="border-b border-border px-4 py-3.5">
              <h3 className="text-sm font-semibold text-content-primary">
                Trạng thái AI Providers
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-background/70 text-content-secondary">
                  <tr>
                    <th className="px-4 py-2.5">Provider</th>
                    <th className="px-4 py-2.5">Model mặc định</th>
                    <th className="px-4 py-2.5">API Key</th>
                    <th className="px-4 py-2.5">Kết nối</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.providerStatuses.map((prv) => (
                    <tr key={prv.id}>
                      <td className="px-4 py-2.5 font-medium text-content-primary">
                        {prv.providerName}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-content-secondary">
                        {prv.defaultModel}
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={prv.apiKeyStatus} />
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={prv.connectionStatus} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Table 4: Trạng thái ứng dụng kết nối */}
          <Card padding="none">
            <div className="border-b border-border px-4 py-3.5">
              <h3 className="text-sm font-semibold text-content-primary">
                Trạng thái ứng dụng kết nối
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-background/70 text-content-secondary">
                  <tr>
                    <th className="px-4 py-2.5">Phần mềm</th>
                    <th className="px-4 py-2.5">Xác thực</th>
                    <th className="px-4 py-2.5">Kết nối gần nhất</th>
                    <th className="px-4 py-2.5">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.applicationStatuses.map((app) => (
                    <tr key={app.id}>
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-content-primary">
                          {app.applicationName}
                        </div>
                        <div className="text-[11px] text-content-secondary">{app.department}</div>
                      </td>
                      <td className="px-4 py-2.5">{app.authenticationType}</td>
                      <td className="px-4 py-2.5 text-content-secondary">
                        {formatDateTime(app.lastConnectedAt)}
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={app.connectionStatus} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
