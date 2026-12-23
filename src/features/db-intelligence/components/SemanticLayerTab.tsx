import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Copy,
  Layers,
  Plus,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { Badge, Button, Input, Modal, Select } from '@/components/ui';
import {
  dbIntelligenceService,
  type DbDataSourceSummary,
  type SemanticValidationResult,
} from '@/services/dbIntelligenceService';
import { toast } from '@/stores/toastStore';

interface SemanticLayerTabProps {
  sources: DbDataSourceSummary[];
}

export const SemanticLayerTab: React.FC<SemanticLayerTabProps> = ({ sources }) => {
  const qc = useQueryClient();
  const [selectedSourceId, setSelectedSourceId] = useState<string>(sources[0]?.id ?? '');
  const [subTab, setSubTab] = useState<'datasets' | 'metrics' | 'suggestions'>('datasets');
  const [selectedDatasetId, setSelectedDatasetId] = useState<string>('');
  const [validationResult, setValidationResult] = useState<SemanticValidationResult | null>(null);

  // Create Dataset modal
  const [createOpen, setCreateOpen] = useState(false);
  const [dsCode, setDsCode] = useState('');
  const [dsName, setDsName] = useState('');
  const [dsDomain, setDsDomain] = useState('V-Sales');
  const [dsGrain, setDsGrain] = useState('');
  const [primaryObjId, setPrimaryObjId] = useState('');

  // Create Metric modal (no raw SQL!)
  const [metricOpen, setMetricOpen] = useState(false);
  const [mCode, setMCode] = useState('');
  const [mName, setMName] = useState('');
  const [mAgg, setMAgg] = useState('SUM');
  const [mColId, setMColId] = useState('');
  const [mUnit, setMUnit] = useState('');
  const [mCurrency, setMCurrency] = useState('VND');

  // AI Discovery confirm checkbox
  const [confirmCloud, setConfirmCloud] = useState(false);
  const [originFilter, setOriginFilter] = useState<string>('all');

  const activeSourceId = selectedSourceId || sources[0]?.id || '';

  const { data: datasets = [], isLoading: loadingDs } = useQuery({
    queryKey: ['db-semantic-datasets', activeSourceId],
    queryFn: () => dbIntelligenceService.getDatasets(activeSourceId || undefined),
  });

  const activeDatasetId = selectedDatasetId || datasets[0]?.id || '';

  const { data: dsDetail } = useQuery({
    queryKey: ['db-semantic-dataset-detail', activeDatasetId],
    queryFn: () => dbIntelligenceService.getDatasetDetail(activeDatasetId),
    enabled: Boolean(activeDatasetId),
  });

  const { data: objectsPage } = useQuery({
    queryKey: ['db-semantic-objects', activeSourceId],
    queryFn: () => dbIntelligenceService.getSchemaObjects(activeSourceId, { page: 1, pageSize: 100 }),
    enabled: Boolean(activeSourceId),
  });

  const { data: primaryCols } = useQuery({
    queryKey: ['db-semantic-primary-cols', activeSourceId, dsDetail?.summary.primaryObjectId],
    queryFn: () =>
      dbIntelligenceService.getObjectColumns(activeSourceId, dsDetail!.summary.primaryObjectId, { page: 1, pageSize: 100 }),
    enabled: Boolean(activeSourceId && dsDetail?.summary.primaryObjectId),
  });

  const { data: suggestions = [] } = useQuery({
    queryKey: ['db-semantic-suggestions', activeSourceId, originFilter],
    queryFn: () =>
      dbIntelligenceService.getSemanticSuggestions(activeSourceId, {
        origin: originFilter === 'all' ? undefined : originFilter,
      }),
    enabled: Boolean(activeSourceId && subTab === 'suggestions'),
  });

  const { data: aiCost } = useQuery({
    queryKey: ['db-semantic-ai-cost', activeSourceId],
    queryFn: () => dbIntelligenceService.estimateAiDiscoveryCost(activeSourceId),
    enabled: Boolean(activeSourceId && subTab === 'suggestions'),
  });

  const createDsMutation = useMutation({
    mutationFn: () =>
      dbIntelligenceService.createDataset({
        dataSourceId: activeSourceId,
        datasetCode: dsCode.trim(),
        datasetName: dsName.trim(),
        businessDomain: dsDomain,
        dataGrain: dsGrain.trim(),
        primaryObjectId: primaryObjId,
        approvedObjectIds: [primaryObjId],
      }),
    onSuccess: (created) => {
      toast.success(`Đã tạo Dataset Draft '${created.summary.datasetCode}'.`);
      setCreateOpen(false);
      setDsCode('');
      setDsName('');
      setDsGrain('');
      setSelectedDatasetId(created.summary.id);
      qc.invalidateQueries({ queryKey: ['db-semantic-datasets'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const validateMutation = useMutation({
    mutationFn: (id: string) => dbIntelligenceService.validateDataset(id),
    onSuccess: (res) => {
      setValidationResult(res);
      if (res.isValid) toast.success('Validation đạt yêu cầu (0 lỗi bắt buộc).');
      else toast.error(`Có ${res.errorCount} lỗi bắt buộc cần khắc phục trước khi Publish.`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const publishMutation = useMutation({
    mutationFn: (id: string) => dbIntelligenceService.publishDataset(id, 'Phê duyệt Publish từ Semantic Admin UI'),
    onSuccess: (ver) => {
      toast.success(`Đã Publish phiên bản v${ver.versionNumber} (Hash: ${ver.definitionHash.slice(0, 12)}...).`);
      qc.invalidateQueries({ queryKey: ['db-semantic-datasets'] });
      qc.invalidateQueries({ queryKey: ['db-semantic-dataset-detail'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const duplicateMutation = useMutation({
    mutationFn: (d: { id: string; code: string }) =>
      dbIntelligenceService.duplicateDataset(d.id, `${d.code}_COPY`),
    onSuccess: () => {
      toast.success('Đã nhân bản Dataset sang trạng thái Draft.');
      qc.invalidateQueries({ queryKey: ['db-semantic-datasets'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const metricMutation = useMutation({
    mutationFn: () =>
      dbIntelligenceService.upsertMetric(activeDatasetId, {
        metricCode: mCode.trim(),
        businessName: mName.trim(),
        aggregationType: mAgg,
        unitOfMeasure: mUnit.trim() || undefined,
        currencyCode: mCurrency.trim() || undefined,
        expression: {
          nodeType: 'Aggregate',
          aggregation: mAgg === 'RATIO' || mAgg === 'DERIVED' ? 'SUM' : mAgg,
          children: [{ nodeType: 'ColumnReference', columnId: mColId }],
        },
      }),
    onSuccess: () => {
      toast.success('Đã lưu Business Metric (trạng thái Draft).');
      setMetricOpen(false);
      setMCode('');
      setMName('');
      qc.invalidateQueries({ queryKey: ['db-semantic-dataset-detail'] });
      qc.invalidateQueries({ queryKey: ['db-semantic-datasets'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const approveMetricMutation = useMutation({
    mutationFn: (metricId: string) => dbIntelligenceService.approveMetric(activeDatasetId, metricId),
    onSuccess: () => {
      toast.success('Đã phê duyệt chỉ tiêu nghiệp vụ.');
      qc.invalidateQueries({ queryKey: ['db-semantic-dataset-detail'] });
    },
  });

  const localDiscoveryMutation = useMutation({
    mutationFn: () => dbIntelligenceService.runLocalSemanticDiscovery(activeSourceId),
    onSuccess: (res) => {
      toast.success(`Gợi ý cục bộ hoàn tất: ${res.generatedSuggestionsCount} gợi ý (0 VNĐ OpenAI).`);
      qc.invalidateQueries({ queryKey: ['db-semantic-suggestions'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const aiDiscoveryMutation = useMutation({
    mutationFn: () => dbIntelligenceService.runAiSemanticDiscovery(activeSourceId, confirmCloud),
    onSuccess: (res) => {
      toast.success(`Phân tích AI hoàn tất: ${res.generatedSuggestionsCount} gợi ý hợp lệ (${res.rejectedInvalidOutputCount} bị lọc).`);
      qc.invalidateQueries({ queryKey: ['db-semantic-suggestions'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const reviewSuggestionMutation = useMutation({
    mutationFn: (p: { id: string; decision: 'Accepted' | 'Rejected' }) =>
      dbIntelligenceService.reviewSemanticSuggestion(activeSourceId, p.id, { decision: p.decision }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['db-semantic-suggestions'] });
      toast.success('Đã cập nhật trạng thái gợi ý.');
    },
  });

  const pendingSuggestionIds = suggestions.filter((s) => s.status === 'PendingReview' || s.status === 'Draft').map((s) => s.suggestionId);

  const bulkReviewMutation = useMutation({
    mutationFn: (decision: 'Accepted' | 'Rejected') =>
      dbIntelligenceService.bulkReviewSuggestions(activeSourceId, pendingSuggestionIds.slice(0, 20), decision),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['db-semantic-suggestions'] });
      toast.success('Đã duyệt hàng loạt tối đa 20 gợi ý (không tự Publish hoặc hạ phân loại).');
    },
  });

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={activeSourceId}
            onChange={(v) => {
              setSelectedSourceId(v);
              setSelectedDatasetId('');
            }}
            options={sources.map((s) => ({ value: s.id, label: `${s.dataSourceCode} — ${s.dataSourceName}` }))}
            className="w-72"
          />
          <div className="flex gap-1 rounded-lg bg-surface-muted p-1">
            {([
              ['datasets', 'Mô hình Dataset & Phiên bản'],
              ['metrics', 'Metric Builder & Dimensions'],
              ['suggestions', 'Gợi ý ngữ nghĩa (Local / AI)'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSubTab(key)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  subTab === key ? 'bg-primary text-white' : 'text-content-secondary hover:text-content-primary'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {subTab === 'datasets' && (
          <Button size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)} disabled={!activeSourceId}>
            Tạo Dataset mới (Draft)
          </Button>
        )}
      </div>

      {/* SUB-TAB 1: SEMANTIC DATASETS & VERSIONS */}
      {subTab === 'datasets' && (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-surface-muted/60 text-content-secondary">
                <tr>
                  <th className="px-4 py-3 font-semibold">Mã / Tên Dataset</th>
                  <th className="px-4 py-3 font-semibold">Data Grain & Bảng gốc</th>
                  <th className="px-4 py-3 font-semibold">Chỉ tiêu / Chiều</th>
                  <th className="px-4 py-3 font-semibold">Phiên bản & Trạng thái</th>
                  <th className="px-4 py-3 font-semibold">Drift / Cloud</th>
                  <th className="px-4 py-3 text-right font-semibold">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {loadingDs ? (
                  <tr><td colSpan={6} className="px-4 py-6 text-center text-content-secondary">Đang tải danh sách Semantic Datasets...</td></tr>
                ) : datasets.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-6 text-center text-content-secondary">Chưa có Semantic Dataset nào. Tạo Dataset Draft để khai báo Data Grain, Metrics và Dimensions.</td></tr>
                ) : (
                  datasets.map((ds) => (
                    <tr
                      key={ds.id}
                      onClick={() => setSelectedDatasetId(ds.id)}
                      className={`cursor-pointer hover:bg-surface-muted/30 ${activeDatasetId === ds.id ? 'bg-primary/5' : ''}`}
                    >
                      <td className="px-4 py-3">
                        <div className="font-semibold text-content-primary">{ds.datasetName}</div>
                        <div className="font-mono text-[11px] text-primary">{ds.datasetCode} • {ds.businessDomain || 'General'}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-content-primary">{ds.dataGrain}</div>
                        <div className="font-mono text-[11px] text-content-secondary">{ds.primaryObjectName}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-semibold">{ds.metricCount}</span> metrics • <span className="font-semibold">{ds.dimensionCount}</span> dims
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <Badge variant={ds.approvalStatus === 'Published' ? 'success' : ds.approvalStatus === 'Drifted' ? 'danger' : 'outline'}>
                            v{ds.activeVersionNumber} • {ds.approvalStatus}
                          </Badge>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-1">
                          <Badge variant={ds.driftStatus === 'Healthy' ? 'success' : 'warning'}>{ds.driftStatus}</Badge>
                          <span className="font-mono text-[10px] text-content-secondary">{ds.cloudPolicy}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-end gap-1.5">
                          <Button size="sm" variant="outline" onClick={() => validateMutation.mutate(ds.id)}>
                            Validate
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => duplicateMutation.mutate({ id: ds.id, code: ds.datasetCode })} title="Nhân bản">
                            <Copy className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="sm" onClick={() => publishMutation.mutate(ds.id)}>
                            Publish
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {validationResult && (
            <div className="rounded-xl border border-border bg-surface p-4 text-xs">
              <div className="flex items-center justify-between">
                <div className="font-semibold text-content-primary">
                  Kết quả Semantic Validation — DefinitionHash: <span className="font-mono text-primary">{validationResult.definitionHash.slice(0, 16)}</span>
                </div>
                <Badge variant={validationResult.isValid ? 'success' : 'danger'}>
                  {validationResult.errorCount} Lỗi • {validationResult.warningCount} Cảnh báo
                </Badge>
              </div>
              <ul className="mt-2 space-y-1">
                {validationResult.issues.map((iss, idx) => (
                  <li key={idx} className="flex items-center gap-2">
                    <Badge variant={iss.severity === 'Error' ? 'danger' : iss.severity === 'Warning' ? 'warning' : 'outline'}>{iss.severity}</Badge>
                    <span className="font-mono text-[11px]">{iss.code}</span>
                    <span className="text-content-secondary">{iss.message}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {dsDetail && dsDetail.versions.length > 0 && (
            <div className="rounded-xl border border-border bg-surface p-4 text-xs">
              <div className="mb-2 font-semibold text-content-primary">Lịch sử phiên bản bất biến (Immutable Semantic Versions)</div>
              <div className="space-y-2">
                {dsDetail.versions.map((v) => (
                  <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-2.5">
                    <div>
                      <span className="font-semibold">v{v.versionNumber}</span> • Hash:{' '}
                      <span className="font-mono text-primary">{v.definitionHash.slice(0, 16)}</span> • Schema v{v.schemaVersion}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={v.approvalStatus === 'Published' ? 'success' : 'outline'}>{v.approvalStatus}</Badge>
                      <Badge variant={v.reconciliationStatus === 'Passed' ? 'success' : 'warning'}>{v.reconciliationStatus}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: METRIC BUILDER & DIMENSIONS */}
      {subTab === 'metrics' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-border bg-surface p-3 text-xs">
            <div>
              Dataset đang chọn: <strong className="text-primary">{dsDetail?.summary.datasetName || 'Chưa chọn'}</strong>
            </div>
            <Button size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setMetricOpen(true)} disabled={!activeDatasetId}>
              Thêm chỉ tiêu (Metric Builder)
            </Button>
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-border bg-surface p-4">
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-content-primary">
                <Layers className="h-4 w-4 text-primary" /> Danh mục chỉ tiêu nghiệp vụ ({dsDetail?.metrics.length ?? 0})
              </div>
              <div className="space-y-2 text-xs">
                {(dsDetail?.metrics ?? []).map((m) => (
                  <div key={m.id} className="rounded-lg border border-border p-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-semibold">{m.businessName} <span className="font-mono text-[11px] text-primary">({m.metricCode})</span></div>
                        <div className="mt-1 font-mono text-[11px] text-content-secondary">Công thức: {m.humanReadableFormula}</div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Badge variant={m.approvalStatus === 'Approved' ? 'success' : 'outline'}>{m.approvalStatus}</Badge>
                        {m.approvalStatus !== 'Approved' && (
                          <Button size="sm" variant="outline" onClick={() => approveMetricMutation.mutate(m.id)}>Duyệt</Button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-border bg-surface p-4">
              <div className="mb-3 text-xs font-semibold text-content-primary">
                Chiều phân tích — Dimensions ({dsDetail?.dimensions.length ?? 0})
              </div>
              <div className="space-y-2 text-xs">
                {(dsDetail?.dimensions ?? []).map((dim) => (
                  <div key={dim.id} className="flex items-center justify-between rounded-lg border border-border p-3">
                    <div>
                      <div className="font-semibold">{dim.businessName} <span className="font-mono text-[11px] text-primary">({dim.dimensionCode})</span></div>
                      <div className="text-[11px] text-content-secondary">{dim.schemaObjectName}.{dim.columnName} • {dim.dimensionType}</div>
                    </div>
                    <Badge variant={dim.approvalStatus === 'Approved' ? 'success' : 'outline'}>{dim.approvalStatus}</Badge>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: LOCAL & AI-ASSISTED SEMANTIC DISCOVERY */}
      {subTab === 'suggestions' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Local Discovery Card */}
            <div className="rounded-xl border border-border bg-surface p-4 text-xs">
              <div className="flex items-center justify-between">
                <div className="font-semibold text-content-primary">1. Phân tích cục bộ (Local-First — 0 VNĐ)</div>
                <Badge variant="success">Không gửi Cloud</Badge>
              </div>
              <p className="mt-1 text-content-secondary">
                Tự động sinh gợi ý tên tiếng Việt, cột nhạy cảm, ứng viên Metric và Dataset từ metadata SQL & Extended Properties.
              </p>
              <div className="mt-3 flex gap-2">
                <Button size="sm" onClick={() => localDiscoveryMutation.mutate()} disabled={!activeSourceId || localDiscoveryMutation.isPending}>
                  Tạo gợi ý cục bộ
                </Button>
                {pendingSuggestionIds.length > 0 && (
                  <Button size="sm" variant="outline" onClick={() => bulkReviewMutation.mutate('Accepted')}>
                    Duyệt nhanh ({Math.min(20, pendingSuggestionIds.length)})
                  </Button>
                )}
              </div>
            </div>

            {/* Cloud AI Analysis Card (Strictly Gated) */}
            <div className="rounded-xl border border-border bg-surface p-4 text-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 font-semibold text-content-primary">
                  <Sparkles className="h-4 w-4 text-primary" /> 2. Phân tích ngữ nghĩa bằng Cloud AI (Tùy chọn)
                </div>
                <Badge variant={aiCost?.isCloudAllowed ? 'warning' : 'danger'}>
                  {aiCost?.dataSourceCloudPolicy || 'INTERNAL_ONLY'}
                </Badge>
              </div>
              {aiCost && !aiCost.isCloudAllowed ? (
                <div className="mt-2 rounded-lg bg-amber-500/10 p-2.5 text-amber-700 dark:text-amber-300">
                  {aiCost.blockedReason}
                </div>
              ) : aiCost ? (
                <div className="mt-2 space-y-2">
                  <div className="text-content-secondary">
                    Metadata đủ điều kiện: <strong>{aiCost.cloudEligibleObjects}</strong> bảng, <strong>{aiCost.cloudEligibleColumns}</strong> cột •
                    Ước tính: <strong>{aiCost.estimatedInputTokens + aiCost.estimatedOutputTokens}</strong> tokens (~<strong>{aiCost.estimatedCostVnd} đ</strong>) •
                    Ngân sách còn lại: <strong>{aiCost.remainingBudgetVnd.toLocaleString('vi-VN')} đ</strong>
                  </div>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={confirmCloud} onChange={(e) => setConfirmCloud(e.target.checked)} />
                    <span>Tôi xác nhận gửi metadata đã loại trừ cột RESTRICTED sang OpenAI.</span>
                  </label>
                  <Button size="sm" disabled={!confirmCloud || !aiCost.withinBudget || aiDiscoveryMutation.isPending} onClick={() => aiDiscoveryMutation.mutate()}>
                    Chạy Cloud AI Semantic Discovery
                  </Button>
                </div>
              ) : null}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div className="text-xs font-semibold text-content-primary">Danh sách gợi ý ngữ nghĩa ({suggestions.length})</div>
            <Select
              value={originFilter}
              onChange={setOriginFilter}
              options={[
                { value: 'all', label: 'Tất cả nguồn bằng chứng' },
                { value: 'EXTENDED_PROPERTY', label: 'SQL Extended Property' },
                { value: 'LOCAL_HEURISTIC', label: 'Local Heuristic' },
                { value: 'AI_SUGGESTED', label: 'AI Suggested' },
              ]}
              className="w-56"
            />
          </div>

          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-surface-muted/60 text-content-secondary">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Đối tượng / Loại</th>
                  <th className="px-4 py-2.5 font-semibold">Hiện tại → Đề xuất</th>
                  <th className="px-4 py-2.5 font-semibold">Nguồn & Bằng chứng</th>
                  <th className="px-4 py-2.5 font-semibold">Trạng thái</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Duyệt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {suggestions.slice(0, 50).map((s) => (
                  <tr key={s.suggestionId}>
                    <td className="px-4 py-2.5">
                      <div className="font-mono text-[11px] text-content-primary">{s.targetKey}</div>
                      <Badge variant="outline">{s.targetDefinitionType}</Badge>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="text-content-secondary">{s.existingValue || '(trống)'}</span> →{' '}
                      <strong className="text-primary">{s.suggestedValue}</strong>
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge variant={s.origin === 'AI_SUGGESTED' ? 'warning' : 'outline'}>{s.origin}</Badge>
                      <div className="mt-0.5 text-[11px] text-content-secondary">{s.evidence}</div>
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge variant={s.status === 'Accepted' ? 'success' : s.status === 'Rejected' ? 'danger' : 'outline'}>{s.status}</Badge>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex justify-end gap-1">
                        <Button size="sm" variant="outline" onClick={() => reviewSuggestionMutation.mutate({ id: s.suggestionId, decision: 'Accepted' })}>
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => reviewSuggestionMutation.mutate({ id: s.suggestionId, decision: 'Rejected' })}>
                          <XCircle className="h-3.5 w-3.5 text-danger" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Create Dataset */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Tạo Semantic Dataset mới (Draft)">
        <div className="space-y-3 text-xs">
          <Input label="Mã Dataset (DatasetCode)" value={dsCode} onChange={(e) => setDsCode(e.target.value)} placeholder="VD: ProductSales" />
          <Input label="Tên tiếng Việt" value={dsName} onChange={(e) => setDsName(e.target.value)} placeholder="VD: Doanh số bán hàng theo sản phẩm" />
          <Input label="Phân hệ nghiệp vụ" value={dsDomain} onChange={(e) => setDsDomain(e.target.value)} />
          <Input label="Data Grain (Bắt buộc)" value={dsGrain} onChange={(e) => setDsGrain(e.target.value)} placeholder="VD: 1 dòng = 1 chi tiết hóa đơn bán hàng" />
          <Select
            label="Bảng / View gốc (Primary Object)"
            value={primaryObjId}
            onChange={setPrimaryObjId}
            options={(objectsPage?.items ?? []).map((o) => ({ value: o.id, label: `${o.schemaName}.${o.objectName} (${o.objectType})` }))}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Hủy</Button>
            <Button onClick={() => createDsMutation.mutate()} disabled={!dsCode || !dsName || !dsGrain || !primaryObjId}>
              Tạo Dataset (Draft)
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal: Friendly Metric Builder (No Raw SQL) */}
      <Modal open={metricOpen} onClose={() => setMetricOpen(false)} title="Trình tạo Chỉ tiêu nghiệp vụ (Metric Builder)">
        <div className="space-y-3 text-xs">
          <div className="flex items-center gap-2 rounded-lg bg-primary/10 p-2.5 text-primary">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>Công thức được xây dựng từ AST an toàn, không cho phép nhập SQL tự do.</span>
          </div>
          <Input label="Mã chỉ tiêu (MetricCode)" value={mCode} onChange={(e) => setMCode(e.target.value)} placeholder="VD: NetSoldQuantity" />
          <Input label="Tên chỉ tiêu tiếng Việt" value={mName} onChange={(e) => setMName(e.target.value)} placeholder="VD: Số lượng bán ròng" />
          <Select
            label="Phép tổng hợp"
            value={mAgg}
            onChange={setMAgg}
            options={['SUM', 'COUNT', 'COUNT_DISTINCT', 'AVG', 'MIN', 'MAX'].map((x) => ({ value: x, label: x }))}
          />
          <Select
            label="Cột dữ liệu nguồn (trong bảng đã duyệt)"
            value={mColId}
            onChange={setMColId}
            options={(primaryCols?.items ?? []).filter((c) => c.dataClassification !== 'RESTRICTED').map((c) => ({
              value: c.id,
              label: `${c.columnName} (${c.sqlDataType})`,
            }))}
          />
          <div className="grid grid-cols-2 gap-2">
            <Input label="Đơn vị tính" value={mUnit} onChange={(e) => setMUnit(e.target.value)} placeholder="Cái / Kg" />
            <Input label="Tiền tệ" value={mCurrency} onChange={(e) => setMCurrency(e.target.value)} placeholder="VND" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setMetricOpen(false)}>Hủy</Button>
            <Button onClick={() => metricMutation.mutate()} disabled={!mCode || !mName || !mColId}>
              Lưu chỉ tiêu (Draft)
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
