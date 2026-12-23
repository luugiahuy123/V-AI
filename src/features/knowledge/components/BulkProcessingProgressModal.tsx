import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Eye,
  Loader2,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { Badge, Button, Modal } from '@/components/ui';
import { bulkProcessingService } from '@/services/bulkProcessingService';
import { toast } from '@/stores/toastStore';
import { formatCurrencyVnd, formatDateTime } from '@/utils/format';

interface BulkProcessingProgressModalProps {
  open: boolean;
  initialBatchId: string | null;
  knowledgeBaseId?: string;
  onClose: () => void;
  onInspectDocument?: (docId: string, title: string) => void;
}

function getStageBadge(stage: string): { label: string; variant: 'primary' | 'success' | 'warning' | 'danger' | 'outline' } {
  switch (stage) {
    case 'Completed':
      return { label: 'Hoàn tất', variant: 'success' };
    case 'Failed':
      return { label: 'Thất bại', variant: 'danger' };
    case 'Skipped':
      return { label: 'Bỏ qua', variant: 'outline' };
    case 'Cancelled':
      return { label: 'Đã hủy', variant: 'warning' };
    case 'AwaitingApproval':
      return { label: 'Chờ duyệt Cloud', variant: 'warning' };
    case 'Queued':
      return { label: 'Đang chờ', variant: 'outline' };
    default:
      return { label: stage, variant: 'primary' };
  }
}

