import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Ban, CheckCircle2, Clock, Cpu, Pencil, RotateCcw, User } from 'lucide-react';
import { Badge, Button, Drawer, Skeleton } from '@/components/ui';
import { ErrorState } from '@/components/common';
import {
  aiAgentsService,
  type AiAgentDto,
  type SelectableAiModelListResponseDto,
} from '@/services/aiAgentsService';
import { useUpdatedByDisplay } from '@/features/system-settings/hooks/useUpdatedByDisplay';
import { formatDateTime } from '@/utils/format';
import { AgentIcon } from './AgentIconPicker';

export interface AgentDetailDrawerProps {
  open: boolean;
  agent: AiAgentDto | null;
  selectableModels?: SelectableAiModelListResponseDto;
  restoring?: boolean;
  onClose: () => void;
  onEdit: (agent: AiAgentDto) => void;
  onRestore: (agent: AiAgentDto) => void;
}

export const AgentDetailDrawer: React.FC<AgentDetailDrawerProps> = ({
  open,
  agent,
  selectableModels,
  restoring = false,
  onClose,
  onEdit,
  onRestore,
}) => {
  const detailQuery = useQuery({
    queryKey: ['ai-agent-detail', agent?.publicId],
    queryFn: () => aiAgentsService.getAgentById(agent!.publicId),
    enabled: open && Boolean(agent?.publicId),
    staleTime: 10_000,
  });

  const data = detailQuery.data ?? agent;

  const updatedBy = useUpdatedByDisplay({
    employeeCode: open ? data?.updatedByEmployeeCode : null,
    employeeName: open ? data?.updatedByEmployeeName : null,
  });

  const createdBy = useUpdatedByDisplay({
    employeeCode: open ? data?.createdByEmployeeCode : null,
    employeeName: open ? data?.createdByEmployeeName : null,
  });

  const deletedBy = useUpdatedByDisplay({
    employeeCode: open && data?.isDeleted ? data.deletedByEmployeeCode : null,
  });

  const modelLabel = React.useMemo(() => {
    if (!data) return '—';
    if (data.useDefaultModel) {
      if (selectableModels?.defaultModelDisplayName) {
        const providerPart = selectableModels.defaultProviderName
          ? ` — ${selectableModels.defaultProviderName}`
          : '';
        return `Mô hình mặc định (${selectableModels.defaultModelDisplayName}${providerPart})`;
      }
      return 'Mô hình mặc định của hệ thống';
    }
    if (data.modelDisplayName) {
      const providerPart = data.providerName ? ` — ${data.providerName}` : '';
      return `${data.modelDisplayName}${providerPart}`;
    }
    if (data.modelCode) return data.modelCode;
    return 'Chưa chọn mô hình riêng';
  }, [data, selectableModels]);

  const footer = data ? (
    <>
      <Button variant="outline" onClick={onClose}>
        Đóng
      </Button>
      {data.isDeleted ? (
        <Button
          variant="primary"
          isLoading={restoring}
          onClick={() => onRestore(data)}
          leftIcon={<RotateCcw className="h-4 w-4" />}
        >
          Khôi phục trợ lý
        </Button>
      ) : (
        <Button
          variant="primary"
          onClick={() => onEdit(data)}
          leftIcon={<Pencil className="h-4 w-4" />}
        >
          Chỉnh sửa
        </Button>
      )}
    </>
  ) : undefined;

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Chi tiết trợ lý AI"
      description="Xem thông tin cấu hình, chỉ dẫn riêng và phạm vi nghiệp vụ của trợ lý."
      widthClassName="max-w-2xl"
      footer={footer}
    >
      {!data && detailQuery.isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-36 w-full rounded-xl" />
        </div>
      ) : detailQuery.isError && !data ? (
        <ErrorState
          title="Không thể tải thông tin trợ lý"
          message="Vui lòng thử lại sau."
          onRetry={() => void detailQuery.refetch()}
        />
      ) : data ? (
        <div className="space-y-5">
          {/* Header summary */}
          <div className="flex flex-wrap items-start gap-3.5 rounded-xl border border-border bg-background/60 p-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary-light text-primary">
              <AgentIcon name={data.icon} className="h-6 w-6" />
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-base font-semibold text-content-primary whitespace-normal break-words">
                  {data.name}
                </h4>
                <Badge variant="default" className="font-mono text-xs">
                  {data.code}
                </Badge>
                {data.isDeleted ? (
                  <Badge variant="danger">Đã xóa</Badge>
                ) : data.isEnabled ? (
                  <Badge variant="success">Đang bật</Badge>
                ) : (
                  <Badge variant="default">Đang tắt</Badge>
                )}
              </div>
              <p className="text-sm text-content-secondary whitespace-normal break-words">
                {data.description?.trim() || 'Chưa có mô tả cho trợ lý này.'}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-content-secondary">
                <span className="inline-flex items-center gap-1.5">
                  <Cpu className="h-3.5 w-3.5 text-primary" />
                  <span className="font-medium text-content-primary">{modelLabel}</span>
                </span>
                <span>
                  Thứ tự hiển thị:{' '}
                  <span className="font-semibold tabular-nums text-content-primary">
                    {data.displayOrder}
                  </span>
                </span>
              </div>
            </div>
          </div>

          {/* Model availability warning */}
          {(!data.isSelectedModelAvailable || data.modelAvailabilityWarning) && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-300/70 bg-amber-50 p-3.5 text-sm text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/35 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div className="space-y-0.5">
                <div className="font-medium">Cảnh báo mô hình AI</div>
                <p className="text-xs leading-relaxed">
                  {data.modelAvailabilityWarning ||
                    'Mô hình AI hiện đang chọn không khả dụng. Vui lòng cập nhật lại mô hình hợp lệ.'}
                </p>
              </div>
            </div>
          )}

          {/* Instructions */}
          <section className="space-y-2">
            <div>
              <h5 className="text-sm font-semibold text-content-primary">
                Chỉ dẫn riêng của trợ lý
              </h5>
              <p className="text-xs text-content-secondary">
                Tách biệt với Chỉ dẫn hệ thống chung của V-AI.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface p-3.5 text-sm leading-relaxed text-content-primary whitespace-pre-wrap break-words">
              {data.instructions?.trim() || (
                <span className="italic text-content-secondary">Chưa thiết lập chỉ dẫn riêng.</span>
              )}
            </div>
          </section>

          {/* Scope */}
          <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-2 rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-3.5 dark:border-emerald-800/60 dark:bg-emerald-950/20">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Nội dung được phép hỗ trợ
              </div>
              <p className="text-xs leading-relaxed text-content-primary whitespace-pre-wrap break-words">
                {data.supportedScope?.trim() || (
                  <span className="italic text-content-secondary">Chưa mô tả.</span>
                )}
              </p>
            </div>

            <div className="space-y-2 rounded-xl border border-amber-200/80 bg-amber-50/50 p-3.5 dark:border-amber-800/60 dark:bg-amber-950/20">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                <Ban className="h-4 w-4 shrink-0" />
                Nội dung không được hỗ trợ
              </div>
              <p className="text-xs leading-relaxed text-content-primary whitespace-pre-wrap break-words">
                {data.unsupportedScope?.trim() || (
                  <span className="italic text-content-secondary">Chưa mô tả.</span>
                )}
              </p>
            </div>
          </section>

          {/* Audit metadata */}
          <section className="rounded-xl border border-border bg-background/40 p-3.5">
            <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div className="flex items-start gap-2">
                <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-content-secondary" />
                <div>
                  <div className="text-content-secondary">Tạo lúc</div>
                  <div className="font-medium text-content-primary">
                    {formatDateTime(data.createdAt)}
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <User className="mt-0.5 h-3.5 w-3.5 shrink-0 text-content-secondary" />
                <div>
                  <div className="text-content-secondary">Người tạo</div>
                  <div className="font-medium text-content-primary whitespace-normal break-words">
                    {createdBy.displayText}
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-content-secondary" />
                <div>
                  <div className="text-content-secondary">Cập nhật gần nhất</div>
                  <div className="font-medium text-content-primary">
                    {formatDateTime(data.updatedAt)}
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <User className="mt-0.5 h-3.5 w-3.5 shrink-0 text-content-secondary" />
                <div>
                  <div className="text-content-secondary">Người cập nhật</div>
                  <div className="font-medium text-content-primary whitespace-normal break-words">
                    {updatedBy.displayText}
                  </div>
                </div>
              </div>
              {data.isDeleted && data.deletedAt && (
                <>
                  <div className="flex items-start gap-2">
                    <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-danger" />
                    <div>
                      <div className="text-content-secondary">Đã xóa lúc</div>
                      <div className="font-medium text-danger">
                        {formatDateTime(data.deletedAt)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <User className="mt-0.5 h-3.5 w-3.5 shrink-0 text-danger" />
                    <div>
                      <div className="text-content-secondary">Người xóa</div>
                      <div className="font-medium text-danger whitespace-normal break-words">
                        {deletedBy.displayText}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </section>
        </div>
      ) : null}
    </Drawer>
  );
};
