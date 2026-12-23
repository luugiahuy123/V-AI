import React, { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { AlertTriangle, Eye, Image as ImageIcon, Layers, RefreshCw } from 'lucide-react';
import { Badge, Button, Modal } from '@/components/ui';
import {
  bulkProcessingService,
  type BulkDocumentScope,
} from '@/services/bulkProcessingService';
import { toast } from '@/stores/toastStore';

interface BulkStructureAnalysisModalProps {
  open: boolean;
  scope: BulkDocumentScope;
  onClose: () => void;
  onInspectDocument: (docId: string, title: string) => void;
  onManageImagesBulk?: () => void;
}

export const BulkStructureAnalysisModal: React.FC<BulkStructureAnalysisModalProps> = ({
  open,
  scope,
  onClose,
  onInspectDocument,
  onManageImagesBulk,
}) => {
  const [filterMode, setFilterMode] = useState<'all' | 'withImages' | 'issues'>('all');

  const query = useQuery({
    queryKey: ['bulk-structure-analysis', scope, open],
    queryFn: () =>
      bulkProcessingService.analyzeStructure({
        scope,
        runLocalExtractionForUnparsed: false,
      }),
    enabled: open,
  });

  const extractUnparsedMutation = useMutation({
    mutationFn: () =>
      bulkProcessingService.analyzeStructure({
        scope,
        runLocalExtractionForUnparsed: true,
      }),
    onSuccess: () => {
      toast.success(
        'Đã hoàn tất trích xuất cục bộ (0 VNĐ)',
        'Các tài liệu DOCX chưa trích xuất đã được phân tích cấu trúc cục bộ.',
      );
      query.refetch();
    },
    onError: (err: unknown) => {
      toast.error('Trích xuất cục bộ thất bại', err instanceof Error ? err.message : undefined);
    },
  });

  const data = query.data;
  const rows = (data?.documents ?? []).filter((d) => {
    if (filterMode === 'withImages') return d.imageCount > 0;
    if (filterMode === 'issues') return d.hasStructureError || d.needsSecurityReview || d.unapprovedImageCount > 0;
    return true;
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Kiểm tra Cấu trúc & Hình ảnh hàng loạt"
      size="xl"
      footer={
        <>
          {onManageImagesBulk && (data?.totalImages ?? 0) > 0 && (
            <Button
              variant="outline"
              leftIcon={<ImageIcon className="h-4 w-4" />}
              onClick={onManageImagesBulk}
            >
              Quản lý hình ảnh hàng loạt ({data?.totalImages} ảnh)
            </Button>
          )}
          {(data?.unanalyzedDocuments ?? 0) > 0 && (
            <Button
              variant="outline"
              leftIcon={<RefreshCw className="h-4 w-4" />}
              isLoading={extractUnparsedMutation.isPending}
              onClick={() => extractUnparsedMutation.mutate()}
            >
              Trích xuất cục bộ {data?.unanalyzedDocuments} tài liệu chưa phân tích (0 VNĐ)
            </Button>
          )}
          <Button onClick={onClose}>Đóng</Button>
        </>
      }
    >
      {query.isLoading ? (
        <div className="py-10 text-center text-sm text-content-secondary">
          Đang tổng hợp cấu trúc, bảng biểu và hình ảnh trên các tài liệu đã chọn...
        </div>
      ) : data ? (
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-6">
            <div className="rounded-lg border border-border bg-background/60 p-2.5 text-center">
              <div className="text-content-secondary">Đã phân tích</div>
              <div className="text-base font-bold text-emerald-600">
                {data.analyzedDocuments} / {data.totalDocuments}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 text-center">
              <div className="text-content-secondary">Lỗi cấu trúc</div>
              <div className="text-base font-bold text-danger">{data.structureErrorDocuments}</div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 text-center">
              <div className="text-content-secondary">Khối / Bảng</div>
              <div className="text-base font-bold">
                {data.totalExtractedBlocks} / {data.totalTables}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 text-center">
              <div className="text-content-secondary">Tổng hình ảnh</div>
              <div className="text-base font-bold text-primary">{data.totalImages}</div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 text-center">
              <div className="text-content-secondary">Ảnh chưa duyệt / Cần Vision</div>
              <div className="text-base font-bold text-amber-600">
                {data.totalUnapprovedImages} / {data.totalImagesNeedingVision}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 text-center">
              <div className="text-content-secondary">Cần rà soát bảo mật</div>
              <div className="text-base font-bold text-amber-600">
                {data.totalSensitiveOrReviewItems}
              </div>
            </div>
          </div>

          {data.warnings.length > 0 && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-400">
                <AlertTriangle className="h-4 w-4" />
                Cảnh báo & Lưu ý ({data.warnings.length})
              </div>
              <ul className="max-h-20 list-disc overflow-y-auto pl-5 text-content-secondary">
                {data.warnings.map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant={filterMode === 'all' ? 'primary' : 'outline'}
                onClick={() => setFilterMode('all')}
              >
                Tất cả ({data.documents.length})
              </Button>
              <Button
                size="sm"
                variant={filterMode === 'withImages' ? 'primary' : 'outline'}
                onClick={() => setFilterMode('withImages')}
              >
                Có hình ảnh ({data.documents.filter((d) => d.imageCount > 0).length})
              </Button>
              <Button
                size="sm"
                variant={filterMode === 'issues' ? 'primary' : 'outline'}
                onClick={() => setFilterMode('issues')}
              >
                Có cảnh báo / Cần duyệt
              </Button>
            </div>
            <span className="text-content-secondary">
              <Layers className="mr-1 inline h-3.5 w-3.5" />
              Mở nút &ldquo;8 Tab&rdquo; ở từng dòng nếu cần kiểm tra chi tiết.
            </span>
          </div>

          <div className="max-h-72 overflow-y-auto rounded-lg border border-border">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-surface-muted text-content-secondary">
                <tr>
                  <th className="px-3 py-2">Tài liệu</th>
                  <th className="px-3 py-2">Định dạng</th>
                  <th className="px-3 py-2">Ảnh (Chưa duyệt / Vision)</th>
                  <th className="px-3 py-2">Ghi chú</th>
                  <th className="px-3 py-2 text-right">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((d) => (
                  <tr key={d.documentId}>
                    <td className="px-3 py-2">
                      <div className="font-medium text-content-primary">{d.title}</div>
                      <div className="text-[11px] text-content-secondary">{d.knowledgeBaseName}</div>
                    </td>
                    <td className="px-3 py-2">
                      <Badge variant="outline">{d.fileType}</Badge>
                    </td>
                    <td className="px-3 py-2">
                      {d.imageCount === 0 ? (
                        <span className="text-content-secondary">0 ảnh</span>
                      ) : (
                        <span>
                          <strong>{d.imageCount}</strong> ({d.unapprovedImageCount} chưa duyệt /{' '}
                          {d.analyzedImageCount} đã Vision)
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-content-secondary">
                      {d.hasStructureError ? (
                        <span className="text-danger">{d.warningOrError}</span>
                      ) : (
                        d.warningOrError || 'Sẵn sàng'
                      )}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        leftIcon={<Eye className="h-3.5 w-3.5" />}
                        onClick={() => onInspectDocument(d.documentId, d.title)}
                      >
                        8 Tab
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </Modal>
  );
};
