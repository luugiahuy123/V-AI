import React, { useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  Eye,
  FileArchive,
  Info,
  Send,
  UploadCloud,
  XCircle,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Checkbox,
  Input,
  Modal,
  Select,
  Switch,
} from '@/components/ui';
import { aiSystemsDataSourcesService } from '@/services/aiSystemsDataSourcesService';
import {
  aiKnowledgeService,
  extractItemVerificationLevel,
  getImportItemErrors,
  getImportItemWarnings,
  getKnowledgeErrorMessage,
  isInferredNeedsReview,
  type KnowledgeImportActionResultDto,
  type KnowledgeImportItemPreviewDto,
  type KnowledgePackageImportDetailDto,
} from '@/services/aiKnowledgeService';
import { toast } from '@/stores/toastStore';
import { cn } from '@/utils/cn';
import {
  DiffClassificationBadge,
  ImportStatusBadge,
  VerificationBadge,
} from './knowledgeUiHelpers';
import { ImportItemDetailDrawer } from './ImportItemDetailDrawer';

export interface KnowledgeImportTabProps {
  onNavigateEmbedding: () => void;
}

const DIFF_FILTERS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'New', label: 'Mới' },
  { key: 'Modified', label: 'Thay đổi' },
  { key: 'Unchanged', label: 'Không thay đổi' },
  { key: 'PotentiallyObsolete', label: 'Có khả năng lỗi thời' },
  { key: 'Invalid', label: 'Không hợp lệ' },
  { key: 'Conflict', label: 'Xung đột' },
  { key: 'HasWarnings', label: 'Có cảnh báo' },
  { key: 'InferredNeedsReview', label: 'Cần xác minh' },
];

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const KnowledgeImportTab: React.FC<KnowledgeImportTabProps> = ({
  onNavigateEmbedding,
}) => {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [systemPublicId, setSystemPublicId] = useState('');
  const [isFullScopeSnapshot, setIsFullScopeSnapshot] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [previewData, setPreviewData] = useState<KnowledgePackageImportDetailDto | null>(null);
  const [diffFilter, setDiffFilter] = useState('all');
  const [selectedItemIds, setSelectedItemIds] = useState<number[]>([]);
  const [inspectItem, setInspectItem] = useState<KnowledgeImportItemPreviewDto | null>(null);

  const [confirmAction, setConfirmAction] = useState<'confirm' | 'approve' | 'reject' | null>(null);
  const [manualOverrideChecked, setManualOverrideChecked] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [actionResult, setActionResult] = useState<KnowledgeImportActionResultDto | null>(null);
  const [downloadingTpl, setDownloadingTpl] = useState<'json' | 'zip' | null>(null);

  const systemsQuery = useQuery({
    queryKey: ['ai-systems-all'],
    queryFn: ({ signal }) => aiSystemsDataSourcesService.getAllActiveSystems(signal),
    staleTime: 30_000,
  });

  const systems = useMemo(() => systemsQuery.data ?? [], [systemsQuery.data]);
  const effectiveSystemId = systemPublicId || systems[0]?.publicId || '';
  const systemOptions = useMemo(
    () => systems.map((s) => ({ value: s.publicId, label: `${s.name} (${s.code})` })),
    [systems],
  );

  const previewMutation = useMutation({
    mutationFn: () =>
      aiKnowledgeService.previewImportPackage({
        systemPublicId: effectiveSystemId,
        isFullScopeSnapshot,
        file: selectedFile!,
      }),
    onSuccess: (res) => {
      setPreviewData(res);
      setActionResult(null);
      const validIds = (res.items ?? [])
        .filter(
          (i) =>
            i.diffClassification !== 'Invalid' &&
            i.diffClassification !== 'Unchanged' &&
            getImportItemErrors(i).length === 0,
        )
        .map((i) => i.itemId);
      setSelectedItemIds(validIds);
      setDiffFilter('all');
      setStep(2);
      toast.success('Đã kiểm tra gói Knowledge Package.');
    },
    onError: (err) => {
      toast.error(getKnowledgeErrorMessage(err, 'Không thể kiểm tra tập tin Knowledge Package.'));
    },
  });

  const executeMutation = useMutation({
    mutationFn: async (mode: 'confirm' | 'approve' | 'reject') => {
      if (!previewData) throw new Error('Không có dữ liệu import.');
      if (mode === 'reject') {
        return aiKnowledgeService.rejectImport(previewData.importPublicId, {
          itemIds: selectedItemIds.length > 0 ? selectedItemIds : undefined,
          reason: rejectReason.trim() || 'Từ chối từ giao diện quản trị',
        });
      }
      if (mode === 'confirm') {
        return aiKnowledgeService.confirmImport(previewData.importPublicId, {
          itemIds: selectedItemIds,
          confirmManualOverride: manualOverrideChecked,
          publishImmediately: false,
        });
      }
      return aiKnowledgeService.approveImport(previewData.importPublicId, {
        itemIds: selectedItemIds,
        confirmManualOverride: manualOverrideChecked,
        publishImmediately: true,
      });
    },
    onSuccess: (res) => {
      setActionResult(res);
      setConfirmAction(null);
      setManualOverrideChecked(false);
      setRejectReason('');
      setStep(5);
      void queryClient.invalidateQueries({ queryKey: ['ai-knowledge-list'] });
      void queryClient.invalidateQueries({ queryKey: ['ai-knowledge-imports'] });
      void queryClient.invalidateQueries({ queryKey: ['knowledge-hub-overview'] });
      toast.success('Đã hoàn tất xử lý gói kiến thức.');
    },
    onError: (err) => {
      toast.error(getKnowledgeErrorMessage(err, 'Không thể thực thi thao tác nhập kiến thức.'));
    },
  });

  const handleFilePick = (file: File | null) => {
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.json') && !lower.endsWith('.zip')) {
      toast.error('Chỉ hỗ trợ tập tin định dạng .json hoặc .zip.');
      return;
    }
    setSelectedFile(file);
  };

  const handleDownloadTemplate = async (format: 'json' | 'zip') => {
    setDownloadingTpl(format);
    try {
      await aiKnowledgeService.downloadImportTemplate(format);
      toast.success(`Đã tải tập tin mẫu ${format.toUpperCase()}.`);
    } catch (err) {
      toast.error(getKnowledgeErrorMessage(err, 'Không thể tải tập tin mẫu.'));
    } finally {
      setDownloadingTpl(null);
    }
  };

  const allItems = useMemo(() => previewData?.items ?? [], [previewData?.items]);
  const filteredItems = useMemo(() => {
    if (diffFilter === 'all') return allItems;
    if (diffFilter === 'HasWarnings') {
      return allItems.filter(
        (i) => getImportItemWarnings(i).length > 0 || i.hasManualEditWarning,
      );
    }
    if (diffFilter === 'InferredNeedsReview') {
      return allItems.filter((i) => isInferredNeedsReview(extractItemVerificationLevel(i)));
    }
    return allItems.filter((i) => i.diffClassification === diffFilter);
  }, [allItems, diffFilter]);

  const warningStats = useMemo(() => {
    let itemsWithWarning = 0;
    let totalWarningsFromItems = 0;
    let inferredCount = 0;
    for (const item of allItems) {
      const warns = getImportItemWarnings(item);
      totalWarningsFromItems += warns.length;
      if (warns.length > 0 || item.hasManualEditWarning) {
        itemsWithWarning += 1;
      }
      if (isInferredNeedsReview(extractItemVerificationLevel(item))) {
        inferredCount += 1;
      }
    }
    return {
      totalWarnings: previewData?.warningCount ?? totalWarningsFromItems,
      itemsWithWarning,
      inferredCount,
    };
  }, [allItems, previewData?.warningCount]);

  const componentCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of allItems) {
      const key = item.componentType || 'BusinessKnowledge';
      map[key] = (map[key] ?? 0) + 1;
    }
    return map;
  }, [allItems]);

  const selectedHasManualWarning = useMemo(
    () =>
      allItems.some(
        (i) => selectedItemIds.includes(i.itemId) && i.hasManualEditWarning,
      ),
    [allItems, selectedItemIds],
  );

  const selectedHasInferredReview = useMemo(
    () =>
      allItems.some(
        (i) =>
          selectedItemIds.includes(i.itemId) &&
          isInferredNeedsReview(extractItemVerificationLevel(i)),
      ),
    [allItems, selectedItemIds],
  );

  const selectedHasWarnings = useMemo(
    () =>
      allItems.some(
        (i) => selectedItemIds.includes(i.itemId) && getImportItemWarnings(i).length > 0,
      ),
    [allItems, selectedItemIds],
  );

  const toggleSelectItem = (itemId: number) => {
    setSelectedItemIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId],
    );
  };

  const selectAllValid = () => {
    const valid = filteredItems
      .filter((i) => i.diffClassification !== 'Invalid' && getImportItemErrors(i).length === 0)
      .map((i) => i.itemId);
    setSelectedItemIds(valid);
  };

  const resetWizard = () => {
    setStep(1);
    setSelectedFile(null);
    setPreviewData(null);
    setSelectedItemIds([]);
    setActionResult(null);
  };

  const STEP_LABELS = [
    { num: 1, title: '1. Chọn hệ thống & Tải file' },
    { num: 2, title: '2. Kiểm tra nội dung' },
    { num: 3, title: '3. Xem trước thay đổi' },
    { num: 4, title: '4. Xác nhận & Phê duyệt' },
    { num: 5, title: '5. Kết quả xử lý' },
  ] as const;

  return (
    <div className="space-y-4">
      {/* Stepper Header */}
      <Card className="p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          {STEP_LABELS.map((s) => (
            <button
              key={s.num}
              type="button"
              disabled={s.num > 1 && !previewData}
              onClick={() => {
                if (s.num === 1 || previewData) setStep(s.num);
              }}
              className={cn(
                'rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
                step === s.num
                  ? 'bg-primary text-white'
                  : s.num < step
                    ? 'bg-primary-light text-primary'
                    : 'bg-background text-content-secondary',
                s.num > 1 && !previewData && 'cursor-not-allowed opacity-50',
              )}
            >
              {s.title}
            </button>
          ))}
        </div>
      </Card>

      {/* STEP 1 */}
      {step === 1 && (
        <Card className="space-y-5 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-content-primary">
                Bước 1. Chọn hệ thống nghiệp vụ và tải Knowledge Package
              </h3>
              <p className="text-xs text-content-secondary">
                Hỗ trợ Knowledge Package 1.0 và 1.1 định dạng JSON hoặc ZIP. Không yêu cầu Swagger
                URL.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                isLoading={downloadingTpl === 'json'}
                onClick={() => void handleDownloadTemplate('json')}
                leftIcon={<Download className="h-3.5 w-3.5" />}
              >
                Tải mẫu JSON
              </Button>
              <Button
                variant="outline"
                size="sm"
                isLoading={downloadingTpl === 'zip'}
                onClick={() => void handleDownloadTemplate('zip')}
                leftIcon={<Download className="h-3.5 w-3.5" />}
              >
                Tải mẫu ZIP
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Hệ thống nghiệp vụ *"
              options={systemOptions}
              value={effectiveSystemId}
              onChange={setSystemPublicId}
            />
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/50 p-3">
              <div className="space-y-0.5">
                <div className="text-xs font-semibold text-content-primary">
                  Chế độ toàn bộ phạm vi (Full Scope Snapshot)
                </div>
                <p className="text-[11px] text-content-secondary">
                  Mặc định tắt (import từng phần). Chỉ bật khi gói chứa toàn bộ kiến thức của hệ
                  thống.
                </p>
              </div>
              <Switch
                checked={isFullScopeSnapshot}
                onCheckedChange={setIsFullScopeSnapshot}
              />
            </div>
          </div>

          {isFullScopeSnapshot && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Chế độ <strong>Full Scope Snapshot</strong> sẽ đánh dấu các kiến thức cũ không còn
                trong gói là <em>Có khả năng lỗi thời</em> để bạn rà soát (không tự động xóa).
              </span>
            </div>
          )}

          {/* Custom Dropzone (hidden native input triggered programmatically) */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFilePick(e.dataTransfer.files?.[0] ?? null);
            }}
            className={cn(
              'flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-colors',
              isDragging
                ? 'border-primary bg-primary-light/40'
                : 'border-border bg-background/40 hover:border-primary/50',
            )}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.zip,application/json,application/zip"
              className="hidden"
              onChange={(e) => handleFilePick(e.target.files?.[0] ?? null)}
            />
            <UploadCloud className="h-10 w-10 text-primary" />
            <div className="mt-3 text-sm font-semibold text-content-primary">
              Kéo thả tập tin JSON / ZIP vào đây hoặc nhấn để chọn
            </div>
            <div className="mt-1 text-xs text-content-secondary">
              Chỉ chấp nhận gói Knowledge Package (.json hoặc .zip)
            </div>
            {selectedFile && (
              <div className="mt-4 inline-flex items-center gap-2 rounded-lg border border-primary/30 bg-primary-light/60 px-3 py-1.5 text-xs font-medium text-primary">
                <FileArchive className="h-4 w-4" />
                <span>{selectedFile.name}</span>
                <span>({formatFileSize(selectedFile.size)})</span>
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <Button
              variant="primary"
              disabled={!effectiveSystemId || !selectedFile}
              isLoading={previewMutation.isPending}
              onClick={() => previewMutation.mutate()}
            >
              Kiểm tra và xem trước
            </Button>
          </div>
        </Card>
      )}

      {/* STEP 2 */}
      {step === 2 && previewData && (
        <Card className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-content-primary">
                Bước 2. Kiểm tra thành phần gói Knowledge Package
              </h3>
              <p className="text-xs text-content-secondary">
                Tập tin: <strong>{previewData.fileName}</strong> • Định dạng:{' '}
                {previewData.packageFormat || '—'} • Schema: {previewData.schemaVersion || '—'}
              </p>
            </div>
            <ImportStatusBadge value={previewData.status} />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 text-xs">
            <div className="rounded-xl border border-border bg-background/50 p-3">
              <div className="text-content-secondary">Manifest / Phiên bản</div>
              <div className="mt-1 font-mono font-semibold text-content-primary">
                {previewData.sourceVersion || previewData.schemaVersion || '1.0'}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-background/50 p-3">
              <div className="text-content-secondary">Business Domains</div>
              <div className="mt-1 text-lg font-bold text-content-primary tabular-nums">
                {componentCounts.BusinessDomain ?? componentCounts.BusinessDomains ?? 0}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-background/50 p-3">
              <div className="text-content-secondary">Business Knowledge</div>
              <div className="mt-1 text-lg font-bold text-content-primary tabular-nums">
                {componentCounts.BusinessKnowledge ?? 0}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-background/50 p-3">
              <div className="text-content-secondary">Data Dictionary</div>
              <div className="mt-1 text-lg font-bold text-content-primary tabular-nums">
                {componentCounts.DataDictionary ?? componentCounts.DataDictionaryObject ?? 0}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-background/50 p-3">
              <div className="text-content-secondary">Query Patterns</div>
              <div className="mt-1 text-lg font-bold text-content-primary tabular-nums">
                {componentCounts.QueryPattern ?? componentCounts.QueryPatterns ?? 0}
              </div>
            </div>
          </div>

          {(previewData.invalidItemCount > 0 ||
            warningStats.totalWarnings > 0 ||
            warningStats.inferredCount > 0) && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-background/50 p-3 text-xs">
              {previewData.invalidItemCount > 0 && (
                <Badge variant="danger">
                  Lỗi bắt buộc xử lý: {previewData.invalidItemCount} mục
                </Badge>
              )}
              {warningStats.totalWarnings > 0 && (
                <Badge variant="warning">
                  Cảnh báo cần xem xét: {warningStats.totalWarnings} ({warningStats.itemsWithWarning} mục)
                </Badge>
              )}
              {warningStats.inferredCount > 0 && (
                <Badge variant="warning">
                  Cần xác minh nghiệp vụ (InferredNeedsReview): {warningStats.inferredCount} mục
                </Badge>
              )}
            </div>
          )}

          {(previewData.unsupportedComponents?.length ?? 0) > 0 && (
            <div className="space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-900 dark:text-amber-200">
              <div className="flex items-center gap-2 font-semibold">
                <Info className="h-4 w-4 shrink-0" />
                <span>Thành phần trong gói chưa được xử lý ở giai đoạn hiện tại:</span>
              </div>
              <ul className="list-disc space-y-1 pl-5">
                {previewData.unsupportedComponents!.map((u, idx) => (
                  <li key={idx}>
                    <strong>{u.type}</strong> ({u.filePath}): {u.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex justify-between">
            <Button variant="outline" onClick={() => setStep(1)}>
              Chọn tập tin khác
            </Button>
            <Button variant="primary" onClick={() => setStep(3)}>
              Tiếp tục xem trước thay đổi ({previewData.totalItemCount} mục)
            </Button>
          </div>
        </Card>
      )}

      {/* STEP 3 & 4 */}
      {(step === 3 || step === 4) && previewData && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-8">
            {[
              { key: 'New', label: 'Mới', count: previewData.newCount, tone: 'default' },
              { key: 'Modified', label: 'Thay đổi', count: previewData.modifiedCount, tone: 'default' },
              { key: 'Unchanged', label: 'Không đổi', count: previewData.unchangedCount, tone: 'default' },
              {
                key: 'PotentiallyObsolete',
                label: 'Có thể lỗi thời',
                count: previewData.potentiallyObsoleteCount,
                tone: 'default',
              },
              { key: 'Invalid', label: 'Lỗi bắt buộc', count: previewData.invalidItemCount, tone: 'danger' },
              { key: 'Conflict', label: 'Xung đột', count: previewData.conflictCount, tone: 'danger' },
              {
                key: 'HasWarnings',
                label: 'Có cảnh báo',
                count: warningStats.itemsWithWarning,
                tone: 'warning',
              },
              {
                key: 'InferredNeedsReview',
                label: 'Cần xác minh',
                count: warningStats.inferredCount,
                tone: 'warning',
              },
            ].map((stat) => (
              <button
                key={stat.key}
                type="button"
                onClick={() => setDiffFilter(stat.key)}
                className={cn(
                  'rounded-xl border p-3 text-left transition-colors',
                  diffFilter === stat.key
                    ? 'border-primary bg-primary-light/60'
                    : stat.tone === 'danger' && stat.count > 0
                      ? 'border-red-500/30 bg-red-500/5 hover:bg-red-500/10'
                      : stat.tone === 'warning' && stat.count > 0
                        ? 'border-amber-500/30 bg-amber-500/5 hover:bg-amber-500/10'
                        : 'border-border bg-surface hover:bg-background/60',
                )}
              >
                <div className="text-[11px] text-content-secondary">{stat.label}</div>
                <div className="mt-1 text-lg font-bold text-content-primary tabular-nums">
                  {stat.count}
                </div>
              </button>
            ))}
          </div>

          <Card className="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {DIFF_FILTERS.map((f) => (
                  <Button
                    key={f.key}
                    size="sm"
                    variant={diffFilter === f.key ? 'primary' : 'outline'}
                    onClick={() => setDiffFilter(f.key)}
                  >
                    {f.label}
                  </Button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" onClick={selectAllValid}>
                  Chọn tất cả mục hợp lệ ({selectedItemIds.length})
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full min-w-[920px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-background/70 font-semibold text-content-secondary">
                    <th className="w-10 px-3 py-2.5 text-center">Chọn</th>
                    <th className="px-3 py-2.5">Mã mục</th>
                    <th className="px-3 py-2.5">Thành phần</th>
                    <th className="px-3 py-2.5 text-center">Phân loại</th>
                    <th className="px-3 py-2.5 text-center">Xác minh</th>
                    <th className="px-3 py-2.5">Lỗi (Error) / Cảnh báo (Warning)</th>
                    <th className="px-3 py-2.5 text-center">Chi tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredItems.map((item) => {
                    const errors = getImportItemErrors(item);
                    const warnings = getImportItemWarnings(item);
                    const verLevel = extractItemVerificationLevel(item);
                    const needsBizConfirm = isInferredNeedsReview(verLevel);
                    const isInvalid =
                      item.diffClassification === 'Invalid' || errors.length > 0;
                    const checked = selectedItemIds.includes(item.itemId);
                    return (
                      <tr
                        key={item.itemId}
                        className={cn(
                          'hover:bg-background/40',
                          needsBizConfirm && 'bg-amber-500/5',
                        )}
                      >
                        <td className="px-3 py-2.5 text-center">
                          <Checkbox
                            checked={checked}
                            disabled={isInvalid}
                            onChange={() => toggleSelectItem(item.itemId)}
                          />
                        </td>
                        <td className="px-3 py-2.5 font-mono font-semibold text-content-primary">
                          {item.knowledgeCode || `#${item.itemIndex}`}
                        </td>
                        <td className="px-3 py-2.5 text-content-secondary">
                          {item.componentType || 'BusinessKnowledge'}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <DiffClassificationBadge value={item.diffClassification} />
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          {verLevel ? <VerificationBadge value={verLevel} /> : '—'}
                        </td>
                        <td className="px-3 py-2.5 space-y-1">
                          {item.hasManualEditWarning && (
                            <Badge variant="warning" className="mr-1">
                              Đã sửa thủ công
                            </Badge>
                          )}
                          {errors.length > 0 && (
                            <div className="text-danger whitespace-normal break-words">
                              <Badge variant="danger" className="mr-1 text-[10px]">
                                Lỗi ({errors.length})
                              </Badge>
                              {errors[0].jsonPath ? `${errors[0].jsonPath}: ` : ''}
                              {errors[0].message}
                            </div>
                          )}
                          {warnings.length > 0 && (
                            <div className="text-amber-700 dark:text-amber-300 whitespace-normal break-words">
                              <Badge variant="warning" className="mr-1 text-[10px]">
                                Cảnh báo ({warnings.length})
                              </Badge>
                              {warnings[0].jsonPath ? `${warnings[0].jsonPath}: ` : ''}
                              {warnings[0].message}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setInspectItem(item)}
                            leftIcon={<Eye className="h-3.5 w-3.5" />}
                          >
                            Xem chi tiết
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
              <Button variant="outline" onClick={() => setStep(2)}>
                Quay lại bước 2
              </Button>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="danger"
                  onClick={() => setConfirmAction('reject')}
                  leftIcon={<XCircle className="h-4 w-4" />}
                >
                  Từ chối
                </Button>
                <Button
                  variant="outline"
                  disabled={selectedItemIds.length === 0}
                  onClick={() => {
                    setManualOverrideChecked(false);
                    setConfirmAction('confirm');
                  }}
                >
                  Nhập vào bản nháp ({selectedItemIds.length})
                </Button>
                <Button
                  variant="primary"
                  disabled={selectedItemIds.length === 0}
                  onClick={() => {
                    setManualOverrideChecked(false);
                    setConfirmAction('approve');
                  }}
                  leftIcon={<Send className="h-4 w-4" />}
                >
                  Phê duyệt và xuất bản ({selectedItemIds.length})
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* STEP 5 */}
      {step === 5 && actionResult && (
        <Card className="space-y-4 p-5">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
            <div>
              <h3 className="text-base font-semibold text-content-primary">
                Bước 5. Kết quả xử lý gói kiến thức
              </h3>
              <p className="text-xs text-content-secondary">
                Trạng thái gói: <ImportStatusBadge value={actionResult.importStatus} />
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
            <div className="rounded-xl border border-border bg-background/50 p-3">
              <div className="text-content-secondary">Số mục yêu cầu</div>
              <div className="mt-1 text-xl font-bold tabular-nums">{actionResult.requestedCount}</div>
            </div>
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3">
              <div className="text-content-secondary">Thành công</div>
              <div className="mt-1 text-xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {actionResult.succeededCount}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-background/50 p-3">
              <div className="text-content-secondary">Bỏ qua</div>
              <div className="mt-1 text-xl font-bold tabular-nums">{actionResult.skippedCount}</div>
            </div>
            <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-3">
              <div className="text-content-secondary">Thất bại</div>
              <div className="mt-1 text-xl font-bold text-danger tabular-nums">
                {actionResult.failedCount}
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 p-3 text-xs text-sky-900 dark:text-sky-200">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Nhập kiến thức vào cơ sở dữ liệu là bước riêng biệt với đồng bộ Vector (Embedding &
              Qdrant). Các mục đã xuất bản sẽ được hàng đợi nền đồng bộ sang Qdrant.
            </span>
          </div>

          {(actionResult.failures?.length ?? 0) > 0 && (
            <div className="space-y-1.5 rounded-xl border border-red-500/30 bg-red-500/5 p-3 text-xs">
              <div className="font-semibold text-danger">Chi tiết mục thất bại:</div>
              {actionResult.failures!.map((f) => (
                <div key={f.itemId}>
                  <code className="font-mono">{f.knowledgeCode}</code>: {f.reason}
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <Button variant="outline" onClick={resetWizard}>
              Nhập gói kiến thức khác
            </Button>
            <Button
              variant="primary"
              onClick={onNavigateEmbedding}
              leftIcon={<Cpu className="h-4 w-4" />}
            >
              Theo dõi đồng bộ Embedding & Qdrant
            </Button>
          </div>
        </Card>
      )}

      {/* Inspect Item Detail Drawer */}
      <ImportItemDetailDrawer
        open={Boolean(inspectItem)}
        item={inspectItem}
        onClose={() => setInspectItem(null)}
      />

      {/* Confirm Action Modal */}
      <Modal
        open={confirmAction !== null}
        onClose={() => setConfirmAction(null)}
        title={
          confirmAction === 'approve'
            ? 'Xác nhận phê duyệt và xuất bản?'
            : confirmAction === 'confirm'
              ? 'Xác nhận nhập vào bản nháp?'
              : 'Xác nhận từ chối gói import?'
        }
        description={
          confirmAction === 'reject'
            ? 'Các mục được chọn (hoặc toàn bộ gói) sẽ chuyển sang trạng thái Từ chối.'
            : `Thao tác sẽ áp dụng cho ${selectedItemIds.length} mục đã chọn.`
        }
        footer={
          <>
            <Button
              variant="outline"
              disabled={executeMutation.isPending}
              onClick={() => setConfirmAction(null)}
            >
              Hủy
            </Button>
            <Button
              variant={confirmAction === 'reject' ? 'danger' : 'primary'}
              isLoading={executeMutation.isPending}
              onClick={() => {
                if (
                  confirmAction !== 'reject' &&
                  selectedHasManualWarning &&
                  !manualOverrideChecked
                ) {
                  toast.warning('Vui lòng tick xác nhận ghi đè kiến thức đã chỉnh sửa thủ công.');
                  return;
                }
                if (confirmAction) executeMutation.mutate(confirmAction);
              }}
            >
              {confirmAction === 'approve'
                ? 'Phê duyệt & Xuất bản'
                : confirmAction === 'confirm'
                  ? 'Nhập bản nháp'
                  : 'Từ chối'}
            </Button>
          </>
        }
      >
        {confirmAction === 'reject' ? (
          <Input
            label="Lý do từ chối"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Nhập lý do từ chối gói import..."
          />
        ) : (
          <div className="space-y-2.5 text-xs">
            {selectedHasManualWarning && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3">
                <Checkbox
                  label="Tôi xác nhận ghi đè các kiến thức đã từng được chỉnh sửa thủ công"
                  checked={manualOverrideChecked}
                  onChange={(e) => setManualOverrideChecked(e.target.checked)}
                />
              </div>
            )}
            {(selectedHasInferredReview || selectedHasWarnings) && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-amber-900 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Danh sách đã chọn có mục cần <strong>xác minh nghiệp vụ (InferredNeedsReview)</strong> hoặc có <strong>cảnh báo</strong>. Bạn vẫn có thể tiếp tục nếu đã rà soát nội dung.
                </span>
              </div>
            )}
            {!selectedHasManualWarning && (
              <p className="text-content-secondary">
                Vui lòng xác nhận để tiếp tục thực hiện thao tác trên các mục đã chọn.
              </p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
