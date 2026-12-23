import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  Check,
  Code2,
  Copy,
  KeyRound,
  Link2,
  Lock,
  PlugZap,
  Search,
  Shield,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { Badge, Button, Drawer, Input, Select, Switch } from '@/components/ui';
import { gatewayService } from '@/services/gatewayService';
import { toast } from '@/stores/toastStore';
import type { ConnectedApplication } from '@/types';

interface Props {
  application: ConnectedApplication | null;
  onClose: () => void;
}

type TabKey = 'overview' | 'connections' | 'auth' | 'identity' | 'tools';

const HTTP_METHOD_STYLES: Record<string, string> = {
  GET: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
  POST: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/20',
  PUT: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20',
  PATCH: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20',
  DELETE: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20',
};

export const ApplicationGatewayDrawer: React.FC<Props> = ({ application, onClose }) => {
  const qc = useQueryClient();
  const [tab, setTab] = useState<TabKey>('overview');
  const [toolSearch, setToolSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Connection form state
  const [connCode, setConnCode] = useState('PRIMARY_API');
  const [connName, setConnName] = useState('Kết nối API chính');
  const [connEnv, setConnEnv] = useState('Development');
  const [connBaseUrl, setConnBaseUrl] = useState('https://internal-api.vinhgia.local');
  const [connPrefixes, setConnPrefixes] = useState('/api/');
  const [connAllowLoopback, setConnAllowLoopback] = useState(false);
  const [connEnabled, setConnEnabled] = useState(false);

  // Auth Profile form state
  const [profCode, setProfCode] = useState('DEFAULT_AUTH');
  const [profName, setProfName] = useState('Cấu hình xác thực chính');
  const [profType, setProfType] = useState('BearerToken');
  const [profSecretRef, setProfSecretRef] = useState('');
  const [profHeaderName, setProfHeaderName] = useState('X-API-Key');

  // Identity Mapping form state
  const [mapUserId, setMapUserId] = useState('');
  const [mapEmpCode, setMapEmpCode] = useState('');
  const [mapDept, setMapDept] = useState('');
  const [mapScope, setMapScope] = useState('Department');
  const [mapPerms, setMapPerms] = useState('sales.revenue.read');

  const appId = application?.id ?? '';

  const { data: connections = [], refetch: refetchConns } = useQuery({
    queryKey: ['app-connections', appId],
    queryFn: () => gatewayService.getConnections(appId),
    enabled: Boolean(appId),
  });

  const { data: authProfiles = [], refetch: refetchAuth } = useQuery({
    queryKey: ['app-auth-profiles', appId],
    queryFn: () => gatewayService.getAuthProfiles(appId),
    enabled: Boolean(appId),
  });

  const { data: mappings = [], refetch: refetchMappings } = useQuery({
    queryKey: ['app-identity-mappings', appId],
    queryFn: () => gatewayService.getIdentityMappings(appId),
    enabled: Boolean(appId),
  });

  const { data: appTools } = useQuery({
    queryKey: ['app-gateway-tools', application?.applicationCode],
    queryFn: () =>
      gatewayService.getApiTools({ applicationCode: application?.applicationCode, pageSize: 50 }),
    enabled: Boolean(appId),
  });

  const testConnMutation = useMutation({
    mutationFn: (connectionId?: string) => gatewayService.testConnection(appId, connectionId),
    onSuccess: (res) => {
      refetchConns();
      qc.invalidateQueries({ queryKey: ['admin-applications'] });
      if (res.isSuccess) toast.success('Kiểm tra kết nối thành công', res.message);
      else toast.error('Kiểm tra kết nối thất bại', res.message);
    },
    onError: (e: unknown) =>
      toast.error(
        'Lỗi kiểm tra kết nối',
        e instanceof Error ? e.message : 'Vui lòng thử lại.',
      ),
  });

  const saveConnMutation = useMutation({
    mutationFn: () =>
      gatewayService.saveConnection(appId, {
        connectionCode: connCode,
        connectionName: connName,
        environment: connEnv,
        baseUrl: connBaseUrl,
        allowedPathPrefixes: connPrefixes
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        allowLoopbackForMock: connAllowLoopback,
        isEnabled: connEnabled,
      }),
    onSuccess: () => {
      refetchConns();
      toast.success('Đã lưu API Connection');
    },
    onError: (e: unknown) =>
      toast.error(
        'Không thể lưu Connection',
        e instanceof Error ? e.message : 'Kiểm tra lại URL/Allowlist.',
      ),
  });

  const saveAuthMutation = useMutation({
    mutationFn: () =>
      gatewayService.saveAuthProfile(appId, {
        profileCode: profCode,
        profileName: profName,
        authType: profType,
        secretReferenceKey: profSecretRef || undefined,
        headerName: profHeaderName || undefined,
        isActive: true,
      }),
    onSuccess: () => {
      refetchAuth();
      toast.success('Đã lưu Authentication Profile (chỉ lưu Secret Reference)');
    },
  });

  const saveMapMutation = useMutation({
    mutationFn: () =>
      gatewayService.saveIdentityMapping(appId, {
        vaiUserId: mapUserId.trim(),
        employeeCode: mapEmpCode.trim(),
        departmentScope: mapDept.trim() || undefined,
        allowedScopeMode: mapScope,
        businessPermissions: mapPerms
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        isActive: true,
      }),
    onSuccess: () => {
      refetchMappings();
      toast.success('Đã lưu ánh xạ định danh & phạm vi dữ liệu');
    },
  });

  const allTools = appTools?.items ?? [];

  const filteredTools = useMemo(() => {
    const keyword = toolSearch.trim().toLowerCase();
    if (!keyword) return allTools;
    return allTools.filter(
      (t) =>
        t.toolName.toLowerCase().includes(keyword) ||
        t.toolCode.toLowerCase().includes(keyword) ||
        t.functionName.toLowerCase().includes(keyword) ||
        t.endpointPath.toLowerCase().includes(keyword),
    );
  }, [allTools, toolSearch]);

  const publishedCount = useMemo(
    () => allTools.filter((t) => t.isPublished).length,
    [allTools],
  );
  const enabledCount = useMemo(
    () => allTools.filter((t) => t.isEnabled).length,
    [allTools],
  );

  const handleCopyEndpoint = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === id ? null : prev));
    }, 1500);
  };

  if (!application) return null;

  const tabs: Array<{
    id: TabKey;
    label: string;
    count?: number;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'overview', label: 'Tổng quan', icon: Activity },
    { id: 'connections', label: 'Kết nối', count: connections.length, icon: Link2 },
    { id: 'auth', label: 'Xác thực', count: authProfiles.length, icon: KeyRound },
    { id: 'identity', label: 'Phân quyền', count: mappings.length, icon: ShieldCheck },
    {
      id: 'tools',
      label: 'API Tools',
      count: appTools?.total ?? application.allowedTools.length,
      icon: Wrench,
    },
  ];

  return (
    <Drawer
      open={Boolean(application)}
      onClose={onClose}
      widthClassName="max-w-2xl"
      title={`Cấu hình Gateway: ${application.applicationName}`}
      description={`${application.applicationCode} · ${application.department}`}
    >
      <div className="space-y-5">
        {/* Segmented Single-Row Navigation */}
        <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-border bg-background p-1">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all ${
                  active
                    ? 'bg-primary text-white shadow-sm'
                    : 'text-content-secondary hover:bg-surface hover:text-content-primary'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{t.label}</span>
                {typeof t.count === 'number' && (
                  <span
                    className={`ml-0.5 inline-flex h-4 min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-semibold ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-border/70 text-content-secondary'
                    }`}
                  >
                    {t.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* TAB 1: OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-surface p-3.5 shadow-card">
                <p className="text-[11px] font-medium uppercase tracking-wide text-content-secondary">
                  Mã ứng dụng
                </p>
                <p className="mt-1.5 font-mono text-sm font-semibold text-content-primary">
                  {application.applicationCode}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-surface p-3.5 shadow-card">
                <p className="text-[11px] font-medium uppercase tracking-wide text-content-secondary">
                  Trạng thái kết nối
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <Badge
                    variant={application.connectionStatus === 'connected' ? 'success' : 'default'}
                    className="whitespace-nowrap"
                  >
                    {application.connectionStatus}
                  </Badge>
                  <Badge
                    variant={application.enabled ? 'primary' : 'default'}
                    className="whitespace-nowrap"
                  >
                    {application.enabled ? 'Đang bật' : 'Đang tắt'}
                  </Badge>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-background p-4 text-xs text-content-secondary">
              <div className="flex items-center gap-2 font-semibold text-content-primary">
                <Shield className="h-4 w-4 text-primary" />
                <span>Chính sách an toàn Gateway</span>
              </div>
              <p className="mt-1.5 leading-relaxed">
                Ứng dụng chỉ có thể được AI truy vấn khi: Ứng dụng đang bật, Connection hợp lệ có
                Host/Port/Path Allowlist, Tool đã Publish &amp; Read-Only, và người dùng có ánh xạ
                định danh hợp lệ ở tab Phân quyền.
              </p>
            </div>

            <div className="flex justify-end">
              <Button
                variant="outline"
                leftIcon={<PlugZap className="h-4 w-4" />}
                isLoading={testConnMutation.isPending}
                onClick={() => testConnMutation.mutate(undefined)}
              >
                Kiểm tra kết nối (Health Check)
              </Button>
            </div>
          </div>
        )}

        {/* TAB 2: CONNECTIONS */}
        {tab === 'connections' && (
          <div className="space-y-4">
            <div className="space-y-2.5">
              {connections.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3.5 shadow-card"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-primary">
                        {c.connectionCode}
                      </span>
                      <span className="text-sm font-semibold text-content-primary">
                        {c.connectionName}
                      </span>
                      <Badge
                        variant={c.isEnabled ? 'success' : 'default'}
                        className="whitespace-nowrap"
                      >
                        {c.environment}
                      </Badge>
                    </div>
                    <p className="mt-1.5 truncate font-mono text-xs text-content-secondary">
                      {c.baseUrl}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-content-secondary">
                      Host: {c.allowedHost}:{c.allowedPort} · Prefixes:{' '}
                      {c.allowedPathPrefixes.join(', ')}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="shrink-0"
                    isLoading={testConnMutation.isPending}
                    onClick={() => testConnMutation.mutate(c.id)}
                  >
                    Test
                  </Button>
                </div>
              ))}
              {connections.length === 0 && (
                <div className="rounded-xl border border-dashed border-border bg-background/60 px-4 py-6 text-center text-xs text-content-secondary">
                  Chưa có API Connection nào được cấu hình.
                </div>
              )}
            </div>

            <div className="space-y-3.5 rounded-xl border border-border bg-surface p-4 shadow-card">
              <p className="text-xs font-semibold uppercase tracking-wide text-content-secondary">
                Thêm / Cập nhật API Connection (Allowlist)
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  label="Mã Connection"
                  value={connCode}
                  onChange={(e) => setConnCode(e.target.value)}
                />
                <Input
                  label="Tên Connection"
                  value={connName}
                  onChange={(e) => setConnName(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  label="Base URL (Admin cố định)"
                  value={connBaseUrl}
                  onChange={(e) => setConnBaseUrl(e.target.value)}
                />
                <Select
                  label="Môi trường"
                  value={connEnv}
                  onChange={setConnEnv}
                  options={[
                    { value: 'Development', label: 'Development' },
                    { value: 'Testing', label: 'Testing (Mock)' },
                    { value: 'Production', label: 'Production' },
                  ]}
                />
              </div>
              <Input
                label="Allowed Path Prefixes (phân cách bằng dấu phẩy)"
                value={connPrefixes}
                onChange={(e) => setConnPrefixes(e.target.value)}
              />
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <Switch
                  checked={connEnabled}
                  onCheckedChange={setConnEnabled}
                  label="Bật Connection"
                />
                <Switch
                  checked={connAllowLoopback}
                  onCheckedChange={setConnAllowLoopback}
                  label="Cho phép Loopback (chỉ Mock/Test)"
                />
              </div>
              <div className="flex justify-end pt-1">
                <Button
                  size="sm"
                  isLoading={saveConnMutation.isPending}
                  onClick={() => saveConnMutation.mutate()}
                >
                  Lưu Connection
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: AUTH */}
        {tab === 'auth' && (
          <div className="space-y-4">
            <div className="space-y-2.5">
              {authProfiles.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-border bg-surface p-3.5 shadow-card"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-sm font-semibold text-content-primary">
                        {p.profileName}
                      </span>
                      <span className="ml-2 font-mono text-xs text-content-secondary">
                        {p.profileCode}
                      </span>
                    </div>
                    <Badge
                      variant={p.isSecretConfigured ? 'success' : 'warning'}
                      className="shrink-0 whitespace-nowrap"
                    >
                      {p.isSecretConfigured ? 'Secret Ref sẵn sàng' : 'Chưa có Secret Value'}
                    </Badge>
                  </div>
                  <p className="mt-1.5 font-mono text-xs text-content-secondary">
                    AuthType: {p.authType} · SecretRef: {p.secretReferenceKey ?? 'None'}
                  </p>
                </div>
              ))}
              {authProfiles.length === 0 && (
                <div className="rounded-xl border border-dashed border-border bg-background/60 px-4 py-6 text-center text-xs text-content-secondary">
                  Chưa có Authentication Profile nào được khai báo.
                </div>
              )}
            </div>

            <div className="space-y-3.5 rounded-xl border border-border bg-surface p-4 shadow-card">
              <p className="text-xs font-semibold uppercase tracking-wide text-content-secondary">
                Khai báo Authentication Profile (KHÔNG lưu bí mật plaintext)
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  label="Mã Profile"
                  value={profCode}
                  onChange={(e) => setProfCode(e.target.value)}
                />
                <Input
                  label="Tên Profile"
                  value={profName}
                  onChange={(e) => setProfName(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Select
                  label="Cơ chế xác thực"
                  value={profType}
                  onChange={setProfType}
                  options={[
                    { value: 'None', label: 'None (chỉ Mock/Test)' },
                    { value: 'StaticApiKey', label: 'Static API Key' },
                    { value: 'BearerToken', label: 'Bearer Token' },
                    { value: 'OAuth2ClientCredentials', label: 'OAuth2 Client Credentials' },
                    { value: 'DelegatedUser', label: 'Delegated User Auth' },
                  ]}
                />
                <Input
                  label="Secret Reference Key (User Secrets / Vault)"
                  value={profSecretRef}
                  onChange={(e) => setProfSecretRef(e.target.value)}
                  placeholder="VD: Gateway:VSales:ApiKey"
                />
              </div>
              <Input
                label="Header Name (nếu dùng StaticApiKey)"
                value={profHeaderName}
                onChange={(e) => setProfHeaderName(e.target.value)}
              />
              <div className="flex justify-end pt-1">
                <Button
                  size="sm"
                  isLoading={saveAuthMutation.isPending}
                  onClick={() => saveAuthMutation.mutate()}
                >
                  Lưu Auth Profile
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: IDENTITY MAPPINGS */}
        {tab === 'identity' && (
          <div className="space-y-4">
            <div className="space-y-2.5">
              {mappings.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl border border-border bg-surface p-3.5 text-xs shadow-card"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-content-primary">
                      {m.employeeCode} · Scope: {m.allowedScopeMode}
                    </span>
                    <Badge
                      variant={m.isActive ? 'success' : 'default'}
                      className="shrink-0 whitespace-nowrap"
                    >
                      {m.isActive ? 'Active' : 'Disabled'}
                    </Badge>
                  </div>
                  <p className="mt-1.5 font-mono text-content-secondary">
                    UserId: {m.vaiUserId}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-content-secondary">
                    Perms: {m.businessPermissions.join(', ') || 'Không có'}
                  </p>
                </div>
              ))}
              {mappings.length === 0 && (
                <div className="rounded-xl border border-dashed border-border bg-background/60 px-4 py-6 text-center text-xs text-content-secondary">
                  Chưa có ánh xạ định danh người dùng nào.
                </div>
              )}
            </div>

            <div className="space-y-3.5 rounded-xl border border-border bg-surface p-4 shadow-card">
              <p className="text-xs font-semibold uppercase tracking-wide text-content-secondary">
                Ánh xạ định danh &amp; Phạm vi dữ liệu người dùng
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  label="V-AI UserId (GUID)"
                  value={mapUserId}
                  onChange={(e) => setMapUserId(e.target.value)}
                  placeholder="GUID người dùng V-AI"
                />
                <Input
                  label="Mã nhân viên (EmployeeCode)"
                  value={mapEmpCode}
                  onChange={(e) => setMapEmpCode(e.target.value)}
                  placeholder="VD: VG-0012"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Select
                  label="Phạm vi dữ liệu (Data Scope)"
                  value={mapScope}
                  onChange={setMapScope}
                  options={[
                    { value: 'Self', label: 'Self (Chỉ dữ liệu cá nhân)' },
                    { value: 'Department', label: 'Department (Phòng ban)' },
                    { value: 'Organization', label: 'Organization (Đơn vị)' },
                    { value: 'Company', label: 'Company (Toàn công ty)' },
                    { value: 'Explicit', label: 'Explicit (Theo quyền cụ thể)' },
                  ]}
                />
                <Input
                  label="Phòng ban / Scope"
                  value={mapDept}
                  onChange={(e) => setMapDept(e.target.value)}
                  placeholder="VD: SALES"
                />
              </div>
              <Input
                label="Business Permissions (phân cách dấu phẩy)"
                value={mapPerms}
                onChange={(e) => setMapPerms(e.target.value)}
                placeholder="sales.revenue.read, production.purchase.read"
              />
              <div className="flex justify-end pt-1">
                <Button
                  size="sm"
                  isLoading={saveMapMutation.isPending}
                  onClick={() => saveMapMutation.mutate()}
                >
                  Lưu ánh xạ định danh
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: API TOOLS */}
        {tab === 'tools' && (
          <div className="space-y-3.5">
            {allTools.length > 0 && (
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-content-secondary" />
                  <input
                    type="text"
                    value={toolSearch}
                    onChange={(e) => setToolSearch(e.target.value)}
                    placeholder="Tìm tool theo tên, function hoặc endpoint..."
                    className="h-8 w-full rounded-lg border border-border bg-surface pl-8 pr-3 text-xs text-content-primary placeholder:text-content-secondary/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
                  />
                </div>
                <div className="flex shrink-0 items-center gap-2 text-[11px] text-content-secondary">
                  <span className="rounded-md border border-border bg-background px-2 py-1">
                    Published:{' '}
                    <strong className="font-semibold text-content-primary">
                      {publishedCount}/{allTools.length}
                    </strong>
                  </span>
                  <span className="rounded-md border border-border bg-background px-2 py-1">
                    Đang bật:{' '}
                    <strong className="font-semibold text-primary">
                      {enabledCount}/{allTools.length}
                    </strong>
                  </span>
                </div>
              </div>
            )}

            <div className="space-y-2.5">
              {filteredTools.map((t) => {
                const method = (t.httpMethod || 'GET').toUpperCase();
                const methodClass =
                  HTTP_METHOD_STYLES[method] ??
                  'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20';
                const showSeparateCode = Boolean(t.toolCode && t.toolCode !== t.functionName);
                const isCopied = copiedId === t.id;

                return (
                  <div
                    key={t.id}
                    className="group rounded-xl border border-border bg-surface p-3.5 shadow-card transition-all hover:border-primary/40"
                  >
                    {/* Header: Name + Non-wrapping Status Badges */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <h4 className="text-sm font-semibold leading-snug text-content-primary">
                          {t.toolName}
                        </h4>
                        {t.description && t.description !== t.toolName && (
                          <p className="mt-0.5 line-clamp-1 text-xs text-content-secondary">
                            {t.description}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <Badge
                          variant={t.isPublished ? 'success' : 'warning'}
                          className="whitespace-nowrap rounded-md px-2 py-0.5 text-[11px]"
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              t.isPublished ? 'bg-success' : 'bg-warning'
                            }`}
                          />
                          {t.isPublished ? `v${t.version} · Published` : 'Draft'}
                        </Badge>
                        <Badge
                          variant={t.isEnabled ? 'primary' : 'default'}
                          className="whitespace-nowrap rounded-md px-2 py-0.5 text-[11px]"
                        >
                          {t.isEnabled ? 'Bật' : 'Tắt'}
                        </Badge>
                      </div>
                    </div>

                    {/* Endpoint Strip */}
                    <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-border/80 bg-background px-2.5 py-1.5">
                      <span
                        className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wide ${methodClass}`}
                      >
                        {method}
                      </span>
                      <code
                        className="min-w-0 flex-1 truncate font-mono text-xs text-content-primary"
                        title={t.endpointPath}
                      >
                        {t.endpointPath}
                      </code>
                      <button
                        type="button"
                        onClick={() => handleCopyEndpoint(t.id, `${method} ${t.endpointPath}`)}
                        className="shrink-0 rounded p-1 text-content-secondary opacity-70 transition-colors hover:bg-surface hover:text-content-primary group-hover:opacity-100"
                        title="Sao chép endpoint"
                        aria-label="Sao chép endpoint"
                      >
                        {isCopied ? (
                          <Check className="h-3.5 w-3.5 text-success" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>

                    {/* Technical Metadata Footer */}
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-content-secondary">
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Code2 className="h-3 w-3 shrink-0 text-content-secondary/80" />
                        <span>{t.functionName}</span>
                      </span>
                      {showSeparateCode && (
                        <span className="font-mono text-content-secondary/80">
                          code: {t.toolCode}
                        </span>
                      )}
                      {t.isReadOnly && (
                        <span className="inline-flex items-center gap-1 rounded bg-background px-1.5 py-0.5 text-[10px] font-medium text-content-secondary">
                          <Lock className="h-2.5 w-2.5" />
                          Read-only
                        </span>
                      )}
                      {t.dataScopeMode && (
                        <span className="rounded bg-background px-1.5 py-0.5 text-[10px] font-medium text-content-secondary">
                          Scope: {t.dataScopeMode}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}

              {allTools.length === 0 && (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background/60 px-4 py-8 text-center">
                  <Wrench className="h-6 w-6 text-content-secondary/60" />
                  <p className="mt-2 text-xs font-medium text-content-primary">
                    Chưa có API Tool nào gắn với ứng dụng này
                  </p>
                  <p className="mt-0.5 text-[11px] text-content-secondary">
                    Hãy khai báo hoặc import OpenAPI trong mục Quản lý API Tools.
                  </p>
                </div>
              )}

              {allTools.length > 0 && filteredTools.length === 0 && (
                <div className="rounded-xl border border-dashed border-border bg-background/60 px-4 py-6 text-center text-xs text-content-secondary">
                  Không tìm thấy tool nào khớp với &ldquo;{toolSearch}&rdquo;.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </Drawer>
  );
};
