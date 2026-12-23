import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  FileSearch,
  RefreshCw,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Drawer,
  Input,
  RowContextMenu,
  Select,
  Skeleton,
  type DropdownMenuItem,
} from '@/components/ui';
import { EmptyState, ErrorState, Pagination } from '@/components/common';
import { useDebounce } from '@/hooks/useDebounce';
import {
  aiKnowledgeRetrievalLogService,
  getRetrievalLogErrorInfo,
  type KnowledgeRetrievalLogItemDto,
} from '@/services/aiKnowledgeRetrievalLogService';
import { formatDateTime, formatNumber } from '@/utils/format';
import {
  ADMIN_PAGE_CONTAINER_CLASS,
  ADMIN_PAGINATION_FOOTER_CLASS,
  ADMIN_TABLE_CLASS,
  ADMIN_TBODY_ROW_CLASS,
  ADMIN_THEAD_ROW_CLASS,
  ADMIN_TOOLBAR_CARD_CLASS,
  SettingsModuleHeader,
} from '../components/SettingsModuleHeader';

const PAGE_SIZE = 20;

const STATUS_FILTER_OPTIONS = [
  { value: 'all', label: 'Tất cả trạng thái' },
  { value: 'Success', label: 'Thành công' },
  { value: 'Partial', label: 'Một phần' },
  { value: 'NoMatch', label: 'Không tìm thấy kiến thức' },
  { value: 'Skipped', label: 'Bỏ qua' },
  { value: 'Failed', label: 'Thất bại' },
];

const QUESTION_CATEGORY_OPTIONS = [
  { value: 'all', label: 'Tất cả loại câu hỏi' },
  { value: 'BusinessRule', label: 'Quy tắc nghiệp vụ' },
  { value: 'Formula', label: 'Công thức / Tính toán' },
  { value: 'DataQuery', label: 'Tra cứu dữ liệu' },
  { value: 'Process', label: 'Quy trình' },
  { value: 'General', label: 'Tổng quát' },
];

function getStatusBadge(status: string): {
  label: string;
  variant: 'success' | 'warning' | 'danger' | 'primary' | 'default';
} {
  const normalized = status.trim().toLowerCase();
  switch (normalized) {
    case 'success':
    case 'completed':
    case 'matched':
      return { label: 'Thành công', variant: 'success' };
    case 'partial':
      return { label: 'Một phần', variant: 'warning' };
    case 'nomatch':
    case 'empty':
    case 'notfound':
      return { label: 'Không khớp kiến thức', variant: 'primary' };
    case 'skipped':
      return { label: 'Bỏ qua', variant: 'default' };
    case 'failed':
    case 'error':
      return { label: 'Thất bại', variant: 'danger' };
    default:
      return { label: status || 'Không xác định', variant: 'default' };
  }
}

function formatScore(score?: number | null): string {
  if (score === null || score === undefined || !Number.isFinite(score)) return '—';
  return score <= 1 ? `${(score * 100).toFixed(1)}%` : score.toFixed(3);
}

function formatDurationMs(ms?: number | null): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return '—';
  return `${formatNumber(Math.round(ms))} ms`;
}

export const AiKnowledgeRetrievalLogsPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [requestIdInput, setRequestIdInput] = useState('');
  const [agentCodeInput, setAgentCodeInput] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const debouncedRequestId = useDebounce(requestIdInput.trim(), 350);
  const debouncedAgentCode = useDebounce(agentCodeInput.trim(), 350);

  const [selectedLog, setSelectedLog] = useState<KnowledgeRetrievalLogItemDto | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    item: KnowledgeRetrievalLogItemDto;
  } | null>(null);

  const logsQuery = useQuery({
    queryKey: [
      'admin',
      'knowledge-retrieval-logs',
      page,
      debouncedRequestId,
      debouncedAgentCode,
      statusFilter,
      categoryFilter,
    ],
    queryFn: ({ signal }) =>
      aiKnowledgeRetrievalLogService.getLogs(
        {
          page,
          pageSize: PAGE_SIZE,
          requestId: debouncedRequestId || undefined,
          agentCode: debouncedAgentCode || undefined,
          status: statusFilter !== 'all' ? statusFilter : undefined,
          questionCategory: categoryFilter !== 'all' ? categoryFilter : undefined,
        },
        signal,
      ),
    retry: 1,
  });

  const logs = logsQuery.data?.items ?? [];
  const totalCount = logsQuery.data?.totalCount ?? 0;

  const hasFilters = Boolean(
    requestIdInput.trim() ||
      agentCodeInput.trim() ||
      statusFilter !== 'all' ||
      categoryFilter !== 'all',
  );

  const handleResetFilters = () => {
    setRequestIdInput('');
    setAgentCodeInput('');
    setStatusFilter('all');
    setCategoryFilter('all');
    setPage(1);
  };

  const contextMenuItems: DropdownMenuItem[] = useMemo(() => {
    if (!contextMenu) return [];
    return [
      {
        key: 'view-detail',
        label: 'Xem chi tiết truy xuất',
        icon: <Eye className="h-4 w-4 text-primary" />,
        onClick: () => setSelectedLog(contextMenu.item),
      },
    ];
  }, [contextMenu]);

  const errorInfo = logsQuery.isError ? getRetrievalLogErrorInfo(logsQuery.error) : null;

  return (
    <div className={ADMIN_PAGE_CONTAINER_CLASS}>
      <SettingsModuleHeader
        title="Nhật ký truy xuất kiến thức"
        description="Theo dõi quá trình Embedding câu hỏi, tìm kiếm vector trên Qdrant và danh sách kiến thức AI đã sử dụng cho từng lượt trò chuyện."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => void logsQuery.refetch()}
            isLoading={logsQuery.isFetching}
            leftIcon={<RefreshCw className="h-4 w-4" />}
          >
            Làm mới
          </Button>
        }
      />

      {/* Bộ lọc */}
      <Card className={ADMIN_TOOLBAR_CARD_CLASS}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Input
            value={requestIdInput}
            onChange={(e) => {
              setRequestIdInput(e.target.value);
              setPage(1);
            }}
            placeholder="Lọc theo Request ID..."
            aria-label="Lọc theo Request ID"
          />

          <Input
            value={agentCodeInput}
            onChange={(e) => {
              setAgentCodeInput(e.target.value);
              setPage(1);
            }}
            placeholder="Mã trợ lý (VD: HRM_ASSISTANT)..."
            aria-label="Lọc theo mã trợ lý"
          />

          <Select
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}
            options={STATUS_FILTER_OPTIONS}
            aria-label="Lọc theo trạng thái"
          />

          <Select
            value={categoryFilter}
            onChange={(val) => {
              setCategoryFilter(val);
              setPage(1);
            }}
            options={QUESTION_CATEGORY_OPTIONS}
            aria-label="Lọc theo loại câu hỏi"
          />

          <div className="flex items-center justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={!hasFilters}
              onClick={handleResetFilters}
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              className="w-full sm:w-auto"
            >
              Đặt lại bộ lọc
            </Button>
          </div>
        </div>
      </Card>

      {/* Nội dung bảng */}
      {logsQuery.isLoading ? (
        <Card className="p-4">
          <div className="space-y-3">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </Card>
      ) : errorInfo ? (
        <Card className="p-6">
          {errorInfo.isNotFound ? (
            <EmptyState
              icon={<AlertCircle className="h-6 w-6 text-warning" />}
              title="Chưa có API nhật ký truy xuất trên máy chủ"
              description={errorInfo.message}
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void logsQuery.refetch()}
                  leftIcon={<RefreshCw className="h-4 w-4" />}
                >
                  Kiểm tra lại
                </Button>
              }
            />
          ) : (
            <ErrorState
              title="Không thể tải nhật ký truy xuất kiến thức"
              message={errorInfo.message}
              onRetry={() => void logsQuery.refetch()}
            />
          )}
        </Card>
      ) : logs.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<FileSearch className="h-6 w-6 text-content-secondary" />}
            title="Chưa có nhật ký truy xuất kiến thức"
            description={
              hasFilters
                ? 'Không tìm thấy bản ghi nào khớp với bộ lọc hiện tại.'
                : 'Khi người dùng trò chuyện với các trợ lý AI có gắn kiến thức, nhật ký truy xuất sẽ được ghi nhận tại đây.'
            }
            action={
              hasFilters ? (
                <Button variant="outline" size="sm" onClick={handleResetFilters}>
                  Xóa bộ lọc
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="border-b border-border bg-background/40 px-4 py-2 text-[11px] text-content-secondary">
            Nhấn vào dòng hoặc nhấp chuột phải để xem chi tiết kiến thức đã sử dụng và lý do loại bỏ.
          </div>

          <div className="overflow-x-auto">
            <table className={ADMIN_TABLE_CLASS}>
              <thead>
                <tr className={ADMIN_THEAD_ROW_CLASS}>
                  <th className="px-4 py-3 text-center">Thời gian</th>
                  <th className="px-4 py-3 text-center">Request ID</th>
                  <th className="px-4 py-3 text-left">Trợ lý</th>
                  <th className="px-4 py-3 text-left">Hệ thống / Nguồn dữ liệu</th>
                  <th className="px-4 py-3 text-center">Loại câu hỏi</th>
                  <th className="px-4 py-3 text-left">Kiến thức tìm được</th>
                  <th className="px-4 py-3 text-right">Thời gian xử lý</th>
                  <th className="px-4 py-3 text-center">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {logs.map((log, idx) => {
                  const statusMeta = getStatusBadge(log.status);
                  const topMatch = log.matchedItems[0];
                  const selectedCount =
                    log.selectedCount ??
                    log.matchedItems.filter((item) => item.isSelected !== false).length;

                  return (
                    <tr
                      key={log.publicId || `${log.requestId}-${idx}`}
                      onClick={() => setSelectedLog(log)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setContextMenu({ x: e.clientX, y: e.clientY, item: log });
                      }}
                      className={`${ADMIN_TBODY_ROW_CLASS} cursor-pointer`}
                    >
                      <td className="px-4 py-3 text-center text-xs text-content-secondary whitespace-nowrap tabular-nums">
                        {formatDateTime(log.createdAt)}
                      </td>

                      <td className="px-4 py-3 text-center font-mono text-xs text-content-primary whitespace-normal break-all max-w-[160px]">
                        {log.requestId}
                      </td>

                      <td className="px-4 py-3 text-left whitespace-normal break-words">
                        <div className="font-medium text-content-primary">
                          {log.agentName || log.agentCode || 'V-AI mặc định'}
                        </div>
                        {log.agentCode && log.agentName && (
                          <div className="text-[11px] text-content-secondary">{log.agentCode}</div>
                        )}
                      </td>

                      <td className="px-4 py-3 text-left whitespace-normal break-words">
                        <div className="text-content-primary">
                          {log.businessSystemName || log.businessSystemCode || '—'}
                        </div>
                        {(log.dataSourceNames.length > 0 || log.dataSourceCodes.length > 0) && (
                          <div className="mt-0.5 text-[11px] text-content-secondary">
                            {(log.dataSourceNames.length > 0
                              ? log.dataSourceNames
                              : log.dataSourceCodes
                            ).join(', ')}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3 text-center text-xs text-content-primary whitespace-normal break-words">
                        {log.questionCategory || '—'}
                      </td>

                      <td className="px-4 py-3 text-left whitespace-normal break-words">
                        {log.matchedItems.length > 0 ? (
                          <div className="space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-xs font-medium text-content-primary">
                                {topMatch?.knowledgeCode}
                              </span>
                              {topMatch?.knowledgeType && (
                                <Badge variant="primary" className="text-[10px]">
                                  {topMatch.knowledgeType}
                                </Badge>
                              )}
                            </div>
                            <div className="text-[11px] text-content-secondary tabular-nums">
                              Đã chọn {selectedCount}/{log.matchedItems.length} mục
                              {topMatch?.similarityScore !== null &&
                                topMatch?.similarityScore !== undefined &&
                                ` · Điểm cao nhất: ${formatScore(topMatch.similarityScore)}`}
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-content-secondary">Không có mục khớp</span>
                        )}
                      </td>

                      <td className="px-4 py-3 text-right text-xs text-content-secondary whitespace-nowrap tabular-nums">
                        <div>Embed: {formatDurationMs(log.embeddingDurationMs)}</div>
                        <div>Tìm kiếm: {formatDurationMs(log.searchDurationMs)}</div>
                      </td>

                      <td className="px-4 py-3 text-center">
                        <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className={ADMIN_PAGINATION_FOOTER_CLASS}>
            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              total={totalCount}
              onPageChange={setPage}
            />
          </div>
        </Card>
      )}

      <RowContextMenu
        open={Boolean(contextMenu)}
        x={contextMenu?.x ?? 0}
        y={contextMenu?.y ?? 0}
        title={contextMenu?.item.requestId ? `Request ${contextMenu.item.requestId}` : undefined}
        items={contextMenuItems}
        onClose={() => setContextMenu(null)}
      />

      {/* Drawer xem chi tiết */}
      <Drawer
        open={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title="Chi tiết nhật ký truy xuất kiến thức"
        description={
          selectedLog
            ? `Request ID: ${selectedLog.requestId} · ${formatDateTime(selectedLog.createdAt)}`
            : undefined
        }
        widthClassName="max-w-2xl"
      >
        {selectedLog && (
          <div className="space-y-5 text-sm">
            {/* Thông tin chung */}
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-background/60 p-4 sm:grid-cols-2">
              <div>
                <div className="text-xs text-content-secondary">Trợ lý AI</div>
                <div className="mt-0.5 font-medium text-content-primary">
                  {selectedLog.agentName || selectedLog.agentCode || 'V-AI mặc định'}
                  {selectedLog.agentCode && selectedLog.agentName
                    ? ` (${selectedLog.agentCode})`
                    : ''}
                </div>
              </div>
              <div>
                <div className="text-xs text-content-secondary">Trạng thái</div>
                <div className="mt-1">
                  <Badge variant={getStatusBadge(selectedLog.status).variant}>
                    {getStatusBadge(selectedLog.status).label}
                  </Badge>
                </div>
              </div>
              <div>
                <div className="text-xs text-content-secondary">Hệ thống nghiệp vụ</div>
                <div className="mt-0.5 font-medium text-content-primary">
                  {selectedLog.businessSystemName || selectedLog.businessSystemCode || '—'}
                </div>
              </div>
              <div>
                <div className="text-xs text-content-secondary">Nguồn dữ liệu</div>
                <div className="mt-0.5 text-content-primary whitespace-normal break-words">
                  {selectedLog.dataSourceNames.length > 0
                    ? selectedLog.dataSourceNames.join(', ')
                    : selectedLog.dataSourceCodes.length > 0
                      ? selectedLog.dataSourceCodes.join(', ')
                      : '—'}
                </div>
              </div>
              <div>
                <div className="text-xs text-content-secondary">Loại câu hỏi</div>
                <div className="mt-0.5 text-content-primary">
                  {selectedLog.questionCategory || '—'}
                </div>
              </div>
              <div>
                <div className="text-xs text-content-secondary">Thời gian xử lý</div>
                <div className="mt-0.5 text-content-primary tabular-nums">
                  Embedding: {formatDurationMs(selectedLog.embeddingDurationMs)} · Tìm kiếm:{' '}
                  {formatDurationMs(selectedLog.searchDurationMs)}
                </div>
              </div>
            </div>

            {selectedLog.errorMessage && (
              <div className="rounded-xl border border-danger/30 bg-danger/10 p-3.5 text-xs text-danger whitespace-normal break-words">
                <div className="font-semibold">Thông báo lỗi từ hệ thống:</div>
                <div className="mt-1">{selectedLog.errorMessage}</div>
              </div>
            )}

            {/* Danh sách kiến thức tìm được */}
            <div className="space-y-2.5">
              <h3 className="text-sm font-semibold text-content-primary">
                Kiến thức tìm được ({selectedLog.matchedItems.length})
              </h3>
              {selectedLog.matchedItems.length === 0 ? (
                <div className="rounded-xl border border-border bg-background/40 p-4 text-xs text-content-secondary">
                  Không có kiến thức nào được tìm thấy trong lần truy xuất này.
                </div>
              ) : (
                <div className="space-y-2">
                  {selectedLog.matchedItems.map((item, index) => {
                    const isIncluded = item.isSelected !== false && !item.exclusionReason;
                    return (
                      <div
                        key={`${item.knowledgeCode}-${index}`}
                        className="rounded-xl border border-border bg-surface p-3.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-xs font-semibold text-content-primary">
                                {item.knowledgeCode}
                              </span>
                              {item.knowledgeType && (
                                <Badge variant="primary" className="text-[10px]">
                                  {item.knowledgeType}
                                </Badge>
                              )}
                            </div>
                            {item.title && (
                              <div className="text-xs text-content-primary whitespace-normal break-words">
                                {item.title}
                              </div>
                            )}
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <span className="text-xs font-medium text-content-secondary tabular-nums">
                              Điểm: {formatScore(item.similarityScore)}
                            </span>
                            {isIncluded ? (
                              <Badge variant="success" className="gap-1">
                                <CheckCircle2 className="h-3 w-3" />
                                Đã chọn
                              </Badge>
                            ) : (
                              <Badge variant="warning" className="gap-1">
                                <XCircle className="h-3 w-3" />
                                Đã loại bỏ
                              </Badge>
                            )}
                          </div>
                        </div>

                        {item.exclusionReason && (
                          <div className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                            Lý do loại bỏ: {item.exclusionReason}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Danh sách lý do loại bỏ */}
            {selectedLog.excludedReasons.length > 0 && (
              <div className="space-y-2.5">
                <h3 className="text-sm font-semibold text-content-primary">
                  Lý do loại bỏ kiến thức ({selectedLog.excludedReasons.length})
                </h3>
                <div className="space-y-2">
                  {selectedLog.excludedReasons.map((reasonItem, index) => (
                    <div
                      key={`${reasonItem.knowledgeCode || 'reason'}-${index}`}
                      className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-3 text-xs text-amber-900 dark:border-amber-800/40 dark:bg-amber-950/30 dark:text-amber-200"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 font-medium">
                        <span className="font-mono">
                          {reasonItem.knowledgeCode || 'Mục kiến thức'}
                          {reasonItem.knowledgeType ? ` (${reasonItem.knowledgeType})` : ''}
                        </span>
                        {reasonItem.similarityScore !== null &&
                          reasonItem.similarityScore !== undefined && (
                            <span className="tabular-nums">
                              Điểm: {formatScore(reasonItem.similarityScore)}
                            </span>
                          )}
                      </div>
                      <div className="mt-1 whitespace-normal break-words">{reasonItem.reason}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
};
