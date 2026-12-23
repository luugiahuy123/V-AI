import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, ShieldCheck, ShieldOff, XCircle } from 'lucide-react';
import { Badge, Button, Input, Modal } from '@/components/ui';
import {
  bulkProcessingService,
  type BulkDocumentActionResult,
  type BulkDocumentScope,
} from '@/services/bulkProcessingService';
import { toast } from '@/stores/toastStore';

interface BulkCloudApprovalModalProps {
  open: boolean;
  mode: 'approve' | 'revoke';
  scope: BulkDocumentScope;
  onClose: () => void;
  onCompleted: () => void;
}

export const BulkCloudApprovalModal: React.FC<BulkCloudApprovalModalProps> = ({
  open,
  mode,
  scope,
  onClose,
  onCompleted,
}) => {
  const qc = useQueryClient();
  const [excludedIds, setExcludedIds] = useState<Set<string>>(new Set());
  const [reason, setReason] = useState('');
  const [result, setResult] = useState<BulkDocumentActionResult | null>(null);

  useEffect(() => {
    if (open) {
      setExcludedIds(new Set());
      setReason('');
      setResult(null);
    }
  }, [open, mode]);

  const previewQuery = useQuery({
    queryKey: ['bulk-cloud-preview', scope, open],
    queryFn: () => bulkProcessingService.previewCloudApproval(scope),
    enabled: open,
  });

  const effectiveScope: BulkDocumentScope = {
    ...scope,
    excludedDocumentIds: Array.from(
      new Set([...(scope.excludedDocumentIds ?? []), ...Array.from(excludedIds)]),
    ),
  };

  const executeMutation = useMutation({
    mutationFn: () =>
      mode === 'approve'
        ? bulkProcessingService.approveCloud({ scope: effectiveScope, reason: reason.trim() || undefined })
        : bulkProcessingService.revokeCloud({ scope: effectiveScope, reason: reason.trim() || undefined }),
    onSuccess: (res) => {
      setResult(res);
      qc.invalidateQueries({ queryKey: ['admin-documents'] });
      qc.invalidateQueries({ queryKey: ['admin-kbs'] });
      toast.success(
        mode === 'approve' ? 'Hoàn tất phê duyệt Cloud hàng loạt' : 'Hoàn tất thu hồi phê duyệt Cloud',
        `Thành công: ${res.succeededCount} • Bỏ qua: ${res.skippedCount} • Không đủ điều kiện/Lỗi: ${res.failedCount}`,
      );
      onCompleted();
    },
    onError: (err: unknown) => {
      toast.error(
        'Thao tác Cloud hàng loạt thất bại',
        err instanceof Error ? err.message : undefined,
      );
    },
  });

  const preview = previewQuery.data;
  const activeItems = (preview?.items ?? []).filter((i) => !excludedIds.has(i.documentId));
  const actionCount =
    mode === 'approve'
      ? activeItems.filter((i) => i.isEligible).length
      : activeItems.filter((i) => i.isAlreadyApproved).length;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        mode === 'approve'
          ? 'Phê duyệt xử lý Cloud AI hàng loạt'
          : 'Thu hồi phê duyệt Cloud AI hàng loạt'
      }
      size="xl"
      footer={
        result ? (
          <Button onClick={onClose}>Hoàn tất & Đóng</Button>
        ) : (
          <>
            <Button variant="outline" onClick={onClose}>
              Hủy
            </Button>
            <Button
              variant={mode === 'approve' ? 'primary' : 'danger'}
              leftIcon={
                mode === 'approve' ? (
                  <ShieldCheck className="h-4 w-4" />
                ) : (
                  <ShieldOff className="h-4 w-4" />
                )
              }
              disabled={actionCount === 0 || previewQuery.isLoading}
              isLoading={executeMutation.isPending}
              onClick={() => executeMutation.mutate()}
            >
              {mode === 'approve'
                ? `Xác nhận phê duyệt ${actionCount} tài liệu đủ điều kiện`
                : `Xác nhận thu hồi ${actionCount} tài liệu`}
            </Button>
          </>
        )
      }
    >
      {previewQuery.isLoading ? (
        <div className="py-10 text-center text-sm text-content-secondary">
          Đang kiểm tra phạm vi phê duyệt, phân loại bảo mật và chính sách Kho tri thức...
        </div>
      ) : result ? (
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3">
              <div className="text-content-secondary">Thành công</div>
              <div className="text-lg font-bold text-emerald-600">{result.succeededCount}</div>
            </div>
            <div className="rounded-lg border border-border bg-surface-muted/40 p-3">
              <div className="text-content-secondary">Bỏ qua</div>
              <div className="text-lg font-bold">{result.skippedCount}</div>
            </div>
            <div className="rounded-lg border border-danger/30 bg-danger/10 p-3">
              <div className="text-content-secondary">Không đủ điều kiện / Lỗi</div>
              <div className="text-lg font-bold text-danger">{result.failedCount}</div>
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto rounded-lg border border-border">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-surface-muted text-content-secondary">
                <tr>
                  <th className="px-3 py-2">Tài liệu</th>
                  <th className="px-3 py-2">Kết quả</th>
                  <th className="px-3 py-2">Trạng thái</th>
                  <th className="px-3 py-2">Ghi chú / Lý do</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {result.results.map((r) => (
                  <tr key={r.documentId}>
                    <td className="px-3 py-2 font-medium">{r.documentTitle}</td>
                    <td className="px-3 py-2">
                      <Badge
                        variant={
                          r.status === 'Succeeded'
                            ? 'success'
                            : r.status === 'Failed'
                              ? 'danger'
                              : 'outline'
                        }
                      >
                        {r.status}
                      </Badge>
                    </td>
                    <td className="px-3 py-2 text-content-secondary">
                      {r.previousState} → {r.newState}
                    </td>
                    <td className="px-3 py-2 text-content-secondary">{r.reason || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : preview ? (
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-6">
            <div className="rounded-lg border border-border bg-background/60 p-2.5 text-center">
              <div className="text-content-secondary">Tổng đã chọn</div>
              <div className="text-base font-bold">{preview.totalSelected}</div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 text-center">
              <div className="text-content-secondary">Chưa duyệt</div>
              <div className="text-base font-bold text-amber-600">{preview.notApprovedCount}</div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 text-center">
              <div className="text-content-secondary">Đã duyệt</div>
              <div className="text-base font-bold text-emerald-600">
                {preview.alreadyApprovedCount}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 text-center">
              <div className="text-content-secondary">Đủ điều kiện</div>
              <div className="text-base font-bold text-primary">{preview.eligibleCount}</div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 text-center">
              <div className="text-content-secondary">Không đủ ĐK</div>
              <div className="text-base font-bold text-danger">{preview.ineligibleCount}</div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 text-center">
              <div className="text-content-secondary">Nhạy cảm / Cần soát</div>
              <div className="text-base font-bold text-amber-600">
                {preview.sensitiveOrNeedsReviewCount}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface-muted/30 px-3 py-2">
            <span className="font-semibold">Kho tri thức:</span>
            {preview.knowledgeBaseNames.map((kb) => (
              <Badge key={kb} variant="outline">
                {kb}
              </Badge>
            ))}
            <span className="ml-2 font-semibold">Phân loại:</span>
            {Object.entries(preview.classificationCounts).map(([cls, cnt]) => (
              <Badge key={cls} variant={cls === 'RESTRICTED' ? 'danger' : 'primary'}>
                {cls}: {cnt}
              </Badge>
            ))}
          </div>

          {preview.warnings.length > 0 && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-400">
                <AlertTriangle className="h-4 w-4" />
                Lưu ý bảo mật & Chính sách Cloud AI
              </div>
              <ul className="list-disc pl-5 space-y-0.5 text-content-secondary">
                {preview.warnings.map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          <Input
            label="Lý do / Ghi chú kiểm toán (Audit Log)"
            placeholder="vd: Phê duyệt gói tài liệu hướng dẫn HRM 2026 (đã rà soát không chứa dữ liệu cá nhân)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />

          <div className="max-h-64 overflow-y-auto rounded-lg border border-border">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-surface-muted text-content-secondary">
                <tr>
                  <th className="w-10 px-3 py-2 text-center">Giữ</th>
                  <th className="px-3 py-2">Tài liệu</th>
                  <th className="px-3 py-2">Phân loại</th>
                  <th className="px-3 py-2">Cloud hiện tại</th>
                  <th className="px-3 py-2">Điều kiện</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {preview.items.map((item) => {
                  const kept = !excludedIds.has(item.documentId);
                  return (
                    <tr key={item.documentId} className={!kept ? 'opacity-50' : ''}>
                      <td className="px-3 py-2 text-center">
                        <input
                          type="checkbox"
                          checked={kept}
                          onChange={() =>
                            setExcludedIds((prev) => {
                              const next = new Set(prev);
                              if (next.has(item.documentId)) next.delete(item.documentId);
                              else next.add(item.documentId);
                              return next;
                            })
                          }
                          className="h-3.5 w-3.5 accent-primary"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <div className="font-medium text-content-primary">{item.title}</div>
                        <div className="text-[11px] text-content-secondary">
                          {item.knowledgeBaseName} • {item.fileName}
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <Badge
                          variant={
                            item.dataClassification === 'RESTRICTED'
                              ? 'danger'
                              : item.hasSensitiveIndicators
                                ? 'warning'
                                : 'outline'
                          }
                        >
                          {item.dataClassification}
                        </Badge>
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant={item.isAlreadyApproved ? 'success' : 'warning'}>
                          {item.currentCloudApproval}
                        </Badge>
                      </td>
                      <td className="px-3 py-2">
                        {item.ineligibleReason ? (
                          <span className="inline-flex items-center gap-1 text-danger">
                            <XCircle className="h-3.5 w-3.5 shrink-0" />
                            {item.ineligibleReason}
                          </span>
                        ) : item.isAlreadyApproved ? (
                          <span className="text-content-secondary">Đã duyệt trước đó</span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-emerald-600">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                            Đủ điều kiện
                          </span>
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
