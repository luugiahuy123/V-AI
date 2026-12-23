import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ListTodo, RefreshCw, RotateCcw } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  type DropdownMenuItem,
  RowContextMenu,
  Select,
  Skeleton,
} from '@/components/ui';
import { EmptyState, ErrorState, Pagination } from '@/components/common';
import { aiSystemsDataSourcesService } from '@/services/aiSystemsDataSourcesService';
import {
  aiEmbeddingSyncService,
  EMBEDDING_OBJECT_TYPE_LABELS,
  OUTBOX_STATUS_META,
  type EmbeddingOutboxItemDto,
} from '@/services/aiEmbeddingSyncService';
import { getKnowledgeErrorMessage } from '@/services/aiKnowledgeService';
import { toast } from '@/stores/toastStore';
import { cn } from '@/utils/cn';
import { formatDateTime } from '@/utils/format';
import {
  ADMIN_PAGINATION_FOOTER_CLASS,
  ADMIN_TABLE_CLASS,
  ADMIN_TBODY_ROW_CLASS,
  ADMIN_THEAD_ROW_CLASS,
  ADMIN_TOOLBAR_CARD_CLASS,
} from '../components/SettingsModuleHeader';

const PAGE_SIZE = 20;

const STATUS_OPTIONS = [
  { value: 'all', label: 'Tất cả trạng thái' },
  { value: 'Pending', label: 'Chờ xử lý' },
  { value: 'Processing', label: 'Đang xử lý' },
  { value: 'Completed', label: 'Hoàn thành' },
  { value: 'Failed', label: 'Thất bại' },
];

