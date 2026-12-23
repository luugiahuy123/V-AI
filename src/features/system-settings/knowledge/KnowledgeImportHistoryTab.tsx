import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Eye, History, RefreshCw } from 'lucide-react';
import { Badge, Button, Card, Drawer, Select, Skeleton } from '@/components/ui';
import { EmptyState, ErrorState, Pagination } from '@/components/common';
import { aiSystemsDataSourcesService } from '@/services/aiSystemsDataSourcesService';
import {
  aiKnowledgeService,
  extractItemVerificationLevel,
  getImportItemErrors,
  getImportItemWarnings,
  getKnowledgeErrorMessage,
  type KnowledgeImportItemPreviewDto,
} from '@/services/aiKnowledgeService';
import { formatDateTime } from '@/utils/format';
import { cn } from '@/utils/cn';
import {
  ADMIN_PAGINATION_FOOTER_CLASS,
  ADMIN_TABLE_CLASS,
  ADMIN_TBODY_ROW_CLASS,
  ADMIN_THEAD_ROW_CLASS,
  ADMIN_TOOLBAR_CARD_CLASS,
} from '../components/SettingsModuleHeader';
import {
  DiffClassificationBadge,
  ImportStatusBadge,
  VerificationBadge,
} from './knowledgeUiHelpers';
import { ImportItemDetailDrawer } from './ImportItemDetailDrawer';

const PAGE_SIZE = 20;

