import React, { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { AlertTriangle, BarChart3, Database, History, Play, RotateCcw, ShieldCheck, Sparkles } from 'lucide-react';
import { Badge, Button, Input, Select } from '@/components/ui';
import {
  dbIntelligenceService,
  type DbDataSourceSummary,
  type NaturalLanguagePlanResponse,
  type SqlQueryExecutionResult,
  type StructuredAnalyticsResult,
} from '@/services/dbIntelligenceService';
import { AnalyticsReportView } from './AnalyticsReportView';
import { toast } from '@/stores/toastStore';

interface QueryPlannerTabProps {
  sources: DbDataSourceSummary[];
}

export const QueryPlannerTab: React.FC<QueryPlannerTabProps> = ({ sources }) => {
  const [question, setQuestion] = useState('');
  const [dataSourceId, setDataSourceId] = useState('');
  const [datasetId, setDatasetId] = useState('');
  const [plannerMode, setPlannerMode] = useState<'LocalOnly' | 'AutoRouting'>('LocalOnly');
  const [conversationKey, setConversationKey] = useState<string>('');
  const [result, setResult] = useState<NaturalLanguagePlanResponse | null>(null);
  const [execResult, setExecResult] = useState<SqlQueryExecutionResult | null>(null);
  const [analyticsReport, setAnalyticsReport] = useState<StructuredAnalyticsResult | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const analyticsMutation = useMutation({
    mutationFn: () =>
      dbIntelligenceService.runBusinessAnalytics({
        question: question.trim(),
        analyticsType: 'Auto',
        preferredDataSourceId: dataSourceId || undefined,
        preferredDatasetId: datasetId || undefined,
        plannerMode,
        conversationKey: conversationKey || undefined,
        executionMode: 'Normal',
      }),
    onSuccess: (res) => {
      setAnalyticsReport(res);
      if (showHistory) refetchHistory();
    },
    onError: (err: Error) => toast.error(err.message),
  });
  const [clarifyAnswer, setClarifyAnswer] = useState('');

  const { data: history = [], refetch: refetchHistory } = useQuery({
    queryKey: ['db-execution-history', datasetId],
    queryFn: () => dbIntelligenceService.getExecutionHistory(datasetId || undefined),
    enabled: showHistory,
  });

  const executeMutation = useMutation({
    mutationFn: (mode: 'Normal' | 'ReconciliationOnly') =>
      dbIntelligenceService.executeSqlQuery({
        question: question.trim(),
        preferredDataSourceId: dataSourceId || undefined,
        preferredDatasetId: datasetId || undefined,
        plannerMode,
        conversationKey: conversationKey || undefined,
        executionMode: mode,
      }),
    onSuccess: (res) => {
      setExecResult(res);
      if (res.planResponse) setResult(res.planResponse);
      if (res.planResponse?.conversationKey) setConversationKey(res.planResponse.conversationKey);
      if (showHistory) refetchHistory();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const { data: catalog = [] } = useQuery({
    queryKey: ['db-planner-catalog', dataSourceId],
    queryFn: () => dbIntelligenceService.getAuthorizedCatalog({ dataSourceId: dataSourceId || undefined }),
  });

  const { data: costEstimate } = useQuery({
    queryKey: ['db-planner-cost', datasetId],
    queryFn: () => dbIntelligenceService.estimateCloudPlanningCost({ datasetId: datasetId || undefined }),
  });

  const planMutation = useMutation({
    mutationFn: () =>
      dbIntelligenceService.planNaturalLanguageQuery({
        question: question.trim(),
        preferredDataSourceId: dataSourceId || undefined,
        preferredDatasetId: datasetId || undefined,
        plannerMode,
        conversationKey: conversationKey || undefined,
      }),
    onSuccess: (res) => {
      setResult(res);
      if (res.conversationKey) setConversationKey(res.conversationKey);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const clarifyMutation = useMutation({
    mutationFn: (selectedOption?: string) =>
      dbIntelligenceService.clarifyQueryPlan({
        clarificationId: result!.clarification!.clarificationId,
        answer: selectedOption || clarifyAnswer.trim(),
        selectedOption,
      }),
    onSuccess: (res) => {
      setResult(res);
      setClarifyAnswer('');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const clearCtxMutation = useMutation({
    mutationFn: () => dbIntelligenceService.clearPlanningContext(conversationKey),
    onSuccess: () => {
      setConversationKey('');
      setResult(null);
      toast.success('Đã xóa ngữ cảnh hội thoại Query Planner.');
    },
  });

  return (
    <div className="space-y-4">
      {/* Mandatory PLANNING_ONLY Banner (Section 37) */}
      <div className="flex items-start gap-3 rounded-xl border border-primary/40 bg-primary/10 p-3.5 text-xs text-primary">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          <strong>Đây là kế hoạch truy vấn (PLANNING_ONLY — Phase 11.4).</strong> Chưa thực thi SQL và chưa truy xuất dữ liệu nghiệp vụ. Không nhập raw SQL, không hiển thị bảng kết quả giả.
        </div>
      </div>

      {/* Input Panel */}
      <div className="space-y-3 rounded-xl border border-border bg-surface p-4 text-xs">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <Select
            label="Nguồn dữ liệu (tùy chọn)"
            value={dataSourceId}
            onChange={(v) => {
              setDataSourceId(v);
              setDatasetId('');
            }}
            options={[
              { value: '', label: 'Tất cả nguồn trong quyền' },
              ...sources.map((s) => ({ value: s.id, label: `${s.dataSourceCode} — ${s.dataSourceName}` })),
            ]}
          />
          <Select
            label="Dataset được cấp quyền (tùy chọn)"
            value={datasetId}
            onChange={setDatasetId}
            options={[
              { value: '', label: `Tự động chọn (${catalog.length} Dataset trong quyền)` },
              ...catalog.map((d) => ({ value: d.datasetId, label: `${d.datasetCode} — ${d.datasetName}` })),
            ]}
          />
          <Select
            label="Chế độ Planner"
            value={plannerMode}
            onChange={(v) => setPlannerMode(v as 'LocalOnly' | 'AutoRouting')}
            options={[
              { value: 'LocalOnly', label: 'Local Deterministic Planner (0 VNĐ)' },
              { value: 'AutoRouting', label: 'Auto Routing (Local ưu tiên → Cloud nếu được phép)' },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] text-content-secondary">
          <span>Cloud Policy:</span>
          <Badge variant={costEstimate?.isCloudAllowed ? 'warning' : 'outline'}>
            {costEstimate?.cloudPolicy || 'INTERNAL_ONLY'}
          </Badge>
          {costEstimate && (
            <span>
              • Dataset hợp lệ: <strong>{costEstimate.authorizedDatasetCount}</strong>
              {costEstimate.isCloudAllowed && (
                <> • Ước tính Cloud: ~<strong>{costEstimate.estimatedCostVnd} đ</strong> (Ngân sách còn: {costEstimate.remainingBudgetVnd.toLocaleString('vi-VN')} đ)</>
              )}
            </span>
          )}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="flex-1">
            <Input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder='Nhập câu hỏi tiếng Việt (VD: "Mã sản phẩm PRODUCT-A bán bao nhiêu năm 2024 và 2025?", "Top 10 mã hàng bán nhiều nhất năm ngoái")'
              onKeyDown={(e) => {
                if (e.key === 'Enter' && question.trim()) planMutation.mutate();
              }}
            />
          </div>
          <Button
            leftIcon={<Play className="h-4 w-4" />}
            onClick={() => planMutation.mutate()}
            disabled={!question.trim() || planMutation.isPending}
          >
            Phân tích câu hỏi
          </Button>
          <Button
            variant="outline"
            leftIcon={<Database className="h-4 w-4" />}
            onClick={() => executeMutation.mutate('Normal')}
            disabled={!question.trim() || executeMutation.isPending}
          >
            Thực thi truy vấn SQL
          </Button>
          <Button
            variant="outline"
            leftIcon={<BarChart3 className="h-4 w-4" />}
            onClick={() => analyticsMutation.mutate()}
            disabled={!question.trim() || analyticsMutation.isPending}
          >
            Phân tích & Biểu đồ
          </Button>
          <Button
            variant="outline"
            leftIcon={<History className="h-4 w-4" />}
            onClick={() => setShowHistory((v) => !v)}
          >
            Lịch sử ({history.length})
          </Button>
          {conversationKey && (
            <Button variant="outline" leftIcon={<RotateCcw className="h-4 w-4" />} onClick={() => clearCtxMutation.mutate()}>
              Phiên mới
            </Button>
          )}
        </div>
      </div>

      {/* Phase 11.6 Business Analytics & Recharts Report View */}
      {analyticsReport && <AnalyticsReportView report={analyticsReport} />}

      {/* Phase 11.5 Actual SQL Execution Result Panel */}
      {execResult && (
        <div className="space-y-3 rounded-xl border border-emerald-500/40 bg-surface p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
            <div className="font-semibold text-content-primary">
              Kết quả thực thi SQL chỉ đọc (Phase 11.5)
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Badge variant={execResult.sqlExecuted ? 'success' : 'warning'}>
                {execResult.queryStatus}
              </Badge>
              <Badge variant="outline">{execResult.rowCount} dòng • {execResult.durationMs} ms</Badge>
              <Badge variant="success">OpenAI: {execResult.openAiProviderRequestCount} req ({execResult.actualOpenAiCostVnd} đ)</Badge>
            </div>
          </div>

          <div className="rounded-lg bg-primary/10 p-3 text-sm text-content-primary">
            {execResult.directResponseTextVi}
          </div>

          {execResult.comparisonSummary && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-lg border border-border p-2.5">
                <div className="text-[11px] text-content-secondary">{execResult.comparisonSummary.previousPeriodLabel}</div>
                <div className="mt-0.5 text-base font-bold">{execResult.comparisonSummary.previousValue?.toLocaleString('vi-VN') ?? '—'}</div>
              </div>
              <div className="rounded-lg border border-border p-2.5">
                <div className="text-[11px] text-content-secondary">{execResult.comparisonSummary.currentPeriodLabel}</div>
                <div className="mt-0.5 text-base font-bold text-primary">{execResult.comparisonSummary.currentValue?.toLocaleString('vi-VN') ?? '—'}</div>
              </div>
              <div className="rounded-lg border border-border p-2.5">
                <div className="text-[11px] text-content-secondary">Chênh lệch</div>
                <div className="mt-0.5 text-base font-bold">{execResult.comparisonSummary.difference?.toLocaleString('vi-VN') ?? '—'}</div>
              </div>
              <div className="rounded-lg border border-border p-2.5">
                <div className="text-[11px] text-content-secondary">Tăng trưởng</div>
                <div className="mt-0.5 text-base font-bold text-emerald-600">
                  {execResult.comparisonSummary.growthPercent !== null && execResult.comparisonSummary.growthPercent !== undefined
                    ? `${execResult.comparisonSummary.growthPercent}%`
                    : 'N/A'}
                </div>
              </div>
            </div>
          )}

          {execResult.rows.length > 0 && (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-surface-muted/60 text-content-secondary">
                  <tr>
                    {execResult.columns.map((c) => (
                      <th key={c} className="px-3 py-2 font-semibold">{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {execResult.rows.map((r, idx) => (
                    <tr key={idx}>
                      {execResult.columns.map((c) => (
                        <td key={c} className="px-3 py-2 font-mono">{String(r[c] ?? 'NULL')}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {execResult.citation && (
            <div className="rounded-lg border border-border bg-surface-muted/40 p-2.5 text-[11px] text-content-secondary">
              <strong>Nguồn dữ liệu (Citation):</strong> {execResult.citation.dataSourceName} • Dataset{' '}
              <code>{execResult.citation.datasetCode}</code> v{execResult.citation.datasetVersionNumber} • Mã truy vấn:{' '}
              <code>{execResult.citation.queryExecutionId}</code>
            </div>
          )}

          {execResult.compiledSqlRedacted && (
            <details className="rounded-lg border border-border p-2.5">
              <summary className="cursor-pointer font-semibold text-primary">Xem Parameterized T-SQL (Redacted — Audit View)</summary>
              <pre className="mt-2 overflow-auto rounded bg-surface-muted p-2 font-mono text-[11px]">{execResult.compiledSqlRedacted}</pre>
            </details>
          )}
        </div>
      )}

      {/* Query Execution History Panel (Section 46) */}
      {showHistory && (
        <div className="rounded-xl border border-border bg-surface p-4 text-xs">
          <div className="mb-2 font-semibold text-content-primary">Lịch sử thực thi SQL (Query Execution Audit)</div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-surface-muted/60 text-content-secondary">
                <tr>
                  <th className="px-3 py-2">Dataset</th>
                  <th className="px-3 py-2">Chế độ</th>
                  <th className="px-3 py-2">Trạng thái</th>
                  <th className="px-3 py-2">Dòng / Thời gian</th>
                  <th className="px-3 py-2">Cloud</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {history.map((h) => (
                  <tr key={h.queryExecutionId}>
                    <td className="px-3 py-2 font-mono text-primary">{h.datasetCode}</td>
                    <td className="px-3 py-2"><Badge variant="outline">{h.executionMode}</Badge></td>
                    <td className="px-3 py-2"><Badge variant={h.executionStatus === 'Completed' ? 'success' : 'warning'}>{h.executionStatus}</Badge></td>
                    <td className="px-3 py-2">{h.rowCount} dòng • {h.durationMs} ms</td>
                    <td className="px-3 py-2">{h.cloudProcessingStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Result Panel */}
      {result && (
        <div className="space-y-4 rounded-xl border border-border bg-surface p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div>
              <div className="text-content-secondary">Câu hỏi gốc</div>
              <div className="mt-0.5 text-sm font-semibold text-content-primary">{result.originalQuestion}</div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Badge variant="outline">Route: {result.intentRoute}</Badge>
              <Badge variant={result.planStatus === 'PlanningOnly' || result.planStatus === 'ReadyForCompilation' ? 'success' : result.planStatus === 'ClarificationRequired' ? 'warning' : 'danger'}>
                Status: {result.planStatus}
              </Badge>
              <Badge variant="outline">Capability: {result.capabilityLevel}</Badge>
              <Badge variant={result.plannerOrigin === 'CloudAiAssisted' ? 'warning' : 'success'}>
                {result.plannerOrigin === 'CloudAiAssisted' ? <Sparkles className="mr-1 inline h-3 w-3" /> : null}
                {result.plannerOrigin}
              </Badge>
              <Badge variant="outline">SQL Executed: {result.sqlExecuted ? 'YES' : 'NO (0 SQL)'}</Badge>
            </div>
          </div>

          <div className="rounded-lg bg-surface-muted/60 p-2.5 text-content-primary">
            {result.noticeVi}
          </div>

          {/* Clarification Box */}
          {result.clarification && (
            <div className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3">
              <div className="flex items-center gap-1.5 font-semibold text-amber-800 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4" /> Cần làm rõ: {result.clarification.reason}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {result.clarification.allowedOptions.map((opt, idx) => (
                  <Button key={idx} size="sm" variant="outline" onClick={() => clarifyMutation.mutate(opt)}>
                    {opt}
                  </Button>
                ))}
              </div>
              <div className="flex gap-2">
                <Input value={clarifyAnswer} onChange={(e) => setClarifyAnswer(e.target.value)} placeholder="Hoặc nhập thông tin bổ sung..." />
                <Button size="sm" onClick={() => clarifyMutation.mutate(undefined)} disabled={!clarifyAnswer.trim()}>
                  Gửi làm rõ
                </Button>
              </div>
            </div>
          )}

          {/* Structured Query Plan Summary */}
          {result.queryPlan && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="space-y-1.5 rounded-lg border border-border p-3">
                <div className="font-semibold text-content-primary">Chi tiết kế hoạch (Schema v{result.queryPlan.schemaVersion})</div>
                <div>Dataset: <strong className="font-mono text-primary">{result.queryPlan.datasetCode}</strong> • Analysis: <strong>{result.queryPlan.analysisType}</strong></div>
                <div>Metrics: <strong>{result.queryPlan.metrics.join(', ') || '—'}</strong></div>
                <div>Dimensions: <strong>{result.queryPlan.dimensions.join(', ') || '—'}</strong></div>
                <div>
                  Date Range ({result.queryPlan.dateRange?.timezone || 'Asia/Ho_Chi_Minh'}):{' '}
                  <strong>
                    {result.queryPlan.dateRange
                      ? `${result.queryPlan.dateRange.periodLabel} [${result.queryPlan.dateRange.fromDate}, ${result.queryPlan.dateRange.toDateExclusive})`
                      : 'Chưa chỉ định'}
                  </strong>
                  {result.queryPlan.dateRange?.comparePeriodLabel && (
                    <span className="ml-1 text-primary">
                      vs {result.queryPlan.dateRange.comparePeriodLabel} [{result.queryPlan.dateRange.compareFromDate}, {result.queryPlan.dateRange.compareToDateExclusive})
                    </span>
                  )}
                </div>
                {result.queryPlan.limit && <div>Top N Limit: <strong>{result.queryPlan.limit}</strong></div>}
                {result.queryPlan.entityReferences.length > 0 && (
                  <div>
                    Entity References:{' '}
                    {result.queryPlan.entityReferences.map((e, i) => (
                      <Badge key={i} variant="outline">{e.entityType}={e.rawValue} ({e.lookupStatus})</Badge>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-1.5 rounded-lg border border-border p-3">
                <div className="font-semibold text-content-primary">Bảo mật & Runtime Readiness</div>
                <div>Authorization: <strong>{result.authorizationStatus}</strong> • Readiness: <strong>{result.runtimeReadinessStatus}</strong></div>
                <div>Permission Version: <span className="font-mono">{result.queryPlan.securityEnvelope.effectivePermissionVersion}</span></div>
                <div>Cloud Policy: <span className="font-mono">{result.queryPlan.securityEnvelope.cloudPolicyVersion}</span></div>
                <div>Plan Hash: <span className="font-mono text-[11px]">{result.queryPlan.securityEnvelope.queryPlanHash.slice(0, 20)}...</span></div>
                <div>AI Cost: <strong>{result.estimatedOrActualAiCostVnd} đ</strong></div>
              </div>
            </div>
          )}

          {/* Validation Issues */}
          {result.validation && result.validation.issues.length > 0 && (
            <div className="rounded-lg border border-border p-3">
              <div className="mb-1.5 font-semibold">Kết quả Query Plan Validator</div>
              <ul className="space-y-1">
                {result.validation.issues.map((iss, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <Badge variant={iss.severity === 'Error' ? 'danger' : 'warning'}>{iss.severity}</Badge>
                    <span className="font-mono text-[11px]">{iss.code}</span>
                    <span className="text-content-secondary">{iss.message}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Raw Structured JSON */}
          {result.queryPlan && (
            <details className="rounded-lg border border-border p-3">
              <summary className="cursor-pointer font-semibold text-primary">Xem Structured Query Plan JSON (v1.0)</summary>
              <pre className="mt-2 max-h-64 overflow-auto rounded bg-surface-muted p-2.5 font-mono text-[11px]">
                {JSON.stringify(result.queryPlan, null, 2)}
              </pre>
            </details>
          )}
        </div>
      )}
    </div>
  );
};
