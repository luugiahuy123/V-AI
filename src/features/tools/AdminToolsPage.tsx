import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  FileUp,
  History,
  MoreHorizontal,
  Pencil,
  Play,
  Plus,
  Rocket,
  ShieldCheck,
} from 'lucide-react';
import {
  Badge,
  Button,
  DropdownMenu,
  Input,
  Modal,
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
  type DataTableColumn,
} from '@/components/common';
import { integrationService } from '@/services/integrationService';
import {
  gatewayService,
  type GatewayApiToolDto,
  type OpenApiImportResultDto,
  type ToolExecutionResultDto,
  type ToolValidationReportDto,
} from '@/services/gatewayService';
import { toast } from '@/stores/toastStore';

export const AdminToolsPage: React.FC = () => {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [appFilter, setAppFilter] = useState('all');

  // Create / Edit Tool Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<GatewayApiToolDto | null>(null);
  const [form, setForm] = useState({
    applicationId: '',
    toolCode: '',
    functionName: '',
    toolName: '',
    description: '',
    httpMethod: 'GET',
    endpointPath: '/api/v1/summary',
    permissionCode: 'CHAT:USE',
    requiredBusinessPermission: '',
    dataScopeMode: 'Explicit',
    dataClassification: 'Internal',
    responseMode: 'DirectOrSynthesis',
    responseTemplate: '',
    inputSchemaJson: '{\n  "type": "object",\n  "properties": {},\n  "additionalProperties": false\n}',
    outputSchemaJson: '{\n  "type": "object",\n  "properties": {}\n}',
    parameterMappingsJson: '[]',
    responseProjectionJson: '{}',
    timeoutMs: 15000,
    rateLimitPerMinute: 30,
    cacheTtlSeconds: 0,
    businessEntity: '',
  });

  // 3-Mode Playground Modal
  const [playgroundTool, setPlaygroundTool] = useState<GatewayApiToolDto | null>(null);
  const [pgTab, setPgTab] = useState<'validate' | 'execute' | 'logs'>('validate');
  const [pgArgsJson, setPgArgsJson] = useState('{}');
  const [pgQuestion, setPgQuestion] = useState('Doanh số tháng 11/2026 là bao nhiêu?');
  const [validationReport, setValidationReport] = useState<ToolValidationReportDto | null>(null);
  const [execResult, setExecResult] = useState<ToolExecutionResultDto | null>(null);

  // OpenAPI Import Modal
  const [importOpen, setImportOpen] = useState(false);
  const [importAppId, setImportAppId] = useState('');
  const [importJson, setImportJson] = useState('');
  const [importPreview, setImportPreview] = useState<OpenApiImportResultDto | null>(null);

  const { data: appsData } = useQuery({
    queryKey: ['apps-for-gateway-tools'],
    queryFn: () => integrationService.getApplications({ pageSize: 50 }),
  });

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-tools', search, appFilter],
    queryFn: () => gatewayService.getApiTools({ search, applicationCode: appFilter, pageSize: 50 }),
  });

  const { data: executionLogs = [], refetch: refetchLogs } = useQuery({
    queryKey: ['tool-executions', playgroundTool?.id],
    queryFn: () => gatewayService.getToolExecutions(playgroundTool!.id, 30),
    enabled: Boolean(playgroundTool) && pgTab === 'logs',
  });

  const openEditModal = (tool: GatewayApiToolDto | null) => {
    setEditing(tool);
    if (tool) {
      setForm({
        applicationId: tool.applicationId,
        toolCode: tool.toolCode,
        functionName: tool.functionName,
        toolName: tool.toolName,
        description: tool.description,
        httpMethod: tool.httpMethod,
        endpointPath: tool.endpointPath,
        permissionCode: tool.permissionCode,
        requiredBusinessPermission: tool.requiredBusinessPermission ?? '',
        dataScopeMode: tool.dataScopeMode,
        dataClassification: tool.dataClassification,
        responseMode: tool.responseMode,
        responseTemplate: tool.responseTemplate ?? '',
        inputSchemaJson: tool.inputSchemaJson,
        outputSchemaJson: tool.outputSchemaJson,
        parameterMappingsJson: tool.parameterMappingsJson,
        responseProjectionJson: tool.responseProjectionJson,
        timeoutMs: tool.timeoutMs,
        rateLimitPerMinute: tool.rateLimitPerMinute,
        cacheTtlSeconds: tool.cacheTtlSeconds,
        businessEntity: tool.businessEntity ?? '',
      });
    } else {
      setForm({
        applicationId: appsData?.items[0]?.id ?? '',
        toolCode: '',
        functionName: '',
        toolName: '',
        description: '',
        httpMethod: 'GET',
        endpointPath: '/api/v1/summary',
        permissionCode: 'CHAT:USE',
        requiredBusinessPermission: '',
        dataScopeMode: 'Explicit',
        dataClassification: 'Internal',
        responseMode: 'DirectOrSynthesis',
        responseTemplate: '',
        inputSchemaJson: '{\n  "type": "object",\n  "properties": {},\n  "additionalProperties": false\n}',
        outputSchemaJson: '{\n  "type": "object",\n  "properties": {}\n}',
        parameterMappingsJson: '[]',
        responseProjectionJson: '{}',
        timeoutMs: 15000,
        rateLimitPerMinute: 30,
        cacheTtlSeconds: 0,
        businessEntity: '',
      });
    }
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: () =>
      gatewayService.saveApiTool({
        id: editing?.id,
        ...form,
        isReadOnly: true,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-tools'] });
      toast.success(editing ? 'Đã cập nhật API Tool' : 'Đã tạo API Tool (Draft)');
      setModalOpen(false);
    },
    onError: (e: unknown) => toast.error('Không thể lưu API Tool', e instanceof Error ? e.message : 'Kiểm tra lại JSON Schema / ReadOnly.'),
  });

  const publishMutation = useMutation({
    mutationFn: ({ id, published }: { id: string; published: boolean }) => gatewayService.publishTool(id, published),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['admin-tools'] });
      toast.success(vars.published ? 'Đã Publish API Tool (tạo Version snapshot)' : 'Đã chuyển Tool về Draft');
    },
    onError: (e: unknown) => toast.error('Không thể Publish Tool', e instanceof Error ? e.message : 'Kiểm tra cấu hình Tool.'),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) => gatewayService.setToolEnabled(id, enabled),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-tools'] });
      toast.success('Đã cập nhật trạng thái Tool');
    },
  });

  const validateMutation = useMutation({
    mutationFn: (id: string) => gatewayService.validateTool(id),
    onSuccess: (res) => setValidationReport(res),
  });

  const executeMutation = useMutation({
    mutationFn: (id: string) =>
      gatewayService.testExecuteTool(id, {
        argumentsJson: pgArgsJson,
        naturalQuestion: pgQuestion,
        bypassCache: true,
      }),
    onSuccess: (res) => {
      setExecResult(res);
      refetchLogs();
    },
    onError: (e: unknown) => toast.error('Lỗi thực thi Tool Playground', e instanceof Error ? e.message : 'Vui lòng thử lại.'),
  });

  const importMutation = useMutation({
    mutationFn: (createDraftTools: boolean) =>
      gatewayService.importOpenApi({
        applicationId: importAppId || appsData?.items[0]?.id || '',
        openApiJson: importJson,
        createDraftTools,
      }),
    onSuccess: (res, created) => {
      setImportPreview(res);
      if (created) {
        qc.invalidateQueries({ queryKey: ['admin-tools'] });
        toast.success(`Đã tạo ${res.createdDraftToolsCount} Draft Tool (Disabled / Unpublished)`);
      }
    },
    onError: (e: unknown) => toast.error('Không thể phân tích OpenAPI JSON', e instanceof Error ? e.message : 'JSON không hợp lệ.'),
  });

  const columns: DataTableColumn<GatewayApiToolDto>[] = [
    {
      key: 'tool',
      header: 'API Tool & FunctionName',
      render: (row) => {
        const fnName = row.functionName || row.toolCode;
        const showCode = Boolean(row.toolCode && row.toolCode !== fnName);
        return (
          <div className="min-w-0">
            <div className="font-semibold text-content-primary">{row.toolName}</div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 font-mono text-xs text-content-secondary">
              <span className="text-primary">fn: {fnName}</span>
              {showCode && <span className="text-[11px] text-content-muted">({row.toolCode})</span>}
            </div>
          </div>
        );
      },
    },
    {
      key: 'app',
      header: 'Ứng dụng / Endpoint',
      render: (row) => {
        const method = (row.httpMethod || 'GET').toUpperCase();
        const methodClass =
          method === 'GET'
            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20'
            : method === 'POST'
              ? 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/20'
              : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20';
        return (
          <div className="max-w-xs space-y-1">
            <Badge variant="outline">{row.applicationCode}</Badge>
            <div className="flex items-center gap-1.5 font-mono text-xs">
              <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-bold ${methodClass}`}>
                {method}
              </span>
              <span className="truncate text-content-secondary" title={row.endpointPath}>
                {row.endpointPath}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      key: 'policy',
      header: 'Chế độ & Phạm vi',
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          <Badge variant={row.isPublished ? 'success' : 'warning'}>
            {row.isPublished ? `Published v${row.version}` : 'Draft'}
          </Badge>
          <Badge variant="primary">{row.responseMode}</Badge>
          <Badge variant="default">{row.dataScopeMode}</Badge>
        </div>
      ),
    },
    {
      key: 'enabled',
      header: 'Bật / Tắt',
      render: (row) => (
        <Switch checked={row.isEnabled} onCheckedChange={(val) => toggleMutation.mutate({ id: row.id, enabled: val })} />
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
                key: 'playground',
                label: 'Tool Playground (Validate / Test / Logs)',
                icon: <Play className="h-4 w-4 text-primary" />,
                onClick: () => {
                  setPlaygroundTool(row);
                  setPgTab('validate');
                  setValidationReport(null);
                  setExecResult(null);
                },
              },
              {
                key: 'publish',
                label: row.isPublished ? 'Chuyển về Draft (Unpublish)' : 'Publish Tool (Tạo Version)',
                icon: <Rocket className="h-4 w-4 text-emerald-600" />,
                onClick: () => publishMutation.mutate({ id: row.id, published: !row.isPublished }),
              },
              {
                key: 'edit',
                label: 'Chỉnh sửa cấu hình',
                icon: <Pencil className="h-4 w-4" />,
                onClick: () => openEditModal(row),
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
        title="API Tools Registry & Playground (Phase 08.1)"
        subtitle="Quản lý danh mục Read-Only Business API Tools, Parameter Mapping, Response Projection, Direct Response Template và OpenAPI Import có kiểm soát."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              leftIcon={<FileUp className="h-4 w-4" />}
              onClick={() => {
                setImportPreview(null);
                setImportAppId(appsData?.items[0]?.id ?? '');
                setImportOpen(true);
              }}
            >
              Import OpenAPI (Draft)
            </Button>
            <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => openEditModal(null)}>
              Tạo API Tool
            </Button>
          </div>
        }
      />

      <FilterBar
        onReset={() => {
          setSearch('');
          setAppFilter('all');
        }}
      >
        <SearchInput value={search} onChange={setSearch} placeholder="Tìm mã Tool, FunctionName, endpoint..." className="w-full sm:w-80" />
        <div className="w-full sm:w-56">
          <Select
            value={appFilter}
            onChange={setAppFilter}
            options={[
              { value: 'all', label: 'Tất cả ứng dụng' },
              ...(appsData?.items ?? []).map((a) => ({ value: a.applicationCode, label: a.applicationName })),
            ]}
          />
        </div>
      </FilterBar>

      {isError ? (
        <ErrorState message={error instanceof Error ? error.message : undefined} onRetry={() => refetch()} />
      ) : (
        <DataTable columns={columns} data={data?.items ?? []} rowKey={(r) => r.id} isLoading={isLoading} />
      )}

      {/* Create / Edit Tool Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Cấu hình Tool: ${editing.toolCode}` : 'Khai báo API Tool mới (Read-Only)'}
        size="xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Hủy</Button>
            <Button onClick={() => saveMutation.mutate()} isLoading={saveMutation.isPending}>Lưu API Tool</Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select
            label="Ứng dụng đích"
            value={form.applicationId}
            onChange={(v) => setForm((s) => ({ ...s, applicationId: v }))}
            options={(appsData?.items ?? []).map((a) => ({ value: a.id, label: `${a.applicationName} (${a.applicationCode})` }))}
          />
          <Input label="Tool Code (nội bộ, vd: sales.revenue.summary)" value={form.toolCode} onChange={(e) => setForm((s) => ({ ...s, toolCode: e.target.value }))} />
          <Input label="Tên hiển thị" value={form.toolName} onChange={(e) => setForm((s) => ({ ...s, toolName: e.target.value }))} />
          <Input label="OpenAI FunctionName (chuẩn hóa)" value={form.functionName} onChange={(e) => setForm((s) => ({ ...s, functionName: e.target.value }))} placeholder="Tự chuẩn hóa nếu để trống" />
          <Select
            label="HttpMethod (Read-Only)"
            value={form.httpMethod}
            onChange={(v) => setForm((s) => ({ ...s, httpMethod: v }))}
            options={[
              { value: 'GET', label: 'GET (Khuyến nghị)' },
              { value: 'POST', label: 'POST (Chỉ truy vấn Read-Only)' },
            ]}
          />
          <Input label="Relative Endpoint Path" value={form.endpointPath} onChange={(e) => setForm((s) => ({ ...s, endpointPath: e.target.value }))} />
          <Select
            label="Chế độ trả lời (Response Mode)"
            value={form.responseMode}
            onChange={(v) => setForm((s) => ({ ...s, responseMode: v }))}
            options={[
              { value: 'DirectResponse', label: 'DIRECT_RESPONSE (0 VNĐ OpenAI)' },
              { value: 'DirectOrSynthesis', label: 'Direct hoặc AI Synthesis' },
              { value: 'AiSynthesis', label: 'AI_SYNTHESIS (Tổng hợp qua OpenAI)' },
            ]}
          />
          <Select
            label="Phạm vi dữ liệu (Data Scope)"
            value={form.dataScopeMode}
            onChange={(v) => setForm((s) => ({ ...s, dataScopeMode: v }))}
            options={[
              { value: 'Self', label: 'Self' },
              { value: 'Department', label: 'Department' },
              { value: 'Organization', label: 'Organization' },
              { value: 'Company', label: 'Company' },
              { value: 'Explicit', label: 'Explicit' },
            ]}
          />
          <div className="sm:col-span-2">
            <Input label="Mô tả nghiệp vụ (gửi cho OpenAI chọn Tool)" value={form.description} onChange={(e) => setForm((s) => ({ ...s, description: e.target.value }))} />
          </div>
          <div className="sm:col-span-2">
            <Textarea label="Direct Response Template (chỉ biến {placeholder})" rows={2} value={form.responseTemplate} onChange={(e) => setForm((s) => ({ ...s, responseTemplate: e.target.value }))} />
          </div>
          <Textarea label="Input JSON Schema" rows={3} value={form.inputSchemaJson} onChange={(e) => setForm((s) => ({ ...s, inputSchemaJson: e.target.value }))} />
          <Textarea label="Response Projection JSON (allowedFields / maxRows)" rows={3} value={form.responseProjectionJson} onChange={(e) => setForm((s) => ({ ...s, responseProjectionJson: e.target.value }))} />
          <div className="sm:col-span-2">
            <Textarea label="Parameter Mappings JSON (ModelArgument / ServerContext / Computed / Constant)" rows={2} value={form.parameterMappingsJson} onChange={(e) => setForm((s) => ({ ...s, parameterMappingsJson: e.target.value }))} />
          </div>
        </div>
      </Modal>

      {/* 3-Mode API Tool Playground Modal */}
      <Modal
        open={Boolean(playgroundTool)}
        onClose={() => setPlaygroundTool(null)}
        title={`API Tool Playground: ${playgroundTool?.toolName ?? ''}`}
        size="xl"
      >
        {playgroundTool && (
          <div className="space-y-4">
            <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-border bg-background p-1">
              {[
                { id: 'validate' as const, label: '1. Validate Config (0 VNĐ)', icon: ShieldCheck },
                { id: 'execute' as const, label: '2. Execute Tool Test', icon: Play },
                { id: 'logs' as const, label: '3. Execution Audit Logs', icon: History },
              ].map((t) => {
                const Icon = t.icon;
                const active = pgTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setPgTab(t.id)}
                    className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                      active
                        ? 'bg-primary text-white shadow-sm'
                        : 'text-content-secondary hover:bg-surface hover:text-content-primary'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {pgTab === 'validate' && (
              <div className="space-y-3">
                <p className="text-xs text-content-secondary">
                  Kiểm tra JSON Schema, FunctionName, Read-Only Policy, PermissionCode và Connection mà KHÔNG gọi API hay OpenAI.
                </p>
                <Button size="sm" isLoading={validateMutation.isPending} onClick={() => validateMutation.mutate(playgroundTool.id)}>
                  Chạy kiểm tra cấu hình
                </Button>
                {validationReport && (
                  <div className="space-y-2 rounded-xl border border-border bg-surface p-3.5 text-xs shadow-card">
                    <div className="flex flex-wrap items-center gap-2">
                      <CheckCircle2 className={`h-4 w-4 shrink-0 ${validationReport.isValid ? 'text-emerald-600' : 'text-red-600'}`} />
                      <span className="font-semibold text-content-primary">{validationReport.isValid ? 'Cấu hình hợp lệ' : 'Cấu hình còn lỗi'}</span>
                      <span className="font-mono text-content-secondary">fn: {validationReport.normalizedFunctionName}</span>
                    </div>
                    {validationReport.errors.map((err, i) => (
                      <p key={i} className="text-red-600">• {err}</p>
                    ))}
                    {validationReport.warnings.map((w, i) => (
                      <p key={i} className="text-amber-600">• Cảnh báo: {w}</p>
                    ))}
                  </div>
                )}
              </div>
            )}

            {pgTab === 'execute' && (
              <div className="space-y-3">
                <Input label="Câu hỏi ngữ cảnh (để Backend tính Date Range Asia/Ho_Chi_Minh)" value={pgQuestion} onChange={(e) => setPgQuestion(e.target.value)} />
                <Textarea label="Model Arguments JSON" rows={3} value={pgArgsJson} onChange={(e) => setPgArgsJson(e.target.value)} />
                <Button size="sm" leftIcon={<Play className="h-4 w-4" />} isLoading={executeMutation.isPending} onClick={() => executeMutation.mutate(playgroundTool.id)}>
                  Thực thi Tool qua Secure Gateway (0 VNĐ OpenAI)
                </Button>
                {execResult && (
                  <div className="space-y-2.5 rounded-xl border border-border bg-surface p-3.5 text-xs shadow-card">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={execResult.isSuccess ? 'success' : 'danger'}>{execResult.status}</Badge>
                      {execResult.httpStatusCode && <Badge variant="outline">HTTP {execResult.httpStatusCode}</Badge>}
                      <Badge variant="default">{execResult.durationMs} ms</Badge>
                      {execResult.citation?.isMockData && <Badge variant="warning">MOCK DATA</Badge>}
                    </div>
                    {execResult.userFriendlyMessage && <p className="text-red-600">{execResult.userFriendlyMessage}</p>}
                    {execResult.directRenderedText && (
                      <div className="rounded-lg border border-border/80 bg-background p-3 text-sm">
                        <p className="mb-1 text-[11px] font-semibold uppercase text-primary">Direct Response Output</p>
                        <p className="whitespace-pre-wrap text-content-primary">{execResult.directRenderedText}</p>
                      </div>
                    )}
                    {execResult.projectedResponse && (
                      <div>
                        <p className="mb-1 font-semibold text-content-primary">Projected &amp; Minimized JSON ({execResult.projectedResponse.rowCount} rows · ~{execResult.projectedResponse.estimatedTokens} tokens)</p>
                        <pre className="max-h-48 overflow-auto rounded-lg bg-slate-950 p-2.5 text-[11px] text-emerald-300">
                          {execResult.projectedResponse.projectedJson}
                        </pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {pgTab === 'logs' && (
              <div className="max-h-80 space-y-2 overflow-auto">
                {executionLogs.map((l) => (
                  <div key={l.executionId} className="rounded-xl border border-border bg-surface p-3 text-xs shadow-card">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-content-primary">{l.executionStatus} · HTTP {l.httpStatusCode ?? '-'} · {l.durationMs} ms</span>
                      <span className="shrink-0 text-content-secondary">{new Date(l.executedAt).toLocaleString('vi-VN')}</span>
                    </div>
                    <p className="mt-1 text-content-secondary">
                      Auth: {l.authorizationResult} · Mode: {l.responseMode} · Rows: {l.resultRowCount} · Cache: {l.cacheHit ? 'Hit' : 'Miss'}
                    </p>
                    {l.errorSummary && <p className="mt-1 text-red-600">{l.errorSummary}</p>}
                  </div>
                ))}
                {executionLogs.length === 0 && (
                  <div className="rounded-xl border border-dashed border-border bg-background/60 px-4 py-6 text-center text-xs text-content-secondary">
                    Chưa có lịch sử thực thi nào.
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* OpenAPI Import Modal */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import OpenAPI / Swagger JSON (Chỉ tạo Draft & Disabled)"
        size="xl"
      >
        <div className="space-y-3">
          <Select
            label="Ứng dụng đích"
            value={importAppId}
            onChange={setImportAppId}
            options={(appsData?.items ?? []).map((a) => ({ value: a.id, label: `${a.applicationName} (${a.applicationCode})` }))}
          />
          <Textarea
            label="Dán nội dung OpenAPI/Swagger JSON (không tải URL từ xa)"
            rows={6}
            value={importJson}
            onChange={(e) => setImportJson(e.target.value)}
            placeholder='{"openapi":"3.0.1","paths":{"/api/sales/summary":{"get":{"operationId":"salesSummary","summary":"Báo cáo doanh số"}}}}'
          />
          <div className="flex gap-2">
            <Button size="sm" variant="outline" isLoading={importMutation.isPending} onClick={() => importMutation.mutate(false)}>
              Phân tích xem trước
            </Button>
            <Button size="sm" isLoading={importMutation.isPending} onClick={() => importMutation.mutate(true)}>
              Tạo Draft Tools (Read-Only, Disabled)
            </Button>
          </div>
          {importPreview && (
            <div className="max-h-64 space-y-2 overflow-auto rounded-xl border border-border bg-surface p-3 text-xs">
              <p className="font-semibold text-content-primary">Tìm thấy {importPreview.parsedOperations.length} operations:</p>
              {importPreview.parsedOperations.map((op, idx) => (
                <div key={idx} className="rounded-lg border border-border/70 bg-background p-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={op.isReadOnlyCandidate ? 'success' : 'warning'}>{op.httpMethod}</Badge>
                    <span className="font-mono font-semibold text-content-primary">{op.path}</span>
                    <span className="font-mono text-content-secondary">fn: {op.suggestedFunctionName}</span>
                  </div>
                  {op.securityWarnings.map((w, wi) => (
                    <p key={wi} className="mt-1 text-amber-600">⚠ {w}</p>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};
