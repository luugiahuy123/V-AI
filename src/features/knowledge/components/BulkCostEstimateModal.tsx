import React, { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { AlertTriangle, Calculator, Play } from 'lucide-react';
import { Badge, Button, Input, Modal } from '@/components/ui';
import {
  bulkProcessingService,
  type BulkDocumentScope,
} from '@/services/bulkProcessingService';
import { toast } from '@/stores/toastStore';
import { formatCurrencyVnd, formatFileSize } from '@/utils/format';

interface BulkCostEstimateModalProps {
  open: boolean;
  scope: BulkDocumentScope;
  onClose: () => void;
  onStartedIndexingBatch: (batchId: string) => void;
}

export const BulkCostEstimateModal: React.FC<BulkCostEstimateModalProps> = ({
  open,
  scope,
  onClose,
  onStartedIndexingBatch,
}) => {
  const [includeVision, setIncludeVision] = useState(false);
  const [skipIndexed, setSkipIndexed] = useState(true);
  const [maxBudgetStr, setMaxBudgetStr] = useState('');
  const [confirmOverride, setConfirmOverride] = useState(false);

  const maxBudgetVnd = maxBudgetStr.trim() ? Number(maxBudgetStr) : undefined;

  const query = useQuery({
    queryKey: ['bulk-cost-estimate', scope, includeVision, skipIndexed, maxBudgetVnd, open],
    queryFn: () =>
      bulkProcessingService.estimateCost({
        scope,
        includeVisionForApprovedImages: includeVision,
        skipAlreadyIndexedUnchanged: skipIndexed,
        maxBudgetVnd: Number.isFinite(maxBudgetVnd) ? maxBudgetVnd : undefined,
      }),
    enabled: open,
  });

  const startIndexMutation = useMutation({
    mutationFn: () =>
      bulkProcessingService.startBulkIndexing({
        scope,
        skipAlreadyIndexedUnchanged: skipIndexed,
        continueOnError: true,
        maxBudgetVnd: Number.isFinite(maxBudgetVnd) ? maxBudgetVnd : undefined,
        confirmBudgetOverride: confirmOverride,
      }),
    onSuccess: (detail) => {
      toast.success(
        'Đã khởi tạo đợt Lập chỉ mục hàng loạt',
        `Đang xử lý ${detail.batch.totalDocuments} tài liệu trong nền.`,
      );
      onStartedIndexingBatch(detail.batch.id);
    },
    onError: (err: unknown) => {
      toast.error('Không thể lập chỉ mục hàng loạt', err instanceof Error ? err.message : undefined);
    },
  });

  const data = query.data;
  const needsBudgetConfirm = Boolean(data?.exceedsRequestedBudget && !confirmOverride);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Ước tính Chi phí & Lập chỉ mục hàng loạt"
      size="xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Đóng
          </Button>
          <Button
            leftIcon={<Play className="h-4 w-4" />}
            disabled={
              query.isLoading ||
              !data ||
              data.documentsToProcess === 0 ||
              needsBudgetConfirm ||
              data.exceedsSystemBudget
            }
            isLoading={startIndexMutation.isPending}
            onClick={() => startIndexMutation.mutate()}
          >
            Bắt đầu lập chỉ mục {data?.documentsToProcess ?? 0} tài liệu
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-xs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Input
            label="Giới hạn ngân sách đợt xử lý (VNĐ — tùy chọn)"
            type="number"
            placeholder="vd: 50000"
            value={maxBudgetStr}
            onChange={(e) => {
              setMaxBudgetStr(e.target.value);
              setConfirmOverride(false);
            }}
          />
          <label className="flex items-center gap-2 self-end rounded-lg border border-border px-3 py-2 cursor-pointer">
            <input
              type="checkbox"
              checked={skipIndexed}
              onChange={(e) => setSkipIndexed(e.target.checked)}
              className="h-3.5 w-3.5 accent-primary"
            />
            <span>Bỏ qua tài liệu đã Indexed không đổi</span>
          </label>
          <label className="flex items-center gap-2 self-end rounded-lg border border-border px-3 py-2 cursor-pointer">
            <input
              type="checkbox"
              checked={includeVision}
              onChange={(e) => setIncludeVision(e.target.checked)}
              className="h-3.5 w-3.5 accent-primary"
            />
            <span>Tính thêm chi phí Vision cho ảnh đã duyệt</span>
          </label>
        </div>

        {query.isLoading ? (
          <div className="py-10 text-center text-sm text-content-secondary">
            <Calculator className="mx-auto mb-2 h-6 w-6 animate-pulse text-primary" />
            Đang tính toán chi phí ước tính từ Pricing Service...
          </div>
        ) : data ? (
          <>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-lg border border-border bg-background/60 p-2.5">
                <div className="text-content-secondary">Tài liệu xử lý / Bỏ qua</div>
                <div className="text-base font-bold text-primary">
                  {data.documentsToProcess} / {data.skippedUnchangedDocuments}
                </div>
                <div className="text-[11px] text-content-secondary">
                  Tổng dung lượng: {formatFileSize(data.totalFileSizeBytes)}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-background/60 p-2.5">
                <div className="text-content-secondary">Chunks / Tokens dự kiến</div>
                <div className="text-base font-bold">
                  {data.totalEstimatedChunks.toLocaleString('vi-VN')} /{' '}
                  {data.totalEstimatedTokens.toLocaleString('vi-VN')}
                </div>
                <div className="text-[11px] text-content-secondary">
                  Model: {data.embeddingModelId}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-background/60 p-2.5">
                <div className="text-content-secondary">Chi phí phát sinh mới dự kiến</div>
                <div className="text-base font-bold text-primary">
                  {formatCurrencyVnd(data.totalNewEstimatedCostVnd)}
                </div>
                <div className="text-[11px] text-content-secondary">
                  Emb: {formatCurrencyVnd(data.estimatedEmbeddingCostVnd)} • Vision:{' '}
                  {formatCurrencyVnd(data.estimatedVisionCostVnd)}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-background/60 p-2.5">
                <div className="text-content-secondary">Ngân sách hệ thống còn lại</div>
                <div className="text-base font-bold text-emerald-600">
                  {formatCurrencyVnd(data.remainingSystemBudgetVnd)}
                </div>
                <div className="text-[11px] text-content-secondary">
                  Đã phát sinh trước đó: {formatCurrencyVnd(data.previousActualCostVnd)}
                </div>
              </div>
            </div>

            {data.warnings.length > 0 && (
              <div className="rounded-lg border border-danger/40 bg-danger/10 p-3 space-y-2">
                <div className="flex items-center gap-1.5 font-semibold text-danger">
                  <AlertTriangle className="h-4 w-4" />
                  Cảnh báo ngân sách
                </div>
                <ul className="list-disc pl-5 text-content-primary space-y-0.5">
                  {data.warnings.map((w, idx) => (
                    <li key={idx}>{w}</li>
                  ))}
                </ul>
                {data.exceedsRequestedBudget && (
                  <label className="flex items-center gap-2 font-semibold text-content-primary cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={confirmOverride}
                      onChange={(e) => setConfirmOverride(e.target.checked)}
                      className="h-3.5 w-3.5 accent-primary"
                    />
                    <span>Tôi xác nhận cho phép tiếp tục dù chi phí ước tính vượt giới hạn đợt xử lý.</span>
                  </label>
                )}
              </div>
            )}

            <div className="max-h-60 overflow-y-auto rounded-lg border border-border">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-surface-muted text-content-secondary">
                  <tr>
                    <th className="px-3 py-2">Tài liệu</th>
                    <th className="px-3 py-2">Chunks / Tokens</th>
                    <th className="px-3 py-2">Chi phí mới dự kiến</th>
                    <th className="px-3 py-2">Ghi chú</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.documents.map((d) => (
                    <tr key={d.documentId} className={d.willBeSkipped ? 'opacity-60' : ''}>
                      <td className="px-3 py-2 font-medium">{d.title}</td>
                      <td className="px-3 py-2 text-content-secondary">
                        {d.estimatedChunks} / {d.estimatedTokens.toLocaleString('vi-VN')}
                      </td>
                      <td className="px-3 py-2 font-medium text-primary">
                        {formatCurrencyVnd(d.estimatedEmbeddingCostVnd + d.estimatedVisionCostVnd)}
                      </td>
                      <td className="px-3 py-2">
                        {d.willBeSkipped ? (
                          <Badge variant="outline">{d.skipOrWarningReason}</Badge>
                        ) : d.skipOrWarningReason ? (
                          <span className="text-amber-600">{d.skipOrWarningReason}</span>
                        ) : (
                          <Badge variant="success">Sẵn sàng</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : null}
      </div>
    </Modal>
  );
};
