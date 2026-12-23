import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Badge, Button, Drawer } from '@/components/ui';
import { AuthorizedDocumentImage } from '@/components/common/AuthorizedDocumentImage';
import { multimodalDocumentService } from '@/services/multimodalDocumentService';
import { toast } from '@/stores/toastStore';
import { formatCurrencyVnd, formatDateTime, formatFileSize } from '@/utils/format';

interface DocumentInspectionDrawerProps {
  documentId: string | null;
  documentTitle?: string;
  onClose: () => void;
}

type TabKey = 'overview' | 'blocks' | 'tables' | 'images' | 'chunks' | 'versions' | 'jobs' | 'costs';

export const DocumentInspectionDrawer = ({
  documentId,
  documentTitle,
  onClose,
}: DocumentInspectionDrawerProps) => {
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [selectedImageIds, setSelectedImageIds] = useState<string[]>([]);
  const [imageSearch, setImageSearch] = useState('');
  const [imageCategoryFilter, setImageCategoryFilter] = useState('ALL');
  const [imageStatusFilter, setImageStatusFilter] = useState('ALL');
  const [imageSectionFilter, setImageSectionFilter] = useState('ALL');
  const [imagePage, setImagePage] = useState(1);
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
  const [bulkSensitiveChecked, setBulkSensitiveChecked] = useState(false);
  const [embedImagesOption, setEmbedImagesOption] = useState(false);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['document-inspection', documentId],
    queryFn: () => multimodalDocumentService.getInspection(documentId!),
    enabled: Boolean(documentId),
  });

  const { data: bulkJob, refetch: refetchBulkJob } = useQuery({
    queryKey: ['document-bulk-vision-job', documentId],
    queryFn: () => multimodalDocumentService.getBulkVisionJobStatus(documentId!),
    enabled: Boolean(documentId) && activeTab === 'images',
    refetchInterval: (q) => (q.state.data?.status === 'Running' ? 2500 : false),
  });

  const startBulkVisionMutation = useMutation({
    mutationFn: () =>
      multimodalDocumentService.startBulkVisionJob(documentId!, {
        imageAssetIds: selectedImageIds.length > 0 ? selectedImageIds : undefined,
        detailLevel: 'auto',
        concurrencyLimit: 2,
        retryFailed: false,
      }),
    onSuccess: (res) => {
      toast.success('Đã khởi chạy phân tích Vision hàng loạt', `Tổng ${res.totalApprovedImages} ảnh đã duyệt · Dự toán ~${formatCurrencyVnd(res.estimatedCostVnd)}`);
      void refetchBulkJob();
    },
    onError: (err: Error) => toast.error('Không thể khởi chạy Vision hàng loạt', err.message),
  });

  const cancelBulkVisionMutation = useMutation({
    mutationFn: () => multimodalDocumentService.cancelBulkVisionJob(documentId!),
    onSuccess: () => {
      toast.warning('Đã gửi lệnh hủy tiến trình Vision');
      void refetchBulkJob();
      void refetch();
    },
    onError: (err: Error) => toast.error('Không thể hủy tiến trình', err.message),
  });

  const resumeBulkVisionMutation = useMutation({
    mutationFn: () =>
      multimodalDocumentService.resumeBulkVisionJob(documentId!, {
        detailLevel: 'auto',
        concurrencyLimit: 2,
        retryFailed: true,
      }),
    onSuccess: (res) => {
      toast.success('Đã tiếp tục / thử lại ảnh lỗi', `${res.totalApprovedImages} ảnh đang chờ xử lý.`);
      void refetchBulkJob();
    },
    onError: (err: Error) => toast.error('Không thể tiếp tục tiến trình', err.message),
  });

  const previewExtractMutation = useMutation({
    mutationFn: () => multimodalDocumentService.previewExtract(documentId!),
    onSuccess: () => {
      toast.success('Trích xuất xem trước hoàn tất (0 VNĐ)', 'Đã cập nhật cấu trúc Block, Bảng biểu và Hình ảnh gốc.');
      void refetch();
    },
    onError: (err: Error) => toast.error('Không thể trích xuất xem trước', err.message),
  });

  const imageApprovalMutation = useMutation({
    mutationFn: (payload: { imageAssetIds: string[]; action: string }) =>
      multimodalDocumentService.updateImageApproval(documentId!, payload),
    onSuccess: () => {
      toast.success('Đã cập nhật trạng thái phê duyệt hình ảnh');
      setSelectedImageIds([]);
      void refetch();
    },
    onError: (err: Error) => toast.error('Không thể cập nhật phê duyệt ảnh', err.message),
  });

  const analyzeVisionMutation = useMutation({
    mutationFn: () =>
      multimodalDocumentService.analyzeApprovedImages(documentId!, {
        imageAssetIds: selectedImageIds.length > 0 ? selectedImageIds : undefined,
        detailLevel: 'high',
        maxImages: 5,
      }),
    onSuccess: (res) => {
      toast.success(
        `Phân tích Vision hoàn tất (${res.analyzedCount} mới · ${res.cacheHitCount} cache)`,
        `Chi phí thực tế: ${formatCurrencyVnd(res.totalActualCostVnd)}`,
      );
      void refetch();
    },
    onError: (err: Error) => toast.error('Không thể phân tích Vision', err.message),
  });

  const safeReprocessMutation = useMutation({
    mutationFn: () =>
      multimodalDocumentService.reprocessSafe(documentId!, {
        extractText: true,
        extractTables: true,
        extractImages: true,
        embedTextAndTables: true,
        embedImageAnalyses: embedImagesOption,
      }),
    onSuccess: (res) => {
      toast.success(
        res.switchedGeneration
          ? `Đã chuyển sang Generation ${res.activeGeneration}`
          : 'Giữ nguyên Generation cũ',
        res.message,
      );
      void refetch();
    },
    onError: (err: Error) => toast.error('Không thể tái lập chỉ mục an toàn', err.message),
  });

  const ov = data?.overview;

  const tabs: Array<{ key: TabKey; label: string }> = [
    { key: 'overview', label: '1. Tổng quan' },
    { key: 'blocks', label: `2. Nội dung (${data?.blocks.length ?? 0})` },
    { key: 'tables', label: `3. Bảng biểu (${ov?.totalTables ?? 0})` },
    { key: 'images', label: `4. Hình ảnh (${ov?.totalImageAssets ?? 0})` },
    { key: 'chunks', label: `5. Chunks (${data?.chunks.length ?? 0})` },
    { key: 'versions', label: `6. Phiên bản (${data?.versions.length ?? 0})` },
    { key: 'jobs', label: `7. Lịch sử xử lý (${data?.jobs.length ?? 0})` },
    { key: 'costs', label: '8. Chi phí' },
  ];

  const toggleImg = (id: string) => {
    setSelectedImageIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <Drawer
      open={Boolean(documentId)}
      onClose={onClose}
      title={`Kiểm tra chi tiết tài liệu: ${ov?.title || documentTitle || ''}`}
      widthClassName="max-w-5xl"
    >
      <div className="mb-4 flex flex-wrap gap-1 rounded-xl border border-border bg-background p-1.5">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveTab(t.key)}
            className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all ${
              activeTab === t.key
                ? 'bg-primary text-white shadow-sm'
                : 'text-content-secondary hover:bg-surface hover:text-content-primary'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {isLoading || !data || !ov ? (
        <p className="text-xs text-content-muted">Đang tải dữ liệu cấu trúc tài liệu...</p>
      ) : (
        <div className="space-y-4 text-xs">
          {/* TAB 1: TỔNG QUAN */}
          {activeTab === 'overview' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface/50 p-3">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-content-primary">{ov.fileName}</p>
                  <p className="text-content-secondary">
                    Kho tri thức: <strong>{ov.knowledgeBaseName}</strong> · {formatFileSize(ov.fileSizeBytes)} · Generation:{' '}
                    <strong>#{ov.activeIndexGeneration}</strong>
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <Badge variant="primary">Mức độ: {ov.completenessLevel}</Badge>
                    <Badge variant={ov.documentCloudApproval === 'Approved' ? 'success' : 'warning'}>
                      Text Cloud: {ov.documentCloudApproval}
                    </Badge>
                    <Badge variant={ov.imageCloudApproval === 'Approved' ? 'success' : 'warning'}>
                      Image Cloud: {ov.imageCloudApproval}
                    </Badge>
                    <Badge variant={ov.knowledgeBaseCloudAllowed ? 'success' : 'danger'}>
                      KB Cloud: {ov.knowledgeBaseCloudAllowed ? 'Enabled' : 'Disabled'}
                    </Badge>
                    <Badge variant="default">{ov.dataClassification}</Badge>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    isLoading={previewExtractMutation.isPending}
                    onClick={() => previewExtractMutation.mutate()}
                  >
                    Trích xuất xem trước (0 VNĐ)
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg border border-border p-3">
                  <span className="text-content-secondary">Đoạn văn / Khối</span>
                  <p className="mt-1 text-base font-bold">{ov.totalParagraphs} / {ov.totalBlocks}</p>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <span className="text-content-secondary">Bảng biểu / Dòng</span>
                  <p className="mt-1 text-base font-bold">{ov.totalTables} bảng · {ov.totalTableRows} dòng</p>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <span className="text-content-secondary">Ảnh duy nhất / Lần xuất hiện</span>
                  <p className="mt-1 text-base font-bold">{ov.uniqueImages} / {ov.totalImageOccurrences}</p>
                  <span className="text-[11px] text-content-muted">
                    Icon: {ov.inlineButtonIconCount} · Màn hình: {ov.screenshotCount} · UI: {ov.mediumUiCount}
                  </span>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <span className="text-content-secondary">Trạng thái Vision Ảnh</span>
                  <p className="mt-1 text-base font-bold">
                    {ov.analyzedImages} xong · {ov.approvedImages} duyệt
                  </p>
                  <span className="text-[11px] text-content-muted">
                    Chờ: {ov.pendingImages} · Bỏ qua: {ov.skippedImages} · Nhạy cảm: {ov.sensitiveImages}
                  </span>
                </div>
              </div>

              <div className="rounded-lg border border-border bg-background p-3 space-y-2">
                <p className="font-semibold text-content-primary">
                  Tái lập chỉ mục an toàn theo Generation (giữ nguyên chỉ mục cũ nếu có lỗi)
                </p>
                <label className="flex items-center gap-2 text-content-secondary">
                  <input
                    type="checkbox"
                    checked={embedImagesOption}
                    onChange={(e) => setEmbedImagesOption(e.target.checked)}
                  />
                  Bao gồm Embedding từ kết quả OpenAI Vision của các ảnh đã duyệt & phân tích ({ov.analyzedImages} ảnh)
                </label>
                <Button
                  size="sm"
                  variant="primary"
                  isLoading={safeReprocessMutation.isPending}
                  onClick={() => safeReprocessMutation.mutate()}
                >
                  Chạy Safe Reprocess sang Generation #{ov.activeIndexGeneration + 1} (Dự toán ~{formatCurrencyVnd(ov.estimatedReindexEmbeddingCostVnd)})
                </Button>
              </div>
            </div>
          )}

          {/* TAB 2: NỘI DUNG TRÍCH XUẤT */}
          {activeTab === 'blocks' && (
            <div className="max-h-[65vh] space-y-2 overflow-y-auto">
              {data.blocks.length === 0 ? (
                <p className="text-content-muted">Chưa trích xuất khối cấu trúc. Nhấn "Trích xuất xem trước (0 VNĐ)" ở Tab Tổng quan.</p>
              ) : (
                data.blocks.map((b) => (
                  <div key={b.id} className="rounded border border-border p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[11px] text-content-muted">#{b.blockOrder}</span>
                        <Badge variant="default">{b.blockType}</Badge>
                        {b.headingPath && <span className="text-[11px] text-primary">{b.headingPath}</span>}
                      </div>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-content-primary">{b.contentText}</p>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 3: BẢNG BIỂU */}
          {activeTab === 'tables' && (
            <div className="max-h-[65vh] space-y-4 overflow-y-auto">
              {data.tables.length === 0 ? (
                <p className="text-content-muted">Chưa có bảng biểu được trích xuất.</p>
              ) : (
                data.tables.map((t) => (
                  <div key={t.id} className="rounded-lg border border-border p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-content-primary">
                        Bảng #{t.tableOrder}: {t.title || t.sectionTitle || 'Không tiêu đề'}
                      </span>
                      <div className="flex gap-1.5">
                        <Badge variant="default">{t.rowCount}×{t.columnCount}</Badge>
                        {t.hasMergedCells && <Badge variant="warning">Ô gộp</Badge>}
                        {t.hasNestedTables && <Badge variant="primary">Bảng lồng</Badge>}
                      </div>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="min-w-full border-collapse text-[11px]">
                        <thead>
                          <tr className="bg-surface">
                            {t.headers.map((h, idx) => (
                              <th key={idx} className="border border-border px-2 py-1 text-left font-semibold">
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {t.rows.slice(0, 15).map((r, rIdx) => (
                            <tr key={rIdx}>
                              {r.map((cell, cIdx) => (
                                <td key={cIdx} className="border border-border px-2 py-1 align-top">
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 4: HÌNH ẢNH, BULK APPROVAL & BULK VISION JOB */}
          {activeTab === 'images' && (
            <div className="space-y-3">
              {/* Bulk Action Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warning/40 bg-warning/10 p-2.5">
                <span className="text-content-primary">
                  Đã chọn: <strong>{selectedImageIds.length}</strong> / {ov.totalImageAssets} ảnh · Đã duyệt: <strong>{ov.approvedImages}</strong> · Đã Vision: <strong>{ov.analyzedImages}</strong>
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={selectedImageIds.length === 0}
                    isLoading={imageApprovalMutation.isPending}
                    onClick={() => {
                      if (selectedImageIds.length > 1) {
                        setBulkSensitiveChecked(false);
                        setBulkConfirmOpen(true);
                      } else {
                        imageApprovalMutation.mutate({ imageAssetIds: selectedImageIds, action: 'Approve' });
                      }
                    }}
                  >
                    Phê duyệt Cloud
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={selectedImageIds.length === 0}
                    onClick={() => imageApprovalMutation.mutate({ imageAssetIds: selectedImageIds, action: 'Revoke' })}
                  >
                    Thu hồi duyệt
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={selectedImageIds.length === 0}
                    onClick={() => imageApprovalMutation.mutate({ imageAssetIds: selectedImageIds, action: 'Skip' })}
                  >
                    Bỏ qua
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={selectedImageIds.length === 0}
                    onClick={() => imageApprovalMutation.mutate({ imageAssetIds: selectedImageIds, action: 'MarkSensitive' })}
                  >
                    Đánh dấu nhạy cảm
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={ov.approvedImages === 0 || bulkJob?.status === 'Running'}
                    isLoading={startBulkVisionMutation.isPending}
                    onClick={() => startBulkVisionMutation.mutate()}
                  >
                    Chạy Vision hàng loạt (Ảnh đã duyệt)
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={ov.approvedImages === 0 || bulkJob?.status === 'Running'}
                    isLoading={analyzeVisionMutation.isPending}
                    onClick={() => analyzeVisionMutation.mutate()}
                  >
                    Chạy nhanh (tối đa 5)
                  </Button>
                </div>
              </div>

              {/* Mandatory Bulk Approval Sensitive-Data Confirmation Box (Section 6) */}
              {bulkConfirmOpen && selectedImageIds.length > 1 && (
                <div className="space-y-2 rounded-lg border border-primary/40 bg-primary/5 p-3">
                  <p className="font-semibold text-content-primary">
                    Xác nhận phê duyệt hàng loạt {selectedImageIds.length} hình ảnh lên OpenAI Cloud
                  </p>
                  <p className="text-content-secondary">
                    Phạm vi: <strong>{selectedImageIds.length}</strong> ảnh đã chọn · Dự toán Vision ước tính:{' '}
                    <strong>
                      {formatCurrencyVnd(
                        data.images
                          .filter((i) => selectedImageIds.includes(i.id))
                          .reduce((acc, i) => acc + i.estimatedVisionCostVnd, 0),
                      )}
                    </strong>
                    . (Chỉ phê duyệt Cloud — hệ thống KHÔNG tự động gọi OpenAI cho đến khi bạn bấm Chạy Vision.)
                  </p>
                  <label className="flex cursor-pointer items-center gap-2 font-medium text-content-primary">
                    <input
                      type="checkbox"
                      checked={bulkSensitiveChecked}
                      onChange={(e) => setBulkSensitiveChecked(e.target.checked)}
                    />
                    <span>Tôi xác nhận đã kiểm tra và các ảnh được chọn không chứa dữ liệu cá nhân/nhạy cảm bị cấm gửi Cloud AI.</span>
                  </label>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={!bulkSensitiveChecked}
                      isLoading={imageApprovalMutation.isPending}
                      onClick={() => {
                        imageApprovalMutation.mutate({ imageAssetIds: selectedImageIds, action: 'Approve' });
                        setBulkConfirmOpen(false);
                      }}
                    >
                      Xác nhận Phê duyệt {selectedImageIds.length} ảnh
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => setBulkConfirmOpen(false)}>
                      Hủy
                    </Button>
                  </div>
                </div>
              )}

              {/* Live Bulk Vision Job Progress Panel (Section 7) */}
              {bulkJob && bulkJob.status !== 'Idle' && (
                <div className="space-y-2 rounded-lg border border-border bg-surface/60 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-content-primary">Tiến trình Vision hàng loạt</span>
                      <Badge
                        variant={
                          bulkJob.status === 'Completed'
                            ? 'success'
                            : bulkJob.status === 'Running'
                              ? 'primary'
                              : 'warning'
                        }
                      >
                        {bulkJob.status} ({bulkJob.progressPercent}%)
                      </Badge>
                    </div>
                    <div className="flex gap-1.5">
                      {bulkJob.status === 'Running' && (
                        <Button
                          size="sm"
                          variant="danger"
                          isLoading={cancelBulkVisionMutation.isPending}
                          onClick={() => cancelBulkVisionMutation.mutate()}
                        >
                          Hủy tiến trình
                        </Button>
                      )}
                      {bulkJob.status !== 'Running' && (bulkJob.failedImages > 0 || bulkJob.pendingImages > 0) && (
                        <Button
                          size="sm"
                          variant="secondary"
                          isLoading={resumeBulkVisionMutation.isPending}
                          onClick={() => resumeBulkVisionMutation.mutate()}
                        >
                          Tiếp tục / Thử lại ảnh lỗi
                        </Button>
                      )}
                    </div>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-border">
                    <div
                      className="h-full bg-primary transition-all"
                      style={{ width: `${bulkJob.progressPercent}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap gap-3 text-[11px] text-content-secondary">
                    <span>Tổng duyệt: <strong>{bulkJob.totalApprovedImages}</strong></span>
                    <span>Đang xử lý: <strong>{bulkJob.processingImages}</strong></span>
                    <span>Thành công: <strong>{bulkJob.analyzedImages}</strong></span>
                    <span>Cache (0₫): <strong>{bulkJob.cacheHits}</strong></span>
                    <span>Lỗi: <strong>{bulkJob.failedImages}</strong></span>
                    <span>Dự toán: <strong>{formatCurrencyVnd(bulkJob.estimatedCostVnd)}</strong></span>
                    <span>Thực tế: <strong className="text-primary">{formatCurrencyVnd(bulkJob.actualCostVnd)}</strong></span>
                  </div>
                </div>
              )}

              {/* Search & Multi-facet Filters (Category, Status, Section/HRM Module) */}
              {(() => {
                const topSections = Array.from(
                  new Set(
                    data.images
                      .map((i) => (i.firstHeadingPath ?? '').split('>')[0]?.trim())
                      .filter((s): s is string => Boolean(s)),
                  ),
                );
                const kw = imageSearch.trim().toLowerCase();
                const filteredImages = data.images.filter((img) => {
                  if (imageCategoryFilter !== 'ALL' && img.category !== imageCategoryFilter) return false;
                  if (imageStatusFilter === 'Approved' && img.cloudApprovalStatus !== 'Approved') return false;
                  if (imageStatusFilter === 'NotApproved' && img.cloudApprovalStatus === 'Approved') return false;
                  if (imageStatusFilter === 'Analyzed' && img.analysisStatus !== 'Analyzed') return false;
                  if (imageStatusFilter === 'Failed' && img.analysisStatus !== 'Failed') return false;
                  if (imageSectionFilter !== 'ALL') {
                    const top = (img.firstHeadingPath ?? '').split('>')[0]?.trim() ?? '';
                    if (top !== imageSectionFilter) return false;
                  }
                  if (!kw) return true;
                  return (
                    img.originalFileName.toLowerCase().includes(kw) ||
                    (img.firstSectionTitle ?? '').toLowerCase().includes(kw) ||
                    (img.firstHeadingPath ?? '').toLowerCase().includes(kw) ||
                    (img.firstCaption ?? '').toLowerCase().includes(kw)
                  );
                });

                const pageSize = 60;
                const totalPages = Math.max(1, Math.ceil(filteredImages.length / pageSize));
                const safePage = Math.min(imagePage, totalPages);
                const visibleImages = filteredImages.slice((safePage - 1) * pageSize, safePage * pageSize);
                const visibleIds = visibleImages.map((i) => i.id);
                const filteredIds = filteredImages.map((i) => i.id);
                const allVisibleSelected =
                  visibleIds.length > 0 && visibleIds.every((id) => selectedImageIds.includes(id));

                return (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={imageSearch}
                        onChange={(e) => {
                          setImageSearch(e.target.value);
                          setImagePage(1);
                        }}
                        placeholder="Tìm theo tên ảnh (vd: image148), mục (khai báo, tăng ca) hoặc chú thích..."
                        className="min-w-[220px] flex-1 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs text-content-primary focus:border-primary focus:outline-none"
                      />
                      <select
                        value={imageSectionFilter}
                        onChange={(e) => {
                          setImageSectionFilter(e.target.value);
                          setImagePage(1);
                        }}
                        className="max-w-[200px] rounded-md border border-border bg-background px-2.5 py-1.5 text-xs text-content-primary"
                      >
                        <option value="ALL">Tất cả phân hệ / mục</option>
                        {topSections.map((sec) => (
                          <option key={sec} value={sec}>
                            {sec}
                          </option>
                        ))}
                      </select>
                      <select
                        value={imageCategoryFilter}
                        onChange={(e) => {
                          setImageCategoryFilter(e.target.value);
                          setImagePage(1);
                        }}
                        className="rounded-md border border-border bg-background px-2.5 py-1.5 text-xs text-content-primary"
                      >
                        <option value="ALL">Tất cả loại ảnh ({data.images.length})</option>
                        <option value="ApplicationScreenshot">Ảnh màn hình ({ov.screenshotCount})</option>
                        <option value="InlineButtonIcon">Biểu tượng nút bấm ({ov.inlineButtonIconCount})</option>
                        <option value="MediumUiElement">Ảnh UI trung bình ({ov.mediumUiCount})</option>
                      </select>
                      <select
                        value={imageStatusFilter}
                        onChange={(e) => {
                          setImageStatusFilter(e.target.value);
                          setImagePage(1);
                        }}
                        className="rounded-md border border-border bg-background px-2.5 py-1.5 text-xs text-content-primary"
                      >
                        <option value="ALL">Tất cả trạng thái</option>
                        <option value="NotApproved">Chưa duyệt Cloud ({data.images.length - ov.approvedImages})</option>
                        <option value="Approved">Đã duyệt Cloud ({ov.approvedImages})</option>
                        <option value="Analyzed">Đã phân tích Vision ({ov.analyzedImages})</option>
                        <option value="Failed">Lỗi Vision ({ov.failedImages})</option>
                      </select>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-surface/50 px-3 py-2 text-xs">
                      <label className="flex cursor-pointer items-center gap-2 font-medium text-content-primary">
                        <input
                          type="checkbox"
                          checked={allVisibleSelected}
                          onChange={() => {
                            if (allVisibleSelected) {
                              setSelectedImageIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
                            } else {
                              setSelectedImageIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
                            }
                          }}
                        />
                        <span>Chọn tất cả trang này ({visibleImages.length})</span>
                      </label>
                      <div className="flex flex-wrap items-center gap-3">
                        {filteredImages.length > visibleImages.length && (
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedImageIds((prev) => Array.from(new Set([...prev, ...filteredIds])))
                            }
                            className="font-medium text-primary hover:underline"
                          >
                            Chọn toàn bộ {filteredImages.length} ảnh theo bộ lọc
                          </button>
                        )}
                        {selectedImageIds.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setSelectedImageIds([])}
                            className="font-medium text-content-secondary hover:text-danger hover:underline"
                          >
                            Bỏ chọn tất cả ({selectedImageIds.length})
                          </button>
                        )}
                        <div className="flex items-center gap-1.5 border-l border-border pl-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={safePage <= 1}
                            onClick={() => setImagePage((p) => Math.max(1, p - 1))}
                          >
                            Trước
                          </Button>
                          <span className="text-[11px] text-content-secondary">
                            Trang {safePage}/{totalPages} ({filteredImages.length} ảnh)
                          </span>
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={safePage >= totalPages}
                            onClick={() => setImagePage((p) => Math.min(totalPages, p + 1))}
                          >
                            Sau
                          </Button>
                        </div>
                      </div>
                    </div>

                    <div className="grid max-h-[52vh] grid-cols-1 gap-3 overflow-y-auto sm:grid-cols-2">
                      {visibleImages.map((img) => {
                        const checked = selectedImageIds.includes(img.id);
                        return (
                          <div key={img.id} className="rounded-lg border border-border p-2.5 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <label className="flex items-center gap-2 font-semibold text-content-primary">
                                <input type="checkbox" checked={checked} onChange={() => toggleImg(img.id)} />
                                <span className="truncate">{img.originalFileName}</span>
                              </label>
                              <Badge variant="default">{img.category}</Badge>
                            </div>
                            <AuthorizedDocumentImage
                              imageAssetId={img.id}
                              alt={img.originalFileName}
                              caption={img.firstCaption}
                              sectionTitle={img.firstSectionTitle}
                              compact
                            />
                            <div className="flex flex-wrap gap-1 text-[11px]">
                              <Badge variant={img.cloudApprovalStatus === 'Approved' ? 'success' : 'warning'}>
                                {img.cloudApprovalStatus}
                              </Badge>
                              <Badge variant="primary">{img.analysisStatus}</Badge>
                              {img.isMarkedSensitive && <Badge variant="danger">Nhạy cảm</Badge>}
                              <span className="text-content-muted">
                                {img.width}×{img.height}px · {img.occurrenceCount}× · ~{formatCurrencyVnd(img.estimatedVisionCostVnd)}
                              </span>
                            </div>
                            {img.latestSummary && (
                              <p className="rounded bg-surface/60 p-2 text-[11px] text-content-primary">
                                <strong>Vision:</strong> {img.latestSummary}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    {filteredImages.length > 60 && (
                      <p className="text-[11px] text-content-muted">
                        Đang hiển thị 60/{filteredImages.length} ảnh khớp bộ lọc. Dùng ô tìm kiếm phía trên để lọc chính xác.
                      </p>
                    )}
                  </>
                );
              })()}
            </div>
          )}

          {/* TAB 5: CHUNKS */}
          {activeTab === 'chunks' && (
            <div className="max-h-[65vh] space-y-2 overflow-y-auto">
              {data.chunks.map((c) => (
                <div key={c.id} className="rounded border border-border p-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-semibold">#{c.chunkIndex}</span>
                      <Badge variant="primary">{c.chunkType}</Badge>
                      <Badge variant="default">Gen #{c.indexGeneration} ({c.processingVersion})</Badge>
                      {c.rowRange && <Badge variant="default">Dòng {c.rowRange}</Badge>}
                    </div>
                    <span className="text-content-muted">{c.tokenCount} tokens</span>
                  </div>
                  {c.headingPath && <p className="mt-0.5 text-[11px] text-primary">{c.headingPath}</p>}
                  <p className="mt-1 whitespace-pre-wrap text-content-secondary">{c.chunkText}</p>
                </div>
              ))}
            </div>
          )}

          {/* TAB 6: PHIÊN BẢN */}
          {activeTab === 'versions' && (
            <div className="space-y-2">
              {data.versions.map((v) => (
                <div key={v.id} className="flex items-center justify-between rounded border border-border p-3">
                  <div>
                    <p className="font-semibold">v{v.versionNumber} — {v.fileName}</p>
                    <p className="text-content-muted">{formatFileSize(v.fileSizeBytes)} · {v.chunkCount} chunks · {formatDateTime(v.createdAt)}</p>
                  </div>
                  <Badge variant={v.isActive ? 'success' : 'default'}>{v.isActive ? 'Active' : 'Archived'}</Badge>
                </div>
              ))}
            </div>
          )}

          {/* TAB 7: LỊCH SỬ XỬ LÝ */}
          {activeTab === 'jobs' && (
            <div className="space-y-2">
              {data.jobs.map((j) => (
                <div key={j.id} className="flex items-center justify-between rounded border border-border p-3">
                  <div>
                    <p className="font-semibold">Job {j.id.slice(0, 8)} — {j.status}</p>
                    <p className="text-content-muted">
                      Chunks: {j.processedChunks}/{j.totalChunks} (lỗi: {j.failedChunks}) · {formatDateTime(j.startedAt)}
                    </p>
                  </div>
                  <span className="font-semibold text-primary">{formatCurrencyVnd(j.actualCostVnd)}</span>
                </div>
              ))}
            </div>
          )}

          {/* TAB 8: CHI PHÍ */}
          {activeTab === 'costs' && (
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-border p-3">
                <span className="text-content-secondary">Dự toán OpenAI Vision (ảnh chưa phân tích)</span>
                <p className="mt-1 text-base font-bold text-primary">{formatCurrencyVnd(ov.estimatedVisionCostVnd)}</p>
              </div>
              <div className="rounded-lg border border-border p-3">
                <span className="text-content-secondary">Chi phí OpenAI Vision thực tế</span>
                <p className="mt-1 text-base font-bold">{formatCurrencyVnd(ov.actualVisionCostVnd)}</p>
              </div>
              <div className="rounded-lg border border-border p-3">
                <span className="text-content-secondary">Dự toán Embedding tái lập chỉ mục mới</span>
                <p className="mt-1 text-base font-bold text-primary">{formatCurrencyVnd(ov.estimatedReindexEmbeddingCostVnd)}</p>
              </div>
              <div className="rounded-lg border border-border p-3">
                <span className="text-content-secondary">Chi phí Embedding thực tế tích lũy</span>
                <p className="mt-1 text-base font-bold">{formatCurrencyVnd(ov.actualEmbeddingCostVnd)}</p>
              </div>
            </div>
          )}
        </div>
      )}
    </Drawer>
  );
};
