import React, { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, GripVertical, Info } from 'lucide-react';
import { Badge, Button, Modal, Skeleton } from '@/components/ui';
import { ErrorState } from '@/components/common';
import {
  aiAgentsService,
  getAiAgentErrorMessage,
  type AiAgentDto,
} from '@/services/aiAgentsService';
import { toast } from '@/stores/toastStore';
import { cn } from '@/utils/cn';
import { AgentIcon } from './AgentIconPicker';

export interface AgentReorderModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const AgentReorderModal: React.FC<AgentReorderModalProps> = ({
  open,
  onClose,
  onSuccess,
}) => {
  const [orderedItems, setOrderedItems] = useState<AiAgentDto[]>([]);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [hasChanged, setHasChanged] = useState(false);

  const listQuery = useQuery({
    queryKey: ['ai-agents-reorder-list'],
    queryFn: () => aiAgentsService.getAllActiveAgentsForReorder(),
    enabled: open,
    staleTime: 0,
  });

  useEffect(() => {
    if (open && listQuery.data) {
      setOrderedItems(listQuery.data);
      setHasChanged(false);
    }
  }, [open, listQuery.data]);

  const reorderMutation = useMutation({
    mutationFn: () =>
      aiAgentsService.reorderAgents(
        orderedItems.map((item, idx) => ({
          publicId: item.publicId,
          displayOrder: idx + 1,
        })),
      ),
    onSuccess: () => {
      toast.success('Đã cập nhật thứ tự hiển thị trợ lý AI.');
      onSuccess();
      onClose();
    },
    onError: (err) => {
      toast.error(getAiAgentErrorMessage(err, 'Không thể lưu thứ tự trợ lý. Vui lòng thử lại.'));
    },
  });

  const moveItem = (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex || toIndex < 0 || toIndex >= orderedItems.length) return;
    setOrderedItems((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
    setHasChanged(true);
  };

  const handleDragStart = (index: number) => {
    setDragIndex(index);
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (dragIndex === null || dragIndex === index) return;
    setDragOverIndex(index);
  };

  const handleDrop = (e: React.DragEvent, dropIndex: number) => {
    e.preventDefault();
    if (dragIndex !== null && dragIndex !== dropIndex) {
      moveItem(dragIndex, dropIndex);
    }
    setDragIndex(null);
    setDragOverIndex(null);
  };

  const handleDragEnd = () => {
    setDragIndex(null);
    setDragOverIndex(null);
  };

  const handleClose = () => {
    if (reorderMutation.isPending) return;
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      size="lg"
      title="Sắp xếp thứ tự hiển thị"
      description="Kéo thả hoặc dùng nút mũi tên để sắp xếp toàn bộ trợ lý chưa xóa trong hệ thống."
      footer={
        <>
          <Button variant="outline" disabled={reorderMutation.isPending} onClick={handleClose}>
            Hủy
          </Button>
          <Button
            variant="primary"
            isLoading={reorderMutation.isPending}
            disabled={listQuery.isLoading || orderedItems.length <= 1 || !hasChanged}
            onClick={() => reorderMutation.mutate()}
          >
            Lưu thứ tự
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="flex items-start gap-2 rounded-lg border border-border bg-background/60 px-3 py-2 text-xs text-content-secondary">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
          <span>
            Danh sách dưới đây bao gồm toàn bộ trợ lý đang hoạt động (không bị ảnh hưởng bởi bộ lọc
            hoặc phân trang hiện tại). Thay đổi chỉ được áp dụng sau khi nhấn <strong>Lưu thứ tự</strong>.
          </span>
        </div>

        {listQuery.isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, idx) => (
              <Skeleton key={idx} className="h-14 w-full rounded-xl" />
            ))}
          </div>
        ) : listQuery.isError ? (
          <ErrorState
            title="Không thể tải danh sách trợ lý"
            message={getAiAgentErrorMessage(listQuery.error)}
            onRetry={() => void listQuery.refetch()}
          />
        ) : orderedItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border py-8 text-center text-sm text-content-secondary">
            Chưa có trợ lý nào để sắp xếp.
          </div>
        ) : (
          <div className="max-h-[55vh] space-y-2 overflow-y-auto pr-1">
            {orderedItems.map((item, idx) => (
              <div
                key={item.publicId}
                draggable={!reorderMutation.isPending}
                onDragStart={() => handleDragStart(idx)}
                onDragOver={(e) => handleDragOver(e, idx)}
                onDrop={(e) => handleDrop(e, idx)}
                onDragEnd={handleDragEnd}
                className={cn(
                  'flex items-center gap-3 rounded-xl border bg-surface px-3 py-2.5 transition-all duration-150',
                  dragIndex === idx && 'opacity-50',
                  dragOverIndex === idx
                    ? 'border-primary bg-primary-light/50 ring-1 ring-primary/30'
                    : 'border-border hover:border-primary/40',
                )}
              >
                <div
                  className="cursor-grab text-content-secondary active:cursor-grabbing"
                  aria-hidden="true"
                >
                  <GripVertical className="h-4 w-4" />
                </div>

                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-background text-xs font-bold tabular-nums text-content-primary">
                  {idx + 1}
                </span>

                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary-light text-primary">
                  <AgentIcon name={item.icon} className="h-4 w-4" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-medium text-content-primary whitespace-normal break-words">
                      {item.name}
                    </span>
                    <Badge variant="default" className="font-mono text-[11px]">
                      {item.code}
                    </Badge>
                    {item.isEnabled ? (
                      <Badge variant="success" className="text-[11px]">
                        Đang bật
                      </Badge>
                    ) : (
                      <Badge variant="default" className="text-[11px]">
                        Đang tắt
                      </Badge>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    disabled={idx === 0 || reorderMutation.isPending}
                    onClick={() => moveItem(idx, idx - 1)}
                    aria-label={`Đưa ${item.name} lên trên`}
                  >
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    disabled={idx === orderedItems.length - 1 || reorderMutation.isPending}
                    onClick={() => moveItem(idx, idx + 1)}
                    aria-label={`Đưa ${item.name} xuống dưới`}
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
