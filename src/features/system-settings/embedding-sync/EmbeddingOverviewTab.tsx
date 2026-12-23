import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity, Cpu, Database, RefreshCw } from 'lucide-react';
import { Badge, Button, Card, Skeleton, Tooltip } from '@/components/ui';
import { ErrorState } from '@/components/common';
import {
  aiEmbeddingSyncService,
  getVectorStoreDisplayName,
  resolveVectorStoreState,
} from '@/services/aiEmbeddingSyncService';
import { getKnowledgeErrorMessage } from '@/services/aiKnowledgeService';
import { formatDateTime } from '@/utils/format';
import { useVisibilityAwarePolling } from './useVisibilityAwarePolling';

export const EmbeddingOverviewTab: React.FC = () => {
  const infraQuery = useQuery({
    queryKey: ['ai-embedding-infrastructure'],
    queryFn: ({ signal }) => aiEmbeddingSyncService.getInfrastructure(signal),
    staleTime: 15_000,
  });

  const collectionsQuery = useQuery({
    queryKey: ['ai-embedding-collections'],
    queryFn: ({ signal }) => aiEmbeddingSyncService.getCollections(signal),
    staleTime: 15_000,
  });

  const statusQuery = useQuery({
    queryKey: ['ai-embedding-status'],
    queryFn: ({ signal }) => aiEmbeddingSyncService.getStatus(signal),
    refetchInterval: (query) => {
      const d = query.state.data;
      const hasActive =
        Boolean(d) &&
        d!.pendingCount + d!.processingCount + d!.outboxPendingCount + d!.outboxProcessingCount > 0;
      return hasActive ? 7000 : false;
    },
  });

  const d = statusQuery.data;
  const hasActiveSync =
    Boolean(d) &&
    d!.pendingCount + d!.processingCount + d!.outboxPendingCount + d!.outboxProcessingCount > 0;

  useVisibilityAwarePolling(hasActiveSync, 7000);

  const infra = infraQuery.data;
  const collections = collectionsQuery.data ?? [];
  const hasCollectionsData = collectionsQuery.isSuccess;
  const initializedCount = hasCollectionsData
    ? collections.filter((c) => c.collectionExists).length
    : null;
  const uninitializedCount = hasCollectionsData
    ? collections.filter((c) => !c.collectionExists).length
    : null;

  return (
    <div className="space-y-5">
      {/* 2 Khu vực trạng thái dịch vụ */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="space-y-3 p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-primary" />
              <Tooltip
                content="Dịch vụ nội bộ chuyển văn bản tiếng Việt thành vector ngữ nghĩa (Embedding BGE-M3)."
                position="top"
              >
                <h3 className="text-sm font-semibold text-content-primary">
                  Dịch vụ chuyển văn bản thành vector
                </h3>
              </Tooltip>
            </div>
            <Button
              variant="outline"
              size="sm"
              isLoading={infraQuery.isFetching}
              onClick={() => void infraQuery.refetch()}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Kiểm tra lại
            </Button>
          </div>

          {infraQuery.isLoading ? (
            <Skeleton className="h-28 w-full rounded-xl" />
          ) : infraQuery.isError ? (
            <ErrorState
              title="Không thể kiểm tra dịch vụ chuyển vector"
              message={getKnowledgeErrorMessage(infraQuery.error)}
              onRetry={() => void infraQuery.refetch()}
            />
          ) : infra ? (
            <div className="space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={infra.embedding.isReachable ? 'success' : 'danger'}>
                  {infra.embedding.isReachable ? 'Kết nối bình thường' : 'Không thể kết nối'}
                </Badge>
                <Badge variant={infra.embedding.isReady ? 'success' : 'warning'}>
                  {infra.embedding.isReady ? 'Sẵn sàng xử lý' : 'Chưa sẵn sàng'}
                </Badge>
                {infra.embedding.status && (
                  <Badge variant="outline">{infra.embedding.status}</Badge>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-background/50 p-3">
                <div>
                  <span className="text-content-secondary">Model: </span>
                  <span className="font-mono font-semibold text-content-primary">
                    {infra.embedding.model || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-content-secondary">Phiên bản: </span>
                  <span className="font-mono text-content-primary">
                    {infra.embedding.revision || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-content-secondary">Số chiều vector: </span>
                  <span className="font-semibold tabular-nums text-content-primary">
                    {infra.embedding.dimension ?? '—'}
                  </span>
                </div>
                <div>
                  <span className="text-content-secondary">Thời gian phản hồi: </span>
                  <span className="font-semibold tabular-nums text-content-primary">
                    {infra.embedding.latencyMs} ms
                  </span>
                </div>
              </div>

              {infra.embedding.errorMessage && (
                <p className="text-danger">{infra.embedding.errorMessage}</p>
              )}
              <div className="text-[11px] text-content-secondary">
                Kiểm tra lúc: {formatDateTime(infra.checkedAtUtc)}
              </div>
            </div>
          ) : null}
        </Card>

        <Card className="space-y-3 p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold text-content-primary">
                Cơ sở dữ liệu Vector (Qdrant)
              </h3>
            </div>
            <Button
              variant="outline"
              size="sm"
              isLoading={infraQuery.isFetching}
              onClick={() => void infraQuery.refetch()}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Kiểm tra lại
            </Button>
          </div>

          {infraQuery.isLoading ? (
            <Skeleton className="h-28 w-full rounded-xl" />
          ) : infraQuery.isError ? (
            <ErrorState
              title="Không thể kiểm tra Qdrant"
              message={getKnowledgeErrorMessage(infraQuery.error)}
              onRetry={() => void infraQuery.refetch()}
            />
          ) : infra ? (
            <div className="space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={infra.qdrant.isReachable ? 'success' : 'danger'}>
                  {infra.qdrant.isReachable ? 'Kết nối bình thường' : 'Không thể kết nối'}
                </Badge>
                <Badge variant={infra.qdrant.isReady ? 'success' : 'warning'}>
                  {infra.qdrant.isReady ? 'Sẵn sàng' : 'Chưa sẵn sàng'}
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-background/50 p-3">
                <div>
                  <span className="text-content-secondary">Phiên bản Qdrant: </span>
                  <span className="font-mono font-semibold text-content-primary">
                    {infra.qdrant.version || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-content-secondary">Thời gian phản hồi: </span>
                  <span className="font-semibold tabular-nums text-content-primary">
                    {infra.qdrant.latencyMs} ms
                  </span>
                </div>
                <div>
                  <span className="text-content-secondary">Kho đang theo dõi: </span>
                  <span className="font-semibold tabular-nums text-content-primary">
                    {hasCollectionsData ? collections.length : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-content-secondary">Kho đã khởi tạo: </span>
                  <span className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {initializedCount ?? '—'}
                  </span>
                </div>
              </div>

              {infra.qdrant.errorMessage && (
                <p className="text-danger">{infra.qdrant.errorMessage}</p>
              )}
              <div className="text-[11px] text-content-secondary">
                Kiểm tra lúc: {formatDateTime(infra.checkedAtUtc)}
              </div>
            </div>
          ) : null}
        </Card>
      </div>

      {/* Dashboard đồng bộ */}
      <Card className="space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold text-content-primary">
              Tổng quan đồng bộ Kho vector theo hệ thống
            </h3>
            {hasActiveSync && <Badge variant="primary">Đang tự động cập nhật (7s)</Badge>}
          </div>
          <Button
            variant="outline"
            size="sm"
            isLoading={statusQuery.isFetching || collectionsQuery.isFetching}
            onClick={() => {
              void statusQuery.refetch();
              void collectionsQuery.refetch();
            }}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Làm mới
          </Button>
        </div>

        {statusQuery.isLoading ? (
          <Skeleton className="h-40 w-full rounded-xl" />
        ) : statusQuery.isError ? (
          <ErrorState
            title="Không thể tải trạng thái đồng bộ"
            message={getKnowledgeErrorMessage(statusQuery.error)}
            onRetry={() => void statusQuery.refetch()}
          />
        ) : d ? (
          <>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-content-secondary">
                  Tiến độ đồng bộ đối tượng kiến thức (theo máy chủ)
                </span>
                <span className="font-bold text-primary tabular-nums">
                  {d.completionRatePercent.toFixed(1)}%
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-background">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-300"
                  style={{ width: `${Math.min(Math.max(d.completionRatePercent, 0), 100)}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7 text-xs">
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3">
                <div className="text-content-secondary">Kho đã khởi tạo</div>
                <div className="mt-1 text-lg font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {initializedCount ?? '—'}
                </div>
              </div>
              <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3">
                <div className="text-content-secondary">Kho chưa khởi tạo</div>
                <div className="mt-1 text-lg font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                  {uninitializedCount ?? '—'}
                </div>
              </div>
              <div className="rounded-xl border border-primary/20 bg-primary-light/40 p-3">
                <div className="text-content-secondary">Tổng bản ghi vector</div>
                <div className="mt-1 text-lg font-bold text-primary tabular-nums">
                  {d.totalVectorsInQdrant}
                </div>
              </div>
              <div className="rounded-xl border border-border bg-background/50 p-3">
                <div className="text-content-secondary">Tổng đối tượng kiến thức</div>
                <div className="mt-1 text-lg font-bold tabular-nums">{d.totalKnowledgeObjects}</div>
              </div>
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3">
                <div className="text-content-secondary">Đã đồng bộ</div>
                <div className="mt-1 text-lg font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {d.indexedCount}
                </div>
              </div>
              <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3">
                <div className="text-content-secondary">Chờ / Đang xử lý</div>
                <div className="mt-1 text-lg font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                  {d.pendingCount + d.processingCount}
                </div>
              </div>
              <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-3">
                <div className="text-content-secondary">Thất bại</div>
                <div className="mt-1 text-lg font-bold text-danger tabular-nums">
                  {d.failedCount}
                </div>
              </div>
            </div>

            {collections.length > 0 && (
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-border bg-background/70 font-semibold text-content-secondary">
                      <th className="px-3 py-2.5">Hệ thống nghiệp vụ</th>
                      <th className="px-3 py-2.5">Kho vector</th>
                      <th className="px-3 py-2.5 text-right">Đối tượng</th>
                      <th className="px-3 py-2.5 text-right">Đã đồng bộ</th>
                      <th className="px-3 py-2.5 text-right">Chờ xử lý</th>
                      <th className="px-3 py-2.5 text-right">Thất bại</th>
                      <th className="px-3 py-2.5 text-right">Bản ghi vector</th>
                      <th className="px-3 py-2.5 text-center">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {collections.map((c) => {
                      const stateMeta = resolveVectorStoreState(c);
                      return (
                        <tr key={c.collectionName}>
                          <td className="px-3 py-2.5">
                            <div className="font-semibold text-content-primary whitespace-normal break-words">
                              {getVectorStoreDisplayName(c)}
                            </div>
                            {c.systemCode && (
                              <div className="font-mono text-[11px] text-content-secondary">
                                {c.systemCode}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-content-secondary">
                            {c.collectionName}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums">
                            {c.totalKnowledgeObjects}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-emerald-700 dark:text-emerald-400">
                            {c.indexedObjectsCount}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums">
                            {c.pendingObjectsCount}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-danger">
                            {c.failedObjectsCount}
                          </td>
                          <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-primary">
                            {c.pointsCount}
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <Badge variant={stateMeta.variant}>{stateMeta.label}</Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        ) : null}
      </Card>
    </div>
  );
};
