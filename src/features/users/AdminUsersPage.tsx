import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  DropdownMenu,
  Input,
  Modal,
  MultiSelect,
  Select,
  Switch,
} from '@/components/ui';
import {
  ConfirmDialog,
  DataTable,
  ErrorState,
  FilterBar,
  PageHeader,
  SearchInput,
  StatusBadge,
  type DataTableColumn,
} from '@/components/common';
import { governanceService } from '@/services/governanceService';
import { aiManagementService } from '@/services/aiManagementService';
import { knowledgeService } from '@/services/knowledgeService';
import { toast } from '@/stores/toastStore';
import { formatDateTime } from '@/utils/format';
import type { UserItem, UserStatus } from '@/types';

export const AdminUsersPage: React.FC = () => {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<UserItem | null>(null);
  const [deleting, setDeleting] = useState<UserItem | null>(null);

  const [form, setForm] = useState({
    username: '',
    fullName: '',
    email: '',
    department: 'Phòng Hành chính Nhân sự',
    position: 'Chuyên viên',
    roleId: 'role-employee',
    allowedAgentIds: [] as string[],
    allowedKnowledgeBaseIds: [] as string[],
    canAccessAdminPortal: false,
    mfaEnabled: true,
    status: 'active' as UserStatus,
  });

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-users', search, roleFilter, statusFilter, page],
    queryFn: () =>
      governanceService.getUsers({
        search,
        category: roleFilter,
        status: statusFilter,
        page,
        pageSize: 8,
      }),
  });

  const { data: roles = [] } = useQuery({
    queryKey: ['roles-list'],
    queryFn: () => governanceService.getRoles(),
  });

  const { data: agentsRes } = useQuery({
    queryKey: ['agents-for-users'],
    queryFn: () => aiManagementService.getAgents({ pageSize: 20 }),
  });

  const { data: kbRes } = useQuery({
    queryKey: ['kbs-for-users'],
    queryFn: () => knowledgeService.getKnowledgeBases({ pageSize: 20 }),
  });

  const openModal = (u: UserItem | null) => {
    setEditing(u);
    if (u) {
      setForm({
        username: u.username,
        fullName: u.fullName,
        email: u.email,
        department: u.department,
        position: u.position,
        roleId: u.roleId,
        allowedAgentIds: u.allowedAgentIds,
        allowedKnowledgeBaseIds: u.allowedKnowledgeBaseIds,
        canAccessAdminPortal: u.canAccessAdminPortal,
        mfaEnabled: u.mfaEnabled,
        status: u.status,
      });
    } else {
      setForm({
        username: '',
        fullName: '',
        email: '',
        department: 'Phòng Hành chính Nhân sự',
        position: 'Chuyên viên',
        roleId: 'role-employee',
        allowedAgentIds: ['ag-general', 'ag-hrm'],
        allowedKnowledgeBaseIds: ['kb-hrm', 'kb-policy'],
        canAccessAdminPortal: false,
        mfaEnabled: true,
        status: 'active',
      });
    }
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: () => governanceService.saveUser({ id: editing?.id, ...form }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      toast.success(
        editing ? 'Đã cập nhật thông tin người dùng' : 'Đã thêm người dùng mới',
      );
      setModalOpen(false);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => governanceService.deleteUser(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      toast.success('Đã xóa tài khoản người dùng');
      setDeleting(null);
    },
    onError: (err) => {
      toast.error('Không thể xóa', err instanceof Error ? err.message : undefined);
      setDeleting(null);
    },
  });

  const columns: DataTableColumn<UserItem>[] = [
    {
      key: 'user',
      header: 'Người dùng',
      render: (row) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={row.fullName} size="sm" />
          <div>
            <div className="font-semibold text-content-primary">{row.fullName}</div>
            <div className="text-xs text-content-secondary">
              {row.username} • {row.email}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'dept',
      header: 'Phòng ban / Chức danh',
      render: (row) => (
        <div className="text-xs">
          <div className="font-medium text-content-primary">{row.department}</div>
          <div className="text-content-secondary">{row.position}</div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Vai trò & Cổng truy cập',
      render: (row) => (
        <div className="space-y-1">
          <Badge variant="primary">{row.roleName}</Badge>
          {row.canAccessAdminPortal && (
            <div>
              <Badge variant="outline">Admin Portal</Badge>
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'scope',
      header: 'Quyền AI & Tri thức',
      render: (row) => (
        <div className="text-xs text-content-secondary">
          {row.allowedAgentIds.length} Agents • {row.allowedKnowledgeBaseIds.length} KBs
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'lastLogin',
      header: 'Đăng nhập gần nhất',
      render: (row) => (
        <span className="text-xs text-content-secondary">
          {row.lastLoginAt === '—' ? '—' : formatDateTime(row.lastLoginAt)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Thao tác',
      className: 'text-right',
      render: (row) => (
        <div className="flex justify-end">
          <DropdownMenu
            items={[
              {
                key: 'edit',
                label: 'Chỉnh sửa & Phân quyền',
                icon: <Pencil className="h-4 w-4" />,
                onClick: () => openModal(row),
              },
              {
                key: 'delete',
                label: 'Xóa tài khoản',
                icon: <Trash2 className="h-4 w-4" />,
                danger: true,
                disabled: row.username === 'admin',
                onClick: () => setDeleting(row),
              },
            ]}
            trigger={
              <Button variant="ghost" size="icon">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            }
          />
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Quản lý Người dùng"
        subtitle="Quản lý tài khoản nhân sự, gán vai trò, phạm vi sử dụng AI Agent, Kho tri thức và quyền vào Admin Portal."
        actions={
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => openModal(null)}>
            Thêm người dùng
          </Button>
        }
      />

      <FilterBar
        onReset={() => {
          setSearch('');
          setRoleFilter('all');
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
          placeholder="Tìm theo họ tên, tài khoản, email hoặc phòng ban..."
          className="w-full sm:w-80"
        />
        <div className="w-full sm:w-52">
          <Select
            value={roleFilter}
            onChange={(v) => {
              setRoleFilter(v);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'Tất cả vai trò' },
              ...roles.map((r) => ({ value: r.code, label: r.name })),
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
              { value: 'active', label: 'Hoạt động' },
              { value: 'inactive', label: 'Tạm ngưng' },
              { value: 'locked', label: 'Đã khóa' },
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Cập nhật: ${editing.fullName}` : 'Thêm mới Người dùng'}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Hủy
            </Button>
            <Button
              onClick={() => saveMutation.mutate()}
              disabled={!form.fullName.trim() || !form.username.trim()}
              isLoading={saveMutation.isPending}
            >
              Lưu người dùng
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Họ và tên"
            required
            value={form.fullName}
            onChange={(e) => setForm((s) => ({ ...s, fullName: e.target.value }))}
          />
          <Input
            label="Tên đăng nhập"
            required
            disabled={Boolean(editing)}
            value={form.username}
            onChange={(e) => setForm((s) => ({ ...s, username: e.target.value }))}
          />
          <Input
            label="Email nội bộ"
            type="email"
            value={form.email}
            onChange={(e) => setForm((s) => ({ ...s, email: e.target.value }))}
          />
          <Input
            label="Phòng ban"
            value={form.department}
            onChange={(e) => setForm((s) => ({ ...s, department: e.target.value }))}
          />
          <Input
            label="Chức danh"
            value={form.position}
            onChange={(e) => setForm((s) => ({ ...s, position: e.target.value }))}
          />
          <Select
            label="Vai trò (Role)"
            value={form.roleId}
            onChange={(roleId) => {
              const matched = roles.find((r) => r.id === roleId);
              setForm((s) => ({
                ...s,
                roleId,
                canAccessAdminPortal: matched?.canAccessAdminPortal ?? false,
                allowedAgentIds: matched?.allowedAgentIds ?? s.allowedAgentIds,
                allowedKnowledgeBaseIds:
                  matched?.allowedKnowledgeBaseIds ?? s.allowedKnowledgeBaseIds,
              }));
            }}
            options={roles.map((r) => ({ value: r.id, label: r.name }))}
          />

          <MultiSelect
            label="Quyền sử dụng AI Agents"
            options={(agentsRes?.items ?? []).map((a) => ({ value: a.id, label: a.name }))}
            value={form.allowedAgentIds}
            onChange={(vals) => setForm((s) => ({ ...s, allowedAgentIds: vals }))}
          />

          <MultiSelect
            label="Quyền truy cập Kho tri thức"
            options={(kbRes?.items ?? []).map((k) => ({ value: k.id, label: k.name }))}
            value={form.allowedKnowledgeBaseIds}
            onChange={(vals) => setForm((s) => ({ ...s, allowedKnowledgeBaseIds: vals }))}
          />

          <Select
            label="Trạng thái tài khoản"
            value={form.status}
            onChange={(v) => setForm((s) => ({ ...s, status: v as UserStatus }))}
            options={[
              { value: 'active', label: 'Hoạt động (Active)' },
              { value: 'inactive', label: 'Tạm ngưng (Inactive)' },
              { value: 'locked', label: 'Đã khóa (Locked)' },
            ]}
          />

          <div className="space-y-3 rounded-md border border-border bg-background/60 p-3">
            <Switch
              checked={form.canAccessAdminPortal}
              onCheckedChange={(v) => setForm((s) => ({ ...s, canAccessAdminPortal: v }))}
              label="Cho phép truy cập Admin Portal"
            />
            <Switch
              checked={form.mfaEnabled}
              onCheckedChange={(v) => setForm((s) => ({ ...s, mfaEnabled: v }))}
              label="Yêu cầu xác thực OTP (MFA)"
            />
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Xóa người dùng"
        description={`Xác nhận xóa tài khoản "${deleting?.fullName ?? ''}"?`}
        isLoading={deleteMutation.isPending}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
      />
    </div>
  );
};
