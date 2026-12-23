import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge, Drawer, Select } from '@/components/ui';
import {
  DataTable,
  ErrorState,
  FilterBar,
  PageHeader,
  SearchInput,
  StatusBadge,
  type DataTableColumn,
} from '@/components/common';
import { governanceService } from '@/services/governanceService';
import { APP_CONFIG } from '@/lib/config';
import { formatCurrencyVnd, formatDateTime, formatNumber } from '@/utils/format';
import type { AIRequestLogItem } from '@/types';

export const AdminAiLogsPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [selectedLog, setSelectedLog] = useState<AIRequestLogItem | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-ai-logs', search, statusFilter, page],
    queryFn: () =>
      governanceService.getAiLogs({
        search,
        status: statusFilter,
        page,
        pageSize: 8,
      }),
  });

  const columns: DataTableColumn<AIRequestLogItem>[] = [
    {
      key: 'time',
      header: 'Thời gian',
      render: (row) => (
        <span className="text-xs text-content-secondary">{formatDateTime(row.timestamp)}</span>
      ),
    },
    {
      key: 'user',
      header: 'Người dùng / Phòng ban',
      render: (row) => (
        <div>
          <div className="font-semibold text-content-primary">{row.userFullName}</div>
          <div className="text-xs text-content-secondary">{row.department}</div>
        </div>
      ),
    },
    {
      key: 'agent',
      header: 'AI Agent / Ứng dụng',
      render: (row) => (
        <div className="text-xs">
          <div className="font-medium text-content-primary">{row.agentName}</div>
          <div className="text-content-secondary">{row.applicationName}</div>
        </div>
      ),
    },
    {
      key: 'model',
      header: 'Provider / Model',
      render: (row) => (
        <div className="text-xs">
          <Badge variant="outline">{row.modelName}</Badge>
          <div className="mt-0.5 text-[11px] text-content-secondary">{row.providerName}</div>
        </div>
      ),
    },
    {
      key: 'tokens',
      header: 'Tokens / Độ trễ',
      render: (row) => (
        <div className="text-xs">
          <div>
            {formatNumber(row.inputTokens)} in / {formatNumber(row.outputTokens)} out
          </div>
          <div className="text-content-secondary">{row.latencyMs} ms</div>
        </div>
      ),
    },
    {
      key: 'cost',
      header: APP_CONFIG.useMockApi ? 'Chi phí (Mô phỏng)' : 'Chi phí API ước tính',
      render: (row) => (
        <span className="text-xs font-semibold text-primary">
          {formatCurrencyVnd(row.estimatedCostVnd)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (row) => <StatusBadge status={row.status} />,
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Nhật ký Truy vấn AI (AI Request Logs)"
        subtitle="Theo dõi chi tiết từng yêu cầu gửi tới các AI Models, lượng token tiêu thụ và độ trễ phản hồi."
        badgeText={APP_CONFIG.useMockApi ? 'Dữ liệu mô phỏng' : 'Dữ liệu thực tế'}
      />

      <FilterBar
        onReset={() => {
          setSearch('');
          setStatusFilter('all');
          setPage(1);
        }}
      >
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Tìm theo người dùng, phòng ban, Agent hoặc Model..."
          className="w-full sm:w-80"
        />
        <div className="w-full sm:w-48">
          <Select
            value={statusFilter}
            onChange={(v) => {
              setStatusFilter(v);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'Tất cả trạng thái' },
              { value: 'success', label: 'Thành công' },
              { value: 'blocked', label: 'Bị chặn phân quyền' },
              { value: 'error', label: 'Lỗi kết nối' },
            ]}
          />
        </div>
      </FilterBar>

      {isError ? (
        <ErrorState
          message={error instanceof Error ? error.message : undefined}
          onRetry={() => refetch()}
        />
      ) : (
        <DataTable
          columns={columns}
          data={data?.items ?? []}
          rowKey={(r) => r.id}
          isLoading={isLoading}
          page={data?.page}
          pageSize={data?.pageSize}
          total={data?.total}
          onPageChange={setPage}
          onRowClick={(row) => setSelectedLog(row)}
        />
      )}

      <Drawer
        open={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title="Chi tiết Truy vấn AI"
        description={selectedLog?.id}
      >
        {selectedLog && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-background/60 p-3.5">
              <div>
                <div className="text-content-secondary">Người dùng</div>
                <div className="mt-0.5 font-semibold text-content-primary">
                  {selectedLog.userFullName}
                </div>
              </div>
              <div>
                <div className="text-content-secondary">Phòng ban</div>
                <div className="mt-0.5 font-semibold">{selectedLog.department}</div>
              </div>
              <div>
                <div className="text-content-secondary">Agent xử lý</div>
                <div className="mt-0.5 font-semibold">{selectedLog.agentName}</div>
              </div>
              <div>
                <div className="text-content-secondary">Model / Provider</div>
                <div className="mt-0.5 font-semibold">
                  {selectedLog.modelName} ({selectedLog.providerName})
                </div>
              </div>
              <div>
                <div className="text-content-secondary">Input / Output Tokens</div>
                <div className="mt-0.5 font-semibold">
                  {selectedLog.inputTokens} / {selectedLog.outputTokens}
                </div>
              </div>
              <div>
                <div className="text-content-secondary">
                {APP_CONFIG.useMockApi ? 'Độ trễ / Chi phí mô phỏng' : 'Độ trễ / Chi phí API ước tính'}
              </div>
                <div className="mt-0.5 font-semibold">
                  {selectedLog.latencyMs}ms • {formatCurrencyVnd(selectedLog.estimatedCostVnd)}
                </div>
              </div>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
};