export const KnowledgeImportHistoryTab: React.FC = () => {
  const [systemPublicId, setSystemPublicId] = useState('all');
  const [page, setPage] = useState(1);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [inspectItem, setInspectItem] = useState<KnowledgeImportItemPreviewDto | null>(null);

  const systemsQuery = useQuery({
    queryKey: ['ai-systems-all'],
    queryFn: ({ signal }) => aiSystemsDataSourcesService.getAllActiveSystems(signal),
    staleTime: 30_000,
  });

  const systemOptions = useMemo(
    () => [
      { value: 'all', label: 'Tất cả hệ thống' },
      ...(systemsQuery.data ?? []).map((s) => ({
        value: s.publicId,
        label: `${s.name} (${s.code})`,
      })),
    ],
    [systemsQuery.data],
  );

  const listQuery = useQuery({
    queryKey: ['ai-knowledge-imports', page, systemPublicId],
    queryFn: ({ signal }) =>
      aiKnowledgeService.getImportsHistory(
        { page, pageSize: PAGE_SIZE, systemPublicId },
        signal,
      ),
    placeholderData: (prev) => prev,
  });

  const detailQuery = useQuery({
    queryKey: ['ai-knowledge-import-detail', detailId ?? ''],
    queryFn: ({ signal }) => aiKnowledgeService.getImportDetail(detailId!, signal),
    enabled: Boolean(detailId),
  });

  const items = listQuery.data?.items ?? [];
  const totalCount = listQuery.data?.totalCount ?? 0;

  return (
    <div className="space-y-4">
      <Card className={ADMIN_TOOLBAR_CARD_CLASS}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="w-full sm:w-80">
            <Select
              options={systemOptions}
              value={systemPublicId}
              onChange={(val) => {
                setSystemPublicId(val);
                setPage(1);
              }}
            />
          </div>
          <Button
            variant="outline"
            size="sm"
            isLoading={listQuery.isFetching && !listQuery.isLoading}
            onClick={() => void listQuery.refetch()}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Làm mới
          </Button>
        </div>
      </Card>

      {listQuery.isLoading ? (
        <Card className="space-y-3 p-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-lg" />
          ))}
        </Card>
      ) : listQuery.isError ? (
        <Card className="p-6">
          <ErrorState
            title="Không thể tải lịch sử nhập kiến thức"
            message={getKnowledgeErrorMessage(listQuery.error)}
            onRetry={() => void listQuery.refetch()}
          />
        </Card>
      ) : items.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<History className="h-6 w-6 text-primary" />}
            title="Chưa có lịch sử nhập kiến thức"
            description="Các lần tải lên và phê duyệt Knowledge Package sẽ được lưu tại đây."
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className={cn(ADMIN_TABLE_CLASS, 'min-w-[920px]')}>
              <thead>
                <tr className={ADMIN_THEAD_ROW_CLASS}>
                  <th className="px-3.5 py-2.5 text-left">Tên tập tin</th>
                  <th className="px-3.5 py-2.5 text-center">Hệ thống</th>
                  <th className="px-3.5 py-2.5 text-center">Phiên bản gói</th>
                  <th className="px-3.5 py-2.5 text-center">Thống kê</th>
                  <th className="px-3.5 py-2.5 text-center">Người thực hiện</th>
                  <th className="px-3.5 py-2.5 text-center">Thời gian</th>
                  <th className="px-3.5 py-2.5 text-center">Trạng thái</th>
                  <th className="px-3.5 py-2.5 text-center">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((item) => (
                  <tr key={item.importPublicId} className={ADMIN_TBODY_ROW_CLASS}>
                    <td className="px-3 py-3 font-medium text-content-primary whitespace-normal break-words">
                      {item.fileName || '—'}
                    </td>
                    <td className="px-3 py-3 text-center text-xs">
                      {item.systemName || item.systemCode || '—'}
                    </td>
                    <td className="px-3 py-3 text-center font-mono text-xs">
                      {item.sourceVersion || '—'}
                    </td>
                    <td className="px-3 py-3 text-center text-xs tabular-nums">
                      Tổng: {item.totalItemCount} • Mới: {item.newCount} • Sửa:{' '}
                      {item.modifiedCount} • Lỗi: {item.invalidItemCount}
                    </td>
                    <td className="px-3 py-3 text-center font-mono text-xs">
                      {item.createdByEmployeeCode || '—'}
                    </td>
                    <td className="px-3 py-3 text-center text-xs tabular-nums">
                      {formatDateTime(item.createdAt)}
                    </td>
                    <td className="px-3 py-3 text-center">
                      <ImportStatusBadge value={item.status} />
                    </td>
                    <td className="px-3 py-3 text-center">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDetailId(item.importPublicId)}
                        leftIcon={<Eye className="h-3.5 w-3.5" />}
                      >
                        Xem
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={ADMIN_PAGINATION_FOOTER_CLASS}>
            <Pagination page={page} pageSize={PAGE_SIZE} total={totalCount} onPageChange={setPage} />
          </div>
        </Card>
      )}

      <Drawer
        open={Boolean(detailId)}
        onClose={() => setDetailId(null)}
        title={detailQuery.data?.fileName || 'Chi tiết lần nhập kiến thức'}
        description={
          detailQuery.data
            ? `Hệ thống: ${detailQuery.data.systemName || detailQuery.data.systemCode} • Tạo lúc: ${formatDateTime(detailQuery.data.createdAt)}`
            : undefined
        }
        widthClassName="max-w-4xl"
      >
        {detailQuery.isLoading ? (
          <Skeleton className="h-48 w-full rounded-xl" />
        ) : detailQuery.isError ? (
          <ErrorState
            title="Không thể tải chi tiết lần nhập"
            message={getKnowledgeErrorMessage(detailQuery.error)}
            onRetry={() => void detailQuery.refetch()}
          />
        ) : detailQuery.data ? (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <ImportStatusBadge value={detailQuery.data.status} />
              <Badge variant="outline">
                {detailQuery.data.isFullScopeSnapshot ? 'Full Scope Snapshot' : 'Import từng phần'}
              </Badge>
              <Badge variant="outline">Tổng: {detailQuery.data.totalItemCount}</Badge>
              <Badge variant="success">Hợp lệ: {detailQuery.data.validItemCount}</Badge>
              <Badge variant="danger">Không hợp lệ: {detailQuery.data.invalidItemCount}</Badge>
              {(detailQuery.data.warningCount ?? 0) > 0 && (
                <Badge variant="warning">Cảnh báo: {detailQuery.data.warningCount}</Badge>
              )}
            </div>

            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full min-w-[780px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-border bg-background/70 font-semibold text-content-secondary">
                    <th className="px-3 py-2">Mã mục</th>
                    <th className="px-3 py-2">Thành phần</th>
                    <th className="px-3 py-2 text-center">Phân loại</th>
                    <th className="px-3 py-2 text-center">Xác minh</th>
                    <th className="px-3 py-2 text-center">Lỗi / Cảnh báo</th>
                    <th className="px-3 py-2 text-center">Trạng thái duyệt</th>
                    <th className="px-3 py-2 text-center">Chi tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(detailQuery.data.items ?? []).map((it) => {
                    const verLevel = extractItemVerificationLevel(it);
                    const errCount = getImportItemErrors(it).length;
                    const warnCount = getImportItemWarnings(it).length;
                    return (
                      <tr key={it.itemId}>
                        <td className="px-3 py-2 font-mono font-medium">
                          {it.knowledgeCode || `#${it.itemIndex}`}
                        </td>
                        <td className="px-3 py-2 text-content-secondary">
                          {it.componentType || 'BusinessKnowledge'}
                        </td>
                        <td className="px-3 py-2 text-center">
                          <DiffClassificationBadge value={it.diffClassification} />
                        </td>
                        <td className="px-3 py-2 text-center">
                          {verLevel ? <VerificationBadge value={verLevel} /> : '—'}
                        </td>
                        <td className="px-3 py-2 text-center">
                          {errCount > 0 && (
                            <Badge variant="danger" className="mr-1">
                              {errCount} lỗi
                            </Badge>
                          )}
                          {warnCount > 0 && (
                            <Badge variant="warning">{warnCount} cảnh báo</Badge>
                          )}
                          {errCount === 0 && warnCount === 0 && '—'}
                        </td>
                        <td className="px-3 py-2 text-center">{it.reviewStatus || '—'}</td>
                        <td className="px-3 py-2 text-center">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setInspectItem(it)}
                            leftIcon={<Eye className="h-3.5 w-3.5" />}
                          >
                            Xem chi tiết
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </Drawer>

      <ImportItemDetailDrawer
        open={Boolean(inspectItem)}
        item={inspectItem}
        onClose={() => setInspectItem(null)}
      />
    </div>
  );
};
