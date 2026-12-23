import React, { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowDownToLine,
  CheckCircle2,
  Coins,
  Layers,
  Save,
  Scale,
  Sliders,
  TrendingUp,
} from 'lucide-react';
import { Badge, Button, Input, Select } from '@/components/ui';
import { finOpsService } from '@/services/finOpsService';
import { dbIntelligenceService, type AgentExecutionLimits } from '@/services/dbIntelligenceService';
import { agentEnterpriseService } from '@/services/agentEnterpriseService';
import { toast } from '@/stores/toastStore';
import { formatCurrencyVnd } from '@/utils/format';

type FinOpsTab = 'forecast' | 'hierarchy' | 'alerts' | 'reconcile' | 'limits';

export const FinOpsControlCenterPanel: React.FC = () => {
  const [tab, setTab] = useState<FinOpsTab>('forecast');
  const [dateRange, setDateRange] = useState('this_month');
  const [scopeFilter, setScopeFilter] = useState('all');

  // Exchange rate form
  const [newRate, setNewRate] = useState('25500');
  const [rateSource, setRateSource] = useState('Tỷ giá tham chiếu Vietcombank / Admin');

  // Reconciliation form
  const [recScope, setRecScope] = useState('V-AI Default Project');
  const [recProviderUsd, setRecProviderUsd] = useState('');
  const [recCreditRefUsd, setRecCreditRefUsd] = useState('');
  const [recNotes, setRecNotes] = useState('');

  // Execution Limits & Per-Run Budget form (persisted in VAI_DB ai_settings)
  const [selectedPolicyAgentId, setSelectedPolicyAgentId] = useState<string>('GLOBAL');
  const [limitsForm, setLimitsForm] = useState<AgentExecutionLimits>({
    maxReasoningRounds: 10,
    maxTotalToolCalls: 20,
    maxSqlExecutions: 8,
    maxParallelToolCalls: 3,
    maxExpressionDepth: 12,
    maxExpressionNodes: 64,
    maxIntermediateRows: 5000,
    maxIntermediateBytes: 4 * 1024 * 1024,
    maxProviderRequests: 10,
    maxDurationSeconds: 60,
    maxCostPerRunVnd: 1000,
    modelProfileCode: 'Standard',
    workingMemoryTtlMinutes: 15,
    analyticalMemoryRetentionDays: 30,
  });

  const { data: availableAgents = [] } = useQuery({
    queryKey: ['finops-available-agents'],
    queryFn: () => agentEnterpriseService.getAvailableAgents(),
    enabled: tab === 'limits',
  });

  const { data: executionPolicy, isLoading: loadingPolicy, refetch: refetchPolicy } = useQuery({
    queryKey: ['finops-execution-policy', selectedPolicyAgentId],
    queryFn: () =>
      dbIntelligenceService.getReasoningToolPolicy(
        selectedPolicyAgentId === 'GLOBAL' ? undefined : selectedPolicyAgentId,
      ),
    enabled: tab === 'limits',
  });

  useEffect(() => {
    if (executionPolicy?.limits) {
      setLimitsForm({
        ...executionPolicy.limits,
        modelProfileCode: executionPolicy.limits.modelProfileCode ?? 'Standard',
        workingMemoryTtlMinutes: executionPolicy.limits.workingMemoryTtlMinutes ?? 15,
        analyticalMemoryRetentionDays: executionPolicy.limits.analyticalMemoryRetentionDays ?? 30,
      });
    }
  }, [executionPolicy]);

  const saveLimitsMut = useMutation({
    mutationFn: () =>
      dbIntelligenceService.updateReasoningToolPolicy({
        agentId: selectedPolicyAgentId === 'GLOBAL' ? undefined : selectedPolicyAgentId,
        limits: limitsForm,
      }),
    onSuccess: () => {
      refetchPolicy();
      toast.success('Đã lưu hạn mức thực thi AI vào cơ sở dữ liệu (áp dụng ngay lập tức)');
    },
    onError: (e: unknown) =>
      toast.error(
        'Không thể lưu hạn mức thực thi AI',
        e instanceof Error ? e.message : 'Vui lòng kiểm tra quyền quản trị hoặc giá trị nhập.',
      ),
  });

  const { data: dash, isLoading: loadingDash } = useQuery({
    queryKey: ['finops-dashboard', dateRange],
    queryFn: () => finOpsService.getAdvancedDashboard(dateRange),
  });

  const { data: hierarchy = [] } = useQuery({
    queryKey: ['finops-hierarchy', scopeFilter],
    queryFn: () => finOpsService.getBudgetHierarchy(scopeFilter),
    enabled: tab === 'hierarchy',
  });

  const { data: alerts = [], refetch: refetchAlerts } = useQuery({
    queryKey: ['finops-alerts'],
    queryFn: () => finOpsService.getAlerts(50),
    enabled: tab === 'alerts',
  });

  const { data: anomalies = [], refetch: refetchAnomalies } = useQuery({
    queryKey: ['finops-anomalies'],
    queryFn: () => finOpsService.getAnomalies(),
    enabled: tab === 'alerts',
  });

  const { data: rates = [], refetch: refetchRates } = useQuery({
    queryKey: ['finops-rates'],
    queryFn: () => finOpsService.getExchangeRates(),
    enabled: tab === 'reconcile',
  });

  const { data: reconciliations = [], refetch: refetchRecs } = useQuery({
    queryKey: ['finops-reconciliations'],
    queryFn: () => finOpsService.getReconciliations(),
    enabled: tab === 'reconcile',
  });

  const ackAlertMut = useMutation({
    mutationFn: (id: string) => finOpsService.acknowledgeAlert(id),
    onSuccess: () => {
      refetchAlerts();
      toast.success('Đã xác nhận cảnh báo ngân sách');
    },
  });

  const ackAnomalyMut = useMutation({
    mutationFn: (id: string) => finOpsService.acknowledgeAnomaly(id, 'Đã kiểm tra bởi quản trị viên'),
    onSuccess: () => {
      refetchAnomalies();
      toast.success('Đã xác nhận cảnh báo bất thường');
    },
  });

  const addRateMut = useMutation({
    mutationFn: () => finOpsService.createExchangeRate(Number(newRate), rateSource),
    onSuccess: () => {
      refetchRates();
      toast.success('Đã tạo phiên bản tỷ giá mới (không ảnh hưởng chi phí lịch sử)');
    },
    onError: (e: unknown) => toast.error('Không thể cập nhật tỷ giá', e instanceof Error ? e.message : 'Kiểm tra lại số liệu.'),
  });

  const addRecMut = useMutation({
    mutationFn: () => {
      const now = new Date();
      const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
      return finOpsService.recordReconciliation({
        periodStart: start,
        periodEnd: now.toISOString(),
        projectScope: recScope,
        providerRecordedCostUsd: recProviderUsd ? Number(recProviderUsd) : undefined,
        manualCreditReferenceUsd: recCreditRefUsd ? Number(recCreditRefUsd) : undefined,
        notes: recNotes || undefined,
      });
    },
    onSuccess: () => {
      refetchRecs();
      setRecProviderUsd('');
      setRecCreditRefUsd('');
      setRecNotes('');
      toast.success('Đã lưu bản ghi đối soát chi phí (Manual Reference)');
    },
  });

  const handleExport = async (reportType: string) => {
    try {
      await finOpsService.downloadCsvReport(reportType, dateRange);
      toast.success(`Đã tải báo cáo CSV (${reportType})`);
    } catch {
      toast.error('Không thể xuất báo cáo CSV');
    }
  };

  const tabs: Array<{ id: FinOpsTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'forecast', label: 'Dự báo & Tiết kiệm Token', icon: TrendingUp },
    { id: 'hierarchy', label: 'Ngân sách đa cấp (4 Level)', icon: Layers },
    { id: 'limits', label: 'Hạn mức Phiên & Thực thi AI', icon: Sliders },
    { id: 'alerts', label: 'Cảnh báo & Bất thường', icon: AlertTriangle },
    { id: 'reconcile', label: 'Tỷ giá & Đối soát OpenAI', icon: Scale },
  ];

  return (
    <div className="space-y-4 rounded-xl border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div>
          <h2 className="text-sm font-semibold text-content-primary">
            Trung tâm FinOps &amp; Tối ưu Chi phí AI (Phase 09)
          </h2>
          <p className="text-xs text-content-secondary">
            Theo dõi ngân sách 4 cấp, dự báo tách chi phí một lần (Indexing/Vision), tỷ lệ Direct Response (0 VNĐ), bất thường và đối soát OpenAI.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-40">
            <Select
              value={dateRange}
              onChange={setDateRange}
              options={[
                { value: 'this_month', label: 'Tháng này' },
                { value: '7d', label: '7 ngày qua' },
                { value: '30d', label: '30 ngày qua' },
                { value: 'today', label: 'Hôm nay' },
                { value: 'last_month', label: 'Tháng trước' },
              ]}
            />
          </div>
          <Button size="sm" variant="outline" leftIcon={<ArrowDownToLine className="h-3.5 w-3.5" />} onClick={() => handleExport('monthly')}>
            Xuất CSV Ngày
          </Button>
          <Button size="sm" variant="outline" leftIcon={<ArrowDownToLine className="h-3.5 w-3.5" />} onClick={() => handleExport('department')}>
            CSV Phòng ban
          </Button>
          <Button size="sm" variant="outline" leftIcon={<ArrowDownToLine className="h-3.5 w-3.5" />} onClick={() => handleExport('operation')}>
            CSV Tác vụ
          </Button>
        </div>
      </div>

      <div className="inline-flex flex-wrap gap-1 rounded-xl border border-border bg-background p-1">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                tab === t.id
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

      {tab === 'forecast' && (
        <div className="space-y-4">
          {loadingDash || !dash ? (
            <p className="text-xs text-content-secondary">Đang tải số liệu FinOps thực tế từ SQL Server...</p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                <div className="rounded-lg border border-border bg-background p-2.5">
                  <p className="text-[11px] text-content-secondary">Ngân sách tháng</p>
                  <p className="mt-0.5 text-sm font-bold text-content-primary">{formatCurrencyVnd(dash.monthlyBudgetVnd)}</p>
                </div>
                <div className="rounded-lg border border-border bg-background p-2.5">
                  <p className="text-[11px] text-content-secondary">Đã quyết toán</p>
                  <p className="mt-0.5 text-sm font-bold text-[#0E6481]">{formatCurrencyVnd(dash.settledCostVnd)}</p>
                </div>
                <div className="rounded-lg border border-border bg-background p-2.5">
                  <p className="text-[11px] text-content-secondary">Giữ chỗ / Chờ đối soát</p>
                  <p className="mt-0.5 text-sm font-bold text-amber-600">
                    {formatCurrencyVnd(dash.activeReservedVnd + dash.pendingReconciliationVnd)}
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-background p-2.5">
                  <p className="text-[11px] text-content-secondary">Khả dụng</p>
                  <p className="mt-0.5 text-sm font-bold text-emerald-600">{formatCurrencyVnd(dash.availableBudgetVnd)}</p>
                </div>
                <div className="rounded-lg border border-border bg-background p-2.5">
                  <p className="text-[11px] text-content-secondary">Dự báo cuối tháng</p>
                  <p className="mt-0.5 text-sm font-bold text-content-primary">
                    {formatCurrencyVnd(dash.forecast.projectedEndOfMonthCostVnd)} ({dash.forecast.projectedUtilizationPercent}%)
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-background p-2.5">
                  <p className="text-[11px] text-content-secondary">Direct Response (0 VNĐ)</p>
                  <p className="mt-0.5 text-sm font-bold text-emerald-600">
                    {dash.zeroOpenAiTurns} lượt ({dash.zeroOpenAiRatePercent}%)
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                <div className="rounded-lg border border-border bg-background p-3 text-xs space-y-1.5">
                  <p className="font-semibold text-content-primary">Phân tách Dự báo chi phí ({dash.forecast.monthKey})</p>
                  <p className="text-content-secondary">
                    • Chi phí thường xuyên (Chat / Query Embedding / Function Calling): <strong>{formatCurrencyVnd(dash.forecast.recurringSpendVnd)}</strong> ({formatCurrencyVnd(dash.forecast.averageDailyRecurringCostVnd)}/ngày)
                  </p>
                  <p className="text-content-secondary">
                    • Chi phí một lần (Document Indexing / Bulk Vision): <strong>{formatCurrencyVnd(dash.forecast.oneTimeSpendVnd)}</strong> *(không nhân lên 30 ngày)*
                  </p>
                  <p className="text-[11px] text-content-muted">{dash.forecast.confidenceNote}</p>
                </div>

                <div className="rounded-lg border border-border bg-background p-3 text-xs space-y-1.5">
                  <p className="font-semibold text-content-primary">Chỉ số Tiết kiệm Token &amp; Cache</p>
                  <p className="text-content-secondary">
                    • Tổng lượt hỏi: <strong>{dash.totalChatTurns}</strong> · Paid OpenAI: <strong>{dash.totalPaidOpenAiRequests}</strong> · Business Tool Calls: <strong>{dash.totalBusinessToolCalls}</strong>
                  </p>
                  <p className="text-content-secondary">
                    • Cached Input Tokens: <strong>{dash.totalCachedInputTokens.toLocaleString('vi-VN')}</strong> ({dash.savings.cachedInputHitRatioPercent}%) · Ước tính tiết kiệm: <strong>{formatCurrencyVnd(dash.savings.estimatedCachedInputSavingsVnd)}</strong>
                  </p>
                  <p className="text-content-secondary">
                    • Chi phí TB/lượt: <strong>{formatCurrencyVnd(dash.averageCostPerTurnVnd)}</strong> · Tỷ lệ lỗi Provider: <strong>{dash.providerErrorRatePercent}%</strong>
                  </p>
                </div>
              </div>

              {dash.byOperation.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-background text-content-secondary">
                      <tr>
                        <th className="px-3 py-2">Loại tác vụ (OperationType)</th>
                        <th className="px-3 py-2 text-right">Số lượt</th>
                        <th className="px-3 py-2 text-right">Input Tokens</th>
                        <th className="px-3 py-2 text-right">Output Tokens</th>
                        <th className="px-3 py-2 text-right">Chi phí (VNĐ)</th>
                        <th className="px-3 py-2 text-right">Tỷ trọng</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {dash.byOperation.map((op) => (
                        <tr key={op.label}>
                          <td className="px-3 py-2 font-mono font-medium">{op.label}</td>
                          <td className="px-3 py-2 text-right">{op.requests.toLocaleString('vi-VN')}</td>
                          <td className="px-3 py-2 text-right">{op.inputTokens.toLocaleString('vi-VN')}</td>
                          <td className="px-3 py-2 text-right">{op.outputTokens.toLocaleString('vi-VN')}</td>
                          <td className="px-3 py-2 text-right font-semibold">{formatCurrencyVnd(op.costVnd)}</td>
                          <td className="px-3 py-2 text-right">{op.percentage}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {tab === 'hierarchy' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-content-secondary">
              Mọi request phải đồng thời thỏa mãn các cấp ngân sách đang bật (Enterprise → Department → User/Role → Agent) mà không tính trùng tổng chi phí công ty.
            </p>
            <div className="w-44">
              <Select
                value={scopeFilter}
                onChange={setScopeFilter}
                options={[
                  { value: 'all', label: 'Tất cả cấp' },
                  { value: 'System', label: 'Enterprise (Hệ thống)' },
                  { value: 'Department', label: 'Phòng ban' },
                  { value: 'User', label: 'Nhân viên' },
                  { value: 'Role', label: 'Vai trò' },
                  { value: 'Agent', label: 'Trợ lý AI' },
                ]}
              />
            </div>
          </div>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-left text-xs">
              <thead className="bg-background text-content-secondary">
                <tr>
                  <th className="px-3 py-2">Chính sách / Đối tượng</th>
                  <th className="px-3 py-2">Cấp / Chu kỳ</th>
                  <th className="px-3 py-2 text-right">Hạn mức</th>
                  <th className="px-3 py-2 text-right">Đã dùng</th>
                  <th className="px-3 py-2 text-right">Giữ chỗ</th>
                  <th className="px-3 py-2 text-right">Khả dụng</th>
                  <th className="px-3 py-2 text-right">Sử dụng</th>
                  <th className="px-3 py-2">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {hierarchy.map((b) => (
                  <tr key={b.id}>
                    <td className="px-3 py-2">
                      <div className="font-semibold text-content-primary">{b.name}</div>
                      <div className="text-[11px] text-content-secondary">{b.targetName} ({b.targetIdentifier})</div>
                    </td>
                    <td className="px-3 py-2">
                      <Badge variant="outline">{b.scope}</Badge>{' '}
                      <Badge variant="default">{b.periodType}</Badge>
                    </td>
                    <td className="px-3 py-2 text-right font-mono">{formatCurrencyVnd(b.hardLimitVnd)}</td>
                    <td className="px-3 py-2 text-right font-mono">{formatCurrencyVnd(b.settledUsedVnd)}</td>
                    <td className="px-3 py-2 text-right font-mono">{formatCurrencyVnd(b.activeReservedVnd + b.pendingReconciliationVnd)}</td>
                    <td className="px-3 py-2 text-right font-mono text-emerald-600">{formatCurrencyVnd(b.availableVnd)}</td>
                    <td className="px-3 py-2 text-right font-semibold">{b.utilizationPercent}%</td>
                    <td className="px-3 py-2">
                      <Badge variant={b.status === 'Healthy' ? 'success' : b.status === 'Warning' ? 'warning' : 'danger'}>
                        {b.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'alerts' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-content-primary">Cảnh báo ngân sách ({alerts.length})</p>
            <div className="max-h-72 space-y-2 overflow-auto">
              {alerts.map((a) => (
                <div key={a.id} className="rounded-lg border border-border bg-background p-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={a.severity === 'Critical' ? 'danger' : 'warning'}>{a.severity} · {a.thresholdPercentReached}%</Badge>
                    {!a.isAcknowledged ? (
                      <Button size="sm" variant="outline" onClick={() => ackAlertMut.mutate(a.id)}>Xác nhận</Button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-emerald-600"><CheckCircle2 className="h-3.5 w-3.5" /> Đã xem</span>
                    )}
                  </div>
                  <p className="mt-1 text-content-primary">{a.message}</p>
                </div>
              ))}
              {alerts.length === 0 && <p className="text-xs text-content-secondary">Chưa có cảnh báo ngân sách nào.</p>}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-content-primary">Phát hiện sử dụng bất thường — Rule-based ({anomalies.length})</p>
            <div className="max-h-72 space-y-2 overflow-auto">
              {anomalies.map((an) => (
                <div key={an.id} className="rounded-lg border border-border bg-background p-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={an.severity === 'High' || an.severity === 'Critical' ? 'danger' : 'warning'}>{an.eventType}</Badge>
                    {an.status === 'Open' ? (
                      <Button size="sm" variant="outline" onClick={() => ackAnomalyMut.mutate(an.id)}>Đánh dấu đã xử lý</Button>
                    ) : (
                      <Badge variant="success">{an.status}</Badge>
                    )}
                  </div>
                  <p className="mt-1 text-content-primary">{an.summary}</p>
                </div>
              ))}
              {anomalies.length === 0 && <p className="text-xs text-content-secondary">Không phát hiện bất thường sử dụng trong 24h qua.</p>}
            </div>
          </div>
        </div>
      )}

      {tab === 'reconcile' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-3 rounded-lg border border-border bg-background p-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-content-primary">
              <Coins className="h-4 w-4 text-[#0E6481]" />
              <span>Quản lý Tỷ giá USD → VND (Versioning)</span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Input label="Tỷ giá mới (VNĐ/USD)" value={newRate} onChange={(e) => setNewRate(e.target.value)} />
              <Input label="Nguồn tham chiếu" value={rateSource} onChange={(e) => setRateSource(e.target.value)} />
            </div>
            <Button size="sm" isLoading={addRateMut.isPending} onClick={() => addRateMut.mutate()}>
              Tạo phiên bản tỷ giá mới
            </Button>
            <div className="space-y-1.5 pt-2 text-xs">
              {rates.map((r) => (
                <div key={r.id} className="flex items-center justify-between rounded border border-border px-2.5 py-1.5">
                  <span className="font-mono font-semibold">{r.rate.toLocaleString('vi-VN')} VNĐ/USD</span>
                  <span className="text-content-secondary">{r.source}</span>
                  <Badge variant={r.isActive ? 'success' : 'default'}>{r.isActive ? 'Đang áp dụng' : 'Lịch sử'}</Badge>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3 rounded-lg border border-border bg-background p-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-content-primary">
              <Scale className="h-4 w-4 text-[#0E6481]" />
              <span>Đối soát Chi phí OpenAI &amp; Manual Credit Reference</span>
            </div>
            <p className="text-[11px] text-content-secondary">
              Ngân sách nội bộ V-AI (500.000 VNĐ) khác với số dư Credit trên tài khoản OpenAI. Giá trị nhập thủ công được gắn nhãn rõ <strong>Manual Reference</strong>.
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Input label="Project Scope" value={recScope} onChange={(e) => setRecScope(e.target.value)} />
              <Input label="Chi phí OpenAI Billing (USD)" value={recProviderUsd} onChange={(e) => setRecProviderUsd(e.target.value)} placeholder="VD: 0.72" />
              <Input label="Số dư Credit tham chiếu (USD)" value={recCreditRefUsd} onChange={(e) => setRecCreditRefUsd(e.target.value)} placeholder="Manual Reference" />
              <Input label="Ghi chú đối soát" value={recNotes} onChange={(e) => setRecNotes(e.target.value)} />
            </div>
            <Button size="sm" isLoading={addRecMut.isPending} onClick={() => addRecMut.mutate()}>
              Ghi nhận đối soát kỳ này
            </Button>
            <div className="max-h-40 space-y-1.5 overflow-auto pt-2 text-xs">
              {reconciliations.map((rec) => (
                <div key={rec.id} className="rounded border border-border p-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{rec.projectScope}</span>
                    <Badge variant="warning">Manual Reference</Badge>
                  </div>
                  <p className="mt-0.5 text-content-secondary">
                    V-AI tính: ${rec.vaiCalculatedCostUsd} ({formatCurrencyVnd(rec.vaiCalculatedCostVnd)})
                    {rec.providerRecordedCostUsd != null ? ` · OpenAI: $${rec.providerRecordedCostUsd} · Chênh lệch: $${rec.differenceUsd}` : ''}
                    {rec.manualCreditReferenceUsd != null ? ` · Credit Ref: $${rec.manualCreditReferenceUsd}` : ''}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'limits' && (
        <div className="space-y-4 rounded-lg border border-border bg-background p-4">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-content-primary">
                <Sliders className="h-4 w-4 text-[#0E6481]" />
                <span>Cấu hình Hạn mức Phiên &amp; Giới hạn Thực thi AI (Lưu bền vững trong VAI_DB)</span>
              </div>
              <p className="mt-1 text-xs text-content-secondary">
                Điều chỉnh trần chi phí mỗi phiên phân tích (VNĐ/Run), số vòng gọi AI/SQL và thời hạn bộ nhớ mà không cần sửa code. Mọi phiên vẫn bị chặn an toàn bởi ngân sách tháng.
              </p>
            </div>
            <div className="w-full sm:w-72">
              <Select
                label="Phạm vi cấu hình"
                value={selectedPolicyAgentId}
                onChange={setSelectedPolicyAgentId}
                options={[
                  { value: 'GLOBAL', label: 'Mặc định toàn hệ thống (Global)' },
                  ...availableAgents.map((a) => ({
                    value: a.id,
                    label: `Trợ lý: ${a.name} (${a.code})`,
                  })),
                ]}
              />
            </div>
          </div>

          {loadingPolicy ? (
            <p className="py-6 text-center text-xs text-content-secondary">Đang tải cấu hình hạn mức thực thi...</p>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Select
                  label="Hồ sơ ngân sách phiên (Model Profile)"
                  value={limitsForm.modelProfileCode ?? 'Standard'}
                  onChange={(v) => {
                    const nextCap =
                      v === 'FastLocal'
                        ? 0
                        : v === 'Standard'
                          ? Math.min(limitsForm.maxCostPerRunVnd, 1000)
                          : v === 'Advanced'
                            ? Math.max(limitsForm.maxCostPerRunVnd, 2500)
                            : limitsForm.maxCostPerRunVnd;
                    setLimitsForm((s) => ({
                      ...s,
                      modelProfileCode: v,
                      maxCostPerRunVnd: nextCap,
                    }));
                  }}
                  options={[
                    { value: 'Standard', label: 'Standard — Trần tối đa 1.000 đ/phiên' },
                    { value: 'Advanced', label: 'Advanced — Trần tối đa 2.500 đ/phiên' },
                    { value: 'Custom', label: 'Tùy chỉnh (Custom) — Theo mức VNĐ bên cạnh (tối đa 50.000 đ)' },
                    { value: 'FastLocal', label: 'FastLocal — 0 đ (chỉ chạy nội bộ)' },
                  ]}
                />

                <Input
                  label="Chi phí tối đa mỗi phiên (VNĐ / Run)"
                  type="number"
                  min={0}
                  max={50000}
                  step={100}
                  value={limitsForm.maxCostPerRunVnd}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setLimitsForm((s) => ({
                      ...s,
                      maxCostPerRunVnd: val,
                      modelProfileCode: val > 2500 ? 'Custom' : val > 1000 && s.modelProfileCode === 'Standard' ? 'Custom' : s.modelProfileCode,
                    }));
                  }}
                />

                <Input
                  label="Thời gian xử lý tối đa / phiên (giây)"
                  type="number"
                  min={10}
                  max={300}
                  value={limitsForm.maxDurationSeconds}
                  onChange={(e) => setLimitsForm((s) => ({ ...s, maxDurationSeconds: Number(e.target.value) }))}
                />

                <Input
                  label="Số vòng suy luận tối đa (Rounds)"
                  type="number"
                  min={1}
                  max={20}
                  value={limitsForm.maxReasoningRounds}
                  onChange={(e) => setLimitsForm((s) => ({ ...s, maxReasoningRounds: Number(e.target.value) }))}
                />

                <Input
                  label="Số lượt gọi OpenAI tối đa / phiên"
                  type="number"
                  min={1}
                  max={20}
                  value={limitsForm.maxProviderRequests}
                  onChange={(e) => setLimitsForm((s) => ({ ...s, maxProviderRequests: Number(e.target.value) }))}
                />

                <Input
                  label="Tổng lượt gọi công cụ tối đa / phiên"
                  type="number"
                  min={1}
                  max={40}
                  value={limitsForm.maxTotalToolCalls}
                  onChange={(e) => setLimitsForm((s) => ({ ...s, maxTotalToolCalls: Number(e.target.value) }))}
                />

                <Input
                  label="Số truy vấn SQL tối đa / phiên"
                  type="number"
                  min={1}
                  max={20}
                  value={limitsForm.maxSqlExecutions}
                  onChange={(e) => setLimitsForm((s) => ({ ...s, maxSqlExecutions: Number(e.target.value) }))}
                />

                <Input
                  label="TTL bộ nhớ tạm RAM (phút)"
                  type="number"
                  min={5}
                  max={120}
                  value={limitsForm.workingMemoryTtlMinutes ?? 15}
                  onChange={(e) => setLimitsForm((s) => ({ ...s, workingMemoryTtlMinutes: Number(e.target.value) }))}
                />

                <Input
                  label="Thời hạn lưu bộ nhớ phân tích (ngày)"
                  type="number"
                  min={1}
                  max={365}
                  value={limitsForm.analyticalMemoryRetentionDays ?? 30}
                  onChange={(e) => setLimitsForm((s) => ({ ...s, analyticalMemoryRetentionDays: Number(e.target.value) }))}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                <div className="text-xs text-content-secondary">
                  Hạn mức đang chọn:{' '}
                  <strong className="text-[#0E6481]">
                    {formatCurrencyVnd(limitsForm.maxCostPerRunVnd)}/phiên
                  </strong>{' '}
                  · Hồ sơ <strong>{limitsForm.modelProfileCode ?? 'Standard'}</strong> · Tối đa{' '}
                  <strong>{limitsForm.maxProviderRequests}</strong> lượt AI &amp;{' '}
                  <strong>{limitsForm.maxSqlExecutions}</strong> câu SQL.
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setLimitsForm((s) => ({
                        ...s,
                        modelProfileCode: 'Standard',
                        maxCostPerRunVnd: 1000,
                        maxReasoningRounds: 10,
                        maxProviderRequests: 10,
                        maxTotalToolCalls: 20,
                        maxSqlExecutions: 8,
                        maxDurationSeconds: 60,
                        workingMemoryTtlMinutes: 15,
                        analyticalMemoryRetentionDays: 30,
                      }))
                    }
                  >
                    Khôi phục mặc định
                  </Button>
                  <Button
                    size="sm"
                    leftIcon={<Save className="h-3.5 w-3.5" />}
                    isLoading={saveLimitsMut.isPending}
                    onClick={() => saveLimitsMut.mutate()}
                  >
                    Lưu cấu hình hạn mức
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
