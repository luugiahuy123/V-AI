import React, { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { AlertTriangle, Image as ImageIcon, Play, ShieldCheck, Zap } from 'lucide-react';
import { Badge, Button, Input, Modal } from '@/components/ui';
import {
  bulkProcessingService,
  type BulkDocumentScope,
} from '@/services/bulkProcessingService';
import { toast } from '@/stores/toastStore';
import { formatCurrencyVnd } from '@/utils/format';

interface BulkFullProcessingModalProps {
  open: boolean;
  scope: BulkDocumentScope;
  selectedCountLabel: string;
  onClose: () => void;
  onStartedBatch: (batchId: string) => void;
}

export const BulkFullProcessingModal: React.FC<BulkFullProcessingModalProps> = ({
  open,
  scope,
  selectedCountLabel,
  onClose,
  onStartedBatch,
}) => {
  const [batchName, setBatchName] = useState('');
  const [runStructureCheck, setRunStructureCheck] = useState(true);
  const [approveEligibleCloud, setApproveEligibleCloud] = useState(true);
  const [confirmCloudScope, setConfirmCloudScope] = useState(false);
  const [checkImages, setCheckImages] = useState(true);
  const [approveEligibleImages, setApproveEligibleImages] = useState(false);
  const [confirmImageScope, setConfirmImageScope] = useState(false);
  const [runVisionIfNeeded, setRunVisionIfNeeded] = useState(false);
  const [runIndexing, setRunIndexing] = useState(true);
  const [skipCompletedStages, setSkipCompletedStages] = useState(true);
  const [continueOnError, setContinueOnError] = useState(true);
  const [maxBudgetStr, setMaxBudgetStr] = useState('');
  const [confirmBudgetOverride, setConfirmBudgetOverride] = useState(false);

  const maxBudgetVnd = maxBudgetStr.trim() ? Number(maxBudgetStr) : undefined;

  const cloudPreviewQuery = useQuery({
    queryKey: ['bulk-full-cloud-preview', scope, open],
    queryFn: () => bulkProcessingService.previewCloudApproval(scope),
    enabled: open,
  });

  const costQuery = useQuery({
    queryKey: [
      'bulk-full-cost',
      scope,
      runVisionIfNeeded,
      approveEligibleImages,
      skipCompletedStages,
      maxBudgetVnd,
      open,
    ],
    queryFn: () =>
      bulkProcessingService.estimateCost({
        scope,
        includeVisionForApprovedImages: runVisionIfNeeded,
        includeUnapprovedEligibleImagesForVision: runVisionIfNeeded && approveEligibleImages,
        skipAlreadyIndexedUnchanged: skipCompletedStages,
        maxBudgetVnd: Number.isFinite(maxBudgetVnd) ? maxBudgetVnd : undefined,
      }),
    enabled: open,
  });

  const startMutation = useMutation({
    mutationFn: () =>
      bulkProcessingService.startFullProcessing({
        scope,
        batchName: batchName.trim() || undefined,
        runStructureCheck,
        approveEligibleCloud,
        confirmCloudApprovalScope: confirmCloudScope,
        checkImages,
        approveEligibleImages,
        confirmImageApprovalScope: confirmImageScope,
        runVisionIfNeeded,
        runIndexing,
        skipAlreadyIndexedUnchanged: skipCompletedStages,
        continueOnError,
        maxBudgetVnd: Number.isFinite(maxBudgetVnd) ? maxBudgetVnd : undefined,
        confirmBudgetOverride,
      }),
    onSuccess: (detail) => {
      toast.success(
        'Đã khởi chạy Xử lý toàn bộ',
        `Đợt xử lý "${detail.batch.batchName}" (${detail.batch.totalDocuments} tài liệu) đang chạy trong nền.`,
      );
      onStartedBatch(detail.batch.id);
    },
    onError: (err: unknown) => {
      toast.error('Không thể khởi chạy Xử lý toàn bộ', err instanceof Error ? err.message : undefined);
    },
  });

  const cloudPreview = cloudPreviewQuery.data;
  const cost = costQuery.data;
  const needsDocCloudConfirm =
    approveEligibleCloud && (cloudPreview?.eligibleCount ?? 0) > 0 && !confirmCloudScope;
  const needsImgCloudConfirm =
    approveEligibleImages && (cost?.eligibleImagesToApproveCount ?? 0) > 0 && !confirmImageScope;
  const blockedByBudget = Boolean(cost?.exceedsRequestedBudget && !confirmBudgetOverride);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Xử lý toàn bộ (End-to-End Incremental RAG Pipeline) — ${selectedCountLabel}`}
      size="xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button
            leftIcon={<Zap className="h-4 w-4" />}
            disabled={
              cloudPreviewQuery.isLoading ||
              costQuery.isLoading ||
              needsDocCloudConfirm ||
              needsImgCloudConfirm ||
              blockedByBudget ||
              Boolean(cost?.exceedsSystemBudget)
            }
            isLoading={startMutation.isPending}
            onClick={() => startMutation.mutate()}
          >
            Bắt đầu Xử lý toàn bộ ({cloudPreview?.totalSelected ?? 0} tài liệu)
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-xs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="Tên đợt xử lý (tùy chọn)"
            placeholder="vd: Duyệt ảnh & Vision gói HRM 2026"
            value={batchName}
            onChange={(e) => setBatchName(e.target.value)}
          />
          <Input
            label="Giới hạn ngân sách đợt xử lý (VNĐ — tùy chọn)"
            type="number"
            placeholder="vd: 50000"
            value={maxBudgetStr}
            onChange={(e) => {
              setMaxBudgetStr(e.target.value);
              setConfirmBudgetOverride(false);
            }}
          />
        </div>

        <div className="rounded-xl border border-border bg-background/60 p-3.5 space-y-2.5">
          <div className="font-semibold text-content-primary flex items-center gap-1.5">
            <Play className="h-4 w-4 text-primary" />
            Chọn các công đoạn theo đúng thứ tự Pipeline (đánh giá độc lập từng công đoạn)
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={runStructureCheck}
                onChange={(e) => setRunStructureCheck(e.target.checked)}
                className="h-3.5 w-3.5 accent-primary"
              />
              <span>1. Kiểm tra cấu trúc tài liệu</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={approveEligibleCloud}
                onChange={(e) => {
                  setApproveEligibleCloud(e.target.checked);
                  if (!e.target.checked) setConfirmCloudScope(false);
                }}
                className="h-3.5 w-3.5 accent-primary"
              />
              <span>2. Phê duyệt Cloud tài liệu đủ điều kiện</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={checkImages}
                onChange={(e) => setCheckImages(e.target.checked)}
                className="h-3.5 w-3.5 accent-primary"
              />
              <span>3. Kiểm tra và phân loại hình ảnh</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer font-medium text-primary">
              <input
                type="checkbox"
                checked={approveEligibleImages}
                onChange={(e) => {
                  setApproveEligibleImages(e.target.checked);
                  if (!e.target.checked) setConfirmImageScope(false);
                }}
                className="h-3.5 w-3.5 accent-primary"
              />
              <span>4. Phê duyệt Cloud hình ảnh hàng loạt (độc lập)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={runVisionIfNeeded}
                onChange={(e) => setRunVisionIfNeeded(e.target.checked)}
                className="h-3.5 w-3.5 accent-primary"
              />
              <span>5. Chạy Vision cho hình ảnh đủ điều kiện</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={runIndexing}
                onChange={(e) => setRunIndexing(e.target.checked)}
                className="h-3.5 w-3.5 accent-primary"
              />
              <span>6. Tạo/cập nhật Chunks → Embedding → Lập chỉ mục Qdrant</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={skipCompletedStages}
                onChange={(e) => setSkipCompletedStages(e.target.checked)}
                className="h-3.5 w-3.5 accent-primary"
              />
              <span>Bỏ qua các công đoạn đã hoàn thành và không thay đổi</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={continueOnError}
                onChange={(e) => setContinueOnError(e.target.checked)}
                className="h-3.5 w-3.5 accent-primary"
              />
              <span>Tiếp tục xử lý các tài liệu hợp lệ khi có tài liệu lỗi</span>
            </label>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-lg border border-border p-2.5">
            <div className="text-content-secondary">Tài liệu (Đã duyệt / Chưa duyệt)</div>
            <div className="text-base font-bold">
              {cloudPreview?.totalSelected ?? 0} ({cloudPreview?.alreadyApprovedCount ?? 0} /{' '}
              {cloudPreview?.notApprovedCount ?? 0})
            </div>
            <div className="text-[11px] text-content-secondary">
              Đủ ĐK duyệt mới: {cloudPreview?.eligibleCount ?? 0}
            </div>
          </div>
          <div className="rounded-lg border border-border p-2.5">
            <div className="text-content-secondary">Hình ảnh (Đã duyệt / Chưa duyệt)</div>
            <div className="text-base font-bold text-primary">
              {cost?.totalImages ?? 0} ({cost?.approvedImagesCount ?? 0} /{' '}
              {cost?.unapprovedImagesCount ?? 0})
            </div>
            <div className="text-[11px] text-content-secondary">
              Đủ ĐK duyệt: {cost?.eligibleImagesToApproveCount ?? 0} • Nhạy cảm:{' '}
              {cost?.sensitiveImagesCount ?? 0}
            </div>
          </div>
          <div className="rounded-lg border border-border p-2.5">
            <div className="text-content-secondary">Vision (Cần chạy / Đã xong / Lỗi)</div>
            <div className="text-base font-bold text-amber-600">
              {cost?.totalImagesNeedingVision ?? 0} / {cost?.analyzedImagesCount ?? 0} /{' '}
              {cost?.failedVisionImagesCount ?? 0}
            </div>
            <div className="text-[11px] text-content-secondary">
              Vision: {formatCurrencyVnd(cost?.estimatedVisionCostVnd ?? 0)}
            </div>
          </div>
          <div className="rounded-lg border border-border p-2.5">
            <div className="text-content-secondary">Tổng chi phí phát sinh mới dự kiến</div>
            <div className="text-base font-bold text-primary">
              {formatCurrencyVnd(cost?.totalNewEstimatedCostVnd ?? 0)}
            </div>
            <div className="text-[11px] text-content-secondary">
              Emb: {formatCurrencyVnd(cost?.estimatedEmbeddingCostVnd ?? 0)} • Tiết kiệm:{' '}
              {formatCurrencyVnd(cost?.estimatedSavingsVnd ?? 0)}
            </div>
          </div>
        </div>

        {/* Xác nhận 1: Phê duyệt Cloud Tài liệu */}
        {approveEligibleCloud && (cloudPreview?.eligibleCount ?? 0) > 0 && (
          <div className="rounded-lg border border-primary/40 bg-primary/5 p-3 space-y-1.5">
            <div className="flex items-center gap-1.5 font-semibold text-primary">
              <ShieldCheck className="h-4 w-4" />
              Xác nhận 1 — Phê duyệt Cloud cấp Tài liệu ({cloudPreview?.eligibleCount} tài liệu đủ ĐK)
            </div>
            <label className="flex items-center gap-2 font-semibold text-content-primary cursor-pointer">
              <input
                type="checkbox"
                checked={confirmCloudScope}
                onChange={(e) => setConfirmCloudScope(e.target.checked)}
                className="h-3.5 w-3.5 accent-primary"
              />
              <span>
                Tôi xác nhận phê duyệt Cloud cho {cloudPreview?.eligibleCount} tài liệu đủ điều kiện
                (không tự động phê duyệt hình ảnh).
              </span>
            </label>
          </div>
        )}

        {/* Xác nhận 2: Phê duyệt Cloud Hình ảnh (độc lập!) */}
        {approveEligibleImages && (cost?.eligibleImagesToApproveCount ?? 0) > 0 && (
          <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 space-y-1.5">
            <div className="flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
              <ImageIcon className="h-4 w-4" />
              Xác nhận 2 — Phê duyệt Cloud cấp Hình ảnh ({cost?.eligibleImagesToApproveCount} ảnh đủ ĐK)
            </div>
            <p className="text-content-secondary">
              Chỉ phê duyệt các hình ảnh không nhạy cảm thuộc tài liệu & kho tri thức đã bật Cloud.
              Tự động bỏ qua {cost?.sensitiveImagesCount ?? 0} hình ảnh nhạy cảm/RESTRICTED.
            </p>
            <label className="flex items-center gap-2 font-semibold text-content-primary cursor-pointer">
              <input
                type="checkbox"
                checked={confirmImageScope}
                onChange={(e) => setConfirmImageScope(e.target.checked)}
                className="h-3.5 w-3.5 accent-primary"
              />
              <span>
                Tôi xác nhận có thẩm quyền và đồng ý phê duyệt Cloud cho{' '}
                {cost?.eligibleImagesToApproveCount} hình ảnh đủ điều kiện trong phạm vi đã chọn.
              </span>
            </label>
          </div>
        )}

        {((cloudPreview?.warnings.length ?? 0) > 0 || (cost?.warnings.length ?? 0) > 0) && (
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 space-y-1.5">
            <div className="flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-400">
              <AlertTriangle className="h-4 w-4" />
              Cảnh báo & Kiểm soát ngân sách (Còn lại: {formatCurrencyVnd(cost?.remainingSystemBudgetVnd ?? 0)})
            </div>
            <ul className="list-disc pl-5 text-content-secondary space-y-0.5">
              {[...(cloudPreview?.warnings ?? []), ...(cost?.warnings ?? [])].map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
            {cost?.exceedsRequestedBudget && (
              <label className="flex items-center gap-2 font-semibold text-danger cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={confirmBudgetOverride}
                  onChange={(e) => setConfirmBudgetOverride(e.target.checked)}
                  className="h-3.5 w-3.5 accent-primary"
                />
                <span>Xác nhận 3 — Tôi đồng ý tiếp tục dù chi phí ước tính vượt giới hạn đợt xử lý.</span>
              </label>
            )}
          </div>
        )}

        {cloudPreview?.knowledgeBaseNames && cloudPreview.knowledgeBaseNames.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-content-secondary">Kho tri thức áp dụng:</span>
            {cloudPreview.knowledgeBaseNames.map((kb) => (
              <Badge key={kb} variant="outline">
                {kb}
              </Badge>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
};
