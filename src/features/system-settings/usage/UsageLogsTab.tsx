import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, Copy, Eye, HelpCircle } from 'lucide-react';
import { EmptyState, ErrorState, Pagination } from '@/components/common';
import { Badge, Button, Card, Drawer, Select, Skeleton, Tooltip } from '@/components/ui';
import {
  getAiSettingsErrorMessage,
  getProtocolFriendlyLabel,
} from '@/services/aiSettingsService';
import {
  aiUsageService,
  type AiUsageFilterParams,
  type AiUsageLogItemDto,
} from '@/services/aiUsageService';
import { toast } from '@/stores/toastStore';
import { formatDateTime } from '@/utils/format';
import {
  formatNullableDurationMs,
  formatNullableInteger,
  getCacheDisplayInfo,
  getOperationTypeLabel,
  getOperationTypeMeta,
  getStatusMeta,
  getUsageSourceMeta,
  PAGE_SIZE_OPTIONS,
  TOKEN_HEADER_TOOLTIPS,
} from './usageFormatters';

export interface UsageLogsTabProps {
  filters: AiUsageFilterParams;
  refreshNonce: number;
  onDataUpdated: (timestamp: number) => void;
}

interface DetailFieldProps {
  label: string;
  value: string;
  copyable?: boolean;
}

const DetailField: React.FC<DetailFieldProps> = ({ label, value, copyable = false }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!value || value === '—') return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success(`Đã sao chép ${label}`);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Không thể sao chép vào bộ nhớ tạm.');
    }
  };

  return (
    <div className="rounded-lg border border-border bg-background/60 p-3">
      <div className="flex items-center justify-between gap-2">
        <dt className="text-[11px] font-medium text-content-secondary">{label}</dt>
        {copyable && value !== '—' && (
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-primary transition hover:bg-primary-light"
          >
            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            <span>{copied ? 'Đã chép' : 'Sao chép'}</span>
          </button>
        )}
      </div>
      <dd className="mt-1 text-xs font-semibold text-content-primary tabular-nums whitespace-normal break-all">
        {value}
      </dd>
    </div>
  );
};

