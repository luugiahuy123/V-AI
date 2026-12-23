import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Database,
  Eye,
  PlusCircle,
  RefreshCw,
  RotateCw,
  ShieldCheck,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Drawer,
  type DropdownMenuItem,
  RowContextMenu,
  Skeleton,
} from '@/components/ui';
import { ConfirmDialog, EmptyState, ErrorState } from '@/components/common';
import {
  aiEmbeddingSyncService,
  getVectorStoreDisplayName,
  isGlobalKnowledgeStore,
  isIncompatibleCollectionError,
  isValidGuid,
  resolveVectorStoreState,
  type SystemQdrantCollectionDto,
} from '@/services/aiEmbeddingSyncService';
import { getKnowledgeErrorMessage } from '@/services/aiKnowledgeService';
import { toast } from '@/stores/toastStore';
import { cn } from '@/utils/cn';
import { formatDateTime } from '@/utils/format';
import {
  ADMIN_TABLE_CLASS,
  ADMIN_TBODY_ROW_CLASS,
  ADMIN_THEAD_ROW_CLASS,
  ADMIN_TOOLBAR_CARD_CLASS,
} from '../components/SettingsModuleHeader';

export interface EmbeddingCollectionsTabProps {
  onJumpToAudit: (systemPublicId: string) => void;
}

