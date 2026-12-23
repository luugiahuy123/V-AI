import React, { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { CheckCircle2, Eye, RefreshCw, ShieldAlert, ShieldCheck, ShieldOff, Sparkles } from 'lucide-react';
import { Badge, Button, Input, Modal, Select } from '@/components/ui';
import {
  bulkProcessingService,
  type BulkDocumentScope,
} from '@/services/bulkProcessingService';
import { toast } from '@/stores/toastStore';
import { formatCurrencyVnd } from '@/utils/format';

interface BulkImagesModalProps {
  open: boolean;
  scope: BulkDocumentScope;
  onClose: () => void;
  onStartedVisionBatch: (batchId: string) => void;
}

export const BulkImagesModal: React.FC<BulkImagesModalProps> = ({
  open,
  scope,
  onClose,
  onStartedVisionBatch,
}) => {
  const [moduleFilter, setModuleFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [approvalFilter, setApprovalFilter] = useState('all');
  const [visionFilter, setVisionFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectAllMatchingFilter, setSelectAllMatchingFilter] = useState(false);

  const currentFilterPayload = {
    scope,
    moduleName: moduleFilter.trim() || undefined,
    category: categoryFilter !== 'all' ? categoryFilter : undefined,
    cloudApprovalStatus: approvalFilter !== 'all' ? approvalFilter : undefined,
    analysisStatus: visionFilter !== 'all' ? visionFilter : undefined,
  };

  const query = useQuery({
    queryKey: ['bulk-images', scope, moduleFilter, categoryFilter, approvalFilter, visionFilter, open],
    queryFn: () =>
      bulkProcessingService.queryImages({
        ...currentFilterPayload,
        page: 1,
        pageSize: 100,
      }),
    enabled: open,
  });

  const actionMutation = useMutation({
    mutationFn: (action: 'Approve' | 'Revoke' | 'Skip' | 'MarkSensitive' | 'UnmarkSensitive') =>
      bulkProcessingService.executeImageApproval(
        selectAllMatchingFilter
          ? { filterScope: currentFilterPayload, action }
          : { imageAssetIds: Array.from(selectedIds), action },
      ),
    onSuccess: (res) => {
      toast.success(
        'Đã cập nhật hình ảnh hàng loạt',
        `Thành công: ${res.succeededCount} • Bỏ qua: ${res.skippedCount} • Lỗi: ${res.failedCount}`,
      );
      setSelectedIds(new Set());
      setSelectAllMatchingFilter(false);
      query.refetch();
    },
    onError: (err: unknown) => {
      toast.error('Cập nhật hình ảnh thất bại', err instanceof Error ? err.message : undefined);
    },
  });

  const runVisionMutation = useMutation({
    mutationFn: (retryFailedOnly: boolean) =>
      bulkProcessingService.startBulkVision({
        scope,
        imageAssetIds: !selectAllMatchingFilter && selectedIds.size > 0 ? Array.from(selectedIds) : undefined,
        retryFailedOnly,
        detailLevel: 'high',
      }),
    onSuccess: (detail) => {
      toast.success('Đã khởi chạy Vision hàng loạt', 'Đang xử lý bất đồng bộ cho các hình ảnh đã phê duyệt.');
      onStartedVisionBatch(detail.batch.id);
    },
    onError: (err: unknown) => {
      toast.error('Không thể chạy Vision hàng loạt', err instanceof Error ? err.message : undefined);
    },
  });

  const items = query.data?.items ?? [];
  const totalMatchingImages = query.data?.total ?? items.length;
  const allSelected = items.length > 0 && (selectAllMatchingFilter || items.every((i) => selectedIds.has(i.id)));
  const effectiveImgCount = selectAllMatchingFilter ? totalMatchingImages : selectedIds.size;

  const toggleAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
      setSelectAllMatchingFilter(false);
    } else {
      setSelectedIds(new Set(items.map((i) => i.id)));
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Quản lý, Phê duyệt Hình ảnh & Chạy Vision hàng loạt"
      size="xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Đóng
          </Button>
          <Button
            variant="outline"
            leftIcon={<RefreshCw className="h-4 w-4" />}
            isLoading={runVisionMutation.isPending}
            disabled={items.length === 0}
            onClick={() => runVisionMutation.mutate(true)}
          >
            Retry Vision lỗi
          </Button>
          <Button
            leftIcon={<Sparkles className="h-4 w-4" />}
            isLoading={runVisionMutation.isPending}
            disabled={items.length === 0}
            onClick={() => runVisionMutation.mutate(false)}
          >
            Chạy Vision cho ảnh đã duyệt ({effectiveImgCount > 0 ? `${effectiveImgCount} đã chọn` : 'trong phạm vi'})
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-xs">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
          <Input
            label="Lọc theo Phân hệ"
            placeholder="vd: Nghỉ phép, Tăng ca..."
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
          />
          <Select
            label="Loại hình ảnh"
            value={categoryFilter}
            onChange={setCategoryFilter}
            options={[
              { value: 'all', label: 'Tất cả loại ảnh' },
              { value: 'ApplicationScreenshot', label: 'Ảnh chụp màn hình' },
              { value: 'Diagram', label: 'Sơ đồ / Biểu đồ' },
              { value: 'MediumUiElement', label: 'Thành phần UI' },
              { value: 'InlineButtonIcon', label: 'Icon nút bấm' },
              { value: 'Decorative', label: 'Ảnh trang trí' },
            ]}
          />
          <Select
            label="Phê duyệt Cloud"
            value={approvalFilter}
            onChange={setApprovalFilter}
            options={[
              { value: 'all', label: 'Tất cả trạng thái duyệt' },
              { value: 'NotApproved', label: 'Chưa duyệt' },
              { value: 'Approved', label: 'Đã duyệt' },
              { value: 'Rejected', label: 'Từ chối / Thu hồi' },
            ]}
          />
          <Select
            label="Trạng thái Vision"
            value={visionFilter}
            onChange={setVisionFilter}
            options={[
              { value: 'all', label: 'Tất cả Vision' },
              { value: 'AwaitingApproval', label: 'Chờ duyệt' },
              { value: 'Pending', label: 'Chờ chạy Vision' },
              { value: 'Analyzed', label: 'Đã phân tích' },
              { value: 'Skipped', label: 'Đã bỏ qua' },
              { value: 'NeedsReview', label: 'Nhạy cảm / Cần soát' },
            ]}
          />
        </div>

        {effectiveImgCount > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-primary">
                {selectAllMatchingFilter
                  ? `Đang chọn toàn bộ ${totalMatchingImages} hình ảnh khớp bộ lọc`
                  : `Đã chọn ${selectedIds.size} hình ảnh`}
              </span>
              {!selectAllMatchingFilter && totalMatchingImages > selectedIds.size && (
                <button
                  type="button"
                  onClick={() => setSelectAllMatchingFilter(true)}
                  className="font-semibold text-primary underline"
                >
                  Chọn toàn bộ {totalMatchingImages} ảnh khớp bộ lọc
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                size="sm"
                leftIcon={<ShieldCheck className="h-3.5 w-3.5" />}
                isLoading={actionMutation.isPending}
                onClick={() => actionMutation.mutate('Approve')}
              >
                Phê duyệt
              </Button>
              <Button
                size="sm"
                variant="outline"
                leftIcon={<ShieldOff className="h-3.5 w-3.5" />}
                isLoading={actionMutation.isPending}
                onClick={() => actionMutation.mutate('Revoke')}
              >
                Thu hồi
              </Button>
              <Button
                size="sm"
                variant="outline"
                isLoading={actionMutation.isPending}
                onClick={() => actionMutation.mutate('Skip')}
              >
                Bỏ qua
              </Button>
              <Button
                size="sm"
                variant="danger"
                leftIcon={<ShieldAlert className="h-3.5 w-3.5" />}
                isLoading={actionMutation.isPending}
                onClick={() => actionMutation.mutate('MarkSensitive')}
              >
                Đánh dấu nhạy cảm
              </Button>
            </div>
          </div>
        )}

        <div className="max-h-72 overflow-y-auto rounded-lg border border-border">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-surface-muted text-content-secondary">
              <tr>
                <th className="w-10 px-3 py-2 text-center">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleAll}
                    className="h-3.5 w-3.5 accent-primary"
                  />
                </th>
                <th className="px-3 py-2">Hình ảnh / Tài liệu</th>
                <th className="px-3 py-2">Loại</th>
                <th className="px-3 py-2">Cloud / Vision</th>
                <th className="px-3 py-2">Ước tính</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {query.isLoading ? (
                <tr>
                  <td colSpan={5} className="px-3 py-8 text-center text-content-secondary">
                    Đang tải danh sách hình ảnh...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-8 text-center text-content-secondary">
                    <Eye className="mx-auto mb-1 h-5 w-5 opacity-50" />
                    Không có hình ảnh nào khớp điều kiện trong phạm vi tài liệu đã chọn.
                  </td>
                </tr>
              ) : (
                items.map((img) => (
                  <tr key={img.id}>
                    <td className="px-3 py-2 text-center">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(img.id)}
                        onChange={() =>
                          setSelectedIds((prev) => {
                            const next = new Set(prev);
                            if (next.has(img.id)) next.delete(img.id);
                            else next.add(img.id);
                            return next;
                          })
                        }
                        className="h-3.5 w-3.5 accent-primary"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <div className="font-medium text-content-primary">{img.originalFileName}</div>
                      <div className="text-[11px] text-content-secondary">
                        {img.documentTitle} {img.moduleName ? `• ${img.moduleName}` : ''}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <Badge variant="outline">{img.category}</Badge>
                      {img.isMarkedSensitive && (
                        <Badge variant="danger" className="ml-1">
                          Nhạy cảm
                        </Badge>
                      )}
                    </td>
                    <td className="px-3 py-2 space-x-1">
                      <Badge variant={img.cloudApprovalStatus === 'Approved' ? 'success' : 'warning'}>
                        {img.cloudApprovalStatus}
                      </Badge>
                      <Badge variant={img.analysisStatus === 'Analyzed' ? 'success' : 'outline'}>
                        {img.analysisStatus === 'Analyzed' && (
                          <CheckCircle2 className="mr-1 inline h-3 w-3" />
                        )}
                        {img.analysisStatus}
                      </Badge>
                    </td>
                    <td className="px-3 py-2 text-content-secondary">
                      {formatCurrencyVnd(img.estimatedVisionCostVnd)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </Modal>
  );
};
