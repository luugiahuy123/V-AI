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
import { governanceService } from '@/services/governanceService';
import { formatDateTime } from '@/utils/format';
import type { AuditLogItem } from '@/types';

export const AdminAuditLogsPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-audit-logs', search, statusFilter, page],
    queryFn: () =>
      governanceService.getAuditLogs({
        search,
        status: statusFilter,
        page,
        pageSize: 8,
      }),
  });

  const columns: DataTableColumn<AuditLogItem>[] = [
    {
      key: 'timestamp',
      header: 'Thời gian',
      render: (row) => (
        <span className="text-xs text-content-secondary">{formatDateTime(row.timestamp)}</span>
      ),
    },
    {
      key: 'actor',
      header: 'Người thực hiện',
      render: (row) => (
        <div>
          <div className="font-semibold text-content-primary">{row.actorName}</div>
          <div className="text-xs text-content-secondary">
            {row.actorUsername} • {row.actorRole}
          </div>
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Phân hệ / Hành động',
      render: (row) => (
        <div className="space-y-0.5">
          <Badge variant="outline">{row.module}</Badge>
          <div className="font-mono text-xs font-semibold text-primary">{row.action}</div>
        </div>
      ),
    },
    {
      key: 'target',
      header: 'Đối tượng tác động',
      render: (row) => <span className="text-xs font-medium">{row.targetName}</span>,
    },
    {
      key: 'details',
      header: 'Chi tiết & IP',
      render: (row) => (
        <div className="max-w-sm text-xs">
          <div className="text-content-primary">{row.details}</div>
          <div className="font-mono text-[11px] text-content-secondary">IP: {row.ipAddress}</div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Kết quả',
      render: (row) => <StatusBadge status={row.status} />,
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Nhật ký Hoạt động Quản trị (Audit Logs)"
        subtitle="Lưu vết toàn bộ thao tác đăng nhập, thay đổi cấu hình AI, phân quyền và quản lý ngân sách."
        badgeText="Chuẩn Kiểm toán Nội bộ"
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
          placeholder="Tìm theo người thực hiện, mã hành động hoặc đối tượng..."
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
              { value: 'all', label: 'Tất cả kết quả' },
              { value: 'success', label: 'Thành công' },
              { value: 'warning', label: 'Cảnh báo' },
              { value: 'denied', label: 'Bị từ chối' },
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