export const EmbeddingCollectionsTab: React.FC<EmbeddingCollectionsTabProps> = ({
  onJumpToAudit,
}) => {
  const queryClient = useQueryClient();
  const [ensureAllOpen, setEnsureAllOpen] = useState(false);
  const [ensureOneTarget, setEnsureOneTarget] = useState<SystemQdrantCollectionDto | null>(null);
  const [reindexTarget, setReindexTarget] = useState<SystemQdrantCollectionDto | null>(null);
  const [detailTarget, setDetailTarget] = useState<SystemQdrantCollectionDto | null>(null);
  const [incompatibleError, setIncompatibleError] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    col: SystemQdrantCollectionDto;
  } | null>(null);

  const collectionsQuery = useQuery({
    queryKey: ['ai-embedding-collections'],
    queryFn: ({ signal }) => aiEmbeddingSyncService.getCollections(signal),
  });

  const detailGuid =
    detailTarget && isValidGuid(detailTarget.businessSystemPublicId)
      ? detailTarget.businessSystemPublicId
      : null;

  const detailQuery = useQuery({
    queryKey: ['ai-embedding-collection-detail', detailGuid ?? ''],
    queryFn: ({ signal }) => aiEmbeddingSyncService.getCollectionDetail(detailGuid!, signal),
    enabled: Boolean(detailTarget && detailGuid),
  });

  const refreshAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['ai-embedding-collections'] });
    void queryClient.invalidateQueries({ queryKey: ['ai-embedding-collection-detail'] });
    void queryClient.invalidateQueries({ queryKey: ['ai-embedding-status'] });
  };

  const ensureAllMutation = useMutation({
    mutationFn: () => aiEmbeddingSyncService.ensureAllMissingCollections(),
    onSuccess: (res) => {
      setEnsureAllOpen(false);
      setIncompatibleError(null);
      toast.success(
        res.message || `Đã khởi tạo ${res.createdCount} kho vector còn thiếu trên Qdrant.`,
      );
      refreshAll();
    },
    onError: (err) => {
      setEnsureAllOpen(false);
      const msg = getKnowledgeErrorMessage(err, 'Không thể khởi tạo kho vector còn thiếu.');
      if (isIncompatibleCollectionError(err)) setIncompatibleError(msg);
      toast.error(msg);
    },
  });

  const ensureOneMutation = useMutation({
    mutationFn: (systemPublicId: string) =>
      aiEmbeddingSyncService.ensureSystemCollection(systemPublicId),
    onSuccess: (updated) => {
      setEnsureOneTarget(null);
      setIncompatibleError(null);
      if (detailTarget?.collectionName === updated.collectionName) {
        setDetailTarget(updated);
      }
      toast.success(`Đã khởi tạo kho vector “${updated.collectionName}”.`);
      refreshAll();
    },
    onError: (err) => {
      setEnsureOneTarget(null);
      const msg = getKnowledgeErrorMessage(err, 'Không thể khởi tạo kho vector cho hệ thống.');
      if (isIncompatibleCollectionError(err)) setIncompatibleError(msg);
      toast.error(msg);
    },
  });

  const reindexSystemMutation = useMutation({
    mutationFn: (col: SystemQdrantCollectionDto) =>
      aiEmbeddingSyncService.triggerReindex({
        businessSystemPublicId: col.businessSystemPublicId,
        systemCode: col.systemCode,
        confirmFullReindex: false,
      }),
    onSuccess: (res) => {
      setReindexTarget(null);
      toast.success(
        res.message || `Đã đưa ${res.enqueuedCount} đối tượng vào hàng đợi lập chỉ mục lại.`,
      );
      void queryClient.invalidateQueries({ queryKey: ['ai-embedding-jobs'] });
      void queryClient.invalidateQueries({ queryKey: ['ai-embedding-outbox'] });
      refreshAll();
    },
    onError: (err) => {
      setReindexTarget(null);
      toast.error(getKnowledgeErrorMessage(err, 'Không thể lập chỉ mục lại theo hệ thống.'));
    },
  });

  const collections = collectionsQuery.data ?? [];
  const hasMissing = collections.some(
    (c) => !c.collectionExists && isValidGuid(c.businessSystemPublicId),
  );
  const detail = detailGuid ? (detailQuery.data ?? detailTarget) : detailTarget;

  const computePercent = (col: SystemQdrantCollectionDto) => {
    if (col.totalKnowledgeObjects <= 0) return null;
    return Math.min(Math.round((col.indexedObjectsCount / col.totalKnowledgeObjects) * 100), 100);
  };

  const buildCollectionActions = (col: SystemQdrantCollectionDto): DropdownMenuItem[] => {
    const hasGuid = isValidGuid(col.businessSystemPublicId);
    const items: DropdownMenuItem[] = [
      {
        key: 'detail',
        label: 'Xem chi tiết kho vector',
        icon: <Eye className="h-4 w-4" />,
        onClick: () => setDetailTarget(col),
      },
    ];
    if (!col.collectionExists && hasGuid) {
      items.push({
        key: 'ensure',
        label: 'Khởi tạo kho vector',
        icon: <PlusCircle className="h-4 w-4" />,
        onClick: () => setEnsureOneTarget(col),
      });
    }
    if (col.collectionExists && hasGuid) {
      items.push({
        key: 'reindex',
        label: 'Lập chỉ mục lại theo hệ thống',
        icon: <RotateCw className="h-4 w-4" />,
        onClick: () => setReindexTarget(col),
      });
    }
    if (hasGuid) {
      items.push({
        key: 'audit',
        label: 'Đối soát dữ liệu hệ thống',
        icon: <ShieldCheck className="h-4 w-4" />,
        onClick: () => onJumpToAudit(col.businessSystemPublicId!),
      });
    }
    return items;
  };

  return (
    <div className="space-y-4">
      <Card className={cn('flex flex-wrap items-center justify-between gap-3', ADMIN_TOOLBAR_CARD_CLASS)}>
        <div>
          <h3 className="text-sm font-semibold text-content-primary">
            Kho vector theo hệ thống nghiệp vụ
          </h3>
          <p className="text-xs text-content-secondary">
            Mỗi hệ thống nghiệp vụ sử dụng một kho vector riêng biệt trên Qdrant để cách ly dữ liệu
            và tối ưu truy vấn.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            isLoading={collectionsQuery.isFetching}
            onClick={() => void collectionsQuery.refetch()}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Làm mới
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={!hasMissing && collections.length > 0}
            onClick={() => setEnsureAllOpen(true)}
            leftIcon={<PlusCircle className="h-3.5 w-3.5" />}
          >
            Khởi tạo tất cả kho còn thiếu
          </Button>
        </div>
      </Card>

      {incompatibleError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-800 dark:text-red-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <div className="font-semibold">Phát hiện kho vector không tương thích cấu hình</div>
            <p className="mt-0.5">{incompatibleError}</p>
          </div>
        </div>
      )}

      {collectionsQuery.isLoading ? (
        <Card className="space-y-3 p-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-lg" />
          ))}
        </Card>
      ) : collectionsQuery.isError ? (
        <Card className="p-6">
          <ErrorState
            title="Không thể tải danh sách kho vector"
            message={getKnowledgeErrorMessage(collectionsQuery.error)}
            onRetry={() => void collectionsQuery.refetch()}
          />
        </Card>
      ) : collections.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<Database className="h-6 w-6 text-primary" />}
            title="Chưa có kho vector nào"
            description="Hãy khai báo hệ thống nghiệp vụ trước khi khởi tạo kho vector."
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="border-b border-border bg-background/40 px-4 py-2 text-[11px] text-content-secondary">
            Mẹo: Nhấp vào tên hệ thống để xem chi tiết, hoặc nhấp chuột phải vào một dòng để mở menu thao tác.
          </div>
          <div className="overflow-x-auto">
            <table className={cn(ADMIN_TABLE_CLASS, 'min-w-[860px]')}>
              <thead>
                <tr className={ADMIN_THEAD_ROW_CLASS}>
                  <th className="px-3.5 py-2.5">Hệ thống nghiệp vụ</th>
                  <th className="px-3.5 py-2.5">Mã hệ thống</th>
                  <th className="px-3.5 py-2.5">Tên kho vector</th>
                  <th className="px-3.5 py-2.5 text-right">Đối tượng kiến thức</th>
                  <th className="px-3.5 py-2.5 text-right">Tổng bản ghi vector</th>
                  <th className="px-3.5 py-2.5">Tiến độ đồng bộ</th>
                  <th className="px-3.5 py-2.5 text-center">Trạng thái kho vector</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {collections.map((col) => {
                  const stateMeta = resolveVectorStoreState(col);
                  const pct = computePercent(col);
                  return (
                    <tr
                      key={col.collectionName}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setContextMenu({ x: e.clientX, y: e.clientY, col });
                      }}
                      className={cn(ADMIN_TBODY_ROW_CLASS, 'cursor-context-menu')}
                    >
                      <td className="px-3 py-3 font-semibold text-content-primary whitespace-normal break-words">
                        <button
                          type="button"
                          onClick={() => setDetailTarget(col)}
                          className="text-left hover:text-primary"
                        >
                          {getVectorStoreDisplayName(col)}
                        </button>
                      </td>
                      <td className="px-3 py-3 font-mono text-content-secondary">
                        {col.systemCode || '—'}
                      </td>
                      <td className="px-3 py-3 font-mono text-content-primary">
                        {col.collectionName}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {col.totalKnowledgeObjects}
                      </td>
                      <td className="px-3 py-3 text-right font-semibold tabular-nums text-primary">
                        {col.pointsCount.toLocaleString('vi-VN')}
                      </td>
                      <td className="px-3 py-3 min-w-[140px]">
                        {pct !== null ? (
                          <div className="space-y-1">
                            <div className="flex justify-between text-[11px] tabular-nums">
                              <span>
                                {col.indexedObjectsCount}/{col.totalKnowledgeObjects}
                              </span>
                              <span className="font-semibold">{pct}%</span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-background">
                              <div
                                className="h-full rounded-full bg-primary"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        ) : (
                          <span className="text-content-secondary">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <Badge variant={stateMeta.variant}>{stateMeta.label}</Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <RowContextMenu
        open={Boolean(contextMenu)}
        x={contextMenu?.x ?? 0}
        y={contextMenu?.y ?? 0}
        title={contextMenu ? getVectorStoreDisplayName(contextMenu.col) : undefined}
        items={contextMenu ? buildCollectionActions(contextMenu.col) : []}
        onClose={() => setContextMenu(null)}
      />

      {/* Detail Drawer */}
      <Drawer
        open={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        title={detail ? getVectorStoreDisplayName(detail) : 'Chi tiết kho vector'}
        description={detail ? `Kho vector: ${detail.collectionName}` : undefined}
        widthClassName="max-w-3xl"
      >
        {detail && (
          <div className="space-y-5 text-xs">
            {/* A. Thông tin chung */}
            <section className="space-y-3 rounded-xl border border-border p-4">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-content-primary">A. Thông tin chung</h4>
                <Badge variant={resolveVectorStoreState(detail).variant}>
                  {resolveVectorStoreState(detail).label}
                </Badge>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <span className="text-content-secondary">Tên hệ thống: </span>
                  <span className="font-semibold text-content-primary">
                    {getVectorStoreDisplayName(detail)}
                  </span>
                </div>
                <div>
                  <span className="text-content-secondary">Mã hệ thống: </span>
                  <span className="font-mono text-content-primary">{detail.systemCode || '—'}</span>
                </div>
                <div>
                  <span className="text-content-secondary">Tên kho vector: </span>
                  <span className="font-mono text-content-primary">{detail.collectionName}</span>
                </div>
                <div>
                  <span className="text-content-secondary">Trạng thái hệ thống: </span>
                  <span className="font-medium text-content-primary">
                    {isGlobalKnowledgeStore(detail)
                      ? 'Dùng chung toàn hệ thống'
                      : detail.systemIsEnabled
                        ? 'Đang bật'
                        : 'Đang tắt'}
                  </span>
                </div>
                <div>
                  <span className="text-content-secondary">Trạng thái kết nối: </span>
                  <span className="text-content-primary">{detail.connectionStatus || '—'}</span>
                </div>
                <div>
                  <span className="text-content-secondary">Tương thích cấu hình: </span>
                  <span className="text-content-primary">
                    {!detail.collectionExists
                      ? 'Chưa khởi tạo'
                      : detail.isCompatible
                        ? 'Tương thích'
                        : 'Không tương thích'}
                  </span>
                </div>
                <div>
                  <span className="text-content-secondary">Số chiều vector: </span>
                  <span className="font-mono font-semibold text-content-primary">
                    {detail.vectorDimension ?? '—'}
                  </span>
                </div>
                <div>
                  <span className="text-content-secondary">Phương pháp tính độ tương đồng: </span>
                  <span className="font-mono text-content-primary">{detail.distance || '—'}</span>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-content-secondary">Đồng bộ gần nhất: </span>
                  <span className="tabular-nums text-content-primary">
                    {detail.lastSyncedAt ? formatDateTime(detail.lastSyncedAt) : '—'}
                  </span>
                </div>
              </div>
              {detail.errorMessage && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-danger">
                  {detail.errorMessage}
                </div>
              )}
            </section>

            {/* B. Thống kê bản ghi vector theo loại kiến thức */}
            <section className="space-y-3 rounded-xl border border-border p-4">
              <h4 className="text-sm font-semibold text-content-primary">
                B. Thống kê bản ghi vector theo loại kiến thức
              </h4>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                <div className="rounded-lg border border-border bg-background/50 p-2.5">
                  <div className="text-content-secondary">Danh mục NV</div>
                  <div className="mt-1 text-base font-bold tabular-nums">
                    {detail.businessDomainPointsCount}
                  </div>
                </div>
                <div className="rounded-lg border border-border bg-background/50 p-2.5">
                  <div className="text-content-secondary">Kiến thức NV</div>
                  <div className="mt-1 text-base font-bold tabular-nums">
                    {detail.businessKnowledgePointsCount}
                  </div>
                </div>
                <div className="rounded-lg border border-border bg-background/50 p-2.5">
                  <div className="text-content-secondary">Từ điển dữ liệu</div>
                  <div className="mt-1 text-base font-bold tabular-nums">
                    {detail.dataDictionaryPointsCount}
                  </div>
                </div>
                <div className="rounded-lg border border-border bg-background/50 p-2.5">
                  <div className="text-content-secondary">Mẫu truy vấn</div>
                  <div className="mt-1 text-base font-bold tabular-nums">
                    {detail.queryPatternPointsCount}
                  </div>
                </div>
                <div className="rounded-lg border border-primary/20 bg-primary-light/40 p-2.5">
                  <div className="text-content-secondary">Tổng bản ghi vector</div>
                  <div className="mt-1 text-base font-bold text-primary tabular-nums">
                    {detail.pointsCount}
                  </div>
                </div>
              </div>
            </section>

            {/* C. Thống kê đồng bộ */}
            <section className="space-y-3 rounded-xl border border-border p-4">
              <h4 className="text-sm font-semibold text-content-primary">C. Thống kê đồng bộ</h4>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                <div className="rounded-lg border border-border bg-background/50 p-2.5">
                  <div className="text-content-secondary">Tổng đối tượng</div>
                  <div className="mt-1 text-base font-bold tabular-nums">
                    {detail.totalKnowledgeObjects}
                  </div>
                </div>
                <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-2.5">
                  <div className="text-content-secondary">Đã đồng bộ</div>
                  <div className="mt-1 text-base font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {detail.indexedObjectsCount}
                  </div>
                </div>
                <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-2.5">
                  <div className="text-content-secondary">Đang chờ xử lý</div>
                  <div className="mt-1 text-base font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                    {detail.pendingObjectsCount}
                  </div>
                </div>
                <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-2.5">
                  <div className="text-content-secondary">Thất bại</div>
                  <div className="mt-1 text-base font-bold text-danger tabular-nums">
                    {detail.failedObjectsCount}
                  </div>
                </div>
                <div className="rounded-lg border border-border bg-background/50 p-2.5">
                  <div className="text-content-secondary">Tỷ lệ hoàn thành</div>
                  <div className="mt-1 text-base font-bold text-primary tabular-nums">
                    {computePercent(detail) !== null ? `${computePercent(detail)}%` : '—'}
                  </div>
                </div>
              </div>
            </section>

            {/* D. Thao tác */}
            <section className="space-y-2.5 rounded-xl border border-border p-4">
              <h4 className="text-sm font-semibold text-content-primary">D. Thao tác</h4>
              <div className="flex flex-wrap items-center gap-2">
                {!detail.collectionExists && isValidGuid(detail.businessSystemPublicId) && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setEnsureOneTarget(detail)}
                    leftIcon={<PlusCircle className="h-3.5 w-3.5" />}
                  >
                    Khởi tạo kho vector
                  </Button>
                )}
                {isValidGuid(detail.businessSystemPublicId) && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      isLoading={detailQuery.isFetching}
                      onClick={() => void detailQuery.refetch()}
                      leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                    >
                      Kiểm tra lại
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setReindexTarget(detail)}
                      leftIcon={<RotateCw className="h-3.5 w-3.5" />}
                    >
                      Lập chỉ mục lại theo hệ thống
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const sysId = detail.businessSystemPublicId!;
                        setDetailTarget(null);
                        onJumpToAudit(sysId);
                      }}
                      leftIcon={<ShieldCheck className="h-3.5 w-3.5" />}
                    >
                      Đối soát dữ liệu theo hệ thống
                    </Button>
                  </>
                )}
              </div>
            </section>
          </div>
        )}
      </Drawer>

      {/* Confirm Ensure All */}
      <ConfirmDialog
        open={ensureAllOpen}
        title="Khởi tạo tất cả kho vector còn thiếu?"
        description="Hệ thống chỉ tạo mới các kho vector chưa tồn tại trên Qdrant. Các kho đang có sẵn sẽ được giữ nguyên."
        confirmLabel="Khởi tạo ngay"
        isLoading={ensureAllMutation.isPending}
        onClose={() => setEnsureAllOpen(false)}
        onConfirm={() => ensureAllMutation.mutate()}
      />

      {/* Confirm Ensure One */}
      <ConfirmDialog
        open={Boolean(ensureOneTarget)}
        title="Khởi tạo kho vector cho hệ thống?"
        description={
          ensureOneTarget
            ? `Khởi tạo kho vector “${ensureOneTarget.collectionName}” cho hệ thống ${getVectorStoreDisplayName(ensureOneTarget)}?`
            : ''
        }
        confirmLabel="Khởi tạo kho vector"
        isLoading={ensureOneMutation.isPending}
        onClose={() => setEnsureOneTarget(null)}
        onConfirm={() => {
          if (ensureOneTarget?.businessSystemPublicId) {
            ensureOneMutation.mutate(ensureOneTarget.businessSystemPublicId);
          }
        }}
      />

      {/* Confirm Reindex System */}
      <ConfirmDialog
        open={Boolean(reindexTarget)}
        title="Lập chỉ mục lại theo hệ thống?"
        description={
          reindexTarget
            ? `Đưa toàn bộ kiến thức đã xuất bản của hệ thống ${getVectorStoreDisplayName(reindexTarget)} vào hàng đợi lập chỉ mục lại?`
            : ''
        }
        confirmLabel="Lập chỉ mục lại"
        isLoading={reindexSystemMutation.isPending}
        onClose={() => setReindexTarget(null)}
        onConfirm={() => {
          if (reindexTarget) reindexSystemMutation.mutate(reindexTarget);
        }}
      />
    </div>
  );
};
