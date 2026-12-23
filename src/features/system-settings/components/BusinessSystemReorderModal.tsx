import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react';
import { Badge, Button, Modal, Skeleton } from '@/components/ui';
import { EmptyState, ErrorState } from '@/components/common';
import {
  aiSystemsDataSourcesService,
  getSystemsDataSourcesErrorMessage,
  type BusinessSystemDto,
} from '@/services/aiSystemsDataSourcesService';
import { toast } from '@/stores/toastStore';
import { cn } from '@/utils/cn';
import { AgentIcon } from './AgentIconPicker';

export interface BusinessSystemReorderModalProps {
  open: boolean;
  onClose: () => void;
}

export const BusinessSystemReorderModal: React.FC<BusinessSystemReorderModalProps> = ({
  open,
  onClose,
}) => {
  const queryClient = useQueryClient();
  const [items, setItems] = useState<BusinessSystemDto[]>([]);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const listQuery = useQuery({
    queryKey: ['ai-systems-all'],
    queryFn: ({ signal }) => aiSystemsDataSourcesService.getAllActiveSystems(signal),
    enabled: open,
    staleTime: 0,
  });

  useEffect(() => {
    if (!open || !listQuery.data) return;
    const sorted = [...listQuery.data].sort((a, b) => a.displayOrder - b.displayOrder);
    setItems(sorted);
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
      const payload = items.map((item, idx) => ({
        publicId: item.publicId,
        displayOrder: idx + 1,
      }));
      await aiSystemsDataSourcesService.reorderSystems(payload);
    },
    onSuccess: () => {
      toast.success('Đã cập nhật thứ tự hiển thị hệ thống nghiệp vụ.');
      void queryClient.invalidateQueries({ queryKey: ['ai-systems'] });
      void queryClient.invalidateQueries({ queryKey: ['ai-systems-all'] });
      onClose();
    },
    onError: (err) => {
      toast.error(
        getSystemsDataSourcesErrorMessage(err, 'Không thể lưu thứ tự hệ thống nghiệp vụ.'),
      );
    },
  });

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!saveMutation.isPending) onClose();
      }}
      title="Sắp xếp thứ tự hệ thống nghiệp vụ"
      description="Kéo thả hoặc dùng nút mũi tên để sắp xếp. Thao tác chỉ áp dụng cho toàn bộ hệ thống chưa bị xóa và chỉ lưu khi nhấn xác nhận."
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saveMutation.isPending}>
            Hủy
          </Button>
          <Button
            variant="primary"
            isLoading={saveMutation.isPending}
            disabled={listQuery.isLoading || listQuery.isError || items.length === 0}
            onClick={() => saveMutation.mutate()}
          >
            Lưu thứ tự
          </Button>
        </>
      }
    >
      {listQuery.isLoading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-lg" />
          ))}
        </div>
      ) : listQuery.isError ? (
        <ErrorState
          title="Không thể tải danh sách hệ thống"
          message={getSystemsDataSourcesErrorMessage(listQuery.error)}
          onRetry={() => void listQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="Chưa có hệ thống nào để sắp xếp"
          description="Hãy thêm hệ thống nghiệp vụ trước khi thực hiện sắp xếp thứ tự."
        />
      ) : (
        <div className="max-h-[60vh] space-y-2 overflow-y-auto pr-1">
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
                if (dragIndex !== null && dragIndex !== idx) {
                  moveItem(dragIndex, idx);
                }
                setDragIndex(null);
                setDragOverIndex(null);
              }}
              onDragEnd={() => {
                setDragIndex(null);
                setDragOverIndex(null);
              }}
              className={cn(
                'flex items-center justify-between gap-3 rounded-lg border bg-surface px-3 py-2.5 transition-colors',
                dragOverIndex === idx
                  ? 'border-primary bg-primary-light/40'
                  : 'border-border hover:border-primary/30',
              )}
            >
              <div className="flex min-w-0 items-center gap-3">
                <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-content-secondary" />
                <span className="w-6 text-center text-xs font-semibold text-content-secondary tabular-nums">
                  {idx + 1}
                </span>
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary-light text-primary">
                  <AgentIcon name={item.icon} className="h-4 w-4" />
                </div>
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
    </Modal>
  );
};
