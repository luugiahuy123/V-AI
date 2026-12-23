import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, RefreshCw, RotateCw, Zap } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Checkbox,
  type DropdownMenuItem,
  Modal,
  RowContextMenu,
  Select,
  Skeleton,
} from '@/components/ui';
import { EmptyState, ErrorState, Pagination, SearchInput } from '@/components/common';
import { useDebounce } from '@/hooks/useDebounce';
import { aiSystemsDataSourcesService } from '@/services/aiSystemsDataSourcesService';
import {
  aiEmbeddingSyncService,
  EMBEDDING_OBJECT_TYPE_LABELS,
  EMBEDDING_SYNC_STATUS_META,
  type EmbeddingSyncStateDto,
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

export interface EmbeddingJobsTabProps {
  initialKeyword?: string;
}

const PAGE_SIZE = 20;

const OBJECT_TYPE_OPTIONS = [
  { value: 'all', label: 'Tất cả loại đối tượng' },
  { value: 'BusinessDomain', label: 'Danh mục nghiệp vụ' },
  { value: 'BusinessKnowledge', label: 'Kiến thức nghiệp vụ' },
  { value: 'DataDictionary', label: 'Từ điển dữ liệu' },
  { value: 'QueryPattern', label: 'Mẫu truy vấn' },
];

const STATUS_OPTIONS = [
  { value: 'all', label: 'Tất cả trạng thái' },
  { value: 'NotIndexed', label: 'Chưa lập chỉ mục' },
  { value: 'Pending', label: 'Chờ xử lý' },
  { value: 'Processing', label: 'Đang xử lý' },
  { value: 'Indexed', label: 'Đã đồng bộ' },
  { value: 'Failed', label: 'Thất bại' },
  { value: 'Outdated', label: 'Lỗi thời' },
  { value: 'Deleted', label: 'Đã thu hồi' },
];

export const EmbeddingJobsTab: React.FC<EmbeddingJobsTabProps> = ({ initialKeyword }) => {
  const queryClient = useQueryClient();

  const [searchInput, setSearchInput] = useState(initialKeyword || '');
  const debouncedSearch = useDebounce(searchInput, 300);
  const [systemCode, setSystemCode] = useState('all');
  const [objectType, setObjectType] = useState('all');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);

  const [reindexModalOpen, setReindexModalOpen] = useState(false);
  const [reindexMode, setReindexMode] = useState<'system' | 'objectType' | 'full'>('system');
  const [reindexSystemId, setReindexSystemId] = useState('');
  const [reindexObjectType, setReindexObjectType] = useState('BusinessKnowledge');
  const [confirmFull, setConfirmFull] = useState(false);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    item: EmbeddingSyncStateDto;
  } | null>(null);

  useEffect(() => {
    if (initialKeyword) {
      setSearchInput(initialKeyword);
      setPage(1);
    }
  }, [initialKeyword]);

  const systemsQuery = useQuery({
    queryKey: ['ai-systems-all'],
    queryFn: ({ signal }) => aiSystemsDataSourcesService.getAllActiveSystems(signal),
    staleTime: 30_000,
  });

  const systems = useMemo(() => systemsQuery.data ?? [], [systemsQuery.data]);
  const systemFilterOptions = useMemo(
    () => [
      { value: 'all', label: 'Tất cả hệ thống' },
      ...systems.map((s) => ({ value: s.code, label: `${s.name} (${s.code})` })),
    ],
    [systems],
  );
  const systemSelectOptions = useMemo(
    () => systems.map((s) => ({ value: s.publicId, label: `${s.name} (${s.code})` })),
    [systems],
  );

  const jobsQuery = useQuery({
    queryKey: ['ai-embedding-jobs', page, debouncedSearch, systemCode, objectType, status],
    queryFn: ({ signal }) =>
      aiEmbeddingSyncService.getJobs(
        {
          page,
          pageSize: PAGE_SIZE,
          keyword: debouncedSearch,
          systemCode,
          objectType,
          status,
        },
        signal,
      ),
    refetchInterval: (query) => {
      const hasActive = (query.state.data?.items ?? []).some(
        (j) => j.syncStatus === 'Pending' || j.syncStatus === 'Processing',
      );
      return hasActive && document.visibilityState === 'visible' ? 7000 : false;
    },
    placeholderData: (prev) => prev,
  });

  const reindexSingleMutation = useMutation({
    mutationFn: (item: EmbeddingSyncStateDto) =>
      aiEmbeddingSyncService.triggerReindex({
        entityPublicId: item.entityPublicId ?? item.publicId,
        objectType: item.objectType ?? undefined,
        confirmFullReindex: false,
      }),
    onSuccess: (res) => {
      toast.success(
        res.message || `Đã đưa ${res.enqueuedCount} đối tượng vào hàng đợi lập chỉ mục lại.`,
      );
      void queryClient.invalidateQueries({ queryKey: ['ai-embedding-jobs'] });
      void queryClient.invalidateQueries({ queryKey: ['ai-embedding-status'] });
      void queryClient.invalidateQueries({ queryKey: ['ai-embedding-outbox'] });
    },
    onError: (err) => toast.error(getKnowledgeErrorMessage(err, 'Không thể lập chỉ mục lại.')),
  });

  const reindexScopeMutation = useMutation({
    mutationFn: () => {
      if (reindexMode === 'full') {
        return aiEmbeddingSyncService.triggerReindex({ confirmFullReindex: true });
      }
      if (reindexMode === 'system') {
        const selectedSys = systems.find((s) => s.publicId === reindexSystemId);
        return aiEmbeddingSyncService.triggerReindex({
          businessSystemPublicId: reindexSystemId,
          systemCode: selectedSys?.code ?? null,
          confirmFullReindex: false,
        });
      }
      return aiEmbeddingSyncService.triggerReindex({
        objectType: reindexObjectType,
        confirmFullReindex: false,
      });
    },
    onSuccess: (res) => {
      toast.success(res.message || `Đã đưa ${res.enqueuedCount} đối tượng vào hàng đợi xử lý.`);
      setReindexModalOpen(false);
      setConfirmFull(false);
      void queryClient.invalidateQueries({ queryKey: ['ai-embedding-jobs'] });
      void queryClient.invalidateQueries({ queryKey: ['ai-embedding-status'] });
      void queryClient.invalidateQueries({ queryKey: ['ai-embedding-outbox'] });
      void queryClient.invalidateQueries({ queryKey: ['ai-embedding-collections'] });
    },
    onError: (err) =>
      toast.error(getKnowledgeErrorMessage(err, 'Không thể gửi yêu cầu lập chỉ mục lại.')),
  });

  const handleOpenReindexModal = () => {
    setReindexSystemId(systems[0]?.publicId ?? '');
    setConfirmFull(false);
    setReindexModalOpen(true);
  };

  const canConfirmScopeReindex = () => {
    if (reindexMode === 'full') return confirmFull;
    if (reindexMode === 'system') return Boolean(reindexSystemId.trim());
    if (reindexMode === 'objectType') return Boolean(reindexObjectType.trim());
    return false;
  };

  const buildJobActions = (item: EmbeddingSyncStateDto): DropdownMenuItem[] => [
    {
      key: 'reindex',
      label: 'Lập chỉ mục lại đối tượng này',
      icon: <RotateCw className="h-4 w-4" />,
      disabled: reindexSingleMutation.isPending,
      onClick: () => reindexSingleMutation.mutate(item),
    },
  ];

  const items = jobsQuery.data?.items ?? [];
  const totalCount = jobsQuery.data?.totalCount ?? 0;

  return (
    <div className="space-y-4">
      <Card className={ADMIN_TOOLBAR_CARD_CLASS}>
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <SearchInput
              value={searchInput}
              onChange={(val) => {
                setSearchInput(val);
                setPage(1);
              }}
              placeholder="Tìm mã đối tượng..."
            />
            <Select
              options={systemFilterOptions}
              value={systemCode}
              onChange={(val) => {
                setSystemCode(val);
                setPage(1);
              }}
            />
            <Select
              options={OBJECT_TYPE_OPTIONS}
              value={objectType}
              onChange={(val) => {
                setObjectType(val);
                setPage(1);
              }}
            />
            <Select
              options={STATUS_OPTIONS}
              value={status}
              onChange={(val) => {
                setStatus(val);
                setPage(1);
              }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              isLoading={jobsQuery.isFetching && !jobsQuery.isLoading}
              onClick={() => void jobsQuery.refetch()}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Làm mới
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleOpenReindexModal}
              leftIcon={<Zap className="h-3.5 w-3.5" />}
            >
              Lập chỉ mục lại
            </Button>
          </div>
        </div>
      </Card>

      {jobsQuery.isLoading ? (
        <Card className="space-y-3 p-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-lg" />
          ))}
        </Card>
      ) : jobsQuery.isError ? (
        <Card className="p-6">
          <ErrorState
            title="Không thể tải trạng thái đồng bộ"
            message={getKnowledgeErrorMessage(jobsQuery.error)}
            onRetry={() => void jobsQuery.refetch()}
          />
        </Card>
      ) : items.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<RotateCw className="h-6 w-6 text-primary" />}
            title="Chưa có bản ghi đồng bộ nào phù hợp"
            description="Thử thay đổi bộ lọc hoặc xuất bản kiến thức mới."
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="border-b border-border bg-background/40 px-4 py-2 text-[11px] text-content-secondary">
            Mẹo: Nhấp chuột phải vào một dòng để mở menu thao tác.
          </div>
          <div className="overflow-x-auto">
            <table className={cn(ADMIN_TABLE_CLASS, 'min-w-[880px]')}>
              <thead>
                <tr className={ADMIN_THEAD_ROW_CLASS}>
                  <th className="px-3.5 py-2.5">Mã đối tượng</th>
                  <th className="px-3.5 py-2.5 text-center">Loại đối tượng</th>
                  <th className="px-3.5 py-2.5 text-center">Hệ thống</th>
                  <th className="px-3.5 py-2.5">Kho vector</th>
                  <th className="px-3.5 py-2.5 text-center">Đoạn / Số chiều</th>
                  <th className="px-3.5 py-2.5 text-center">Trạng thái</th>
                  <th className="px-3.5 py-2.5 text-center">Đồng bộ gần nhất</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((item) => {
                  const statusMeta = EMBEDDING_SYNC_STATUS_META[item.syncStatus || ''];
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
                        {item.lastError && (
                          <div className="mt-1 text-[11px] text-danger whitespace-normal break-words">
                            {item.lastError}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center">
                        {EMBEDDING_OBJECT_TYPE_LABELS[item.objectType || ''] ??
                          item.objectType ??
                          '—'}
                      </td>
                      <td className="px-3 py-3 text-center">{item.systemCode || '—'}</td>
                      <td className="px-3 py-3 font-mono">{item.qdrantCollectionName || '—'}</td>
                      <td className="px-3 py-3 text-center tabular-nums">
                        {item.chunkCount} / {item.vectorDimension ?? '—'}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <Badge variant={statusMeta?.variant ?? 'outline'}>
                          {statusMeta?.label ?? (item.syncStatus || '—')}
                        </Badge>
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums">
                        {item.lastSyncedAt ? formatDateTime(item.lastSyncedAt) : '—'}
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
        items={contextMenu ? buildJobActions(contextMenu.item) : []}
        onClose={() => setContextMenu(null)}
      />

      {/* Reindex Scope Modal */}
      <Modal
        open={reindexModalOpen}
        onClose={() => setReindexModalOpen(false)}
        title="Lập chỉ mục lại bản ghi vector"
        description="Chọn phạm vi lập chỉ mục lại. Yêu cầu sẽ được đưa vào hàng đợi xử lý nền."
        footer={
          <>
            <Button variant="outline" onClick={() => setReindexModalOpen(false)}>
              Hủy
            </Button>
            <Button
              variant={reindexMode === 'full' ? 'danger' : 'primary'}
              disabled={!canConfirmScopeReindex()}
              isLoading={reindexScopeMutation.isPending}
              onClick={() => reindexScopeMutation.mutate()}
            >
              Đưa vào hàng đợi xử lý
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Select
            label="Phạm vi lập chỉ mục lại"
            options={[
              { value: 'system', label: 'Theo hệ thống nghiệp vụ' },
              { value: 'objectType', label: 'Theo loại đối tượng' },
              { value: 'full', label: 'Toàn bộ hệ thống' },
            ]}
            value={reindexMode}
            onChange={(val) => {
              setReindexMode(val as typeof reindexMode);
              setConfirmFull(false);
            }}
          />

          {reindexMode === 'system' && (
            <Select
              label="Chọn hệ thống *"
              options={systemSelectOptions}
              value={reindexSystemId}
              onChange={setReindexSystemId}
            />
          )}

          {reindexMode === 'objectType' && (
            <Select
              label="Chọn loại đối tượng *"
              options={OBJECT_TYPE_OPTIONS.filter((o) => o.value !== 'all')}
              value={reindexObjectType}
              onChange={setReindexObjectType}
            />
          )}

          {reindexMode === 'full' && (
            <div className="space-y-3 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-800 dark:text-red-300">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Lập chỉ mục lại toàn bộ sẽ tính toán lại vector cho tất cả đối tượng kiến thức đã
                  xuất bản trên toàn hệ thống.
                </span>
              </div>
              <Checkbox
                label="Tôi hiểu và xác nhận lập chỉ mục lại toàn bộ"
                checked={confirmFull}
                onChange={(e) => setConfirmFull(e.target.checked)}
              />
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};
