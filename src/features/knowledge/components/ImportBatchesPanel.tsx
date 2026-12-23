import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, FileArchive, FolderOpen, RefreshCw, XCircle } from 'lucide-react';
import { Badge, Button, Modal } from '@/components/ui';
import { DataTable, type DataTableColumn } from '@/components/common';
import {
  bulkImportService,
  type ImportBatchSummary,
} from '@/services/bulkImportService';
import { toast } from '@/stores/toastStore';
import { formatCurrencyVnd, formatDateTime, formatFileSize } from '@/utils/format';

interface ImportBatchesPanelProps {
  open: boolean;
  onClose: () => void;
  knowledgeBaseId?: string;
}

function getBatchStatusVariant(status: string): 'primary' | 'success' | 'warning' | 'danger' | 'outline' {
  switch (status) {
    case 'Completed':
      return 'success';
    case 'CompletedWithErrors':
      return 'warning';
    case 'Failed':
      return 'danger';
    case 'Processing':
    case 'Queued':
      return 'primary';
    default:
      return 'outline';
  }
}

export const ImportBatchesPanel: React.FC<ImportBatchesPanelProps> = ({
  open,
  onClose,
  knowledgeBaseId,
}) => {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [inspectBatchId, setInspectBatchId] = useState<string | null>(null);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['bulk-import-batches', knowledgeBaseId, page],
    queryFn: () =>
      bulkImportService.getBatches({
        knowledgeBaseId: knowledgeBaseId && knowledgeBaseId !== 'all' ? knowledgeBaseId : undefined,
        page,
        pageSize: 8,
      }),
    enabled: open,
  });

  const detailQuery = useQuery({
    queryKey: ['bulk-import-batch-detail', inspectBatchId],
    queryFn: () => bulkImportService.getBatchDetail(inspectBatchId!),
    enabled: Boolean(inspectBatchId),
  });

  const retryMutation = useMutation({
    mutationFn: (batchId: string) => bulkImportService.retryFailed(batchId),
    onSuccess: () => {
      toast.success('Đã đưa các tệp lỗi vào hàng đợi thử lại');
      qc.invalidateQueries({ queryKey: ['bulk-import-batches'] });
      if (inspectBatchId) detailQuery.refetch();
    },
    onError: (err: unknown) => {
      toast.error('Không thể thử lại', err instanceof Error ? err.message : undefined);
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (batchId: string) => bulkImportService.cancelPending(batchId),
    onSuccess: () => {
      toast.info('Đã hủy các tệp chờ xử lý trong lô');
      qc.invalidateQueries({ queryKey: ['bulk-import-batches'] });
      if (inspectBatchId) detailQuery.refetch();
    },
    onError: (err: unknown) => {
      toast.error('Không thể hủy', err instanceof Error ? err.message : undefined);
    },
  });

  const columns: DataTableColumn<ImportBatchSummary>[] = [
    {
      key: 'batchName',
      header: 'Lô nhập (Batch)',
      render: (row) => (
        <div className="flex items-start gap-2">
          {row.sourceType === 'ZipArchive' ? (
            <FileArchive className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          ) : (
            <FolderOpen className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          )}
          <div>
            <div className="font-semibold text-content-primary">{row.batchName}</div>
            <div className="text-[11px] text-content-secondary">
              {row.knowledgeBaseName} • {row.createdByName}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'counts',
      header: 'Kết quả tệp',
      render: (row) => (
        <div className="text-xs space-y-0.5">
          <div>
            <span className="font-semibold text-emerald-600">{row.succeededFiles}</span> /{' '}
            {row.selectedFiles} chọn (Tổng {row.totalFiles})
          </div>
          <div className="text-[11px] text-content-secondary">
            Bỏ qua: {row.skippedFiles} • Lỗi:{' '}
            <span className={row.failedFiles > 0 ? 'font-semibold text-danger' : ''}>
              {row.failedFiles}
            </span>{' '}
            • Ảnh: {row.totalImages}
          </div>
        </div>
      ),
    },
    {
      key: 'cost',
      header: 'Chi phí ước tính',
      render: (row) => (
        <span className="text-xs font-medium text-primary">
          {formatCurrencyVnd(row.estimatedCostVnd)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (row) => (
        <Badge variant={getBatchStatusVariant(row.status)}>{row.status}</Badge>
      ),
    },
    {
      key: 'createdAt',
      header: 'Thời gian',
      render: (row) => (
        <span className="text-xs text-content-secondary">{formatDateTime(row.createdAt)}</span>
      ),
    },
    {
      key: 'actions',
      header: 'Thao tác',
      render: (row) => (
        <div className="flex justify-end gap-1">
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<Eye className="h-3.5 w-3.5" />}
            onClick={() => setInspectBatchId(row.id)}
          >
            Chi tiết
          </Button>
          {row.failedFiles > 0 && (
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => retryMutation.mutate(row.id)}
              isLoading={retryMutation.isPending}
            >
              Thử lại
            </Button>
          )}
          {(row.status === 'Queued' || row.status === 'Processing') && (
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<XCircle className="h-3.5 w-3.5 text-danger" />}
              onClick={() => cancelMutation.mutate(row.id)}
              isLoading={cancelMutation.isPending}
            >
              Hủy
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title="Lịch sử nhập tài liệu hàng loạt (Import Batches)"
        size="xl"
        footer={
          <>
            <Button variant="outline" leftIcon={<RefreshCw className="h-4 w-4" />} onClick={() => refetch()}>
              Làm mới
            </Button>
            <Button onClick={onClose}>Đóng</Button>
          </>
        }
      >
        <DataTable
          columns={columns}
          data={data?.items ?? []}
          rowKey={(r) => r.id}
          isLoading={isLoading}
          page={data?.page}
          pageSize={data?.pageSize}
          total={data?.total}
          onPageChange={setPage}
        />
      </Modal>

      <Modal
        open={Boolean(inspectBatchId)}
        onClose={() => setInspectBatchId(null)}
        title={`Chi tiết lô nhập: ${detailQuery.data?.batch.batchName ?? ''}`}
        size="xl"
        footer={
          <>
            {(detailQuery.data?.batch.failedFiles ?? 0) > 0 && inspectBatchId && (
              <Button
                variant="outline"
                leftIcon={<RefreshCw className="h-4 w-4" />}
                onClick={() => retryMutation.mutate(inspectBatchId)}
                isLoading={retryMutation.isPending}
              >
                Thử lại tệp lỗi
              </Button>
            )}
            <Button onClick={() => setInspectBatchId(null)}>Đóng</Button>
          </>
        }
      >
        {detailQuery.data && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-background/60 p-3 sm:grid-cols-4">
              <div>
                <span className="text-content-secondary">Kho tri thức:</span>{' '}
                <strong>{detailQuery.data.batch.knowledgeBaseName}</strong>
              </div>
              <div>
                <span className="text-content-secondary">Trạng thái:</span>{' '}
                <Badge variant={getBatchStatusVariant(detailQuery.data.batch.status)}>
                  {detailQuery.data.batch.status}
                </Badge>
              </div>
              <div>
                <span className="text-content-secondary">Chính sách trùng:</span>{' '}
                <strong>{detailQuery.data.batch.duplicateStrategy}</strong>
              </div>
              <div>
                <span className="text-content-secondary">Ảnh liên kết:</span>{' '}
                <strong>{detailQuery.data.batch.totalImages}</strong>
              </div>
            </div>

            <div className="max-h-80 overflow-y-auto rounded-lg border border-border">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-surface-muted text-content-secondary">
                  <tr>
                    <th className="px-3 py-2">Tệp</th>
                    <th className="px-3 py-2">Phân loại</th>
                    <th className="px-3 py-2">Dung lượng</th>
                    <th className="px-3 py-2">Trạng thái</th>
                    <th className="px-3 py-2">Lỗi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {detailQuery.data.items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-3 py-2 font-medium text-content-primary">
                        {item.relativePath}
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant="outline">{item.category}</Badge>
                      </td>
                      <td className="px-3 py-2 text-content-secondary">
                        {formatFileSize(item.fileSizeBytes)}
                      </td>
                      <td className="px-3 py-2">
                        <Badge
                          variant={
                            item.status === 'Failed'
                              ? 'danger'
                              : item.status === 'Indexed' || item.status === 'UploadedAwaitingApproval'
                                ? 'success'
                                : 'outline'
                          }
                        >
                          {item.status}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 text-danger">{item.errorMessage || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
};
