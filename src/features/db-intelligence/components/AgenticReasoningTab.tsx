import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity, Cpu, Play, RefreshCw, ShieldCheck, Wrench } from 'lucide-react';
import { Badge, Button, Input, Select, Switch } from '@/components/ui';
import {
  dbIntelligenceService,
  type AutonomousReasoningResponse,
} from '@/services/dbIntelligenceService';
import { AnalyticsReportView } from './AnalyticsReportView';
import { toast } from '@/stores/toastStore';

export const AgenticReasoningTab: React.FC = () => {
  const qc = useQueryClient();
  const [subTab, setSubTab] = useState<'playground' | 'tools' | 'runs'>('playground');
  const [question, setQuestion] = useState('So sánh số lượng bán mã sản phẩm PRODUCT-A năm 2024 và 2025');
  const [executionMode, setExecutionMode] = useState<'Auto' | 'FastPathOnly' | 'IntelligentPath'>('Auto');
  const [result, setResult] = useState<AutonomousReasoningResponse | null>(null);

  const { data: tools = [], isLoading: loadingTools } = useQuery({
    queryKey: ['db-intel-reasoning-tools'],
    queryFn: () => dbIntelligenceService.getReasoningTools(),
  });

  const { data: policy } = useQuery({
    queryKey: ['db-intel-reasoning-policy'],
    queryFn: () => dbIntelligenceService.getReasoningToolPolicy(),
  });

  const { data: runs = [], refetch: refetchRuns } = useQuery({
    queryKey: ['db-intel-reasoning-runs'],
    queryFn: () => dbIntelligenceService.getRecentReasoningRuns(50),
  });

  const runMutation = useMutation({
    mutationFn: () => dbIntelligenceService.runAutonomousReasoning({ question, executionMode }),
    onSuccess: (res) => {
      setResult(res);
      qc.invalidateQueries({ queryKey: ['db-intel-reasoning-runs'] });
      toast.success(`Hoàn tất (${res.executionPath} — ${res.status})`);
    },
    onError: (err) => toast.error('Chạy AI Data Reasoning thất bại', err instanceof Error ? err.message : undefined),
  });

  const toggleToolMutation = useMutation({
    mutationFn: (args: { toolCode: string; isEnabled: boolean }) =>
      dbIntelligenceService.toggleReasoningTool(args.toolCode, args.isEnabled),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['db-intel-reasoning-tools'] });
      toast.success('Đã cập nhật trạng thái công cụ');
    },
    onError: (err) => toast.error('Không thể cập nhật công cụ', err instanceof Error ? err.message : undefined),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface p-3">
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant={subTab === 'playground' ? 'primary' : 'outline'}
            onClick={() => setSubTab('playground')}
            leftIcon={<Cpu className="h-3.5 w-3.5" />}
          >
            Dual-Path Reasoning Playground
          </Button>
          <Button
            size="sm"
            variant={subTab === 'tools' ? 'primary' : 'outline'}
            onClick={() => setSubTab('tools')}
            leftIcon={<Wrench className="h-3.5 w-3.5" />}
          >
            Generic Tool Registry ({tools.length})
          </Button>
          <Button
            size="sm"
            variant={subTab === 'runs' ? 'primary' : 'outline'}
            onClick={() => setSubTab('runs')}
            leftIcon={<Activity className="h-3.5 w-3.5" />}
          >
            Reasoning Run Monitor ({runs.length})
          </Button>
        </div>
        <Badge variant="outline">
          Giới hạn phiên: {policy?.limits.maxReasoningRounds ?? 8} vòng • {policy?.limits.maxTotalToolCalls ?? 20} tools • {policy?.limits.maxSqlExecutions ?? 8} SQL
        </Badge>
      </div>

      {subTab === 'playground' && (
        <div className="space-y-4 rounded-xl border border-border bg-surface p-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <div className="md:col-span-3">
              <label className="mb-1 block text-xs font-semibold text-content-secondary">
                Câu hỏi phân tích dữ liệu (tự động chọn Fast Path 0 VNĐ hoặc Intelligent Path nhiều bước)
              </label>
              <Input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="VD: Tìm mã sản phẩm bán tăng liên tục 3 năm hoặc lấy bình quân 6 tháng tăng 20% trừ tồn kho..."
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-content-secondary">Chế độ đường dẫn</label>
              <Select
                value={executionMode}
                onChange={(val) => setExecutionMode(val as 'Auto' | 'FastPathOnly' | 'IntelligentPath')}
                options={[
                  { value: 'Auto', label: 'Auto (Dual Path)' },
                  { value: 'FastPathOnly', label: 'Fast Path Only (0 VNĐ)' },
                  { value: 'IntelligentPath', label: 'Intelligent Path (Multi-step)' },
                ]}
              />
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-content-secondary">
              <ShieldCheck className="h-4 w-4 text-[#0E6481]" />
              <span>CloudPolicy mặc định: INTERNAL_ONLY — không gửi dữ liệu nội bộ lên OpenAI nếu chưa phê duyệt.</span>
            </div>
            <Button
              onClick={() => runMutation.mutate()}
              isLoading={runMutation.isPending}
              leftIcon={<Play className="h-4 w-4" />}
            >
              Thực thi Reasoning
            </Button>
          </div>

          {result && (
            <div className="space-y-4 border-t border-border pt-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={result.status === 'Completed' ? 'success' : 'warning'}>{result.status}</Badge>
                <Badge variant="default">{result.executionPath}</Badge>
                <Badge variant="outline">Route: {result.route}</Badge>
                <Badge variant="outline">
                  {result.totalToolCalls} tools • {result.sqlExecutionCount} SQL • {result.providerRequestCount} Model req • {result.actualOpenAiCostVnd} VNĐ • {result.totalDurationMs}ms
                </Badge>
              </div>

              <div className="rounded-lg border border-border bg-background/60 p-3 text-sm whitespace-pre-wrap text-content-primary">
                {result.finalAnswerMarkdownVi}
              </div>

              {result.steps.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-content-secondary">
                    Tiến trình thực thi công cụ ({result.steps.length} bước)
                  </h4>
                  <div className="space-y-1.5">
                    {result.steps.map((s) => (
                      <div key={s.stepId} className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-xs">
                        <div className="flex items-center gap-2">
                          <Badge variant={s.status === 'Completed' ? 'success' : 'danger'}>B{s.stepNumber}</Badge>
                          <code className="font-semibold text-[#0E6481]">{s.toolCode}</code>
                          <span className="text-content-secondary">{s.outputSummaryVi}</span>
                        </div>
                        <span className="text-content-secondary">{s.durationMs}ms</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(result.summaryKpis.length > 0 || result.charts.length > 0) && (
                <AnalyticsReportView
                  report={{
                    schemaVersion: '1.0',
                    analyticsResultId: result.runId,
                    analyticsType: result.route,
                    queryStatus: result.status,
                    reportTitle: result.objectiveSummaryVi,
                    summaryKpis: result.summaryKpis,
                    tableColumns: result.tableColumns,
                    tableRows: result.tableRows,
                    paretoAbcItems: [],
                    anomalies: [],
                    charts: result.charts,
                    findings: result.findings,
                    dataQualityWarnings: result.dataQualityWarnings,
                    citation: result.citations[0] ?? null,
                    directAnalyticsResponseVi: result.finalAnswerMarkdownVi,
                    openAiProviderRequestCount: result.providerRequestCount,
                    actualOpenAiCostVnd: result.actualOpenAiCostVnd,
                    sqlDurationMs: result.totalDurationMs,
                    analyticsDurationMs: 0,
                    retrievedAtUtc: result.completedAtUtc,
                    isTruncated: false,
                  }}
                />
              )}
            </div>
          )}
        </div>
      )}

      {subTab === 'tools' && (
        <div className="rounded-xl border border-border bg-surface p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-content-primary">
              Danh mục Generic AI Tools ({tools.filter((t) => t.capabilityStatus === 'Implemented').length} hoạt động / {tools.length} tổng)
            </h3>
            <Badge variant="outline">Side-effect: 100% ReadOnly</Badge>
          </div>
          {loadingTools ? (
            <div className="py-8 text-center text-xs text-content-secondary">Đang tải danh sách công cụ...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border text-content-secondary">
                  <tr>
                    <th className="py-2 pr-3">Tool Code</th>
                    <th className="py-2 pr-3">Nhóm</th>
                    <th className="py-2 pr-3">Mô tả</th>
                    <th className="py-2 pr-3">Trạng thái năng lực</th>
                    <th className="py-2 text-right">Bật / Tắt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {tools.map((t) => (
                    <tr key={t.toolCode}>
                      <td className="py-2 pr-3 font-mono font-semibold text-[#0E6481]">{t.toolCode}</td>
                      <td className="py-2 pr-3"><Badge variant="outline">{t.category}</Badge></td>
                      <td className="py-2 pr-3 text-content-secondary">{t.description}</td>
                      <td className="py-2 pr-3">
                        <Badge variant={t.capabilityStatus === 'Implemented' ? 'success' : 'warning'}>
                          {t.capabilityStatus}
                        </Badge>
                      </td>
                      <td className="py-2 text-right">
                        <Switch
                          checked={t.isEnabled}
                          disabled={t.capabilityStatus !== 'Implemented' || toggleToolMutation.isPending}
                          onCheckedChange={(checked) => toggleToolMutation.mutate({ toolCode: t.toolCode, isEnabled: checked })}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {subTab === 'runs' && (
        <div className="rounded-xl border border-border bg-surface p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-content-primary">Lịch sử Autonomous Reasoning Runs</h3>
            <Button size="sm" variant="outline" onClick={() => refetchRuns()} leftIcon={<RefreshCw className="h-3.5 w-3.5" />}>
              Làm mới
            </Button>
          </div>
          {runs.length === 0 ? (
            <div className="py-8 text-center text-xs text-content-secondary">Chưa có lượt chạy nào trong phiên hiện tại.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border text-content-secondary">
                  <tr>
                    <th className="py-2 pr-3">Mục tiêu</th>
                    <th className="py-2 pr-3">Đường dẫn</th>
                    <th className="py-2 pr-3">Trạng thái</th>
                    <th className="py-2 pr-3">Tools / SQL / Model</th>
                    <th className="py-2 pr-3">Chi phí</th>
                    <th className="py-2 text-right">Thời gian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {runs.map((r) => (
                    <tr key={r.runId}>
                      <td className="py-2 pr-3 font-medium text-content-primary">{r.objectiveSummaryVi}</td>
                      <td className="py-2 pr-3"><Badge variant="default">{r.executionPath}</Badge></td>
                      <td className="py-2 pr-3">
                        <Badge variant={r.status === 'Completed' ? 'success' : 'warning'}>{r.status}</Badge>
                      </td>
                      <td className="py-2 pr-3">{r.totalToolCalls} / {r.sqlExecutionCount} / {r.providerRequestCount}</td>
                      <td className="py-2 pr-3">{r.actualCostVnd} VNĐ</td>
                      <td className="py-2 text-right">{r.durationMs}ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
