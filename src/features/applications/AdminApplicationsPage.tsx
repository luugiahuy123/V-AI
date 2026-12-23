import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { History, MoreHorizontal, Pencil, PlugZap, Plus, Settings2, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  Badge,
  Button,
  DropdownMenu,
  Input,
  Modal,
  MultiSelect,
  Select,
  Switch,
  Textarea,
} from '@/components/ui';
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
import { gatewayService } from '@/services/gatewayService';
import { ApplicationGatewayDrawer } from './components/ApplicationGatewayDrawer';
import { aiManagementService } from '@/services/aiManagementService';
import { toast } from '@/stores/toastStore';
import { formatDateTime } from '@/utils/format';
import type { AppAuthType, ConnectedApplication } from '@/types';

export const AdminApplicationsPage: React.FC = () => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ConnectedApplication | null>(null);
  const [gatewayApp, setGatewayApp] = useState<ConnectedApplication | null>(null);

  const [form, setForm] = useState({
    applicationName: '',
    applicationCode: '',
    department: 'Toàn công ty',
    description: '',
    baseUrl: 'mock-connector://internal-app',
    authenticationType: 'OAuth2' as AppAuthType,
    allowedAgents: [] as string[],
    allowedTools: [] as string[],
    enabled: true,
  });

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-applications', search, statusFilter],
    queryFn: () =>
      integrationService.getApplications({ search, status: statusFilter }),
  });

  const { data: agentsData } = useQuery({
    queryKey: ['agents-for-app'],
    queryFn: () => aiManagementService.getAgents({ pageSize: 20 }),
  });

  const { data: toolsData } = useQuery({
    queryKey: ['tools-for-app'],
    queryFn: () => integrationService.getTools({ pageSize: 30 }),
  });

  const openModal = (app: ConnectedApplication | null) => {
    setEditing(app);
    if (app) {
      setForm({
        applicationName: app.applicationName,
        applicationCode: app.applicationCode,
        department: app.department,
        description: app.description,
        baseUrl: app.baseUrl,
        authenticationType: app.authenticationType,
        allowedAgents: app.allowedAgents,
        allowedTools: app.allowedTools,
        enabled: app.enabled,
      });
    } else {
      setForm({
        applicationName: '',
        applicationCode: '',
        department: 'Toàn công ty',
        description: '',
        baseUrl: 'mock-connector://custom-module.internal',
        authenticationType: 'ServiceToken',
        allowedAgents: ['ag-general'],
        allowedTools: [],
        enabled: true,
      });
    }
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: () =>
      integrationService.saveApplication({ id: editing?.id, ...form }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-applications'] });
      toast.success(
        editing ? 'Đã cập nhật cấu hình ứng dụng' : 'Đã đăng ký ứng dụng mới',
      );
      setModalOpen(false);
    },
  });

  const testMutation = useMutation({
    mutationFn: (id: string) => gatewayService.testConnection(id),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['admin-applications'] });
      if (res.isSuccess) toast.success('Kiểm tra kết nối thành công', res.message);
      else toast.error('Kiểm tra kết nối thất bại', res.message);
    },
    onError: (e: unknown) => toast.error('Không thể kiểm tra kết nối', e instanceof Error ? e.message : 'Vui lòng thử lại.'),
  });

  const seedMockMutation = useMutation({
    mutationFn: () => gatewayService.seedMockGateway(),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['admin-applications'] });
      qc.invalidateQueries({ queryKey: ['admin-tools'] });
      toast.success('Đã khởi tạo Mock Gateway (Phase 08.1)', `Agent: ${res.testAgentCode} · ${res.toolCount} Mock Tools sẵn sàng.`);
    },
    onError: (e: unknown) => toast.error('Không thể khởi tạo Mock Gateway', e instanceof Error ? e.message : 'Chỉ hỗ trợ môi trường Development/Testing.'),
  });

  const toggleMutation = useMutation({
    mutationFn: (app: ConnectedApplication) => gatewayService.setApplicationEnabled(app.id, !app.enabled),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-applications'] });
      toast.success('Đã cập nhật trạng thái ứng dụng');
    },
  });

  const columns: DataTableColumn<ConnectedApplication>[] = [
    {
      key: 'app',
      header: 'Phần mềm kết nối',
      render: (row) => (
        <div>
          <div className="font-semibold text-content-primary">{row.applicationName}</div>
          <div className="font-mono text-xs text-content-secondary">{row.applicationCode}</div>
        </div>
      ),
    },
    {
      key: 'auth',
      header: 'Cơ chế xác thực',
      render: (row) => (
        <div className="space-y-1">
          <Badge variant="outline">{row.authenticationType}</Badge>
          <div>
            <StatusBadge status={row.credentialStatus} />
          </div>
        </div>
      ),
    },
    {
      key: 'scope',
      header: 'Agents / Tools cấp phép',
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <Badge variant="primary">{row.allowedAgents.length} Agents</Badge>
          <Badge variant="default">{row.allowedTools.length} Tools</Badge>
        </div>
      ),
    },
    {
      key: 'connection',
      header: 'Kết nối',
      render: (row) => (
        <div className="space-y-0.5 text-xs">
          <StatusBadge status={row.connectionStatus} />
          <div className="text-[11px] text-content-secondary">
            {formatDateTime(row.lastConnectedAt)}
          </div>
        </div>
      ),
    },
    {
      key: 'enabled',
      header: 'Bật / Tắt',
      render: (row) => (
        <Switch checked={row.enabled} onCheckedChange={() => toggleMutation.mutate(row)} />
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
                key: 'gateway',
                label: 'Cấu hình Gateway (Connections / Auth / Scope)',
                icon: <Settings2 className="h-4 w-4 text-primary" />,
                onClick: () => setGatewayApp(row),
              },
              {
                key: 'test',
                label: 'Kiểm tra kết nối (Health Check)',
                icon: <PlugZap className="h-4 w-4 text-primary" />,
                onClick: () => testMutation.mutate(row.id),
              },
              {
                key: 'logs',
                label: 'Xem lịch sử kết nối',
                icon: <History className="h-4 w-4" />,
                onClick: () => navigate('/admin/integration-logs'),
              },
              {
                key: 'edit',
                label: 'Sửa thông tin ứng dụng',
                icon: <Pencil className="h-4 w-4" />,
                onClick: () => openModal(row),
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
        title="Ứng dụng kết nối (Secure API Gateway)"
        subtitle="Quản lý ứng dụng nội bộ, API Connections, Authentication Profiles và Phạm vi dữ liệu cho V-HRM, V-Production, V-Sales, V-eSign, WorkflowVG, V-IT."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              leftIcon={<Sparkles className="h-4 w-4" />}
              isLoading={seedMockMutation.isPending}
              onClick={() => seedMockMutation.mutate()}
            >
              Khởi tạo Mock Gateway (Test)
            </Button>
            <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => openModal(null)}>
              Đăng ký ứng dụng
            </Button>
          </div>
        }
      />

      <FilterBar
        onReset={() => {
          setSearch('');
          setStatusFilter('all');
        }}
      >
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Tìm theo tên hoặc mã phần mềm..."
          className="w-full sm:w-80"
        />
        <div className="w-full sm:w-48">
          <Select
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'all', label: 'Tất cả trạng thái' },
              { value: 'enabled', label: 'Đang kích hoạt' },
              { value: 'disabled', label: 'Đang tạm tắt' },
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
        />
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editing ? `Cấu hình ứng dụng: ${editing.applicationName}` : 'Đăng ký ứng dụng kết nối'
        }
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Hủy
            </Button>
            <Button
              onClick={() => saveMutation.mutate()}
              disabled={!form.applicationName.trim() || !form.applicationCode.trim()}
              isLoading={saveMutation.isPending}
            >
              Lưu cấu hình
            </Button>
          </>
        }
      >
        <div className="max-h-[72vh] space-y-5 overflow-y-auto pr-1">
          {/* 1. Thông tin ứng dụng */}
          <section className="space-y-3 rounded-xl border border-border bg-background/40 p-4">
            <h4 className="text-sm font-semibold text-content-primary">1. Thông tin phần mềm</h4>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <Input
                label="Tên phần mềm"
                required
                placeholder="VD: V-Sales"
                value={form.applicationName}
                onChange={(e) => setForm((s) => ({ ...s, applicationName: e.target.value }))}
              />
              <Input
                label="Mã phần mềm"
                required
                placeholder="VD: V_SALES"
                value={form.applicationCode}
                onChange={(e) => setForm((s) => ({ ...s, applicationCode: e.target.value.toUpperCase() }))}
              />
              <div className="sm:col-span-2">
                <Textarea
                  label="Mô tả phạm vi nghiệp vụ"
                  rows={2}
                  placeholder="VD: Hệ thống quản lý bán hàng, danh mục sản phẩm và bảng giá"
                  value={form.description}
                  onChange={(e) => setForm((s) => ({ ...s, description: e.target.value }))}
                />
              </div>
            </div>
          </section>

          {/* 2. Phân quyền Trợ lý AI (Checkbox Grid — KHÔNG bị cắt dropdown!) */}
          <section className="space-y-3 rounded-xl border border-[#0E6481]/25 bg-[#0E6481]/5 p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-content-primary">
                  2. Trợ lý AI được phép truy cập dữ liệu ({form.allowedAgents.length} đã chọn)
                </h4>
                <p className="text-xs text-content-secondary">
                  Chỉ các Trợ lý AI được tích chọn bên dưới mới được phép đọc dữ liệu SQL / API của phần mềm này.
                </p>
              </div>
              {form.allowedAgents.length > 0 && (
                <button
                  type="button"
                  onClick={() => setForm((s) => ({ ...s, allowedAgents: [] }))}
                  className="text-xs font-medium text-[#0E6481] hover:underline"
                >
                  Bỏ chọn tất cả
                </button>
              )}
            </div>

            {(agentsData?.items ?? []).length === 0 ? (
              <div className="rounded-lg border border-dashed border-border bg-white p-3 text-xs text-content-secondary">
                Chưa có Trợ lý AI nào trong hệ thống.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {(agentsData?.items ?? []).map((agent) => {
                  const checked = form.allowedAgents.includes(agent.id);
                  return (
                    <label
                      key={agent.id}
                      className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 transition ${
                        checked
                          ? 'border-[#0E6481] bg-white shadow-sm'
                          : 'border-border bg-white/70 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setForm((s) => ({
                            ...s,
                            allowedAgents: checked
                              ? s.allowedAgents.filter((id) => id !== agent.id)
                              : [...s.allowedAgents, agent.id],
                          }))
                        }
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#0E6481]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-content-primary">
                          {agent.name}
                        </div>
                        <div className="truncate text-[11px] text-content-secondary">
                          {agent.department || agent.code}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </section>

          {/* 3. Cài đặt HTTP API Gateway cũ (tùy chọn — thu gọn mặc định) */}
          <details className="rounded-xl border border-border bg-background/40">
            <summary className="cursor-pointer select-none px-4 py-2.5 text-xs font-semibold text-content-secondary hover:text-content-primary">
              Cài đặt kết nối HTTP API &amp; API Tools (tùy chọn — bỏ qua nếu dùng kết nối SQL trực tiếp)
            </summary>
            <div className="grid grid-cols-1 gap-3.5 border-t border-border/70 p-4 sm:grid-cols-2">
              <Input
                label="Địa chỉ API (Base URL)"
                placeholder="https://internal-api.vinhgia.local"
                value={form.baseUrl}
                onChange={(e) => setForm((s) => ({ ...s, baseUrl: e.target.value }))}
              />
              <Select
                label="Cơ chế xác thực API"
                value={form.authenticationType}
                onChange={(v) => setForm((s) => ({ ...s, authenticationType: v as AppAuthType }))}
                options={[
                  { value: 'ServiceToken', label: 'Internal Service Token' },
                  { value: 'OAuth2', label: 'OAuth2 Client Credentials' },
                  { value: 'HMAC', label: 'HMAC Signed Webhook/API' },
                  { value: 'InternalGateway', label: 'Internal API Gateway' },
                ]}
              />
              <div className="sm:col-span-2">
                <MultiSelect
                  label="API Tools được phép"
                  options={(toolsData?.items ?? []).map((t) => ({
                    value: t.toolCode,
                    label: t.toolCode,
                  }))}
                  value={form.allowedTools}
                  onChange={(vals) => setForm((s) => ({ ...s, allowedTools: vals }))}
                />
              </div>
            </div>
          </details>
        </div>
      </Modal>

      <ApplicationGatewayDrawer application={gatewayApp} onClose={() => setGatewayApp(null)} />
    </div>
  );
};
