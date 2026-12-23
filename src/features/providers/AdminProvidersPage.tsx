import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  KeyRound,
  MoreHorizontal,
  Pencil,
  PlugZap,
  Plus,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  Button,
  DropdownMenu,
  Input,
  Modal,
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
import { aiManagementService } from '@/services/aiManagementService';
import { APP_CONFIG } from '@/lib/config';
import { toast } from '@/stores/toastStore';
import { formatDateTime } from '@/utils/format';
import type { AIProvider } from '@/types';

export const AdminProvidersPage: React.FC = () => {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AIProvider | null>(null);
  const [deleting, setDeleting] = useState<AIProvider | null>(null);

  // Form states (không bao giờ lưu API key vào storage hay state bền vững)
  const [providerName, setProviderName] = useState('');
  const [providerCode, setProviderCode] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [defaultModel, setDefaultModel] = useState('cfg-gemini-flash-lite');
  const [timeoutMs, setTimeoutMs] = useState('30000');
  const [enabled, setEnabled] = useState(true);
  const [transientKeyInput, setTransientKeyInput] = useState('');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-providers', search, statusFilter],
    queryFn: () =>
      aiManagementService.getProviders({
        search,
        status: statusFilter,
      }),
  });

  const openModal = (prv: AIProvider | null) => {
    setEditing(prv);
    setProviderName(prv?.providerName || '');
    setProviderCode(prv?.providerCode || '');
    setBaseUrl(prv?.baseUrl || 'https://ai-gateway.mock.local/providers/custom');
    setDefaultModel(prv?.defaultModel || 'cfg-gemini-flash-lite');
    setTimeoutMs(String(prv?.timeout ?? 30000));
    setEnabled(prv?.enabled ?? true);
    setTransientKeyInput('');
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const hasInput = transientKeyInput.trim().length > 0;
      // Xóa ngay chuỗi nhập tạm thời khỏi bộ nhớ biến sau khi kiểm tra cờ trạng thái
      setTransientKeyInput('');
      return aiManagementService.saveProvider({
        id: editing?.id,
        providerName,
        providerCode,
        baseUrl,
        defaultModel,
        timeout: Number(timeoutMs) || 30000,
        enabled,
        hasSimulatedKeyInput: hasInput,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-providers'] });
      toast.success(
        editing ? 'Đã cập nhật cấu hình Provider' : 'Đã thêm mới AI Provider',
        'Trạng thái khóa mô phỏng đã được ghi nhận an toàn (không lưu khóa thật tại Frontend).',
      );
      setModalOpen(false);
    },
  });

  const testMutation = useMutation({
    mutationFn: (id: string) => aiManagementService.testProviderConnection(id),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['admin-providers'] });
      toast.success('Kiểm tra kết nối thành công', res.message);
    },
    onError: (err) => {
      qc.invalidateQueries({ queryKey: ['admin-providers'] });
      toast.error('Kết nối thất bại', err instanceof Error ? err.message : undefined);
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (prv: AIProvider) =>
      aiManagementService.saveProvider({ id: prv.id, enabled: !prv.enabled }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-providers'] });
      toast.success('Đã cập nhật trạng thái kích hoạt Provider');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => aiManagementService.deleteProvider(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-providers'] });
      toast.success('Đã xóa AI Provider');
      setDeleting(null);
    },
  });

  const columns: DataTableColumn<AIProvider>[] = [
    {
      key: 'name',
      header: 'Nhà cung cấp AI',
      render: (row) => (
        <div>
          <div className="font-semibold text-content-primary">{row.providerName}</div>
          <div className="font-mono text-xs text-content-secondary">{row.providerCode}</div>
        </div>
      ),
    },
    {
      key: 'baseUrl',
      header: 'Gateway / Base URL',
      render: (row) => (
        <span className="font-mono text-xs text-content-secondary">{row.baseUrl}</span>
      ),
    },
    {
      key: 'apiKeyStatus',
      header: 'API Key Status',
      render: (row) => <StatusBadge status={row.apiKeyStatus} />,
    },
    {
      key: 'connectionStatus',
      header: 'Kết nối',
      render: (row) => <StatusBadge status={row.connectionStatus} />,
    },
    {
      key: 'timeout',
      header: 'Default Model / Timeout',
      render: (row) => (
        <div className="text-xs">
          <div className="font-mono font-medium">{row.defaultModel}</div>
          <div className="text-content-secondary">{row.timeout} ms</div>
        </div>
      ),
    },
    {
      key: 'enabled',
      header: 'Bật / Tắt',
      render: (row) => (
        <Switch
          checked={row.enabled}
          onCheckedChange={() => toggleMutation.mutate(row)}
        />
      ),
    },
    {
      key: 'updatedAt',
      header: 'Cập nhật',
      render: (row) => (
        <span className="text-xs text-content-secondary">{formatDateTime(row.updatedAt)}</span>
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
                key: 'test',
                label: 'Kiểm tra kết nối giả lập',
                icon: <PlugZap className="h-4 w-4 text-primary" />,
                onClick: () => testMutation.mutate(row.id),
              },
              {
                key: 'edit',
                label: 'Cấu hình & Khóa xác thực',
                icon: <Pencil className="h-4 w-4" />,
                onClick: () => openModal(row),
              },
              {
                key: 'delete',
                label: 'Xóa Provider',
                icon: <Trash2 className="h-4 w-4" />,
                danger: true,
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
        title="Quản lý AI Providers"
        subtitle="Cấu hình kết nối Google Gemini, OpenAI, Anthropic Claude và các máy chủ mô hình tùy chỉnh."
        actions={
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => openModal(null)}>
            Thêm Provider
          </Button>
        }
      />

      <div className="flex items-start gap-2.5 rounded-lg border border-primary/25 bg-primary-light/60 p-3.5 text-xs text-content-primary">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <div>
          <strong>Nguyên tắc bảo mật V-AI:</strong>{' '}
          {APP_CONFIG.useMockApi
            ? 'Giao diện chỉ mô phỏng trạng thái cấu hình khóa để chuẩn bị tích hợp Backend Secret Vault. Hệ thống tuyệt đối không lưu API Key thật vào LocalStorage, sessionStorage hoặc mã nguồn Frontend.'
            : 'API Key của AI Provider được quản lý độc quyền tại Backend Secret Store (User Secrets / Environment Variables). Hệ thống tuyệt đối không lưu hay truyền API Key qua trình duyệt hoặc SQL Server.'}
        </div>
      </div>

      <FilterBar
        onReset={() => {
          setSearch('');
          setStatusFilter('all');
        }}
      >
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Tìm theo tên hoặc mã Provider..."
          className="w-full sm:w-80"
        />
        <div className="w-full sm:w-48">
          <Select
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'all', label: 'Tất cả trạng thái' },
              { value: 'enabled', label: 'Đang bật' },
              { value: 'disabled', label: 'Đang tắt' },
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
        title={editing ? `Cấu hình: ${editing.providerName}` : 'Thêm mới AI Provider'}
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Hủy
            </Button>
            <Button
              onClick={() => saveMutation.mutate()}
              disabled={!providerName.trim() || !providerCode.trim()}
              isLoading={saveMutation.isPending}
            >
              Lưu cấu hình
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Tên Provider"
              required
              value={providerName}
              onChange={(e) => setProviderName(e.target.value)}
              placeholder="vd: Google Gemini"
            />
            <Input
              label="Mã Provider"
              required
              value={providerCode}
              onChange={(e) => setProviderCode(e.target.value)}
              placeholder="vd: GOOGLE_GEMINI"
            />
          </div>

          <Input
            label="Base URL (Mock Gateway Endpoint)"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Default Model Code"
              value={defaultModel}
              onChange={(e) => setDefaultModel(e.target.value)}
            />
            <Input
              label="Timeout (ms)"
              type="number"
              value={timeoutMs}
              onChange={(e) => setTimeoutMs(e.target.value)}
            />
          </div>

          {APP_CONFIG.useMockApi ? (
            <Input
              label="Nhập khóa xác thực giả lập (Chỉ cập nhật trạng thái)"
              type="password"
              autoComplete="off"
              value={transientKeyInput}
              onChange={(e) => setTransientKeyInput(e.target.value)}
              leftIcon={<KeyRound className="h-4 w-4" />}
              placeholder="Nhập chuỗi bất kỳ để đổi trạng thái sang Đã cấu hình..."
              hint="Giá trị nhập sẽ bị hủy ngay sau khi xác nhận, không lưu trữ dưới mọi hình thức."
            />
          ) : (
            <div className="rounded-lg border border-border bg-background/70 p-3 text-xs text-content-secondary">
              <div className="mb-1 flex items-center gap-1.5 font-semibold text-content-primary">
                <KeyRound className="h-3.5 w-3.5 text-primary" />
                Quản lý API Key tại Backend (Không nhập qua trình duyệt)
              </div>
              <p>
                API Key OpenAI được lưu an toàn trong Backend Secret Store (User Secrets hoặc biến
                môi trường <code className="rounded bg-surface px-1 py-0.5 text-[11px]">Ai:Providers:OpenAI:ApiKey</code>).
                Hệ thống tuyệt đối không nhận hoặc lưu khóa bí mật qua Frontend hay Database.
              </p>
            </div>
          )}

          <Switch
            checked={enabled}
            onCheckedChange={setEnabled}
            label="Kích hoạt nhà cung cấp AI"
            description="Cho phép định tuyến yêu cầu tới Provider này."
          />
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Xóa AI Provider"
        description={`Xác nhận xóa cấu hình nhà cung cấp "${deleting?.providerName ?? ''}"?`}
        isLoading={deleteMutation.isPending}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
      />
    </div>
  );
};
