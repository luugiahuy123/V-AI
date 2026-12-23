import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  Eye,
  Pencil,
  PlugZap,
  Plus,
  Power,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { Badge, Button, Input, Modal, Select, Switch } from '@/components/ui';
import {
  EmptyState,
  ErrorState,
  FilterBar,
  PageHeader,
  SearchInput,
} from '@/components/common';
import {
  dbIntelligenceService,
  type DbCheckDimensionResult,
  type DbConnectionTestResult,
  type DbDataSourceDetail,
  type DbDataSourceSummary,
  type SaveDbDataSourcePayload,
} from '@/services/dbIntelligenceService';
import { integrationService } from '@/services/integrationService';
import { DataExplorerTab } from './components/DataExplorerTab';
import { SemanticLayerTab } from './components/SemanticLayerTab';
import { DataPoliciesTab } from './components/DataPoliciesTab';
import { DataAccessGovernancePanel } from './components/DataAccessGovernancePanel';
import { QueryPlannerTab } from './components/QueryPlannerTab';
import { AgenticReasoningTab } from './components/AgenticReasoningTab';
import { CrossSourceGovernanceTab } from './components/CrossSourceGovernanceTab';
import { BusinessContextTab } from './components/BusinessContextTab';
import { toast } from '@/stores/toastStore';
import { formatDateTime } from '@/utils/format';

function getHealthBadge(health: string): { label: string; variant: 'success' | 'warning' | 'danger' | 'outline' } {
  switch (health) {
    case 'Healthy':
      return { label: 'Khỏe mạnh', variant: 'success' };
    case 'Warning':
      return { label: 'Cảnh báo', variant: 'warning' };
    case 'Failed':
      return { label: 'Lỗi kết nối', variant: 'danger' };
    default:
      return { label: 'Chưa kiểm tra', variant: 'outline' };
  }
}

function getRoBadge(status: string): { label: string; variant: 'success' | 'warning' | 'danger' | 'outline' } {
  switch (status) {
    case 'Verified':
      return { label: 'Read-Only Verified', variant: 'success' };
    case 'RejectedElevated':
      return { label: 'Từ chối (Quyền cao)', variant: 'danger' };
    case 'Warning':
      return { label: 'Cảnh báo quyền', variant: 'warning' };
    case 'Failed':
      return { label: 'Xác minh thất bại', variant: 'danger' };
    default:
      return { label: 'Chưa xác minh', variant: 'outline' };
  }
}

function getStatusBadge(status: string, isEnabled: boolean): { label: string; variant: 'success' | 'warning' | 'danger' | 'outline' } {
  if (isEnabled && status === 'Active') return { label: 'Đang hoạt động', variant: 'success' };
  if (status === 'Error') return { label: 'Lỗi', variant: 'danger' };
  if (status === 'Disabled') return { label: 'Tạm ngừng', variant: 'warning' };
  return { label: 'Nháp (Draft)', variant: 'outline' };
}

