import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge, Select } from '@/components/ui';
import {
  DataTable,
  ErrorState,
  FilterBar,
  PageHeader,
  SearchInput,
  StatusBadge,
  type DataTableColumn,
} from '@/components/common';
import { integrationService } from '@/services/integrationService';
import { formatDateTime } from '@/utils/format';
import type { IntegrationLogItem } from '@/types';

export const AdminIntegrationLogsPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [appFilter, setAppFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-integration-logs', search, appFilter, statusFilter, page],
    queryFn: () =>
      integrationService.getIntegrationLogs({
        search,
        applicationCode: appFilter,
        status: statusFilter,
        page,
        pageSize: 8,
      }),
  });

  const columns: DataTableColumn<IntegrationLogItem>[] = [
    {
      key: 'time',
      header: 'Thời gian',
      render: (row) => (
        <span className="text-xs text-content-secondary">{formatDateTime(row.timestamp)}</span>
      ),
    },
    {
      key: 'app',
      header: 'Ứng dụng / Tool',
      render: (row) => (
        <div>
          <div className="font-semibold text-content-primary">{row.applicationName}</div>
          <div className="font-mono text-xs text-primary">{row.toolCode}</div>
        </div>
      ),
    },
    {
      key: 'http',
      header: 'HTTP / Latency',
      render: (row) => (
        <div className="text-xs">
          <Badge variant="outline">
            {row.httpMethod} • {row.statusCode}
          </Badge>
          <span className="ml-2 text-content-secondary">{row.durationMs} ms</span>
        </div>
      ),
    },
    {
      key: 'actor',
      header: 'Người kích hoạt',
      render: (row) => <span className="text-xs font-medium">{row.actor}</span>,
    },
    {
      key: 'message',
      header: 'Chi tiết nhật ký',
      render: (row) => (
        <span className="line-clamp-2 max-w-md text-xs text-content-secondary">
          {row.message}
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
        title="Nhật ký Tích hợp Hệ thống"
        subtitle="Theo dõi lịch sử tương tác mô phỏng giữa V-AI và các phần mềm nội bộ Vinh Gia."
        badgeText="Dữ liệu mô phỏng"
      />

      <FilterBar
        onReset={() => {
          setSearch('');
          setAppFilter('all');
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
          placeholder="Tìm theo mã Tool hoặc nội dung nhật ký..."
          className="w-full sm:w-80"
        />
        <div className="w-full sm:w-48">
          <Select
            value={appFilter}
            onChange={(v) => {
              setAppFilter(v);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'Tất cả ứng dụng' },
              { value: 'V_HRM', label: 'V-HRM' },
              { value: 'V_PRODUCTION', label: 'V-Production' },
              { value: 'V_SALES', label: 'V-Sales' },
              { value: 'V_ESIGN', label: 'V-eSign' },
              { value: 'WORKFLOW_VG', label: 'WorkflowVG' },
              { value: 'V_IT', label: 'V-IT' },
            ]}
          />
        </div>
        <div className="w-full sm:w-44">
          <Select
            value={statusFilter}
            onChange={(v) => {
              setStatusFilter(v);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'Tất cả trạng thái' },
              { value: 'success', label: 'Thành công' },
              { value: 'warning', label: 'Cảnh báo' },
              { value: 'error', label: 'Lỗi' },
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
        />
      )}
    </div>
  );
};
