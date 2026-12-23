import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bot } from 'lucide-react';
import { Badge, Button, Modal, Skeleton } from '@/components/ui';
import { EmptyState, ErrorState } from '@/components/common';
import {
  aiSystemsDataSourcesService,
  getSystemsDataSourcesErrorMessage,
  type DataSourceDto,
} from '@/services/aiSystemsDataSourcesService';
import { formatDateTime } from '@/utils/format';
import { AgentIcon } from './AgentIconPicker';

export interface DataSourceAgentsModalProps {
  open: boolean;
  dataSource: DataSourceDto | null;
  onClose: () => void;
}

export const DataSourceAgentsModal: React.FC<DataSourceAgentsModalProps> = ({
  open,
  dataSource,
  onClose,
}) => {
  const id = dataSource?.publicId ?? '';
  const query = useQuery({
    queryKey: ['ai-data-source-agents', id],
    queryFn: ({ signal }) => aiSystemsDataSourcesService.getDataSourceAgents(id, signal),
    enabled: open && Boolean(id),
    staleTime: 0,
  });

  if (!dataSource) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Trợ lý đang sử dụng – ${dataSource.name}`}
      description={`Mã nguồn: ${dataSource.code} • Hệ thống: ${dataSource.systemName}`}
      size="lg"
      footer={
        <Button variant="outline" onClick={onClose}>
          Đóng
        </Button>
      }
    >
      {query.isLoading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-lg" />
          ))}
        </div>
      ) : query.isError ? (
        <ErrorState
          title="Không thể tải danh sách trợ lý"
          message={getSystemsDataSourcesErrorMessage(query.error)}
          onRetry={() => void query.refetch()}
        />
      ) : !query.data || query.data.length === 0 ? (
        <EmptyState
          icon={<Bot className="h-6 w-6 text-primary" />}
          title="Chưa có trợ lý nào được gán nguồn này"
          description="Bạn có thể gán nguồn dữ liệu trong trang Quản lý trợ lý AI → nút Nguồn dữ liệu."
        />
      ) : (
        <div className="max-h-[60vh] space-y-2 overflow-y-auto pr-1">
          {query.data.map((agent) => (
            <div
              key={agent.agentPublicId}
              className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary-light text-primary">
                  <AgentIcon name={agent.icon} className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-semibold text-content-primary whitespace-normal break-words">
                      {agent.name}
                    </span>
                    <Badge variant="default" className="font-mono text-[11px]">
                      {agent.code}
                    </Badge>
                  </div>
                  {agent.assignedAt && (
                    <div className="text-[11px] text-content-secondary tabular-nums">
                      Gán lúc: {formatDateTime(agent.assignedAt)}
                      {agent.assignedByEmployeeCode ? ` • ${agent.assignedByEmployeeCode}` : ''}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {agent.isDeleted ? (
                  <Badge variant="danger">Trợ lý đã xóa</Badge>
                ) : agent.isEnabled ? (
                  <Badge variant="success">Trợ lý đang bật</Badge>
                ) : (
                  <Badge variant="warning">Trợ lý đang tắt</Badge>
                )}
                {agent.isEffectivelyAvailable ? (
                  <Badge variant="primary">Có hiệu lực</Badge>
                ) : (
                  <Badge variant="outline">Tạm ngừng hiệu lực</Badge>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
};
