import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  FileArchive,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { Badge, Button, Input, Modal, Select } from '@/components/ui';
import {
  bulkImportService,
  type ImportBatchDetail,
  type ImportBatchItem,
} from '@/services/bulkImportService';
import { toast } from '@/stores/toastStore';
import { formatCurrencyVnd, formatFileSize } from '@/utils/format';
import type { KnowledgeBase } from '@/types';

interface BulkImportModalProps {
  open: boolean;
  onClose: () => void;
  knowledgeBases: KnowledgeBase[];
  defaultKbId?: string;
  onCompleted?: () => void;
}

type ImportMode = 'files' | 'zip';
type WizardStep = 'select' | 'preview' | 'progress';

const SUPPORTED_DOC_EXTENSIONS = ['.md', '.pdf', '.docx', '.xlsx', '.txt', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.json'];

function getCategoryLabel(category: string): { label: string; variant: 'primary' | 'success' | 'warning' | 'danger' | 'outline' } {
  switch (category) {
    case 'Document':
      return { label: 'Tài liệu RAG', variant: 'primary' };
    case 'Image':
      return { label: 'Hình ảnh', variant: 'success' };
    case 'Metadata':
    case 'Manifest':
      return { label: 'Metadata', variant: 'outline' };
    case 'Readme':
      return { label: 'README', variant: 'outline' };
    case 'TestFixture':
      return { label: 'Kiểm thử', variant: 'outline' };
    case 'Blocked':
      return { label: 'Bị chặn bảo mật', variant: 'danger' };
    default:
      return { label: 'Không hỗ trợ', variant: 'warning' };
  }
}

function getItemStatusBadge(status: string): { label: string; variant: 'primary' | 'success' | 'warning' | 'danger' | 'outline' } {
  switch (status) {
    case 'Indexed':
      return { label: 'Đã xếp chỉ mục', variant: 'success' };
    case 'UploadedAwaitingApproval':
      return { label: 'Đã nhập (Chờ duyệt Cloud)', variant: 'success' };
    case 'Processing':
      return { label: 'Đang xử lý', variant: 'primary' };
    case 'Queued':
      return { label: 'Trong hàng đợi', variant: 'primary' };
    case 'Skipped':
      return { label: 'Bỏ qua', variant: 'outline' };
    case 'Cancelled':
      return { label: 'Đã hủy', variant: 'warning' };
    case 'Failed':
      return { label: 'Lỗi', variant: 'danger' };
    default:
      return { label: 'Chờ xác nhận', variant: 'outline' };
  }
}

export const BulkImportModal: React.FC<BulkImportModalProps> = ({
  open,
  onClose,
  knowledgeBases,
  defaultKbId,
  onCompleted,
}) => {
  const qc = useQueryClient();
  const filesInputRef = useRef<HTMLInputElement>(null);
  const zipInputRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<ImportMode>('files');
  const [step, setStep] = useState<WizardStep>('select');
  const [kbId, setKbId] = useState(defaultKbId || knowledgeBases[0]?.id || '');
  const [batchName, setBatchName] = useState('');
  const [classification, setClassification] = useState('INTERNAL');
  const [duplicateStrategy, setDuplicateStrategy] = useState<'UpdateByKnowledgeId' | 'SkipAndEnrichAssets' | 'Skip' | 'NewVersion' | 'Replace'>('UpdateByKnowledgeId');
  const [isDragging, setIsDragging] = useState(false);

  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [selectedZip, setSelectedZip] = useState<File | null>(null);

  const [previewDetail, setPreviewDetail] = useState<ImportBatchDetail | null>(null);
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set());
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const [activeBatchId, setActiveBatchId] = useState<string | null>(null);

  useEffect(() => {
    if (!open || knowledgeBases.length === 0) return;
    const isCurrentValid = knowledgeBases.some((kb) => kb.id === kbId);
    if (!isCurrentValid) {
      const preferred =
        defaultKbId && knowledgeBases.some((kb) => kb.id === defaultKbId)
          ? defaultKbId
          : knowledgeBases[0].id;
      setKbId(preferred);
    }
  }, [open, kbId, defaultKbId, knowledgeBases]);

  const resetWizard = () => {
    setStep('select');
    setBatchName('');
    setSelectedFiles([]);
    setSelectedZip(null);
    setPreviewDetail(null);
    setSelectedItemIds(new Set());
    setCategoryFilter('all');
    setActiveBatchId(null);
  };

  const handleClose = () => {
    resetWizard();
    onClose();
  };

  const addLocalFiles = (incoming: FileList | File[]) => {
    const arr = Array.from(incoming);
    if (mode === 'zip') {
      const zip = arr.find((f) => f.name.toLowerCase().endsWith('.zip'));
      if (!zip) {
        toast.warning('Chỉ chấp nhận tệp .zip', 'Vui lòng chọn tệp nén định dạng .zip hợp lệ.');
        return;
      }
      setSelectedZip(zip);
      if (!batchName) setBatchName(zip.name.replace(/\.zip$/i, ''));
      return;
    }

    setSelectedFiles((prev) => {
      const existingKeys = new Set(prev.map((f) => `${f.name}::${f.size}`));
      const next = [...prev];
      for (const f of arr) {
        const key = `${f.name}::${f.size}`;
        if (!existingKeys.has(key)) {
          next.push(f);
          existingKeys.add(key);
        }
      }
      return next;
    });
  };

  const previewMutation = useMutation({
    mutationFn: async () => {
      if (!kbId) throw new Error('Vui lòng chọn Kho tri thức đích.');
      if (mode === 'zip') {
        if (!selectedZip) throw new Error('Vui lòng chọn tệp .zip để phân tích.');
        return bulkImportService.previewZip(kbId, selectedZip, {
          batchName: batchName.trim() || undefined,
          dataClassification: classification,
        });
      }
      if (selectedFiles.length === 0) {
        throw new Error('Vui lòng chọn ít nhất một tệp tài liệu.');
      }
      return bulkImportService.previewFiles(kbId, selectedFiles, {
        batchName: batchName.trim() || undefined,
        dataClassification: classification,
      });
    },
    onSuccess: (detail) => {
      setPreviewDetail(detail);
      const initialSelected = new Set(
        detail.items.filter((i) => i.isSelected).map((i) => i.id),
      );
      setSelectedItemIds(initialSelected);
      if ((detail.batch.updatedDocumentsCount ?? 0) > 0) {
        setDuplicateStrategy('UpdateByKnowledgeId');
      }
      setStep('preview');
      toast.success(
        'Đã phân tích gói tài liệu',
        `Phát hiện ${detail.batch.validFiles} tài liệu hợp lệ (Thêm mới: ${detail.batch.newDocumentsCount ?? 0}, Cập nhật: ${detail.batch.updatedDocumentsCount ?? 0}, Không đổi: ${detail.batch.unchangedDocumentsCount ?? 0}).`,
      );
    },
    onError: (err: unknown) => {
      toast.error(
        'Không thể phân tích tệp tải lên',
        err instanceof Error ? err.message : undefined,
      );
    },
  });

  const confirmMutation = useMutation({
    mutationFn: async () => {
      if (!previewDetail) throw new Error('Không có lô import để xác nhận.');
      const ids = Array.from(selectedItemIds);
      if (ids.length === 0) throw new Error('Vui lòng chọn ít nhất một tài liệu hoặc hình ảnh đã ánh xạ để nhập.');
      return bulkImportService.confirmBatch(previewDetail.batch.id, {
        selectedItemIds: ids,
        duplicateStrategy,
        dataClassification: classification,
        autoEnqueueIndexing: false,
        batchName: batchName.trim() || previewDetail.batch.batchName,
      });
    },
    onSuccess: (detail) => {
      setActiveBatchId(detail.batch.id);
      setStep('progress');
      qc.invalidateQueries({ queryKey: ['bulk-import-batches'] });
      toast.success(
        'Đã xác nhận lô nhập tài liệu',
        'Hệ thống đang xử lý bất đồng bộ trong nền.',
      );
    },
    onError: (err: unknown) => {
      toast.error(
        'Xác nhận lô nhập thất bại',
        err instanceof Error ? err.message : undefined,
      );
    },
  });

  const progressQuery = useQuery({
    queryKey: ['bulk-import-progress', activeBatchId],
    queryFn: () => bulkImportService.getBatchProgress(activeBatchId!),
    enabled: step === 'progress' && Boolean(activeBatchId),
    refetchInterval: (query) => {
      const st = query.state.data?.status;
      if (st && !['Queued', 'Processing', 'Previewed'].includes(st)) {
        return false;
      }
      return 1500;
    },
  });

  const detailProgressQuery = useQuery({
    queryKey: ['bulk-import-detail-live', activeBatchId, progressQuery.data?.succeededFiles, progressQuery.data?.failedFiles, progressQuery.data?.status],
    queryFn: () => bulkImportService.getBatchDetail(activeBatchId!),
    enabled: step === 'progress' && Boolean(activeBatchId),
  });

  const isTerminal =
    progressQuery.data?.status &&
    !['Queued', 'Processing', 'Previewed'].includes(progressQuery.data.status);

  useEffect(() => {
    if (isTerminal) {
      qc.invalidateQueries({ queryKey: ['admin-documents'] });
      qc.invalidateQueries({ queryKey: ['admin-kbs'] });
      qc.invalidateQueries({ queryKey: ['bulk-import-batches'] });
      onCompleted?.();
    }
  }, [isTerminal, qc, onCompleted]);

  const retryMutation = useMutation({
    mutationFn: () => bulkImportService.retryFailed(activeBatchId!),
    onSuccess: () => {
      toast.success('Đã đưa các tệp lỗi vào hàng đợi thử lại');
      progressQuery.refetch();
      detailProgressQuery.refetch();
    },
    onError: (err: unknown) => {
      toast.error('Thử lại thất bại', err instanceof Error ? err.message : undefined);
    },
  });

  const cancelMutation = useMutation({
    mutationFn: () => bulkImportService.cancelPending(activeBatchId!),
    onSuccess: () => {
      toast.info('Đã hủy các tệp đang chờ xử lý');
      progressQuery.refetch();
      detailProgressQuery.refetch();
    },
    onError: (err: unknown) => {
      toast.error('Không thể hủy', err instanceof Error ? err.message : undefined);
    },
  });

  const totalLocalSize = useMemo(
    () =>
      mode === 'zip'
        ? selectedZip?.size ?? 0
        : selectedFiles.reduce((acc, f) => acc + f.size, 0),
    [mode, selectedZip, selectedFiles],
  );

  const previewItems = useMemo(() => {
    const all = previewDetail?.items ?? [];
    if (categoryFilter === 'all') return all;
    if (categoryFilter === 'issues') {
      return all.filter(
        (i) =>
          i.updateAction === 'Conflict' ||
          i.isDuplicate ||
          i.category === 'Unsupported' ||
          i.category === 'Blocked' ||
          (i.category === 'Image' && i.mappingStatus === 'Unmapped'),
      );
    }
    if (categoryFilter === 'Update' || categoryFilter === 'New' || categoryFilter === 'Unchanged' || categoryFilter === 'Conflict') {
      return all.filter((i) => i.category === 'Document' && i.updateAction === categoryFilter);
    }
    if (categoryFilter === 'Metadata') {
      return all.filter((i) => i.category === 'Metadata' || i.category === 'Manifest');
    }
    return all.filter((i) => i.category === categoryFilter);
  }, [previewDetail, categoryFilter]);

  const toggleItemSelection = (item: ImportBatchItem) => {
    const selectable =
      (item.category === 'Document' && item.updateAction !== 'Conflict') ||
      (item.category === 'Image' && item.mappingStatus === 'Mapped');
    if (!selectable) return;
    setSelectedItemIds((prev) => {
      const next = new Set(prev);
      if (next.has(item.id)) next.delete(item.id);
      else next.add(item.id);
      return next;
    });
  };

  const selectAllValidDocs = (select: boolean) => {
    if (!previewDetail) return;
    if (!select) {
      setSelectedItemIds(new Set());
      return;
    }
    setSelectedItemIds(
      new Set(
        previewDetail.items
          .filter(
            (i) =>
              (i.category === 'Document' && i.updateAction !== 'Conflict') ||
              (i.category === 'Image' && i.mappingStatus === 'Mapped'),
          )
          .map((i) => i.id),
      ),
    );
  };

  const selectMappedImagesOnly = () => {
    if (!previewDetail) return;
    setSelectedItemIds(
      new Set(
        previewDetail.items
          .filter((i) => i.category === 'Image' && i.mappingStatus === 'Mapped')
          .map((i) => i.id),
      ),
    );
    setDuplicateStrategy('SkipAndEnrichAssets');
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Tải tài liệu hàng loạt (Bulk Import / ZIP RAG Package)"
      size="xl"
      footer={
        step === 'select' ? (
          <>
            <Button variant="outline" onClick={handleClose}>
              Hủy
            </Button>
            <Button
              onClick={() => previewMutation.mutate()}
              isLoading={previewMutation.isPending}
              disabled={mode === 'zip' ? !selectedZip : selectedFiles.length === 0}
              leftIcon={<Layers className="h-4 w-4" />}
            >
              Phân tích & Xem trước ({mode === 'zip' ? (selectedZip ? '1 gói ZIP' : '0') : `${selectedFiles.length} tệp`})
            </Button>
          </>
        ) : step === 'preview' ? (
          <>
            <Button variant="outline" onClick={() => setStep('select')}>
              Quay lại
            </Button>
            <Button
              onClick={() => confirmMutation.mutate()}
              isLoading={confirmMutation.isPending}
              disabled={selectedItemIds.size === 0}
              leftIcon={<Upload className="h-4 w-4" />}
            >
              Xác nhận nhập {selectedItemIds.size} mục đã chọn
            </Button>
          </>
        ) : (
          <>
            {!isTerminal && (
              <Button
                variant="outline"
                onClick={() => cancelMutation.mutate()}
                isLoading={cancelMutation.isPending}
              >
                Hủy tệp chờ
              </Button>
            )}
            {(progressQuery.data?.failedFiles ?? 0) > 0 && isTerminal && (
              <Button
                variant="outline"
                leftIcon={<RefreshCw className="h-4 w-4" />}
                onClick={() => retryMutation.mutate()}
                isLoading={retryMutation.isPending}
              >
                Thử lại {progressQuery.data?.failedFiles} tệp lỗi
              </Button>
            )}
            <Button onClick={handleClose}>
              {isTerminal ? 'Hoàn tất & Đóng' : 'Đóng (chạy tiếp trong nền)'}
            </Button>
          </>
        )
      }
    >
      {step === 'select' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 rounded-lg bg-surface-muted p-1">
            <button
              type="button"
              onClick={() => setMode('files')}
              className={`flex-1 rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
                mode === 'files'
                  ? 'bg-surface text-primary shadow-sm'
                  : 'text-content-secondary hover:text-content-primary'
              }`}
            >
              <FolderOpen className="mr-1.5 inline h-4 w-4" />
              Chọn nhiều tệp (.md, .pdf, .docx, .xlsx, .txt)
            </button>
            <button
              type="button"
              onClick={() => setMode('zip')}
              className={`flex-1 rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
                mode === 'zip'
                  ? 'bg-surface text-primary shadow-sm'
                  : 'text-content-secondary hover:text-content-primary'
              }`}
            >
              <FileArchive className="mr-1.5 inline h-4 w-4" />
              Nhập gói tài liệu ZIP (Hỗ trợ cấu trúc thư mục + ảnh)
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Select
              label="Kho tri thức đích"
              value={kbId}
              onChange={setKbId}
              options={knowledgeBases.map((kb) => ({ value: kb.id, label: kb.name }))}
            />
            <Select
              label="Phân loại dữ liệu mặc định"
              value={classification}
              onChange={setClassification}
              options={[
                { value: 'PUBLIC', label: 'PUBLIC — Công khai' },
                { value: 'INTERNAL', label: 'INTERNAL — Nội bộ' },
                { value: 'CONFIDENTIAL', label: 'CONFIDENTIAL — Mật' },
                { value: 'RESTRICTED', label: 'RESTRICTED — Hạn chế' },
              ]}
            />
            <Input
              label="Tên lô nhập (tùy chọn)"
              placeholder="vd: HRM_Docs_2026_Q4"
              value={batchName}
              onChange={(e) => setBatchName(e.target.value)}
            />
          </div>

          <input
            ref={filesInputRef}
            type="file"
            multiple
            accept=".md,.pdf,.docx,.xlsx,.txt,.png,.jpg,.jpeg,.webp,.gif,.json"
            className="hidden"
            onChange={(e) => {
              if (e.target.files) addLocalFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <input
            ref={zipInputRef}
            type="file"
            accept=".zip"
            className="hidden"
            onChange={(e) => {
              if (e.target.files) addLocalFiles(e.target.files);
              e.target.value = '';
            }}
          />

          <div
            onClick={() =>
              mode === 'zip' ? zipInputRef.current?.click() : filesInputRef.current?.click()
            }
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer.files?.length) addLocalFiles(e.dataTransfer.files);
            }}
            className={`cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
              isDragging
                ? 'border-primary bg-primary/5'
                : 'border-border bg-background/50 hover:border-primary'
            }`}
          >
            {mode === 'zip' ? (
              <FileArchive className="mx-auto h-8 w-8 text-primary" />
            ) : (
              <Upload className="mx-auto h-8 w-8 text-primary" />
            )}
            <div className="mt-2 text-sm font-semibold text-content-primary">
              {mode === 'zip'
                ? selectedZip
                  ? `${selectedZip.name} (${formatFileSize(selectedZip.size)})`
                  : 'Kéo thả hoặc nhấp để chọn gói .ZIP tài liệu tri thức'
                : 'Kéo thả nhiều tệp hoặc nhấp để chọn từ máy tính'}
            </div>
            <div className="mt-1 text-xs text-content-secondary">
              {mode === 'zip'
                ? 'Tự động kiểm tra bảo mật (ZIP Slip, ZIP Bomb, chặn tệp thực thi), phân loại tài liệu .md/.pdf/.docx/.xlsx/.txt, hình ảnh đi kèm và metadata.'
                : 'Hỗ trợ .md, .pdf, .docx, .xlsx, .txt, hình ảnh (.png, .jpg, .webp) và manifest (.json) — tối đa 500 tệp / lô.'}
            </div>
          </div>

          {mode === 'files' && selectedFiles.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-content-primary">
                  Danh sách tệp đã chọn: {selectedFiles.length} tệp • Tổng dung lượng:{' '}
                  {formatFileSize(totalLocalSize)}
                </span>
                <Button variant="ghost" size="sm" onClick={() => setSelectedFiles([])}>
                  Xóa tất cả
                </Button>
              </div>
              <div className="max-h-52 divide-y divide-border overflow-y-auto rounded-lg border border-border">
                {selectedFiles.map((f, idx) => {
                  const ext = `.${(f.name.split('.').pop() || '').toLowerCase()}`;
                  const supported = SUPPORTED_DOC_EXTENSIONS.includes(ext);
                  return (
                    <div
                      key={`${f.name}-${idx}`}
                      className="flex items-center justify-between px-3 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="h-4 w-4 shrink-0 text-primary" />
                        <span className="truncate font-medium text-content-primary">{f.name}</span>
                        <Badge variant={supported ? 'primary' : 'danger'}>
                          {ext.replace('.', '').toUpperCase() || 'N/A'}
                        </Badge>
                        <span className="text-content-secondary">{formatFileSize(f.size)}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="rounded p-1 text-content-secondary hover:bg-danger/10 hover:text-danger"
                        title="Loại bỏ tệp"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {mode === 'zip' && selectedZip && (
            <div className="flex items-center justify-between rounded-lg border border-border bg-surface-muted/40 px-3 py-2 text-xs">
              <div className="flex items-center gap-2">
                <FileArchive className="h-4 w-4 text-primary" />
                <span className="font-medium text-content-primary">{selectedZip.name}</span>
                <span className="text-content-secondary">({formatFileSize(selectedZip.size)})</span>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setSelectedZip(null)}>
                Đổi tệp ZIP
              </Button>
            </div>
          )}
        </div>
      )}

      {step === 'preview' && previewDetail && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
            <div className="rounded-lg border border-border bg-background/60 p-2 text-center">
              <div className="text-[11px] text-content-secondary">Tổng tệp</div>
              <div className="text-base font-bold text-content-primary">
                {previewDetail.batch.totalFiles}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2 text-center">
              <div className="text-[11px] text-content-secondary">Thêm mới / Cập nhật</div>
              <div className="text-base font-bold text-primary">
                {previewDetail.batch.newDocumentsCount ?? 0} / {previewDetail.batch.updatedDocumentsCount ?? 0}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2 text-center">
              <div className="text-[11px] text-content-secondary">Không đổi / Xung đột</div>
              <div className="text-base font-bold text-amber-600">
                {previewDetail.batch.unchangedDocumentsCount ?? 0} / {previewDetail.batch.conflictDocumentsCount ?? 0}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2 text-center">
              <div className="text-[11px] text-content-secondary">Ảnh ánh xạ / Cần thêm</div>
              <div className="text-base font-bold text-emerald-600">
                {previewDetail.batch.mappedImagesCount ?? 0} / {previewDetail.batch.newImagesToAddCount ?? 0}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2 text-center">
              <div className="text-[11px] text-content-secondary">Đã chọn nhập</div>
              <div className="text-base font-bold text-emerald-600">
                {selectedItemIds.size}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2 text-center">
              <div className="text-[11px] text-content-secondary">Chi phí ước tính</div>
              <div className="text-base font-bold text-primary">
                {formatCurrencyVnd(previewDetail.batch.estimatedCostVnd)}
              </div>
            </div>
          </div>

          {previewDetail.warnings.length > 0 && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
              <div className="mb-1 flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-400">
                <AlertTriangle className="h-4 w-4" />
                Cảnh báo kiểm tra gói tài liệu ({previewDetail.warnings.length})
              </div>
              <ul className="max-h-24 list-disc space-y-0.5 overflow-y-auto pl-5 text-content-secondary">
                {previewDetail.warnings.slice(0, 15).map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Chính sách Import & Cập nhật phiên bản"
              value={duplicateStrategy}
              onChange={(v) =>
                setDuplicateStrategy(
                  v as 'UpdateByKnowledgeId' | 'SkipAndEnrichAssets' | 'Skip' | 'NewVersion' | 'Replace',
                )
              }
              options={[
                {
                  value: 'UpdateByKnowledgeId',
                  label: 'Cập nhật tài liệu hiện có theo mã tri thức (Knowledge ID) — Khuyến nghị',
                },
                {
                  value: 'SkipAndEnrichAssets',
                  label: 'Bỏ qua tài liệu trùng – Bổ sung tài nguyên còn thiếu',
                },
                { value: 'Skip', label: 'Bỏ qua hoàn toàn tệp trùng (Skip)' },
                { value: 'NewVersion', label: 'Tạo phiên bản mới (NewVersion)' },
                { value: 'Replace', label: 'Thay thế phiên bản hiện tại (Replace)' },
              ]}
            />
            <Select
              label="Lọc danh sách xem trước"
              value={categoryFilter}
              onChange={setCategoryFilter}
              options={[
                { value: 'all', label: `Tất cả (${previewDetail.items.length})` },
                {
                  value: 'Update',
                  label: `Cập nhật nội dung (${previewDetail.batch.updatedDocumentsCount ?? 0})`,
                },
                {
                  value: 'New',
                  label: `Tài liệu thêm mới (${previewDetail.batch.newDocumentsCount ?? 0})`,
                },
                {
                  value: 'Unchanged',
                  label: `Không đổi (${previewDetail.batch.unchangedDocumentsCount ?? 0})`,
                },
                {
                  value: 'Conflict',
                  label: `Xung đột mã tri thức (${previewDetail.batch.conflictDocumentsCount ?? 0})`,
                },
                {
                  value: 'Document',
                  label: `Tất cả tài liệu RAG (${previewDetail.items.filter((i) => i.category === 'Document').length})`,
                },
                {
                  value: 'Image',
                  label: `Hình ảnh đính kèm (${previewDetail.items.filter((i) => i.category === 'Image').length})`,
                },
                {
                  value: 'Metadata',
                  label: `Metadata & Manifest (${previewDetail.items.filter((i) => i.category === 'Metadata' || i.category === 'Manifest').length})`,
                },
                {
                  value: 'issues',
                  label: `Trùng / Xung đột / Bị chặn (${previewDetail.items.filter((i) => i.updateAction === 'Conflict' || i.isDuplicate || i.category === 'Unsupported' || i.category === 'Blocked' || (i.category === 'Image' && i.mappingStatus === 'Unmapped')).length})`,
                },
              ]}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-content-secondary">
              <ShieldAlert className="h-4 w-4 text-primary" />
              <span>
                Bảo mật: Tài liệu & hình ảnh sau khi nhập đều ở trạng thái <strong>Chờ phê duyệt Cloud</strong> (không tự động bật Cloud AI).
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(previewDetail.batch.newImagesToAddCount ?? 0) > 0 && (
                <Button variant="outline" size="sm" onClick={selectMappedImagesOnly}>
                  Bổ sung {previewDetail.batch.newImagesToAddCount} ảnh cho tài liệu hiện có
                </Button>
              )}
              <Button variant="ghost" size="sm" onClick={() => selectAllValidDocs(true)}>
                Chọn tất cả hợp lệ
              </Button>
              <Button variant="ghost" size="sm" onClick={() => selectAllValidDocs(false)}>
                Bỏ chọn
              </Button>
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto rounded-lg border border-border">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-surface-muted text-content-secondary">
                <tr>
                  <th className="w-10 px-3 py-2 text-center">Chọn</th>
                  <th className="px-3 py-2">Đường dẫn / Tên tệp</th>
                  <th className="px-3 py-2">Phân loại</th>
                  <th className="px-3 py-2">Dung lượng</th>
                  <th className="px-3 py-2">Ghi chú</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {previewItems.map((item) => {
                  const cat = getCategoryLabel(item.category);
                  const canSelect =
                    (item.category === 'Document' && item.updateAction !== 'Conflict') ||
                    (item.category === 'Image' && item.mappingStatus === 'Mapped');
                  const checked = selectedItemIds.has(item.id);
                  return (
                    <tr key={item.id} className="hover:bg-surface-muted/40">
                      <td className="px-3 py-2 text-center">
                        <input
                          type="checkbox"
                          disabled={!canSelect}
                          checked={checked}
                          onChange={() => toggleItemSelection(item)}
                          className="h-3.5 w-3.5 accent-primary"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-1.5 font-medium text-content-primary">
                          {item.category === 'Image' ? (
                            <ImageIcon className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <FileText className="h-3.5 w-3.5 text-primary" />
                          )}
                          <span className="break-all">{item.relativePath}</span>
                        </div>
                        {item.category === 'Document' && item.knowledgeId && (
                          <div className="text-[11px] text-content-secondary mt-0.5">
                            Mã tri thức: <code className="rounded bg-surface-muted px-1 py-0.5 text-[10px]">{item.knowledgeId}</code>
                          </div>
                        )}
                        {item.category === 'Image' && item.linkedDocumentTitle && (
                          <div className="text-[11px] text-content-secondary mt-0.5">
                            → Liên kết: <strong>{item.linkedDocumentTitle}</strong>
                            {item.linkedSectionTitle ? ` (${item.linkedSectionTitle})` : ''}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant={cat.variant}>{cat.label}</Badge>
                      </td>
                      <td className="px-3 py-2 text-content-secondary">
                        {formatFileSize(item.fileSizeBytes)}
                      </td>
                      <td className="px-3 py-2">
                        {item.category === 'Image' && item.mappingStatus === 'Mapped' && (
                          <Badge variant="success" className="mr-1">
                            Đã ánh xạ (Cần bổ sung)
                          </Badge>
                        )}
                        {item.category === 'Image' && item.mappingStatus === 'AlreadyLinked' && (
                          <Badge variant="outline" className="mr-1">
                            Đã tồn tại
                          </Badge>
                        )}
                        {item.category === 'Image' && item.mappingStatus === 'Unmapped' && (
                          <Badge variant="warning" className="mr-1">
                            Chưa liên kết
                          </Badge>
                        )}
                        {item.category === 'Document' && item.updateAction === 'New' && (
                          <Badge variant="success" className="mr-1">
                            Thêm mới
                          </Badge>
                        )}
                        {item.category === 'Document' && item.updateAction === 'Update' && (
                          <Badge variant="primary" className="mr-1">
                            Cập nhật phiên bản
                          </Badge>
                        )}
                        {item.category === 'Document' && item.updateAction === 'Unchanged' && (
                          <Badge variant="outline" className="mr-1">
                            Không đổi (0 đ)
                          </Badge>
                        )}
                        {item.category === 'Document' && item.updateAction === 'Conflict' && (
                          <Badge variant="danger" className="mr-1">
                            Xung đột mã tri thức
                          </Badge>
                        )}
                        {item.isDuplicate && item.category === 'Document' && !item.updateAction && (
                          <Badge variant="warning" className="mr-1">
                            Trùng lặp
                          </Badge>
                        )}
                        {item.errorMessage && (
                          <span className="text-danger">{item.errorMessage}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {step === 'progress' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-background/60 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-content-primary">
                {!isTerminal ? (
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                ) : progressQuery.data?.status === 'Completed' ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : (
                  <XCircle className="h-4 w-4 text-amber-600" />
                )}
                <span>Trạng thái lô nhập: {progressQuery.data?.status ?? 'Đang khởi tạo...'}</span>
              </div>
              <span className="text-sm font-bold text-primary">
                {progressQuery.data?.progressPercent ?? 0}%
              </span>
            </div>

            <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-muted">
              <div
                className="h-full rounded-full bg-primary transition-all duration-300"
                style={{ width: `${progressQuery.data?.progressPercent ?? 0}%` }}
              />
            </div>

            <div className="grid grid-cols-3 gap-2 text-center text-xs sm:grid-cols-6">
              <div className="rounded bg-surface p-2">
                <div className="text-content-secondary">Đã chọn</div>
                <div className="font-bold">{progressQuery.data?.selectedFiles ?? 0}</div>
              </div>
              <div className="rounded bg-surface p-2">
                <div className="text-content-secondary">Thành công</div>
                <div className="font-bold text-emerald-600">
                  {progressQuery.data?.succeededFiles ?? 0}
                </div>
              </div>
              <div className="rounded bg-surface p-2">
                <div className="text-content-secondary">Đang xử lý</div>
                <div className="font-bold text-primary">
                  {(progressQuery.data?.processingFiles ?? 0) + (progressQuery.data?.queuedFiles ?? 0)}
                </div>
              </div>
              <div className="rounded bg-surface p-2">
                <div className="text-content-secondary">Bỏ qua</div>
                <div className="font-bold text-content-secondary">
                  {progressQuery.data?.skippedFiles ?? 0}
                </div>
              </div>
              <div className="rounded bg-surface p-2">
                <div className="text-content-secondary">Lỗi</div>
                <div className="font-bold text-danger">
                  {progressQuery.data?.failedFiles ?? 0}
                </div>
              </div>
              <div className="rounded bg-surface p-2">
                <div className="text-content-secondary">Ảnh liên kết</div>
                <div className="font-bold text-primary">
                  {progressQuery.data?.totalImages ?? 0}
                </div>
              </div>
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto rounded-lg border border-border">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-surface-muted text-content-secondary">
                <tr>
                  <th className="px-3 py-2">Tài liệu</th>
                  <th className="px-3 py-2">Trạng thái</th>
                  <th className="px-3 py-2">Ảnh</th>
                  <th className="px-3 py-2">Chi tiết / Lỗi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(detailProgressQuery.data?.items ?? [])
                  .filter((i) => i.isSelected || i.status === 'Failed')
                  .map((item) => {
                    const st = getItemStatusBadge(item.status);
                    return (
                      <tr key={item.id}>
                        <td className="px-3 py-2 font-medium text-content-primary">
                          {item.relativePath}
                        </td>
                        <td className="px-3 py-2">
                          <Badge variant={st.variant}>{st.label}</Badge>
                        </td>
                        <td className="px-3 py-2 text-content-secondary">{item.imageCount}</td>
                        <td className="px-3 py-2 text-content-secondary">
                          {item.errorMessage ? (
                            <span className="text-danger">{item.errorMessage}</span>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Modal>
  );
};
