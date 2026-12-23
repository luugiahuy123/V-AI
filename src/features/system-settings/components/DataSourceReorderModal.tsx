import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react';
import { Badge, Button, Modal, Select, Skeleton } from '@/components/ui';
import { EmptyState, ErrorState } from '@/components/common';
import {
  aiSystemsDataSourcesService,
  getSystemsDataSourcesErrorMessage,
  type BusinessSystemDto,
  type DataSourceDto,
} from '@/services/aiSystemsDataSourcesService';
import { toast } from '@/stores/toastStore';
import { cn } from '@/utils/cn';
import { DataSourceTypeIcon } from './DataSourceBadges';

export interface DataSourceReorderModalProps {
  open: boolean;
  systems: BusinessSystemDto[];
  initialSystemPublicId?: string;
  onClose: () => void;
}

export const DataSourceReorderModal: React.FC<DataSourceReorderModalProps> = ({
  open,
  systems,
  initialSystemPublicId,
  onClose,
}) => {
  const queryClient = useQueryClient();
  const [selectedSystemId, setSelectedSystemId] = useState(initialSystemPublicId ?? '');
  const [items, setItems] = useState<DataSourceDto[]>([]);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!open) return;
    setSelectedSystemId(initialSystemPublicId || systems[0]?.publicId || '');
  }, [open, initialSystemPublicId, systems]);

  const listQuery = useQuery({
    queryKey: ['ai-data-sources-reorder', selectedSystemId],
    queryFn: ({ signal }) =>
      aiSystemsDataSourcesService.getAllActiveDataSourcesBySystem(selectedSystemId, signal),
    enabled: open && Boolean(selectedSystemId),
    staleTime: 0,
  });

  useEffect(() => {
    if (!open || !listQuery.data) {
      setItems([]);
      return;
    }
    setItems([...listQuery.data].sort((a, b) => a.displayOrder - b.displayOrder));
  }, [open, listQuery.data]);

  const moveItem = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= items.length || fromIndex === toIndex) return;
    setItems((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!selectedSystemId) throw new Error('Vui lòng chọn hệ thống.');
      const payload = items.map((item, idx) => ({
        publicId: item.publicId,
        displayOrder: idx + 1,
      }));
      await aiSystemsDataSourcesService.reorderDataSources(selectedSystemId, payload);
    },
    onSuccess: () => {
      toast.success('Đã cập nhật thứ tự nguồn dữ liệu trong hệ thống.');
      void queryClient.invalidateQueries({ queryKey: ['ai-data-sources'] });
      void queryClient.invalidateQueries({ queryKey: ['ai-data-sources-reorder'] });
      onClose();
    },
    onError: (err) => {
      toast.error(getSystemsDataSourcesErrorMessage(err, 'Không thể lưu thứ tự nguồn dữ liệu.'));
    },
  });

  const systemOptions = systems.map((s) => ({
    value: s.publicId,
    label: `${s.name} (${s.code})`,
  }));

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!saveMutation.isPending) onClose();
      }}
      title="Sắp xếp thứ tự nguồn dữ liệu"
      description="Sắp xếp trong phạm vi một hệ thống nghiệp vụ. Chỉ gửi đầy đủ các nguồn chưa bị xóa khi bạn nhấn lưu."
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saveMutation.isPending}>
            Hủy
          </Button>
          <Button
            variant="primary"
            isLoading={saveMutation.isPending}
            disabled={
              !selectedSystemId || listQuery.isLoading || listQuery.isError || items.length === 0
            }
            onClick={() => saveMutation.mutate()}
          >
            Lưu thứ tự
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Select
          label="Hệ thống nghiệp vụ"
          options={systemOptions}
          value={selectedSystemId}
          placeholder="Chọn hệ thống cần sắp xếp..."
          onChange={(val) => setSelectedSystemId(val)}
        />

        {!selectedSystemId ? (
          <EmptyState
            title="Chưa chọn hệ thống"
            description="Chọn một hệ thống nghiệp vụ để tải danh sách nguồn dữ liệu cần sắp xếp."
          />
        ) : listQuery.isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full rounded-lg" />
            ))}
          </div>
        ) : listQuery.isError ? (
          <ErrorState
            title="Không thể tải nguồn dữ liệu"
            message={getSystemsDataSourcesErrorMessage(listQuery.error)}
            onRetry={() => void listQuery.refetch()}
          />
        ) : items.length === 0 ? (
          <EmptyState
            title="Hệ thống chưa có nguồn dữ liệu hoạt động"
            description="Hãy thêm nguồn dữ liệu cho hệ thống này trước khi sắp xếp."
          />
        ) : (
          <div className="max-h-[55vh] space-y-2 overflow-y-auto pr-1">
            {items.map((item, idx) => (
              <div
                key={item.publicId}
                draggable
                onDragStart={() => setDragIndex(idx)}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverIndex(idx);
                }}
                onDragLeave={() => setDragOverIndex(null)}
                onDrop={() => {
                  if (dragIndex !== null && dragIndex !== idx) moveItem(dragIndex, idx);
                  setDragIndex(null);
                  setDragOverIndex(null);
                }}
                onDragEnd={() => {
                  setDragIndex(null);
                  setDragOverIndex(null);
                }}
                className={cn(
                  'flex items-center justify-between gap-3 rounded-lg border bg-surface px-3 py-2 transition-colors',
                  dragOverIndex === idx
                    ? 'border-primary bg-primary-light/40'
                    : 'border-border hover:border-primary/30',
                )}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-content-secondary" />
                  <span className="w-6 text-center text-xs font-semibold text-content-secondary tabular-nums">
                    {idx + 1}
                  </span>
                  <DataSourceTypeIcon type={item.sourceType} className="h-4 w-4 shrink-0" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-medium text-content-primary whitespace-normal break-words">
                        {item.name}
                      </span>
                      <Badge variant="default" className="font-mono text-[11px]">
                        {item.code}
                      </Badge>
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={idx === 0}
                    onClick={() => moveItem(idx, idx - 1)}
                    aria-label="Di chuyển lên"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={idx === items.length - 1}
                    onClick={() => moveItem(idx, idx + 1)}
                    aria-label="Di chuyển xuống"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
};
