import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Check,
  CheckCheck,
  Code2,
  FolderGit2,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { Badge, Button, Input, Select } from '@/components/ui';
import { dbIntelligenceService } from '@/services/dbIntelligenceService';
import { toast } from '@/stores/toastStore';
import { formatDateTime } from '@/utils/format';

interface AutonomousKnowledgeDiscoverySectionProps {
  dataSourceId: string;
  dataSourceCode: string;
  selectedSchemaName?: string;
  selectedObjectName?: string;
}

export const AutonomousKnowledgeDiscoverySection: React.FC<AutonomousKnowledgeDiscoverySectionProps> = ({
  dataSourceId,
  dataSourceCode,
  selectedSchemaName,
  selectedObjectName,
}) => {
  const qc = useQueryClient();

  // Registration form
  const [srcCode, setSrcCode] = useState('');
  const [srcName, setSrcName] = useState('');
  const [srcType, setSrcType] = useState<'BackendCSharp' | 'FrontendTypeScript' | 'OpenApiSwagger' | 'DocumentationMarkdown'>('BackendCSharp');
  const [srcPath, setSrcPath] = useState('');
  const [srcModule, setSrcModule] = useState('');
  const [srcExpectedVer, setSrcExpectedVer] = useState('');

  // Scan & Job controls (P42B One-Click Full-Database Discovery)
  const [discoveryScope, setDiscoveryScope] = useState<string>('EntireDataSource');
  const [forceFullRescan, setForceFullRescan] = useState(false);
  const [scanModuleFilter, setScanModuleFilter] = useState('');

  // Centralized Paginated Review Queue filters
  const [evidenceFilter, setEvidenceFilter] = useState<string>('');
  const [priorityFilter, setPriorityFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('Draft');
  const [ambiguousOnly, setAmbiguousOnly] = useState<boolean>(false);
  const [tableScopeFilter, setTableScopeFilter] = useState<boolean>(false);
  const [queueSearch, setQueueSearch] = useState<string>('');
  const [queuePage, setQueuePage] = useState<number>(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editingCandId, setEditingCandId] = useState<string | null>(null);
  const [editCandName, setEditCandName] = useState('');
  const [editCandDesc, setEditCandDesc] = useState('');

  useEffect(() => {
    setSelectedIds([]);
    setQueuePage(1);
  }, [dataSourceId, evidenceFilter, priorityFilter, statusFilter, ambiguousOnly, tableScopeFilter, queueSearch, selectedObjectName]);

  const sourcesQuery = useQuery({
    queryKey: ['p42a-sources', dataSourceId],
    queryFn: () => dbIntelligenceService.getRegisteredKnowledgeSources(dataSourceId),
    enabled: Boolean(dataSourceId),
  });

  const coverageQuery = useQuery({
    queryKey: ['p42a-coverage', dataSourceId],
    queryFn: () => dbIntelligenceService.getKnowledgeCoverage(dataSourceId),
    enabled: Boolean(dataSourceId),
  });

  const jobsQuery = useQuery({
    queryKey: ['p42b-jobs', dataSourceId],
    queryFn: () => dbIntelligenceService.getKnowledgeDiscoveryJobs(dataSourceId),
    enabled: Boolean(dataSourceId),
  });

  const candidatesQuery = useQuery({
    queryKey: ['p42b-candidates-paged', dataSourceId, evidenceFilter, priorityFilter, statusFilter, ambiguousOnly, tableScopeFilter, queueSearch, queuePage, selectedSchemaName, selectedObjectName],
    queryFn: () =>
      dbIntelligenceService.queryKnowledgeCandidatesPaged(dataSourceId, {
        schemaName: tableScopeFilter ? selectedSchemaName : undefined,
        objectName: tableScopeFilter ? selectedObjectName : undefined,
        evidenceCategory: evidenceFilter || undefined,
        businessPriority: priorityFilter || undefined,
        reviewStatus: statusFilter || undefined,
        ambiguousOnly,
        search: queueSearch.trim() || undefined,
        page: queuePage,
        pageSize: 25,
      }),
    enabled: Boolean(dataSourceId),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['p42a-sources', dataSourceId] });
    qc.invalidateQueries({ queryKey: ['p42a-coverage', dataSourceId] });
    qc.invalidateQueries({ queryKey: ['p42b-jobs', dataSourceId] });
    qc.invalidateQueries({ queryKey: ['p42b-candidates-paged', dataSourceId] });
    qc.invalidateQueries({ queryKey: ['db-business-dictionary', dataSourceId] });
  };

  const addSourceMut = useMutation({
    mutationFn: () =>
      dbIntelligenceService.upsertRegisteredKnowledgeSource(dataSourceId, {
        sourceCode: srcCode,
        sourceName: srcName || srcCode,
        sourceType: srcType,
        rootDirectoryPath: srcPath,
        businessModule: srcModule || undefined,
        expectedSchemaVersion: srcExpectedVer ? Number(srcExpectedVer) : null,
        isEnabled: true,
      }),
    onSuccess: (res) => {
      invalidate();
      setSrcCode('');
      setSrcName('');
      setSrcPath('');
      setSrcModule('');
      setSrcExpectedVer('');
      toast.success(`Đã đăng ký nguồn tri thức ${res.sourceCode}`);
    },
    onError: (e) => toast.error('Đăng ký nguồn thất bại', e instanceof Error ? e.message : undefined),
  });

  const delSourceMut = useMutation({
    mutationFn: (id: string) => dbIntelligenceService.deleteRegisteredKnowledgeSource(dataSourceId, id),
    onSuccess: () => {
      invalidate();
      toast.success('Đã xóa nguồn tri thức');
    },
  });

  const scanMut = useMutation({
    mutationFn: () =>
      dbIntelligenceService.startKnowledgeDiscoveryJob(dataSourceId, {
        discoveryScope,
        businessModule: scanModuleFilter.trim() || undefined,
        targetTables: discoveryScope === 'Tables' && selectedObjectName ? [`${selectedSchemaName || 'dbo'}.${selectedObjectName}`] : undefined,
        forceFullRescan,
        includeSqlMetadata: true,
        batchSize: 25,
      }),
    onSuccess: (res) => {
      invalidate();
      toast.success(
        `Khám phá toàn nguồn hoàn tất (${res.processedObjects}/${res.totalObjects} bảng, ${res.processedColumns} cột — 0 VNĐ)`,
        `Verified: ${res.verifiedCount} • GenericOnly: ${res.genericNameOnlyCount} • Ambiguous: ${res.ambiguousCount} • Conflict: ${res.conflictCount} • Unknown: ${res.unknownCount}`,
      );
    },
    onError: (e) => toast.error('Khám phá toàn nguồn thất bại', e instanceof Error ? e.message : undefined),
  });

  const safeBulkApproveMut = useMutation({
    mutationFn: () =>
      dbIntelligenceService.safeBulkApproveVerifiedInScope(dataSourceId, {
        schemaName: tableScopeFilter ? selectedSchemaName : undefined,
        objectName: tableScopeFilter ? selectedObjectName : undefined,
      }),
    onSuccess: (res) => {
      invalidate();
      toast.success(`Đã duyệt an toàn ${res.approvedCount} ứng viên Verified`, res.scopeSummaryVi);
    },
    onError: (e) => toast.error('Duyệt an toàn hàng loạt thất bại', e instanceof Error ? e.message : undefined),
  });

  const reviewMut = useMutation({
    mutationFn: (args: { id: string; decision: 'Approve' | 'Reject'; allowOverwrite?: boolean; overrideBusinessName?: string; overrideDescriptionVi?: string }) =>
      dbIntelligenceService.reviewKnowledgeCandidate(dataSourceId, args.id, {
        decision: args.decision,
        allowOverwriteApprovedManual: args.allowOverwrite,
        overrideBusinessName: args.overrideBusinessName,
        overrideDescriptionVi: args.overrideDescriptionVi,
      }),
    onSuccess: () => {
      setEditingCandId(null);
      invalidate();
      toast.success('Đã xử lý ứng viên từ điển');
    },
    onError: (e) => toast.error('Không thể xử lý ứng viên', e instanceof Error ? e.message : undefined),
  });

  const bulkMut = useMutation({
    mutationFn: (decision: 'Approve' | 'Reject') =>
      dbIntelligenceService.bulkReviewKnowledgeCandidates(dataSourceId, {
        candidateIds: selectedIds,
        decision,
      }),
    onSuccess: (res) => {
      invalidate();
      setSelectedIds([]);
      toast.success(`Xử lý hàng loạt xong: ${res.approvedCount} duyệt, ${res.rejectedCount} từ chối (${res.skippedCount} bỏ qua)`);
    },
    onError: (e) => toast.error('Phê duyệt hàng loạt thất bại', e instanceof Error ? e.message : undefined),
  });

  const cov = coverageQuery.data;
  const sources = sourcesQuery.data ?? [];
  const latestJob = jobsQuery.data?.[0];
  const pagedData = candidatesQuery.data;
  const candidates = pagedData?.items ?? [];
  const draftCandidates = candidates.filter((c) => c.reviewStatus === 'Draft');

  return (
    <div className="space-y-4 text-xs">
      {/* 1. Coverage Dashboard */}
      {cov && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
          <div className="rounded-lg border border-border bg-background/60 p-2.5">
            <div className="text-[11px] text-content-secondary">Bảng đã duyệt</div>
            <div className="text-sm font-bold text-content-primary">{cov.tablesWithApprovedDictionary}/{cov.totalTables}</div>
          </div>
          <div className="rounded-lg border border-border bg-background/60 p-2.5">
            <div className="text-[11px] text-content-secondary">Cột chưa gán nghĩa</div>
            <div className="text-sm font-bold text-amber-600">{cov.unmappedColumnsCount}/{cov.totalColumns}</div>
          </div>
          <div className="rounded-lg border border-border bg-background/60 p-2.5">
            <div className="text-[11px] text-content-secondary">Value Mapping duyệt</div>
            <div className="text-sm font-bold text-emerald-600">{cov.approvedValueMappingsCount}</div>
          </div>
          <div className="rounded-lg border border-border bg-background/60 p-2.5">
            <div className="text-[11px] text-content-secondary">Verified / Partial</div>
            <div className="text-sm font-bold text-primary">{cov.verifiedCandidatesCount} / {cov.partialCandidatesCount}</div>
          </div>
          <div className="rounded-lg border border-border bg-background/60 p-2.5">
            <div className="text-[11px] text-content-secondary">Xung đột / Chưa rõ</div>
            <div className="text-sm font-bold text-danger">{cov.conflictCandidatesCount} / {cov.unknownCandidatesCount}</div>
          </div>
          <div className="rounded-lg border border-border bg-background/60 p-2.5">
            <div className="text-[11px] text-content-secondary">Dung lượng VAI_DB</div>
            <div className="text-sm font-bold text-content-primary">{(cov.storageBytesInVaiDb / 1024).toFixed(1)} KB</div>
          </div>
        </div>
      )}

      {/* 2. Registered Knowledge Sources */}
      <div className="rounded-lg border border-border bg-background/50 p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 font-semibold text-content-primary">
            <FolderGit2 className="h-4 w-4 text-primary" />
            Nguồn Source Code & Tài liệu đã đăng ký cho {dataSourceCode} ({sources.length})
          </div>
          <Badge variant="outline">Chỉ đọc cục bộ • Tự loại trừ secrets/appsettings/.env</Badge>
        </div>

        {sources.length > 0 && (
          <div className="space-y-1.5">
            {sources.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface p-2.5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="primary">{s.sourceCode}</Badge>
                    <Badge variant="outline">{s.sourceType}</Badge>
                    <span className="font-semibold text-content-primary">{s.sourceName}</span>
                    {s.businessModule && <Badge variant="outline">Module: {s.businessModule}</Badge>}
                    {s.expectedSchemaVersion && <Badge variant="outline">Schema v{s.expectedSchemaVersion}</Badge>}
                  </div>
                  <div className="mt-0.5 truncate font-mono text-[11px] text-content-secondary">
                    {s.rootDirectoryPath}
                    {s.lastScannedAt && ` • Quét gần nhất: ${formatDateTime(s.lastScannedAt)} (${s.lastFileCount} file)`}
                  </div>
                </div>
                <Button size="sm" variant="outline" onClick={() => delSourceMut.mutate(s.id)}>
                  <Trash2 className="h-3.5 w-3.5 text-danger" />
                </Button>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 gap-2.5 rounded-lg border border-dashed border-border bg-surface/60 p-3 sm:grid-cols-3">
          <Input label="Mã nguồn *" value={srcCode} onChange={(e) => setSrcCode(e.target.value)} placeholder="VD: VPROD_BE, VPROD_FE" />
          <Input label="Tên hiển thị" value={srcName} onChange={(e) => setSrcName(e.target.value)} placeholder="VD: V-Production Backend" />
          <Select
            label="Loại nguồn"
            value={srcType}
            onChange={(v) => setSrcType(v as typeof srcType)}
            options={[
              { value: 'BackendCSharp', label: 'Backend C# (.cs)' },
              { value: 'FrontendTypeScript', label: 'Frontend TypeScript (.ts/.tsx)' },
              { value: 'OpenApiSwagger', label: 'OpenAPI / Swagger (.json)' },
              { value: 'DocumentationMarkdown', label: 'Tài liệu Markdown (.md)' },
            ]}
          />
          <div className="sm:col-span-2">
            <Input label="Đường dẫn thư mục cục bộ được phép *" value={srcPath} onChange={(e) => setSrcPath(e.target.value)} placeholder="VD: D:\40. PHAN MEM VINH GIA\v-product\BE PRODUCT" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Input label="Module (tùy chọn)" value={srcModule} onChange={(e) => setSrcModule(e.target.value)} placeholder="MasterData" />
            <Input label="Schema v#" type="number" value={srcExpectedVer} onChange={(e) => setSrcExpectedVer(e.target.value)} placeholder="1" />
          </div>
          <div className="sm:col-span-3 flex justify-end">
            <Button
              size="sm"
              disabled={!srcCode.trim() || !srcPath.trim()}
              isLoading={addSourceMut.isPending}
              onClick={() => addSourceMut.mutate()}
              leftIcon={<Plus className="h-3.5 w-3.5" />}
            >
              Đăng ký nguồn khảo sát
            </Button>
          </div>
        </div>
      </div>

      {/* 3. One-Click Full-Database Discovery Job Bar (P42B) */}
      <div className="rounded-lg border border-border bg-background/50 p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-semibold text-content-primary">
            <Code2 className="h-4 w-4 text-primary" />
            Khám phá toàn bộ nguồn dữ liệu (One-Click Bulk Discovery — 0 VNĐ OpenAI)
          </div>
          <Button
            size="sm"
            isLoading={scanMut.isPending}
            onClick={() => scanMut.mutate()}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Khám phá toàn bộ nguồn dữ liệu
          </Button>
        </div>
        <div className="flex flex-wrap items-end gap-3 text-[11px] text-content-secondary">
          <div className="w-56">
            <Select
              label="Phạm vi khám phá (không cần chọn từng bảng)"
              value={discoveryScope}
              onChange={setDiscoveryScope}
              options={[
                { value: 'EntireDataSource', label: 'Toàn bộ nguồn dữ liệu' },
                { value: 'MissingOnly', label: 'Chỉ các cột chưa có định nghĩa' },
                { value: 'AmbiguousOnly', label: 'Chỉ các nhãn mơ hồ / trùng lặp' },
                { value: 'ChangedOnly', label: 'Chỉ file thay đổi (Incremental)' },
                { value: 'Tables', label: selectedObjectName ? `Chỉ bảng ${selectedSchemaName}.${selectedObjectName}` : 'Bảng đang chọn' },
              ]}
            />
          </div>
          <div className="w-44">
            <Input label="Lọc Module (tùy chọn)" placeholder="VD: MasterData" value={scanModuleFilter} onChange={(e) => setScanModuleFilter(e.target.value)} />
          </div>
          <label className="inline-flex items-center gap-1.5 pb-2 cursor-pointer">
            <input type="checkbox" checked={forceFullRescan} onChange={(e) => setForceFullRescan(e.target.checked)} />
            Force Full Rescan (bỏ cache SHA-256)
          </label>
        </div>
        {latestJob && (
          <div className="rounded-md border border-border bg-surface px-3 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2">
            <div>
              <Badge variant={latestJob.status === 'Completed' ? 'success' : latestJob.status === 'Failed' ? 'danger' : 'primary'} className="mr-1.5">
                {latestJob.status}
              </Badge>
              Đã xử lý <strong>{latestJob.processedObjects}/{latestJob.totalObjects}</strong> bảng • <strong>{latestJob.processedColumns}</strong> cột •{' '}
              File: <strong>{latestJob.filesChanged}</strong> đổi / <strong>{latestJob.filesSkippedUnchanged}</strong> bỏ qua •{' '}
              Verified: <strong>{latestJob.verifiedCount}</strong>, GenericOnly: <strong>{latestJob.genericNameOnlyCount}</strong>, Ambiguous: <strong className="text-amber-600">{latestJob.ambiguousCount}</strong>, Conflict: <strong className="text-danger">{latestJob.conflictCount}</strong>
            </div>
            <span className="text-content-secondary">{formatDateTime(latestJob.startedAt)}</span>
          </div>
        )}
      </div>

      {/* 4. Centralized Paginated Review Queue + Safe Bulk Approve */}
      <div className="rounded-lg border border-border bg-background/50 p-3.5 space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div className="flex flex-wrap items-end gap-2">
            <div className="w-44">
              <Input label="Tìm bảng / cột / role" placeholder="VD: so_luong, Ordered..." value={queueSearch} onChange={(e) => setQueueSearch(e.target.value)} />
            </div>
            <div className="w-40">
              <Select
                label="Mức bằng chứng"
                value={evidenceFilter}
                onChange={setEvidenceFilter}
                options={[
                  { value: '', label: 'Tất cả' },
                  { value: 'Verified', label: 'Verified (Rõ ràng)' },
                  { value: 'GenericNameOnly', label: 'GenericNameOnly (Chỉ dịch tên)' },
                  { value: 'Partial', label: 'Partial (Một phần)' },
                  { value: 'Conflict', label: 'Conflict (Xung đột)' },
                  { value: 'Unknown', label: 'Unknown (Chưa rõ)' },
                ]}
              />
            </div>
            <div className="w-32">
              <Select
                label="Ưu tiên"
                value={priorityFilter}
                onChange={setPriorityFilter}
                options={[
                  { value: '', label: 'Tất cả' },
                  { value: 'High', label: 'High (SL/Giá/Ngày)' },
                  { value: 'Medium', label: 'Medium' },
                  { value: 'Low', label: 'Low' },
                ]}
              />
            </div>
            <div className="w-36">
              <Select
                label="Trạng thái duyệt"
                value={statusFilter}
                onChange={setStatusFilter}
                options={[
                  { value: '', label: 'Tất cả' },
                  { value: 'Draft', label: 'Draft (Chờ duyệt)' },
                  { value: 'Approved', label: 'Approved' },
                  { value: 'Rejected', label: 'Rejected' },
                ]}
              />
            </div>
            <label className="inline-flex items-center gap-1.5 pb-2 text-[11px] text-content-secondary cursor-pointer">
              <input type="checkbox" checked={ambiguousOnly} onChange={(e) => setAmbiguousOnly(e.target.checked)} />
              Chỉ nhãn mơ hồ
            </label>
            {selectedObjectName && (
              <label className="inline-flex items-center gap-1.5 pb-2 text-[11px] text-content-secondary cursor-pointer">
                <input type="checkbox" checked={tableScopeFilter} onChange={(e) => setTableScopeFilter(e.target.checked)} />
                Chỉ bảng {selectedSchemaName}.{selectedObjectName}
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              size="sm"
              variant="outline"
              isLoading={safeBulkApproveMut.isPending}
              onClick={() => safeBulkApproveMut.mutate()}
              leftIcon={<CheckCheck className="h-3.5 w-3.5 text-emerald-600" />}
            >
              Duyệt an toàn tất cả Verified
            </Button>
            {draftCandidates.length > 0 && (
              <>
                <Button
                  size="sm"
                  disabled={selectedIds.length === 0}
                  isLoading={bulkMut.isPending}
                  onClick={() => bulkMut.mutate('Approve')}
                >
                  Duyệt đã chọn ({selectedIds.length})
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={selectedIds.length === 0}
                  isLoading={bulkMut.isPending}
                  onClick={() => bulkMut.mutate('Reject')}
                >
                  Từ chối
                </Button>
              </>
            )}
          </div>
        </div>

        {candidates.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-4 text-center text-content-secondary">
            Chưa có ứng viên nào khớp bộ lọc. Hãy đăng ký nguồn Source Code và nhấn <strong>Quét tăng dần</strong>.
          </div>
        ) : (
          <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
            {candidates.map((c) => {
              const isDraft = c.reviewStatus === 'Draft';
              const checked = selectedIds.includes(c.id);
              return (
                <div key={c.id} className="rounded-lg border border-border bg-surface p-2.5 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      {isDraft && !c.overwritesApprovedManual && (
                        <input
                          type="checkbox"
                          className="mt-1"
                          checked={checked}
                          onChange={(e) =>
                            setSelectedIds((prev) => (e.target.checked ? [...prev, c.id] : prev.filter((id) => id !== c.id)))
                          }
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge
                            variant={
                              c.evidenceCategory === 'Verified'
                                ? 'success'
                                : c.evidenceCategory === 'Conflict'
                                  ? 'danger'
                                  : c.evidenceCategory === 'Unknown'
                                    ? 'warning'
                                    : 'outline'
                            }
                          >
                            {c.evidenceCategory}
                          </Badge>
                          <Badge variant="outline">{c.candidateCategory}</Badge>
                          {c.semanticRole && <Badge variant="primary">{c.semanticRole}</Badge>}
                          {c.businessPriority === 'High' && <Badge variant="warning">High Priority</Badge>}
                          <code className="font-mono font-semibold text-content-primary">{c.targetKey}</code>
                          <span>→</span>
                          <span className="font-semibold text-primary">{c.proposedBusinessName}</span>
                          {c.hasSemanticAmbiguity && (
                            <Badge variant="warning">Mơ hồ / Trùng nhãn</Badge>
                          )}
                          {c.isStaleSourceWarning && (
                            <Badge variant="warning">
                              <AlertTriangle className="mr-1 inline h-3 w-3" />
                              Source cũ hơn Schema
                            </Badge>
                          )}
                          {c.overwritesApprovedManual && (
                            <Badge variant="danger">
                              <ShieldAlert className="mr-1 inline h-3 w-3" />
                              Khác bản thủ công đã duyệt
                            </Badge>
                          )}
                        </div>
                        {c.conflictDetails && (
                          <div className="mt-1 rounded bg-danger/10 px-2 py-1 text-[11px] text-danger">
                            {c.conflictDetails}
                          </div>
                        )}
                        {c.ambiguityWarning && (
                          <div className="mt-1 rounded bg-amber-500/10 px-2 py-1 text-[11px] text-amber-700">
                            {c.ambiguityWarning}
                          </div>
                        )}
                        {c.businessUsageNotes && (
                          <div className="mt-0.5 text-[11px] text-content-primary">
                            Quy tắc: {c.businessUsageNotes}
                          </div>
                        )}
                        <div className="mt-1 space-y-0.5 text-[11px] text-content-secondary">
                          {c.evidences.map((ev, i) => (
                            <div key={i}>
                              <Badge variant="outline" className="mr-1">{ev.sourceType}</Badge>
                              <code className="font-mono">{ev.filePath}{ev.lineStart ? `:${ev.lineStart}` : ''}</code> •{' '}
                              <span>{ev.symbolName}</span> — <span className="italic">{ev.summaryVi}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <Badge variant={c.reviewStatus === 'Approved' ? 'success' : c.reviewStatus === 'Rejected' ? 'danger' : 'outline'}>
                        {c.reviewStatus}
                      </Badge>
                      {isDraft && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            title="Chỉnh sửa trực tiếp trước khi duyệt"
                            onClick={() => {
                              setEditingCandId(c.id);
                              setEditCandName(c.proposedBusinessName ?? '');
                              setEditCandDesc(c.proposedDescriptionVi ?? '');
                            }}
                          >
                            Sửa
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            title={c.overwritesApprovedManual ? 'Xác nhận ghi đè bản thủ công' : 'Phê duyệt'}
                            onClick={() =>
                              reviewMut.mutate({
                                id: c.id,
                                decision: 'Approve',
                                allowOverwrite: c.overwritesApprovedManual,
                              })
                            }
                          >
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            title="Từ chối"
                            onClick={() => reviewMut.mutate({ id: c.id, decision: 'Reject' })}
                          >
                            <X className="h-3.5 w-3.5 text-danger" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                  {editingCandId === c.id && (
                    <div className="rounded-md border border-primary/40 bg-primary/5 p-2.5 space-y-2">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <Input label="Chỉnh sửa nhãn tiếng Việt trước khi duyệt" value={editCandName} onChange={(e) => setEditCandName(e.target.value)} />
                        <Input label="Chỉnh sửa mô tả / quy tắc sử dụng" value={editCandDesc} onChange={(e) => setEditCandDesc(e.target.value)} />
                      </div>
                      <div className="flex items-center justify-end gap-1.5">
                        <Button size="sm" variant="outline" onClick={() => setEditingCandId(null)}>Hủy</Button>
                        <Button
                          size="sm"
                          isLoading={reviewMut.isPending}
                          onClick={() =>
                            reviewMut.mutate({
                              id: c.id,
                              decision: 'Approve',
                              allowOverwrite: c.overwritesApprovedManual,
                              overrideBusinessName: editCandName,
                              overrideDescriptionVi: editCandDesc,
                            })
                          }
                        >
                          Lưu & Phê duyệt
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {pagedData && pagedData.totalPages > 1 && (
          <div className="flex items-center justify-between pt-1 text-[11px] text-content-secondary">
            <span>
              Trang <strong>{pagedData.page}/{pagedData.totalPages}</strong> • Tổng <strong>{pagedData.totalCount}</strong> ứng viên
            </span>
            <div className="flex items-center gap-1.5">
              <Button size="sm" variant="outline" disabled={queuePage <= 1} onClick={() => setQueuePage((p) => Math.max(1, p - 1))}>
                Trang trước
              </Button>
              <Button size="sm" variant="outline" disabled={queuePage >= pagedData.totalPages} onClick={() => setQueuePage((p) => p + 1)}>
                Trang sau
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