export const UsageLogsTab: React.FC<UsageLogsTabProps> = ({
  filters,
  refreshNonce,
  onDataUpdated,
}) => {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [selectedLog, setSelectedLog] = useState<AiUsageLogItemDto | null>(null);

  useEffect(() => {
    setPage(1);
  }, [filters]);

  const logsQuery = useQuery({
    queryKey: ['ai-usage-logs', filters, page, pageSize, refreshNonce],
    queryFn: () => aiUsageService.getLogs({ ...filters, page, pageSize }),
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (logsQuery.dataUpdatedAt > 0) {
      onDataUpdated(logsQuery.dataUpdatedAt);
    }
  }, [logsQuery.dataUpdatedAt, onDataUpdated]);

  if (logsQuery.isLoading) {
    return <Skeleton className="h-80 w-full rounded-xl" />;
  }

  if (logsQuery.isError) {
    return (
      <ErrorState
        message={getAiSettingsErrorMessage(
          logsQuery.error,
          'Không thể tải nhật ký sử dụng AI.',
        )}
        onRetry={() => void logsQuery.refetch()}
      />
    );
  }

  const paged = logsQuery.data;
  const rows = paged?.items ?? [];

  return (
    <>
      <Card className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div>
            <h3 className="text-sm font-semibold text-content-primary">
              Nhật ký sử dụng AI
            </h3>
            <p className="text-xs text-content-secondary">
              Chỉ hiển thị thông số kỹ thuật an toàn, không lưu nội dung hội thoại hay khóa kết nối
            </p>
          </div>
          <div className="w-40">
            <Select
              aria-label="Số dòng mỗi trang"
              options={PAGE_SIZE_OPTIONS}
              value={String(pageSize)}
              onChange={(val) => {
                setPageSize(Number(val) || 20);
                setPage(1);
              }}
            />
          </div>
        </div>

        {rows.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="Chưa có nhật ký sử dụng"
              description="Không có bản ghi nào khớp với bộ lọc hiện tại."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1380px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-background/70 text-content-secondary">
                  <th className="px-3 py-3 text-center font-semibold whitespace-nowrap">Thời gian</th>
                  <th className="px-3 py-3 text-center font-semibold whitespace-nowrap">Mã nhân viên</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">Họ và tên</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">Nhà cung cấp</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">Mô hình</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">Loại tác vụ</th>
                  <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">
                    <span className="inline-flex items-center justify-end gap-1">
                      <span>Đầu vào</span>
                      <Tooltip content={TOKEN_HEADER_TOOLTIPS.input} position="top">
                        <button
                          type="button"
                          aria-label="Giải thích cột Đầu vào"
                          className="inline-flex text-content-secondary/70 hover:text-primary"
                        >
                          <HelpCircle className="h-3.5 w-3.5" />
                        </button>
                      </Tooltip>
                    </span>
                  </th>
                  <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">
                    <span className="inline-flex items-center justify-end gap-1">
                      <span>Đầu ra</span>
                      <Tooltip content={TOKEN_HEADER_TOOLTIPS.output} position="top">
                        <button
                          type="button"
                          aria-label="Giải thích cột Đầu ra"
                          className="inline-flex text-content-secondary/70 hover:text-primary"
                        >
                          <HelpCircle className="h-3.5 w-3.5" />
                        </button>
                      </Tooltip>
                    </span>
                  </th>
                  <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">
                    <span className="inline-flex items-center justify-end gap-1">
                      <span>Cache</span>
                      <Tooltip content={TOKEN_HEADER_TOOLTIPS.cache} position="top">
                        <button
                          type="button"
                          aria-label="Giải thích cột Cache"
                          className="inline-flex text-content-secondary/70 hover:text-primary"
                        >
                          <HelpCircle className="h-3.5 w-3.5" />
                        </button>
                      </Tooltip>
                    </span>
                  </th>
                  <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">
                    <span className="inline-flex items-center justify-end gap-1">
                      <span>Tổng Token</span>
                      <Tooltip content={TOKEN_HEADER_TOOLTIPS.total} position="top">
                        <button
                          type="button"
                          aria-label="Giải thích cột Tổng Token"
                          className="inline-flex text-content-secondary/70 hover:text-primary"
                        >
                          <HelpCircle className="h-3.5 w-3.5" />
                        </button>
                      </Tooltip>
                    </span>
                  </th>
                  <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">Thời gian phản hồi</th>
                  <th className="px-3 py-3 text-center font-semibold whitespace-nowrap">Trạng thái</th>
                  <th className="px-3 py-3 text-center font-semibold whitespace-nowrap">Đầy đủ dữ liệu</th>
                  <th className="px-3 py-3 text-center font-semibold whitespace-nowrap">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((row, idx) => {
                  const statusMeta = getStatusMeta(row.status);
                  const usageMeta = getUsageSourceMeta(row.usageSource);
                  const opMeta = getOperationTypeMeta(row.operationType);
                  const cacheInfo = getCacheDisplayInfo(
                    row.cacheReadTokens,
                    row.cacheWriteTokens,
                  );
                  return (
                    <tr
                      key={row.publicId ?? row.requestId ?? `log-${idx}`}
                      className="transition-colors hover:bg-background/50"
                    >
                      <td className="px-3 py-3 text-center tabular-nums text-content-secondary whitespace-nowrap">
                        {row.startedAt ? formatDateTime(row.startedAt) : '—'}
                      </td>
                      <td className="px-3 py-3 text-center font-semibold text-content-primary whitespace-nowrap">
                        {row.employeeCode ?? '—'}
                      </td>
                      <td className="px-3 py-3 text-content-primary whitespace-nowrap">
                        {row.employeeFullName ?? '—'}
                      </td>
                      <td className="px-3 py-3 text-content-primary whitespace-normal break-words">
                        {row.providerName || row.providerCode || '—'}
                      </td>
                      <td className="px-3 py-3 text-content-primary whitespace-normal break-words">
                        {row.modelName || row.modelCode || row.externalModelId || '—'}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <Badge variant={opMeta.variant}>{opMeta.label}</Badge>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-content-primary">
                        {formatNullableInteger(row.inputTokens)}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-content-primary">
                        {formatNullableInteger(row.outputTokens)}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-content-primary">
                        <Tooltip content={cacheInfo.tooltip} position="top">
                          <span
                            className={`cursor-help border-b border-dotted border-content-secondary/50 ${
                              cacheInfo.isPartial ? 'text-warning' : ''
                            }`}
                          >
                            {cacheInfo.display}
                          </span>
                        </Tooltip>
                      </td>
                      <td className="px-3 py-3 text-right font-bold tabular-nums text-content-primary">
                        {formatNullableInteger(row.totalTokens)}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-content-primary whitespace-nowrap">
                        {formatNullableDurationMs(row.durationMs)}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                      </td>
                      <td className="px-3 py-3 text-center">
                        <Badge variant={usageMeta.variant}>{usageMeta.label}</Badge>
                      </td>
                      <td className="px-3 py-3 text-center">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedLog(row)}
                          leftIcon={<Eye className="h-3.5 w-3.5" />}
                        >
                          Xem
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {paged && paged.totalCount > 0 && (
          <Pagination
            page={paged.page}
            pageSize={paged.pageSize}
            total={paged.totalCount}
            onPageChange={setPage}
          />
        )}
      </Card>

      <Drawer
        open={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title="Chi tiết lượt gọi AI"
        description="Thông số kỹ thuật được phép hiển thị cho quản trị viên hệ thống"
        widthClassName="max-w-2xl"
        footer={
          <Button variant="outline" onClick={() => setSelectedLog(null)}>
            Đóng
          </Button>
        }
      >
        {selectedLog && (
          <div className="space-y-5">
            {/* 1. Thông tin nhân viên */}
            <section className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-content-secondary">
                1. Thông tin nhân viên
              </h4>
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <DetailField label="Mã nhân viên" value={selectedLog.employeeCode ?? '—'} />
                <DetailField label="Họ và tên" value={selectedLog.employeeFullName ?? '—'} />
              </dl>
            </section>

            {/* 2. Thông tin kết nối */}
            <section className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-content-secondary">
                2. Thông tin kết nối
              </h4>
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <DetailField
                  label="Nhà cung cấp"
                  value={selectedLog.providerName || selectedLog.providerCode || '—'}
                />
                <DetailField
                  label="Mô hình"
                  value={
                    selectedLog.modelName ||
                    selectedLog.modelCode ||
                    selectedLog.externalModelId ||
                    '—'
                  }
                />
                <DetailField
                  label="Loại tác vụ"
                  value={getOperationTypeLabel(selectedLog.operationType)}
                />
                <DetailField
                  label="Giao thức kết nối"
                  value={getProtocolFriendlyLabel(selectedLog.adapterType)}
                />
              </dl>
            </section>

            {/* 3. Chi tiết tiêu thụ Token */}
            <section className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-content-secondary">
                3. Chi tiết tiêu thụ Token
              </h4>
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <DetailField
                  label="Token đầu vào"
                  value={formatNullableInteger(selectedLog.inputTokens)}
                />
                <DetailField
                  label="Token đầu ra"
                  value={formatNullableInteger(selectedLog.outputTokens)}
                />
                <DetailField
                  label="Token đọc Cache"
                  value={formatNullableInteger(selectedLog.cacheReadTokens)}
                />
                <DetailField
                  label="Token ghi Cache"
                  value={formatNullableInteger(selectedLog.cacheWriteTokens)}
                />
                <DetailField
                  label="Tổng Token"
                  value={formatNullableInteger(selectedLog.totalTokens)}
                />
                <DetailField
                  label="Mức độ đầy đủ dữ liệu"
                  value={getUsageSourceMeta(selectedLog.usageSource).label}
                />
              </dl>
            </section>

            {/* 4. Hiệu suất */}
            <section className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-content-secondary">
                4. Hiệu suất
              </h4>
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <DetailField
                  label="Thời gian bắt đầu"
                  value={selectedLog.startedAt ? formatDateTime(selectedLog.startedAt) : '—'}
                />
                <DetailField
                  label="Thời gian kết thúc"
                  value={selectedLog.completedAt ? formatDateTime(selectedLog.completedAt) : '—'}
                />
                <DetailField
                  label="Thời gian nhận nội dung đầu tiên"
                  value={formatNullableDurationMs(selectedLog.firstTokenLatencyMs)}
                />
                <DetailField
                  label="Tổng thời gian phản hồi"
                  value={formatNullableDurationMs(selectedLog.durationMs)}
                />
              </dl>
            </section>

            {/* 5. Thông tin kỹ thuật */}
            <section className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-content-secondary">
                5. Thông tin kỹ thuật
              </h4>
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <DetailField label="RequestId" value={selectedLog.requestId ?? '—'} copyable />
                <DetailField
                  label="ConversationPublicId"
                  value={selectedLog.conversationPublicId ?? '—'}
                  copyable
                />
                <DetailField label="Trạng thái" value={getStatusMeta(selectedLog.status).label} />
                <DetailField label="Mã lỗi" value={selectedLog.errorCode ?? '—'} />
              </dl>
            </section>
          </div>
        )}
      </Drawer>
    </>
  );
};