export const BulkProcessingProgressModal: React.FC<BulkProcessingProgressModalProps> = ({
  open,
  initialBatchId,
  knowledgeBaseId,
  onClose,
  onInspectDocument,
}) => {
  const qc = useQueryClient();
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(initialBatchId);

  useEffect(() => {
    if (open) setSelectedBatchId(initialBatchId);
  }, [open, initialBatchId]);

  const batchesQuery = useQuery({
    queryKey: ['bulk-processing-batches', knowledgeBaseId, open],
    queryFn: () =>
      bulkProcessingService.getBatches({
        knowledgeBaseId: knowledgeBaseId && knowledgeBaseId !== 'all' ? knowledgeBaseId : undefined,
        page: 1,
        pageSize: 15,
      }),
    enabled: open && !selectedBatchId,
  });

  const progressQuery = useQuery({
    queryKey: ['bulk-processing-progress', selectedBatchId],
    queryFn: () => bulkProcessingService.getBatchProgress(selectedBatchId!),
    enabled: open && Boolean(selectedBatchId),
    refetchInterval: (q) => {
      const st = q.state.data?.status;
      if (st && !['Queued', 'Processing'].includes(st)) return false;
      return 1500;
    },
  });

  const detailQuery = useQuery({
    queryKey: [
      'bulk-processing-detail',
      selectedBatchId,
      progressQuery.data?.succeededCount,
      progressQuery.data?.failedCount,
      progressQuery.data?.status,
    ],
    queryFn: () => bulkProcessingService.getBatchDetail(selectedBatchId!),
    enabled: open && Boolean(selectedBatchId),
  });

  const isTerminal =
    progressQuery.data?.status &&
    !['Queued', 'Processing'].includes(progressQuery.data.status);

  useEffect(() => {
    if (isTerminal) {
      qc.invalidateQueries({ queryKey: ['admin-documents'] });
      qc.invalidateQueries({ queryKey: ['admin-kbs'] });
    }
  }, [isTerminal, qc]);

  const retryMutation = useMutation({
    mutationFn: (id: string) => bulkProcessingService.retryFailed(id),
    onSuccess: () => {
      toast.success('Đã đưa các tài liệu lỗi vào hàng đợi xử lý lại');
      progressQuery.refetch();
      detailQuery.refetch();
    },
    onError: (err: unknown) => {
      toast.error('Không thể thử lại', err instanceof Error ? err.message : undefined);
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => bulkProcessingService.cancelPending(id),
    onSuccess: () => {
      toast.info('Đã hủy các tài liệu đang chờ xử lý');
      progressQuery.refetch();
      detailQuery.refetch();
    },
    onError: (err: unknown) => {
      toast.error('Không thể hủy', err instanceof Error ? err.message : undefined);
    },
  });

  const p = progressQuery.data;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        selectedBatchId
          ? `Tiến độ xử lý hàng loạt: ${p?.batchName ?? 'Đang tải...'}`
          : 'Lịch sử & Tiến độ các đợt Xử lý hàng loạt'
      }
      size="xl"
      footer={
        selectedBatchId ? (
          <>
            <Button variant="outline" onClick={() => setSelectedBatchId(null)}>
              Danh sách đợt xử lý
            </Button>
            {!isTerminal && (
              <Button
                variant="outline"
                onClick={() => cancelMutation.mutate(selectedBatchId)}
                isLoading={cancelMutation.isPending}
              >
                Hủy tài liệu chờ
              </Button>
            )}
            {(p?.failedCount ?? 0) > 0 && isTerminal && (
              <Button
                variant="outline"
                leftIcon={<RefreshCw className="h-4 w-4" />}
                onClick={() => retryMutation.mutate(selectedBatchId)}
                isLoading={retryMutation.isPending}
              >
                Xử lý lại {p?.failedCount} tài liệu lỗi
              </Button>
            )}
            <Button onClick={onClose}>Đóng</Button>
          </>
        ) : (
          <>
            <Button variant="outline" leftIcon={<RefreshCw className="h-4 w-4" />} onClick={() => batchesQuery.refetch()}>
              Làm mới
            </Button>
            <Button onClick={onClose}>Đóng</Button>
          </>
        )
      }
    >
      {!selectedBatchId ? (
        <div className="max-h-96 overflow-y-auto rounded-lg border border-border text-xs">
          <table className="w-full text-left">
            <thead className="sticky top-0 bg-surface-muted text-content-secondary">
              <tr>
                <th className="px-3 py-2">Đợt xử lý</th>
                <th className="px-3 py-2">Tiến độ</th>
                <th className="px-3 py-2">Chi phí (Ước tính / Thực tế)</th>
                <th className="px-3 py-2">Trạng thái</th>
                <th className="px-3 py-2">Thời gian</th>
                <th className="px-3 py-2 text-right">Xem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(batchesQuery.data?.items ?? []).length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-8 text-center text-content-secondary">
                    Chưa có đợt xử lý hàng loạt nào.
                  </td>
                </tr>
              ) : (
                (batchesQuery.data?.items ?? []).map((b) => (
                  <tr key={b.id} className="hover:bg-surface-muted/40">
                    <td className="px-3 py-2">
                      <div className="font-semibold text-content-primary">{b.batchName}</div>
                      <div className="text-[11px] text-content-secondary">
                        {b.operationType} • {b.createdByName}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <span className="font-semibold text-emerald-600">{b.succeededCount}</span> /{' '}
                      {b.totalDocuments} ({b.progressPercent}%) • Lỗi:{' '}
                      <span className={b.failedCount > 0 ? 'text-danger font-semibold' : ''}>
                        {b.failedCount}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-content-secondary">
                      {formatCurrencyVnd(b.estimatedCostVnd)} /{' '}
                      <strong className="text-primary">{formatCurrencyVnd(b.actualCostVnd)}</strong>
                    </td>
                    <td className="px-3 py-2">
                      <Badge
                        variant={
                          b.status === 'Completed'
                            ? 'success'
                            : b.status === 'Failed'
                              ? 'danger'
                              : b.status === 'PartiallyCompleted'
                                ? 'warning'
                                : 'primary'
                        }
                      >
                        {b.status}
                      </Badge>
                    </td>
                    <td className="px-3 py-2 text-content-secondary">
                      {formatDateTime(b.createdAt)}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        leftIcon={<Eye className="h-3.5 w-3.5" />}
                        onClick={() => setSelectedBatchId(b.id)}
                      >
                        Chi tiết
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : p ? (
        <div className="space-y-4 text-xs">
          <div className="rounded-xl border border-border bg-background/60 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold">
                {!isTerminal ? (
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                ) : p.status === 'Completed' ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : (
                  <XCircle className="h-4 w-4 text-amber-600" />
                )}
                <span>Trạng thái: {p.status}</span>
                {p.elapsedSeconds !== null && p.elapsedSeconds !== undefined && (
                  <span className="text-xs font-normal text-content-secondary">
                    ({p.elapsedSeconds}s)
                  </span>
                )}
              </div>
              <span className="text-sm font-bold text-primary">{p.progressPercent}%</span>
            </div>

            <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-muted">
              <div
                className="h-full rounded-full bg-primary transition-all duration-300"
                style={{ width: `${p.progressPercent}%` }}
              />
            </div>

            <div className="grid grid-cols-3 gap-2 text-center sm:grid-cols-6">
              <div className="rounded bg-surface p-2">
                <div className="text-content-secondary">Tổng</div>
                <div className="font-bold">{p.totalDocuments}</div>
              </div>
              <div className="rounded bg-surface p-2">
                <div className="text-content-secondary">Chờ / Đang chạy</div>
                <div className="font-bold text-primary">
                  {p.queuedCount + p.checkingStructureCount + p.processingImagesCount + p.runningVisionCount + p.chunkingCount + p.embeddingCount + p.indexingCount}
                </div>
              </div>
              <div className="rounded bg-surface p-2">
                <div className="text-content-secondary">Chờ duyệt Cloud</div>
                <div className="font-bold text-amber-600">{p.awaitingApprovalCount}</div>
              </div>
              <div className="rounded bg-surface p-2">
                <div className="text-content-secondary">Hoàn tất</div>
                <div className="font-bold text-emerald-600">{p.succeededCount}</div>
              </div>
              <div className="rounded bg-surface p-2">
                <div className="text-content-secondary">Bỏ qua</div>
                <div className="font-bold text-content-secondary">{p.skippedCount}</div>
              </div>
              <div className="rounded bg-surface p-2">
                <div className="text-content-secondary">Thất bại</div>
                <div className="font-bold text-danger">{p.failedCount}</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-content-secondary pt-1">
              <span>
                Chi phí ước tính: <strong>{formatCurrencyVnd(p.estimatedCostVnd)}</strong> • Chi phí
                thực tế: <strong className="text-primary">{formatCurrencyVnd(p.actualCostVnd)}</strong>
                {p.maxBudgetVnd ? ` • Hạn mức: ${formatCurrencyVnd(p.maxBudgetVnd)}` : ''}
              </span>
              <span>
                Cấu trúc: {p.checkingStructureCount} • Ảnh/Vision: {p.processingImagesCount + p.runningVisionCount} • Index: {p.indexingCount}
              </span>
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto rounded-lg border border-border">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-surface-muted text-content-secondary">
                <tr>
                  <th className="px-3 py-2">Tài liệu</th>
                  <th className="px-3 py-2">Công đoạn</th>
                  <th className="px-3 py-2">Chi phí thực</th>
                  <th className="px-3 py-2">Kết quả / Nguyên nhân lỗi</th>
                  <th className="px-3 py-2 text-right">8 Tab</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(detailQuery.data?.items ?? []).map((item) => {
                  const st = getStageBadge(item.stage);
                  return (
                    <tr key={item.id}>
                      <td className="px-3 py-2 font-medium text-content-primary">
                        {item.documentTitle}
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant={st.variant}>{st.label}</Badge>
                      </td>
                      <td className="px-3 py-2 text-content-secondary">
                        {formatCurrencyVnd(item.actualCostVnd)}
                      </td>
                      <td className="px-3 py-2">
                        {item.errorMessage ? (
                          <span className="text-danger">{item.errorMessage}</span>
                        ) : (
                          <span className="text-content-secondary">{item.stageNotes || '—'}</span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right">
                        {onInspectDocument && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => onInspectDocument(item.documentId, item.documentTitle)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </Modal>
  );
};