export const EmbeddingOutboxTab: React.FC = () => {
  const queryClient = useQueryClient();
  const [systemCode, setSystemCode] = useState('all');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    item: EmbeddingOutboxItemDto;
  } | null>(null);

  const systemsQuery = useQuery({
    queryKey: ['ai-systems-all'],
    queryFn: ({ signal }) => aiSystemsDataSourcesService.getAllActiveSystems(signal),
    staleTime: 30_000,
  });

  const systemOptions = useMemo(
    () => [
      { value: 'all', label: 'Tất cả hệ thống' },
      ...(systemsQuery.data ?? []).map((s) => ({
        value: s.code,
        label: `${s.name} (${s.code})`,
      })),
    ],
    [systemsQuery.data],
  );

  const outboxQuery = useQuery({
    queryKey: ['ai-embedding-outbox', page, status, systemCode],
    queryFn: ({ signal }) =>
      aiEmbeddingSyncService.getOutbox({ page, pageSize: PAGE_SIZE, status, systemCode }, signal),
    refetchInterval: (query) => {
      const hasActive = (query.state.data?.items ?? []).some(
        (i) => i.status === 'Pending' || i.status === 'Processing',
      );
      return hasActive && document.visibilityState === 'visible' ? 7000 : false;
    },
    placeholderData: (prev) => prev,
  });

  const retryMutation = useMutation({
    mutationFn: (publicId: string) => aiEmbeddingSyncService.retryOutboxItem(publicId),
    onSuccess: () => {
      toast.success('Đã đưa tác vụ vào hàng đợi thử lại.');
      void queryClient.invalidateQueries({ queryKey: ['ai-embedding-outbox'] });
      void queryClient.invalidateQueries({ queryKey: ['ai-embedding-status'] });
    },
    onError: (err) => toast.error(getKnowledgeErrorMessage(err, 'Không thể thử lại tác vụ.')),
  });

  const buildOutboxActions = (item: EmbeddingOutboxItemDto): DropdownMenuItem[] => [
    {
      key: 'retry',
      label:
        item.status === 'Failed'
          ? 'Thử lại tác vụ thất bại'
          : 'Chỉ thử lại được khi tác vụ Thất bại',
      icon: <RotateCcw className="h-4 w-4" />,
      disabled: item.status !== 'Failed' || retryMutation.isPending,
      onClick: () => retryMutation.mutate(item.publicId),
    },
  ];

  const items = outboxQuery.data?.items ?? [];
  const totalCount = outboxQuery.data?.totalCount ?? 0;

  return (
    <div className="space-y-4">
      <Card className={ADMIN_TOOLBAR_CARD_CLASS}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="grid w-full grid-cols-1 gap-2.5 sm:w-auto sm:grid-cols-2">
            <div className="sm:w-64">
              <Select
                options={systemOptions}
                value={systemCode}
                onChange={(val) => {
                  setSystemCode(val);
                  setPage(1);
                }}
              />
            </div>
            <div className="sm:w-56">
              <Select
                options={STATUS_OPTIONS}
                value={status}
                onChange={(val) => {
                  setStatus(val);
                  setPage(1);
                }}
              />
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            isLoading={outboxQuery.isFetching && !outboxQuery.isLoading}
            onClick={() => void outboxQuery.refetch()}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Làm mới
          </Button>
        </div>
      </Card>

      {outboxQuery.isLoading ? (
        <Card className="space-y-3 p-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-lg" />
          ))}
        </Card>
      ) : outboxQuery.isError ? (
        <Card className="p-6">
          <ErrorState
            title="Không thể tải hàng đợi xử lý"
            message={getKnowledgeErrorMessage(outboxQuery.error)}
            onRetry={() => void outboxQuery.refetch()}
          />
        </Card>
      ) : items.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<ListTodo className="h-6 w-6 text-primary" />}
            title="Hàng đợi xử lý đang trống"
            description="Không có tác vụ đồng bộ nào phù hợp với bộ lọc hiện tại."
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="border-b border-border bg-background/40 px-4 py-2 text-[11px] text-content-secondary">
            Mẹo: Nhấp chuột phải vào tác vụ thất bại để thử lại.
          </div>
          <div className="overflow-x-auto">
            <table className={cn(ADMIN_TABLE_CLASS, 'min-w-[880px]')}>
              <thead>
                <tr className={ADMIN_THEAD_ROW_CLASS}>
                  <th className="px-3.5 py-2.5">Đối tượng</th>
                  <th className="px-3.5 py-2.5 text-center">Loại tác vụ</th>
                  <th className="px-3.5 py-2.5 text-center">Trạng thái</th>
                  <th className="px-3.5 py-2.5 text-center">Thời gian tạo</th>
                  <th className="px-3.5 py-2.5 text-center">Số lần thử</th>
                  <th className="px-3.5 py-2.5 text-center">Thử tiếp theo</th>
                  <th className="px-3.5 py-2.5">Nội dung lỗi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((item) => {
                  const meta = OUTBOX_STATUS_META[item.status || ''];
                  return (
                    <tr
                      key={item.publicId}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setContextMenu({ x: e.clientX, y: e.clientY, item });
                      }}
                      className={cn(ADMIN_TBODY_ROW_CLASS, 'cursor-context-menu')}
                    >
                      <td className="px-3 py-3">
                        <div className="font-mono font-semibold text-content-primary">
                          {item.objectCode || '—'}
                        </div>
                        <div className="text-[11px] text-content-secondary">
                          {EMBEDDING_OBJECT_TYPE_LABELS[item.objectType || ''] ?? item.objectType}{' '}
                          • {item.systemCode || '—'}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-center font-mono">{item.operation || '—'}</td>
                      <td className="px-3 py-3 text-center">
                        <Badge variant={meta?.variant ?? 'outline'}>
                          {meta?.label ?? (item.status || '—')}
                        </Badge>
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums">
                        {formatDateTime(item.createdAt)}
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums">{item.retryCount}</td>
                      <td className="px-3 py-3 text-center tabular-nums">
                        {item.nextRetryAt ? formatDateTime(item.nextRetryAt) : '—'}
                      </td>
                      <td className="px-3 py-3 max-w-xs text-danger whitespace-normal break-words">
                        {item.lastError || '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className={ADMIN_PAGINATION_FOOTER_CLASS}>
            <Pagination page={page} pageSize={PAGE_SIZE} total={totalCount} onPageChange={setPage} />
          </div>
        </Card>
      )}
      <RowContextMenu
        open={Boolean(contextMenu)}
        x={contextMenu?.x ?? 0}
        y={contextMenu?.y ?? 0}
        title={contextMenu?.item.objectCode || undefined}
        items={contextMenu ? buildOutboxActions(contextMenu.item) : []}
        onClose={() => setContextMenu(null)}
      />
    </div>
  );
};
