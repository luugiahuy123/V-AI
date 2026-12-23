import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BookOpen,
  Cpu,
  Database,
  FileCode2,
  FolderKanban,
  Layers,
  RefreshCw,
  Table2,
} from 'lucide-react';
import { Badge, Button, Card, Select, Skeleton, Tooltip } from '@/components/ui';
import { ErrorState } from '@/components/common';
import { aiSystemsDataSourcesService } from '@/services/aiSystemsDataSourcesService';
import { aiKnowledgeService, getKnowledgeErrorMessage } from '@/services/aiKnowledgeService';
import { aiKnowledgeCatalogService } from '@/services/aiKnowledgeCatalogService';
import { aiEmbeddingSyncService } from '@/services/aiEmbeddingSyncService';

export interface KnowledgeOverviewTabProps {
  onNavigateTab: (tab: string) => void;
  onNavigateEmbedding: () => void;
}

export const KnowledgeOverviewTab: React.FC<KnowledgeOverviewTabProps> = ({
  onNavigateTab,
  onNavigateEmbedding,
}) => {
  const [selectedSystemId, setSelectedSystemId] = useState<string>('all');

  const systemsQuery = useQuery({
    queryKey: ['ai-systems-all'],
    queryFn: ({ signal }) => aiSystemsDataSourcesService.getAllActiveSystems(signal),
    staleTime: 30_000,
  });

  const systems = useMemo(() => systemsQuery.data ?? [], [systemsQuery.data]);
  const selectedSystem = useMemo(
    () => systems.find((s) => s.publicId === selectedSystemId) ?? null,
    [systems, selectedSystemId],
  );
  const systemCodeFilter = selectedSystem?.code;
  const systemPublicIdFilter = selectedSystem?.publicId;

  const systemOptions = useMemo(
    () => [
      { value: 'all', label: 'Tất cả hệ thống nghiệp vụ' },
      ...systems.map((s) => ({ value: s.publicId, label: `${s.name} (${s.code})` })),
    ],
    [systems],
  );

  const overviewQuery = useQuery({
    queryKey: ['knowledge-hub-overview', selectedSystemId, systemCodeFilter],
    queryFn: async ({ signal }) => {
      const [
        domainsRes,
        knowledgeAllRes,
        knowledgePublishedRes,
        knowledgeDraftRes,
        knowledgeArchivedRes,
        dictionaryRes,
        patternsRes,
        syncStatusRes,
      ] = await Promise.allSettled([
        aiKnowledgeCatalogService.getBusinessDomains(
          { page: 1, pageSize: 1, systemCode: systemCodeFilter },
          signal,
        ),
        aiKnowledgeService.getKnowledgeList(
          { page: 1, pageSize: 1, systemPublicId: systemPublicIdFilter },
          signal,
        ),
        aiKnowledgeService.getKnowledgeList(
          { page: 1, pageSize: 1, systemPublicId: systemPublicIdFilter, status: 'Published' },
          signal,
        ),
        aiKnowledgeService.getKnowledgeList(
          { page: 1, pageSize: 1, systemPublicId: systemPublicIdFilter, status: 'Draft' },
          signal,
        ),
        aiKnowledgeService.getKnowledgeList(
          { page: 1, pageSize: 1, systemPublicId: systemPublicIdFilter, status: 'Archived' },
          signal,
        ),
        aiKnowledgeCatalogService.getDataDictionary(
          { page: 1, pageSize: 1, systemCode: systemCodeFilter },
          signal,
        ),
        aiKnowledgeCatalogService.getQueryPatterns(
          { page: 1, pageSize: 1, systemCode: systemCodeFilter },
          signal,
        ),
        aiEmbeddingSyncService.getStatus(signal),
      ]);

      return {
        domainsCount: domainsRes.status === 'fulfilled' ? domainsRes.value.totalCount : null,
        knowledgeTotal:
          knowledgeAllRes.status === 'fulfilled' ? knowledgeAllRes.value.totalCount : null,
        knowledgePublished:
          knowledgePublishedRes.status === 'fulfilled'
            ? knowledgePublishedRes.value.totalCount
            : null,
        knowledgeDraft:
          knowledgeDraftRes.status === 'fulfilled' ? knowledgeDraftRes.value.totalCount : null,
        knowledgeArchived:
          knowledgeArchivedRes.status === 'fulfilled'
            ? knowledgeArchivedRes.value.totalCount
            : null,
        dictionaryCount:
          dictionaryRes.status === 'fulfilled' ? dictionaryRes.value.totalCount : null,
        patternsCount: patternsRes.status === 'fulfilled' ? patternsRes.value.totalCount : null,
        syncStatus: syncStatusRes.status === 'fulfilled' ? syncStatusRes.value : null,
      };
    },
  });

  const stats = overviewQuery.data;

  const statCards = [
    {
      label: 'Hệ thống nghiệp vụ',
      value: selectedSystem ? 1 : systems.length,
      icon: Layers,
      accent: 'text-primary',
      onClick: undefined,
    },
    {
      label: 'Danh mục nghiệp vụ',
      value: stats?.domainsCount ?? '—',
      icon: FolderKanban,
      accent: 'text-sky-600 dark:text-sky-400',
      onClick: () => onNavigateTab('domains'),
    },
    {
      label: 'Kiến thức nghiệp vụ',
      value: stats?.knowledgeTotal ?? '—',
      icon: BookOpen,
      accent: 'text-emerald-600 dark:text-emerald-400',
      onClick: () => onNavigateTab('knowledge'),
    },
    {
      label: 'Bảng và View (Từ điển)',
      value: stats?.dictionaryCount ?? '—',
      icon: Table2,
      accent: 'text-violet-600 dark:text-violet-400',
      onClick: () => onNavigateTab('dictionary'),
    },
    {
      label: 'Mẫu truy vấn',
      value: stats?.patternsCount ?? '—',
      icon: FileCode2,
      accent: 'text-amber-600 dark:text-amber-400',
      onClick: () => onNavigateTab('query-patterns'),
    },
  ];

  return (
    <div className="space-y-5">
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="w-full sm:w-80">
            <Select
              label="Lọc thống kê theo hệ thống nghiệp vụ"
              options={systemOptions}
              value={selectedSystemId}
              onChange={setSelectedSystemId}
            />
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              isLoading={overviewQuery.isFetching}
              onClick={() => void overviewQuery.refetch()}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Làm mới thống kê
            </Button>
          </div>
        </div>
      </Card>

      {overviewQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
      ) : overviewQuery.isError ? (
        <Card className="p-6">
          <ErrorState
            title="Không thể tải thống kê tổng quan"
            message={getKnowledgeErrorMessage(overviewQuery.error)}
            onRetry={() => void overviewQuery.refetch()}
          />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {statCards.map((card) => {
              const Icon = card.icon;
              return (
                <Card
                  key={card.label}
                  className={
                    card.onClick
                      ? 'cursor-pointer p-4 transition-colors hover:border-primary/40'
                      : 'p-4'
                  }
                  onClick={card.onClick}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-medium text-content-secondary">{card.label}</span>
                    <Icon className={`h-4 w-4 shrink-0 ${card.accent}`} />
                  </div>
                  <div className="mt-2 text-2xl font-bold text-content-primary tabular-nums">
                    {card.value}
                  </div>
                </Card>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Trạng thái xuất bản kiến thức */}
            <Card className="space-y-4 p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-content-primary">
                  Trạng thái kiến thức nghiệp vụ
                </h3>
                <Badge variant="outline">Dữ liệu thực tế từ máy chủ</Badge>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3">
                  <div className="text-xs text-content-secondary">Đã xuất bản</div>
                  <div className="mt-1 text-xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {stats?.knowledgePublished ?? '—'}
                  </div>
                </div>
                <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3">
                  <div className="text-xs text-content-secondary">Bản nháp</div>
                  <div className="mt-1 text-xl font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                    {stats?.knowledgeDraft ?? '—'}
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-background/60 p-3">
                  <div className="text-xs text-content-secondary">Đang lưu trữ</div>
                  <div className="mt-1 text-xl font-bold text-content-primary tabular-nums">
                    {stats?.knowledgeArchived ?? '—'}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-border bg-background/50 px-3 py-2.5 text-xs">
                <div className="flex items-center gap-2 text-content-secondary">
                  <Database className="h-4 w-4 text-primary" />
                  <span>Tổng số cột trong Từ điển dữ liệu:</span>
                </div>
                <Tooltip
                  content="Tổng số cột toàn hệ thống sẽ hiển thị khi máy chủ bổ sung API thống kê tương ứng."
                  position="top"
                >
                  <span className="font-semibold text-content-primary tabular-nums">—</span>
                </Tooltip>
              </div>
            </Card>

            {/* Tình trạng đồng bộ Vector */}
            <Card className="space-y-4 p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-primary" />
                  <h3 className="text-sm font-semibold text-content-primary">
                    Tình trạng đồng bộ Vector (Toàn hệ thống)
                  </h3>
                </div>
                <Button variant="outline" size="sm" onClick={onNavigateEmbedding}>
                  Mở Embedding & Qdrant
                </Button>
              </div>

              {stats?.syncStatus ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-content-secondary">
                      Tiến độ đồng bộ ({stats.syncStatus.indexedCount}/
                      {stats.syncStatus.indexableObjects} đối tượng được lập chỉ mục)
                    </span>
                    <span className="font-semibold text-primary tabular-nums">
                      {stats.syncStatus.completionRatePercent.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-background">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-300"
                      style={{
                        width: `${Math.min(Math.max(stats.syncStatus.completionRatePercent, 0), 100)}%`,
                      }}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
                    <div className="rounded-lg border border-border bg-background/50 p-2.5">
                      <div className="text-content-secondary">Tổng bản ghi vector</div>
                      <div className="mt-0.5 text-sm font-bold text-content-primary tabular-nums">
                        {stats.syncStatus.totalVectorsInQdrant}
                      </div>
                    </div>
                    <div className="rounded-lg border border-border bg-background/50 p-2.5">
                      <div className="text-content-secondary">Chờ xử lý</div>
                      <div className="mt-0.5 text-sm font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                        {stats.syncStatus.pendingCount + stats.syncStatus.processingCount}
                      </div>
                    </div>
                    <div className="rounded-lg border border-border bg-background/50 p-2.5">
                      <div className="text-content-secondary">Lỗi thời</div>
                      <div className="mt-0.5 text-sm font-bold text-content-primary tabular-nums">
                        {stats.syncStatus.outdatedCount}
                      </div>
                    </div>
                    <div className="rounded-lg border border-border bg-background/50 p-2.5">
                      <div className="text-content-secondary">Thất bại</div>
                      <div className="mt-0.5 text-sm font-bold text-danger tabular-nums">
                        {stats.syncStatus.failedCount}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-content-secondary">
                  Không lấy được trạng thái đồng bộ Vector từ máy chủ.
                </p>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
};