function renderCheckRow(title: string, check: DbCheckDimensionResult) {
  const icon =
    check.status === 'Passed' ? (
      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
    ) : check.status === 'Warning' ? (
      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
    ) : check.status === 'Failed' ? (
      <XCircle className="h-4 w-4 shrink-0 text-danger" />
    ) : (
      <ShieldAlert className="h-4 w-4 shrink-0 text-content-secondary" />
    );

  const badgeVariant: 'success' | 'warning' | 'danger' | 'outline' =
    check.status === 'Passed'
      ? 'success'
      : check.status === 'Warning'
        ? 'warning'
        : check.status === 'Failed'
          ? 'danger'
          : 'outline';

  return (
    <div key={title} className="flex items-start justify-between gap-3 rounded-lg border border-border bg-background/50 p-3 text-xs">
      <div className="flex items-start gap-2.5">
        <div className="mt-0.5">{icon}</div>
        <div>
          <div className="font-semibold text-content-primary">{title}</div>
          <div className="mt-0.5 text-content-secondary">{check.message}</div>
          {check.details && Object.keys(check.details).length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1.5">
              {Object.entries(check.details).map(([k, v]) => (
                <span key={k} className="rounded bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] text-content-secondary">
                  {k}: {v || '—'}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
      <Badge variant={badgeVariant}>{check.status}</Badge>
    </div>
  );
}

interface FormState {
  applicationId: string;
  dataSourceCode: string;
  dataSourceName: string;
  description: string;
  serverHost: string;
  instanceName: string;
  port: string;
  databaseName: string;
  authenticationType: string;
  discoveryCredentialReference: string;
  runtimeCredentialReference: string;
  runtimeUsername: string;
  runtimePassword: string;
  discoveryUsername: string;
  discoveryPassword: string;
  allowedHostsText: string;
  allowedPortsText: string;
  allowedIpCidrsText: string;
  allowLoopbackInDevTest: boolean;
  requireFixedTcpPort: boolean;
  encryptionMode: string;
  connectionTimeoutSeconds: string;
  commandTimeoutSeconds: string;
  maxConcurrentQueries: string;
  defaultCloudPolicy: string;
  rowVersionBase64: string;
}

const EMPTY_FORM: FormState = {
  applicationId: '',
  dataSourceCode: '',
  dataSourceName: '',
  description: '',
  serverHost: '',
  instanceName: '',
  port: '1433',
  databaseName: '',
  authenticationType: 'SqlLogin',
  discoveryCredentialReference: '',
  runtimeCredentialReference: '',
  runtimeUsername: '',
  runtimePassword: '',
  discoveryUsername: '',
  discoveryPassword: '',
  allowedHostsText: '',
  allowedPortsText: '1433',
  allowedIpCidrsText: '',
  allowLoopbackInDevTest: false,
  requireFixedTcpPort: true,
  encryptionMode: 'Mandatory',
  connectionTimeoutSeconds: '10',
  commandTimeoutSeconds: '15',
  maxConcurrentQueries: '4',
  defaultCloudPolicy: 'INTERNAL_ONLY',
  rowVersionBase64: '',
};

function deriveDataSourceCode(name: string): string {
  const ascii = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'D')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return ascii.slice(0, 48);
}

export const AdminDbSourcesPage: React.FC = () => {
  const qc = useQueryClient();
  const [activeMainTab, setActiveMainTab] = useState<'sources' | 'explorer' | 'semantic' | 'policies' | 'planner' | 'reasoning' | 'cross-source' | 'business-context'>('sources');
  const [explorerSourceId, setExplorerSourceId] = useState<string>('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [codeManuallyEdited, setCodeManuallyEdited] = useState(false);

  const [detailModal, setDetailModal] = useState<DbDataSourceDetail | null>(null);
  const [testResultModal, setTestResultModal] = useState<DbConnectionTestResult | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['db-intelligence-sources', search, statusFilter, page],
    queryFn: () =>
      dbIntelligenceService.getDataSources({
        search,
        status: statusFilter,
        page,
        pageSize: 20,
      }),
  });

  const { data: appsData } = useQuery({
    queryKey: ['apps-for-db-sources'],
    queryFn: () => integrationService.getApplications({ pageSize: 50 }),
  });

  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowAdvanced(false);
    setCodeManuallyEdited(false);
    setFormOpen(true);
  };

  const openEditModal = async (summary: DbDataSourceSummary) => {
    try {
      const detail = await dbIntelligenceService.getDataSourceById(summary.id);
      setEditingId(summary.id);
      setShowAdvanced(false);
      setCodeManuallyEdited(true);
      setForm({
        applicationId: detail.summary.applicationId ?? '',
        dataSourceCode: detail.summary.dataSourceCode,
        dataSourceName: detail.summary.dataSourceName,
        description: detail.summary.description ?? '',
        serverHost: detail.summary.serverHost,
        instanceName: detail.summary.instanceName ?? '',
        port: String(detail.summary.port),
        databaseName: detail.summary.databaseName,
        authenticationType: detail.summary.authenticationType,
        discoveryCredentialReference: detail.discoveryCredentialReference ?? '',
        runtimeCredentialReference: detail.runtimeCredentialReference ?? '',
        runtimeUsername: '',
        runtimePassword: '',
        discoveryUsername: '',
        discoveryPassword: '',
        allowedHostsText: detail.networkPolicy.allowedHosts.join(', '),
        allowedPortsText: detail.networkPolicy.allowedPorts.join(', ') || '1433',
        allowedIpCidrsText: detail.networkPolicy.allowedIpCidrs.join(', '),
        allowLoopbackInDevTest: detail.networkPolicy.allowLoopbackInDevTest,
        requireFixedTcpPort: detail.networkPolicy.requireFixedTcpPort,
        encryptionMode: detail.summary.encryptionMode,
        connectionTimeoutSeconds: String(detail.summary.connectionTimeoutSeconds),
        commandTimeoutSeconds: String(detail.summary.commandTimeoutSeconds),
        maxConcurrentQueries: String(detail.summary.maxConcurrentQueries),
        defaultCloudPolicy: detail.summary.defaultCloudPolicy,
        rowVersionBase64: detail.summary.rowVersionBase64,
      });
      setFormOpen(true);
    } catch (err) {
      toast.error('Không thể tải chi tiết nguồn dữ liệu', err instanceof Error ? err.message : undefined);
    }
  };

  const openDetailModal = async (id: string) => {
    try {
      const detail = await dbIntelligenceService.getDataSourceById(id);
      setDetailModal(detail);
    } catch (err) {
      toast.error('Không thể tải chi tiết', err instanceof Error ? err.message : undefined);
    }
  };

  const saveMutation = useMutation({
    mutationFn: async (opts?: { testAfterSave?: boolean }) => {
      const derivedCode = form.dataSourceCode.trim()
        ? form.dataSourceCode.trim().toUpperCase()
        : deriveDataSourceCode(form.dataSourceName);
      const hosts = form.allowedHostsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const ports = form.allowedPortsText
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isFinite(n) && n >= 1 && n <= 65535);
      const cidrs = form.allowedIpCidrsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const portNum = Number(form.port) || 1433;
      const hostTrimmed = form.serverHost.trim();
      const effectiveHosts =
        hosts.length > 0
          ? Array.from(new Set([...hosts, ...(hostTrimmed ? [hostTrimmed] : [])]))
          : hostTrimmed
            ? [hostTrimmed]
            : [];
      const effectivePorts =
        ports.length > 0 ? Array.from(new Set([...ports, portNum])) : [portNum];

      const payload: SaveDbDataSourcePayload = {
        applicationId: form.applicationId || null,
        dataSourceCode: derivedCode,
        dataSourceName: form.dataSourceName.trim(),
        description: form.description.trim() || null,
        databaseProvider: 'SqlServer',
        serverHost: hostTrimmed,
        instanceName: form.instanceName.trim() || null,
        port: portNum,
        databaseName: form.databaseName.trim(),
        authenticationType: form.authenticationType,
        discoveryCredentialReference: form.discoveryCredentialReference.trim() || null,
        runtimeCredentialReference: form.runtimeCredentialReference.trim() || null,
        runtimeUsername: form.runtimeUsername.trim() || null,
        runtimePassword: form.runtimePassword || null,
        discoveryUsername: form.discoveryUsername.trim() || null,
        discoveryPassword: form.discoveryPassword || null,
        networkPolicy: {
          allowedHosts: effectiveHosts,
          allowedPorts: effectivePorts,
          allowedIpCidrs: cidrs,
          allowLoopbackInDevTest: form.allowLoopbackInDevTest,
          requireFixedTcpPort: form.requireFixedTcpPort,
        },
        encryptionMode: form.encryptionMode,
        connectionTimeoutSeconds: Number(form.connectionTimeoutSeconds) || 10,
        commandTimeoutSeconds: Number(form.commandTimeoutSeconds) || 15,
        maxConcurrentQueries: Number(form.maxConcurrentQueries) || 4,
        defaultCloudPolicy: form.defaultCloudPolicy,
        rowVersionBase64: editingId ? form.rowVersionBase64 : undefined,
      };

      const saved = editingId
        ? await dbIntelligenceService.updateDataSource(editingId, payload)
        : await dbIntelligenceService.createDataSource(payload);

      return { saved, testAfterSave: Boolean(opts?.testAfterSave) };
    },
    onSuccess: ({ saved, testAfterSave }) => {
      qc.invalidateQueries({ queryKey: ['db-intelligence-sources'] });
      toast.success(
        editingId ? 'Đã cập nhật nguồn dữ liệu SQL' : 'Đã thêm nguồn dữ liệu SQL mới (mã hóa tài khoản an toàn)',
      );
      setFormOpen(false);
      if (testAfterSave && saved?.summary?.id) {
        testMutation.mutate(saved.summary.id);
      }
    },
    onError: (err) => {
      toast.error('Lưu nguồn dữ liệu thất bại', err instanceof Error ? err.message : undefined);
    },
  });

  const testMutation = useMutation({
    mutationFn: async (id: string) => {
      setTestingId(id);
      return dbIntelligenceService.testConnection(id);
    },
    onSuccess: (res) => {
      setTestingId(null);
      setTestResultModal(res);
      qc.invalidateQueries({ queryKey: ['db-intelligence-sources'] });
      if (res.overallHealth === 'Failed') {
        toast.warning('Kiểm tra kết nối có lỗi', res.errors[0] || 'Vui lòng xem chi tiết kết quả.');
      } else {
        toast.success('Đã hoàn tất kiểm tra kết nối & xác minh quyền Read-Only');
      }
    },
    onError: (err) => {
      setTestingId(null);
      toast.error('Kiểm tra kết nối thất bại', err instanceof Error ? err.message : undefined);
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (args: { item: DbDataSourceSummary; nextEnabled: boolean }) =>
      dbIntelligenceService.toggleEnabled(args.item.id, {
        isEnabled: args.nextEnabled,
        rowVersionBase64: args.item.rowVersionBase64,
      }),
    onSuccess: (detail) => {
      qc.invalidateQueries({ queryKey: ['db-intelligence-sources'] });
      toast.success(
        detail.summary.isEnabled
          ? `Đã kích hoạt nguồn ${detail.summary.dataSourceCode}`
          : `Đã tạm ngừng nguồn ${detail.summary.dataSourceCode}`,
      );
    },
    onError: (err) => {
      toast.error('Không thể thay đổi trạng thái', err instanceof Error ? err.message : undefined);
    },
  });

  const items = data?.page.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Phân tích dữ liệu SQL, Tầng ngữ nghĩa & Query Planner (Phase 11.1 – 11.4)"
        subtitle="Quản lý kết nối SQL Server chỉ đọc, Data Explorer, Mô hình nghiệp vụ, Phân quyền Default-Deny và Query Planning Playground (PLANNING_ONLY)."
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => refetch()} leftIcon={<RefreshCw className="h-4 w-4" />}>
              Làm mới
            </Button>
            <Button onClick={openCreateModal} leftIcon={<Plus className="h-4 w-4" />} disabled={data && !data.featureEnabled}>
              Thêm nguồn dữ liệu
            </Button>
          </div>
        }
      />

      {/* Top-level Tabs (Sources vs Data Explorer) */}
      <div className="flex items-center gap-2 border-b border-border pb-2">
        <button
          type="button"
          onClick={() => setActiveMainTab('sources')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            activeMainTab === 'sources'
              ? 'bg-primary text-white'
              : 'bg-surface text-content-secondary hover:text-content-primary'
          }`}
        >
          1. Nguồn dữ liệu SQL ({data?.totalCount ?? 0})
        </button>
        <button
          type="button"
          onClick={() => setActiveMainTab('explorer')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            activeMainTab === 'explorer'
              ? 'bg-primary text-white'
              : 'bg-surface text-content-secondary hover:text-content-primary'
          }`}
        >
          2. Data Explorer, Schema Drift & Từ điển
        </button>
        <button
          type="button"
          onClick={() => setActiveMainTab('semantic')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            activeMainTab === 'semantic'
              ? 'bg-primary text-white'
              : 'bg-surface text-content-secondary hover:text-content-primary'
          }`}
        >
          3. Mô hình nghiệp vụ & AI Discovery
        </button>
        <button
          type="button"
          onClick={() => setActiveMainTab('policies')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            activeMainTab === 'policies'
              ? 'bg-primary text-white'
              : 'bg-surface text-content-secondary hover:text-content-primary'
          }`}
        >
          4. Phân quyền dữ liệu & Agent
        </button>
        <button
          type="button"
          onClick={() => setActiveMainTab('planner')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            activeMainTab === 'planner'
              ? 'bg-primary text-white'
              : 'bg-surface text-content-secondary hover:text-content-primary'
          }`}
        >
          5. Query Planner & Kiểm thử câu hỏi
        </button>
        <button
          type="button"
          onClick={() => setActiveMainTab('reasoning')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            activeMainTab === 'reasoning'
              ? 'bg-primary text-white'
              : 'bg-surface text-content-secondary hover:text-content-primary'
          }`}
        >
          6. AI Reasoning & Generic Tools
        </button>
        <button
          type="button"
          onClick={() => setActiveMainTab('cross-source')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            activeMainTab === 'cross-source'
              ? 'bg-primary text-white'
              : 'bg-surface text-content-secondary hover:text-content-primary'
          }`}
        >
          7. Liên nguồn & Định danh (11.8)
        </button>
        <button
          type="button"
          onClick={() => setActiveMainTab('business-context')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            activeMainTab === 'business-context'
              ? 'bg-primary text-white'
              : 'bg-surface text-content-secondary hover:text-content-primary'
          }`}
        >
          8. Ngữ cảnh nghiệp vụ
        </button>
      </div>

      {activeMainTab === 'explorer' ? (
        <DataExplorerTab sources={items} initialSourceId={explorerSourceId || items[0]?.id} />
      ) : activeMainTab === 'semantic' ? (
        <SemanticLayerTab sources={items} />
      ) : activeMainTab === 'policies' ? (
        <div className="space-y-6">
          <DataAccessGovernancePanel sources={items} />
          <DataPoliciesTab />
        </div>
      ) : activeMainTab === 'planner' ? (
        <QueryPlannerTab sources={items} />
      ) : activeMainTab === 'reasoning' ? (
        <AgenticReasoningTab />
      ) : activeMainTab === 'cross-source' ? (
        <CrossSourceGovernanceTab sources={items} />
      ) : activeMainTab === 'business-context' ? (
        <BusinessContextTab sources={items} />
      ) : (
      <>

      {data && !data.featureEnabled && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <strong>Feature Flag đang tắt (DatabaseIntelligence:Enabled = false):</strong> Hệ thống đang khóa hoàn toàn các thao tác tạo, kiểm tra kết nối và kích hoạt nguồn SQL Server để bảo vệ môi trường Production.
          </div>
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-xl border border-border bg-surface p-4">
          <div className="text-xs text-content-secondary">Tổng nguồn dữ liệu</div>
          <div className="mt-1 text-2xl font-bold text-content-primary">{data?.totalCount ?? 0}</div>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <div className="text-xs text-content-secondary">Đã kiểm tra</div>
          <div className="mt-1 text-2xl font-bold text-emerald-600">{data?.testedCount ?? 0}</div>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <div className="text-xs text-content-secondary">Chưa kiểm tra</div>
          <div className="mt-1 text-2xl font-bold text-content-primary">{data?.untestedCount ?? 0}</div>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <div className="text-xs text-content-secondary">Đang vô hiệu hóa</div>
          <div className="mt-1 text-2xl font-bold text-amber-600">{data?.disabledCount ?? 0}</div>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <div className="text-xs text-content-secondary">Nguồn có lỗi</div>
          <div className="mt-1 text-2xl font-bold text-danger">{data?.errorCount ?? 0}</div>
        </div>
      </div>

      {/* Filter bar */}
      <FilterBar>
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Tìm theo mã nguồn, tên nguồn, host hoặc tên database..."
          className="w-full sm:w-80"
        />
        <Select
          value={statusFilter}
          onChange={(v) => {
            setStatusFilter(v);
            setPage(1);
          }}
          options={[
            { value: 'all', label: 'Tất cả trạng thái' },
            { value: 'Draft', label: 'Nháp (Draft)' },
            { value: 'Active', label: 'Đang hoạt động (Active)' },
            { value: 'Disabled', label: 'Tạm ngừng (Disabled)' },
            { value: 'Error', label: 'Lỗi (Error)' },
          ]}
          className="w-48"
        />
      </FilterBar>

      {/* Main Table */}
      {isError ? (
        <ErrorState
          title="Không thể tải danh sách nguồn dữ liệu SQL"
          message={error instanceof Error ? error.message : 'Đã xảy ra lỗi không xác định.'}
          onRetry={() => refetch()}
        />
      ) : isLoading ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-content-secondary">
          Đang tải danh sách nguồn dữ liệu SQL...
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Database className="h-10 w-10 text-primary" />}
          title="Chưa có nguồn dữ liệu SQL nào"
          description="Thêm nguồn SQL Server chỉ đọc (mặc định Draft/Disabled) để kiểm tra kết nối, xác minh quyền Read-Only và chuẩn bị cho Schema Discovery ở Phase 11.2."
          action={
            <Button onClick={openCreateModal} leftIcon={<Plus className="h-4 w-4" />} disabled={data && !data.featureEnabled}>
              Thêm nguồn dữ liệu đầu tiên
            </Button>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-surface-muted/60 text-content-secondary">
              <tr>
                <th className="px-4 py-3 font-semibold">Mã / Tên nguồn</th>
                <th className="px-4 py-3 font-semibold">Ứng dụng</th>
                <th className="px-4 py-3 font-semibold">SQL Server / Database</th>
                <th className="px-4 py-3 font-semibold">Sức khỏe kết nối</th>
                <th className="px-4 py-3 font-semibold">Xác minh Read-Only</th>
                <th className="px-4 py-3 font-semibold">Trạng thái</th>
                <th className="px-4 py-3 font-semibold">Kiểm tra gần nhất</th>
                <th className="px-4 py-3 text-right font-semibold">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((item) => {
                const health = getHealthBadge(item.connectionHealth);
                const ro = getRoBadge(item.readOnlyVerificationStatus);
                const st = getStatusBadge(item.status, item.isEnabled);
                return (
                  <tr key={item.id} className="hover:bg-surface-muted/30">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-content-primary">{item.dataSourceName}</div>
                      <div className="mt-0.5 font-mono text-[11px] text-primary">{item.dataSourceCode}</div>
                    </td>
                    <td className="px-4 py-3 text-content-secondary">
                      {item.applicationName || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-mono text-[11px] text-content-primary">
                        {item.databaseProvider} • {item.serverHost}:{item.port}
                      </div>
                      <div className="text-[11px] text-content-secondary">DB: {item.databaseName}</div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={health.variant}>{health.label}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={ro.variant}>{ro.label}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={st.variant}>{st.label}</Badge>
                    </td>
                    <td className="px-4 py-3 text-content-secondary">
                      {item.lastHealthCheckAt ? formatDateTime(item.lastHealthCheckAt) : 'Chưa kiểm tra'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setExplorerSourceId(item.id);
                            setActiveMainTab('explorer');
                          }}
                          title="Mở Data Explorer & Khám phá Schema"
                          leftIcon={<Database className="h-3.5 w-3.5" />}
                        >
                          Explorer
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openDetailModal(item.id)}
                          title="Xem chi tiết"
                          leftIcon={<Eye className="h-3.5 w-3.5" />}
                        >
                          Chi tiết
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openEditModal(item)}
                          title="Chỉnh sửa"
                          leftIcon={<Pencil className="h-3.5 w-3.5" />}
                        >
                          Sửa
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => testMutation.mutate(item.id)}
                          isLoading={testingId === item.id}
                          leftIcon={<PlugZap className="h-3.5 w-3.5" />}
                        >
                          Kiểm tra
                        </Button>
                        <Button
                          size="sm"
                          variant={item.isEnabled ? 'outline' : 'secondary'}
                          onClick={() =>
                            toggleMutation.mutate({ item, nextEnabled: !item.isEnabled })
                          }
                          title={item.isEnabled ? 'Tạm ngừng' : 'Kích hoạt'}
                          leftIcon={<Power className="h-3.5 w-3.5" />}
                        >
                          {item.isEnabled ? 'Tắt' : 'Bật'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      </>
      )}

      {/* Add/Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Chỉnh sửa nguồn dữ liệu SQL Server' : 'Thêm nguồn dữ liệu SQL Server'}
        size="lg"
        footer={
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Hủy
            </Button>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={() => saveMutation.mutate({ testAfterSave: false })}
                isLoading={saveMutation.isPending}
              >
                {editingId ? 'Lưu thay đổi' : 'Chỉ lưu (Draft)'}
              </Button>
              <Button
                onClick={() => saveMutation.mutate({ testAfterSave: true })}
                isLoading={saveMutation.isPending}
                leftIcon={<PlugZap className="h-4 w-4" />}
              >
                Kiểm tra kết nối
              </Button>
            </div>
          </div>
        }
      >
        <div className="max-h-[74vh] space-y-4 overflow-y-auto pr-1">
          {/* Tên nguồn dữ liệu */}
          <Input
            label="Tên nguồn dữ liệu *"
            placeholder="VD: V-Sales"
            value={form.dataSourceName}
            onChange={(e) => {
              const name = e.target.value;
              setForm((f) => ({
                ...f,
                dataSourceName: name,
                dataSourceCode: !codeManuallyEdited && !editingId ? deriveDataSourceCode(name) : f.dataSourceCode,
              }));
            }}
          />

          {/* Loại database */}
          <Select
            label="Loại database"
            value="SqlServer"
            onChange={() => {}}
            options={[{ value: 'SqlServer', label: 'Microsoft SQL Server' }]}
          />

          {/* Server IP / Host + Port */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <Input
                label="Server IP / Host *"
                placeholder="IP Server thực tế (VD: 192.168.1.10 hoặc WIN-DBBD7P16C6V)"
                value={form.serverHost}
                onChange={(e) => setForm((f) => ({ ...f, serverHost: e.target.value }))}
              />
            </div>
            <Input
              label="Port *"
              type="number"
              placeholder="1433"
              value={form.port}
              onChange={(e) => setForm((f) => ({ ...f, port: e.target.value }))}
            />
          </div>

          {/* Database Name */}
          <Input
            label="Database Name *"
            placeholder="VD: TradingMasterDataDb"
            value={form.databaseName}
            onChange={(e) => setForm((f) => ({ ...f, databaseName: e.target.value }))}
          />

          {/* Runtime Username & Password (Encrypted AES-256-GCM Vault — không cần CLI user-secrets) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Runtime Username *"
              placeholder="VD: vai_vsales_ro"
              autoComplete="off"
              value={form.runtimeUsername}
              onChange={(e) => setForm((f) => ({ ...f, runtimeUsername: e.target.value }))}
            />
            <Input
              label="Password *"
              type="password"
              autoComplete="new-password"
              placeholder={editingId ? 'Để trống nếu giữ mật khẩu cũ' : '••••••••••••'}
              value={form.runtimePassword}
              onChange={(e) => setForm((f) => ({ ...f, runtimePassword: e.target.value }))}
            />
          </div>

          {/* Cloud Policy */}
          <Select
            label="Cloud Policy"
            value={form.defaultCloudPolicy}
            onChange={(v) => setForm((f) => ({ ...f, defaultCloudPolicy: v }))}
            options={[
              { value: 'INTERNAL_ONLY', label: 'INTERNAL_ONLY — Không gửi lên Cloud (Mặc định)' },
              { value: 'AGGREGATE_ONLY', label: 'AGGREGATE_ONLY — Chỉ gửi số liệu tổng hợp' },
              { value: 'CLOUD_APPROVED', label: 'CLOUD_APPROVED — Đã phê duyệt Cloud' },
              { value: 'RESTRICTED', label: 'RESTRICTED — Tối mật (Chặn tuyệt đối Cloud)' },
            ]}
          />

          {/* Security Notice */}
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-800">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              Yêu cầu kết nối mã hóa và quyền chỉ đọc. Mật khẩu được mã hóa AES-256-GCM trong Vault nội bộ, không lưu dạng chữ thường vào DB.
            </span>
          </div>

          {/* Collapsible Advanced Settings */}
          <div className="rounded-xl border border-border bg-background/40">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-2.5 text-left text-xs font-semibold text-content-secondary hover:text-content-primary"
            >
              <span>Tài khoản Discovery (Khám phá Schema) &amp; Cài đặt nâng cao</span>
              {showAdvanced ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>

            {showAdvanced && (
              <div className="space-y-3.5 border-t border-border/70 p-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Input
                    label="Discovery Username (Chỉ đọc Metadata)"
                    placeholder="VD: vai_vsales_disc"
                    autoComplete="off"
                    value={form.discoveryUsername}
                    onChange={(e) => setForm((f) => ({ ...f, discoveryUsername: e.target.value }))}
                  />
                  <Input
                    label="Discovery Password"
                    type="password"
                    autoComplete="new-password"
                    placeholder={editingId ? 'Để trống nếu giữ mật khẩu cũ' : '••••••••••••'}
                    value={form.discoveryPassword}
                    onChange={(e) => setForm((f) => ({ ...f, discoveryPassword: e.target.value }))}
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Input
                    label="Mã nguồn dữ liệu (tự sinh từ tên)"
                    placeholder="VD: VSALES_RO"
                    value={form.dataSourceCode}
                    onChange={(e) => {
                      setCodeManuallyEdited(true);
                      setForm((f) => ({ ...f, dataSourceCode: e.target.value.toUpperCase() }));
                    }}
                  />
                  <Select
                    label="Ứng dụng liên kết"
                    value={form.applicationId}
                    onChange={(v) => setForm((f) => ({ ...f, applicationId: v }))}
                    options={[
                      { value: '', label: '— Không gắn ứng dụng —' },
                      ...(appsData?.items ?? []).map((a) => ({ value: a.id, label: a.applicationName })),
                    ]}
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Select
                    label="Chế độ mã hóa TLS"
                    value={form.encryptionMode}
                    onChange={(v) => setForm((f) => ({ ...f, encryptionMode: v }))}
                    options={[
                      { value: 'Mandatory', label: 'Mandatory — Xác thực chứng chỉ TLS (Production)' },
                      { value: 'DevTestSelfSigned', label: 'DevTestSelfSigned — Chứng chỉ tự ký (Mạng LAN Dev/Test)' },
                      { value: 'Strict', label: 'Strict — TLS nghiêm ngặt (TDS 8.0)' },
                    ]}
                  />
                  <Input
                    label="Allowed Hosts (mặc định dùng Server IP/Host)"
                    placeholder="VD: 192.168.1.10, WIN-DBBD7P16C6V"
                    value={form.allowedHostsText}
                    onChange={(e) => setForm((f) => ({ ...f, allowedHostsText: e.target.value }))}
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Input
                    label="Timeout kết nối (s)"
                    type="number"
                    value={form.connectionTimeoutSeconds}
                    onChange={(e) => setForm((f) => ({ ...f, connectionTimeoutSeconds: e.target.value }))}
                  />
                  <Input
                    label="Timeout truy vấn (s)"
                    type="number"
                    value={form.commandTimeoutSeconds}
                    onChange={(e) => setForm((f) => ({ ...f, commandTimeoutSeconds: e.target.value }))}
                  />
                  <Input
                    label="Truy vấn đồng thời"
                    type="number"
                    value={form.maxConcurrentQueries}
                    onChange={(e) => setForm((f) => ({ ...f, maxConcurrentQueries: e.target.value }))}
                  />
                </div>

                <div className="flex flex-col gap-2.5 rounded-lg border border-border/70 bg-surface-muted/40 p-3 text-xs sm:flex-row sm:items-center sm:gap-8">
                  <label className="flex cursor-pointer items-center gap-2.5">
                    <Switch
                      checked={form.requireFixedTcpPort}
                      onCheckedChange={(v: boolean) => setForm((f) => ({ ...f, requireFixedTcpPort: v }))}
                    />
                    <span className="font-medium text-content-primary">Bắt buộc TCP Port cố định</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2.5">
                    <Switch
                      checked={form.allowLoopbackInDevTest}
                      onCheckedChange={(v: boolean) => setForm((f) => ({ ...f, allowLoopbackInDevTest: v }))}
                    />
                    <span className="font-medium text-content-primary">Cho phép Loopback (Dev/Test)</span>
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>
      </Modal>

      {/* Connection Test Result Modal */}
      <Modal
        open={Boolean(testResultModal)}
        onClose={() => setTestResultModal(null)}
        title={`Kết quả kiểm tra kết nối & xác minh Read-Only — ${testResultModal?.dataSourceCode ?? ''}`}
        size="lg"
        footer={<Button onClick={() => setTestResultModal(null)}>Đóng</Button>}
      >
        {testResultModal && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-muted/40 p-3 text-xs">
              <div className="flex items-center gap-2">
                <Badge variant={getHealthBadge(testResultModal.overallHealth).variant}>
                  {testResultModal.overallHealth}
                </Badge>
                <Badge variant={getRoBadge(testResultModal.readOnlyVerificationStatus).variant}>
                  {testResultModal.readOnlyVerificationStatus}
                </Badge>
                <span className="text-content-secondary">
                  Độ trễ: <strong>{testResultModal.latencyMs} ms</strong>
                </span>
              </div>
              <Badge variant={testResultModal.eligibleForActivation ? 'success' : 'danger'}>
                {testResultModal.eligibleForActivation ? 'Đủ điều kiện kích hoạt' : 'Chưa đủ điều kiện kích hoạt'}
              </Badge>
            </div>

            <div className="space-y-2">
              {renderCheckRow('1. Network Authorization (Allowlist & Fixed TCP)', testResultModal.networkAuthorization)}
              {renderCheckRow('2. Connection Availability', testResultModal.connectionAvailability)}
              {renderCheckRow('3. Authentication', testResultModal.authentication)}
              {renderCheckRow('4. Database Identity', testResultModal.databaseIdentity)}
              {renderCheckRow('5. TLS Verification', testResultModal.tlsVerification)}
              {renderCheckRow('6. Discovery Permissions (Metadata)', testResultModal.discoveryPermissions)}
              {renderCheckRow('7. Runtime Read-Only Permissions', testResultModal.runtimeReadOnlyPermissions)}
            </div>

            {testResultModal.errors.length > 0 && (
              <div className="rounded-lg border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
                <div className="font-semibold">Lỗi cần khắc phục:</div>
                <ul className="mt-1 list-disc pl-4 space-y-0.5">
                  {testResultModal.errors.map((e, i) => (
                    <li key={i}>{e}</li>
                  ))}
                </ul>
              </div>
            )}

            {testResultModal.warnings.length > 0 && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                <div className="font-semibold">Cảnh báo bảo mật / vận hành:</div>
                <ul className="mt-1 list-disc pl-4 space-y-0.5">
                  {testResultModal.warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Detail Modal */}
      <Modal
        open={Boolean(detailModal)}
        onClose={() => setDetailModal(null)}
        title={`Chi tiết nguồn dữ liệu — ${detailModal?.summary.dataSourceCode ?? ''}`}
        size="lg"
        footer={<Button onClick={() => setDetailModal(null)}>Đóng</Button>}
      >
        {detailModal && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-background/50 p-3">
              <div><span className="text-content-secondary">Tên nguồn:</span> <strong>{detailModal.summary.dataSourceName}</strong></div>
              <div><span className="text-content-secondary">Provider:</span> <strong>{detailModal.summary.databaseProvider}</strong></div>
              <div><span className="text-content-secondary">Host / Port:</span> <code>{detailModal.summary.serverHost}:{detailModal.summary.port}</code></div>
              <div><span className="text-content-secondary">Database:</span> <code>{detailModal.summary.databaseName}</code></div>
              <div><span className="text-content-secondary">Discovery Ref:</span> <code>{detailModal.discoveryCredentialReference || '—'}</code></div>
              <div><span className="text-content-secondary">Runtime Ref:</span> <code>{detailModal.runtimeCredentialReference || '—'}</code></div>
              <div><span className="text-content-secondary">TLS Mode:</span> <strong>{detailModal.summary.encryptionMode}</strong></div>
              <div><span className="text-content-secondary">Cloud Policy:</span> <strong>{detailModal.summary.defaultCloudPolicy}</strong></div>
            </div>
            {detailModal.lastTestResult && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setTestResultModal(detailModal.lastTestResult!);
                  setDetailModal(null);
                }}
              >
                Xem kết quả kiểm tra gần nhất ({formatDateTime(detailModal.lastTestResult.testedAt)})
              </Button>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
