import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Database,
  Link2,
  Link2Off,
  RefreshCw,
} from 'lucide-react';
import { Badge, Button, Checkbox, Drawer, Select, Skeleton, Tabs } from '@/components/ui';
import { ConfirmDialog, EmptyState, ErrorState, Pagination, SearchInput } from '@/components/common';
import { useDebounce } from '@/hooks/useDebounce';
import type { AiAgentDto } from '@/services/aiAgentsService';
import {
  aiSystemsDataSourcesService,
  DATA_SOURCE_TYPE_LABELS,
  getSystemsDataSourcesErrorMessage,
  type AgentDataSourceItemDto,
  type BatchDataSourceAllocationResultDto,
  type DataSourceType,
} from '@/services/aiSystemsDataSourcesService';
import { toast } from '@/stores/toastStore';
import { cn } from '@/utils/cn';
import { AgentIcon } from './AgentIconPicker';
import { DataSourceTypeBadge } from './DataSourceBadges';

type AllocationTab = 'assigned' | 'unassigned';
type StatusFilter = 'all' | 'enabled' | 'disabled';

const PAGE_SIZE = 20;

const TYPE_OPTIONS = [
  { value: 'all', label: 'Tất cả loại nguồn' },
  { value: 'RestApi', label: DATA_SOURCE_TYPE_LABELS.RestApi },
  { value: 'SqlServerReadOnly', label: DATA_SOURCE_TYPE_LABELS.SqlServerReadOnly },
  { value: 'DocumentStore', label: DATA_SOURCE_TYPE_LABELS.DocumentStore },
];

const STATUS_OPTIONS = [
  { value: 'all', label: 'Tất cả trạng thái nguồn' },
  { value: 'enabled', label: 'Nguồn đang bật' },
  { value: 'disabled', label: 'Nguồn đang tắt' },
];

export interface AgentDataSourcesDrawerProps {
  open: boolean;
  agent: AiAgentDto | null;
  onClose: () => void;
}

function getEffectiveStateBadge(
  item: AgentDataSourceItemDto,
  agentIsEnabled: boolean,
  isAssigned: boolean,
): { label: string; variant: 'success' | 'warning' | 'default' | 'danger' | 'outline' } {
  // Trạng thái gán xác định theo danh sách (assigned/unassigned), không dựa vào isAssigned từ API.
  if (!isAssigned) {
    return { label: 'Chưa gán', variant: 'default' };
  }
  if (item.isEffectivelyAvailable) {
    return { label: 'Có hiệu lực', variant: 'success' };
  }
  if (!agentIsEnabled || !item.agentIsEnabled) {
    return { label: 'Trợ lý đang tắt', variant: 'warning' };
  }
  if (!item.systemIsEnabled) {
    return { label: 'Hệ thống đang tắt', variant: 'warning' };
  }
  if (!item.isEnabled) {
    return { label: 'Nguồn đang tắt', variant: 'warning' };
  }
  return { label: 'Không có hiệu lực', variant: 'outline' };
}

export const AgentDataSourcesDrawer: React.FC<AgentDataSourcesDrawerProps> = ({
  open,
  agent,
  onClose,
}) => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<AllocationTab>('assigned');
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 300);
  const [systemFilter, setSystemFilter] = useState('all');
  const [sourceTypeFilter, setSourceTypeFilter] = useState<'all' | DataSourceType>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [page, setPage] = useState(1);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [batchFeedback, setBatchFeedback] = useState<{
    action: 'assign' | 'revoke';
    result: BatchDataSourceAllocationResultDto;
  } | null>(null);
  const [showFailureDetails, setShowFailureDetails] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<{ ids: string[]; label?: string } | null>(null);

  const agentId = agent?.publicId ?? '';

  useEffect(() => {
    if (!open) return;
    setActiveTab('assigned');
    setSearchInput('');
    setSystemFilter('all');
    setSourceTypeFilter('all');
    setStatusFilter('all');
    setPage(1);
    setSelectedIds([]);
    setBatchFeedback(null);
    setShowFailureDetails(false);
    setRevokeTarget(null);
  }, [open, agentId]);

  useEffect(() => {
    setSelectedIds([]);
  }, [activeTab, page, debouncedSearch, systemFilter, sourceTypeFilter, statusFilter]);

  const systemsQuery = useQuery({
    queryKey: ['ai-systems-all'],
    queryFn: ({ signal }) => aiSystemsDataSourcesService.getAllActiveSystems(signal),
    enabled: open,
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

  const effectiveSystemId = systemFilter !== 'all' ? systemFilter : undefined;
  const effectiveType = sourceTypeFilter !== 'all' ? sourceTypeFilter : undefined;
  const effectiveEnabled =
    statusFilter === 'enabled' ? true : statusFilter === 'disabled' ? false : undefined;

  const queryParams = useMemo(
    () => ({
      page,
      pageSize: PAGE_SIZE,
      search: debouncedSearch,
      systemPublicId: effectiveSystemId,
      sourceType: effectiveType,
      isEnabled: effectiveEnabled,
    }),
    [page, debouncedSearch, effectiveSystemId, effectiveType, effectiveEnabled],
  );

  const assignedQuery = useQuery({
    queryKey: ['ai-agent-data-sources', agentId, 'assigned', queryParams],
    queryFn: ({ signal }) =>
      aiSystemsDataSourcesService.getAgentAssignedDataSources(agentId, queryParams, signal),
    enabled: open && Boolean(agentId) && activeTab === 'assigned',
    staleTime: 0,
  });

  const unassignedQuery = useQuery({
    queryKey: ['ai-agent-data-sources', agentId, 'unassigned', queryParams],
    queryFn: ({ signal }) =>
      aiSystemsDataSourcesService.getAgentUnassignedDataSources(agentId, queryParams, signal),
    enabled: open && Boolean(agentId) && activeTab === 'unassigned',
    staleTime: 0,
  });

  const activeQuery = activeTab === 'assigned' ? assignedQuery : unassignedQuery;
  const rows = useMemo(() => activeQuery.data?.items ?? [], [activeQuery.data?.items]);
  const totalCount = activeQuery.data?.totalCount ?? 0;

  const assignedCountBadge =
    assignedQuery.data?.totalAssignedCount ?? unassignedQuery.data?.totalAssignedCount ?? undefined;
  const unassignedCountBadge =
    unassignedQuery.data?.totalUnassignedCount ??
    assignedQuery.data?.totalUnassignedCount ??
    undefined;

  const pageIds = useMemo(() => rows.map((r) => r.dataSourcePublicId), [rows]);
  const allSelectedOnPage =
    pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));

  const toggleSelectAllOnPage = (checked: boolean) => {
    setSelectedIds(checked ? pageIds : []);
  };

  const toggleRow = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      if (checked) return prev.includes(id) ? prev : [...prev, id];
      return prev.filter((item) => item !== id);
    });
  };

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['ai-agent-data-sources', agentId] });
    void queryClient.invalidateQueries({ queryKey: ['ai-data-sources'] });
    void queryClient.invalidateQueries({ queryKey: ['ai-data-source-agents'] });
  };

  const formatSummary = (
    action: 'assign' | 'revoke',
    result: BatchDataSourceAllocationResultDto,
  ) => {
    const verb = action === 'assign' ? 'gán' : 'thu hồi';
    const parts = [`Đã ${verb} ${result.succeededCount}/${result.requestedCount} nguồn dữ liệu`];
    if (result.skippedCount > 0) parts.push(`bỏ qua ${result.skippedCount}`);
    if (result.failedCount > 0) parts.push(`thất bại ${result.failedCount}`);
    return `${parts.join(', ')}.`;
  };

  const assignMutation = useMutation({
    mutationFn: (ids: string[]) =>
      aiSystemsDataSourcesService.assignAgentDataSources(agentId, ids),
    onSuccess: (result) => {
      setBatchFeedback({ action: 'assign', result });
      setShowFailureDetails(result.failedCount > 0);
      setSelectedIds([]);
      if (result.failedCount > 0) {
        toast.warning(formatSummary('assign', result));
      } else {
        toast.success(formatSummary('assign', result));
      }
      invalidateAll();
    },
    onError: (err) => {
      toast.error(getSystemsDataSourcesErrorMessage(err, 'Không thể gán nguồn dữ liệu.'));
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (ids: string[]) =>
      aiSystemsDataSourcesService.revokeAgentDataSources(agentId, ids),
    onSuccess: (result) => {
      setBatchFeedback({ action: 'revoke', result });
      setShowFailureDetails(result.failedCount > 0);
      setSelectedIds([]);
      setRevokeTarget(null);
      if (result.failedCount > 0) {
        toast.warning(formatSummary('revoke', result));
      } else {
        toast.success(formatSummary('revoke', result));
      }
      invalidateAll();
    },
    onError: (err) => {
      toast.error(getSystemsDataSourcesErrorMessage(err, 'Không thể thu hồi nguồn dữ liệu.'));
    },
  });

  if (!agent) return null;

  const isMutating = assignMutation.isPending || revokeMutation.isPending;

  return (
    <>
      <Drawer
        open={open}
        onClose={() => {
          if (!isMutating) onClose();
        }}
        title={`Nguồn dữ liệu – ${agent.name}`}
        description={`Mã trợ lý: ${agent.code}`}
        widthClassName="max-w-4xl"
        footer={
          <Button variant="outline" onClick={onClose} disabled={isMutating}>
            Đóng
          </Button>
        }
      >
        <div className="space-y-4">
          {/* Agent Header Summary */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background/60 p-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary-light text-primary">
                <AgentIcon name={agent.icon} className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-content-primary">{agent.name}</span>
                  <Badge variant="default" className="font-mono text-[11px]">
                    {agent.code}
                  </Badge>
                  {agent.isEnabled ? (
                    <Badge variant="success">Đang bật</Badge>
                  ) : (
                    <Badge variant="warning">Đang tắt</Badge>
                  )}
                </div>
                {!agent.isEnabled && (
                  <p className="mt-0.5 text-xs text-amber-700 dark:text-amber-300">
                    Trợ lý đang tắt. Bạn vẫn có thể gán nguồn dữ liệu trước khi kích hoạt trợ lý.
                  </p>
                )}
              </div>
            </div>
          </div>

          <Tabs
            activeKey={activeTab}
            onChange={(key) => {
              setActiveTab(key as AllocationTab);
              setPage(1);
            }}
            items={[
              {
                key: 'assigned',
                label: 'Đã gán',
                badge: assignedCountBadge,
              },
              {
                key: 'unassigned',
                label: 'Chưa gán',
                badge: unassignedCountBadge,
              },
            ]}
          />

          {/* Batch Result Banner */}
          {batchFeedback && (
            <div
              className={cn(
                'rounded-lg border p-3 text-xs',
                batchFeedback.result.failedCount > 0
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200'
                  : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200',
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium">
                  {formatSummary(batchFeedback.action, batchFeedback.result)}
                </span>
                {batchFeedback.result.failures.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowFailureDetails((v) => !v)}
                    className="inline-flex items-center gap-1 font-semibold underline"
                  >
                    <span>Chi tiết lỗi ({batchFeedback.result.failures.length})</span>
                    {showFailureDetails ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
              </div>
              {showFailureDetails && batchFeedback.result.failures.length > 0 && (
                <ul className="mt-2 space-y-1 border-t border-current/15 pt-2">
                  {batchFeedback.result.failures.map((f, i) => (
                    <li key={`${f.dataSourcePublicId}-${i}`} className="flex items-start gap-1.5">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>
                        <strong>{f.name || f.code || f.dataSourcePublicId}</strong>: {f.reason}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Filters */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <SearchInput
              value={searchInput}
              onChange={(val) => {
                setSearchInput(val);
                setPage(1);
              }}
              placeholder="Tìm mã hoặc tên nguồn..."
            />
            <Select
              options={systemOptions}
              value={systemFilter}
              aria-label="Lọc theo hệ thống"
              onChange={(val) => {
                setSystemFilter(val);
                setPage(1);
              }}
            />
            <Select
              options={TYPE_OPTIONS}
              value={sourceTypeFilter}
              aria-label="Lọc theo loại nguồn"
              onChange={(val) => {
                setSourceTypeFilter(val as 'all' | DataSourceType);
                setPage(1);
              }}
            />
            <Select
              options={STATUS_OPTIONS}
              value={statusFilter}
              aria-label="Lọc theo trạng thái nguồn"
              onChange={(val) => {
                setStatusFilter(val as StatusFilter);
                setPage(1);
              }}
            />
          </div>

          {/* Bulk Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background/50 px-3 py-2">
            <div className="text-xs text-content-secondary">
              Đã chọn <strong className="text-content-primary tabular-nums">{selectedIds.length}</strong>{' '}
              nguồn trên trang hiện tại
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                isLoading={activeQuery.isFetching && !activeQuery.isLoading}
                onClick={() => void activeQuery.refetch()}
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              >
                Làm mới
              </Button>
              {activeTab === 'unassigned' ? (
                <Button
                  variant="primary"
                  size="sm"
                  disabled={selectedIds.length === 0 || isMutating}
                  isLoading={assignMutation.isPending}
                  leftIcon={<Link2 className="h-3.5 w-3.5" />}
                  onClick={() => assignMutation.mutate(selectedIds)}
                >
                  Gán đã chọn
                </Button>
              ) : (
                <Button
                  variant="danger"
                  size="sm"
                  disabled={selectedIds.length === 0 || isMutating}
                  isLoading={revokeMutation.isPending}
                  leftIcon={<Link2Off className="h-3.5 w-3.5" />}
                  onClick={() => setRevokeTarget({ ids: selectedIds })}
                >
                  Thu hồi đã chọn
                </Button>
              )}
            </div>
          </div>

          {/* Table */}
          {activeQuery.isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full rounded-lg" />
              ))}
            </div>
          ) : activeQuery.isError ? (
            <ErrorState
              title="Không thể tải danh sách nguồn dữ liệu"
              message={getSystemsDataSourcesErrorMessage(activeQuery.error)}
              onRetry={() => void activeQuery.refetch()}
            />
          ) : rows.length === 0 ? (
            <EmptyState
              icon={<Database className="h-6 w-6 text-primary" />}
              title={
                activeTab === 'assigned'
                  ? 'Chưa có nguồn dữ liệu nào được gán'
                  : 'Không còn nguồn dữ liệu chưa gán phù hợp'
              }
              description={
                activeTab === 'assigned'
                  ? 'Chuyển sang tab “Chưa gán” để phân bổ nguồn dữ liệu cho trợ lý này.'
                  : 'Thử thay đổi bộ lọc hệ thống, loại nguồn hoặc từ khóa tìm kiếm.'
              }
            />
          ) : (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-background/70 font-semibold text-content-secondary">
                    <th className="w-10 px-3 py-2.5 text-center">
                      <Checkbox
                        checked={allSelectedOnPage}
                        onChange={(e) => toggleSelectAllOnPage(e.target.checked)}
                      />
                    </th>
                    <th className="px-3 py-2.5">Nguồn dữ liệu</th>
                    <th className="px-3 py-2.5">Hệ thống</th>
                    <th className="w-36 px-3 py-2.5 text-center">Loại nguồn</th>
                    <th className="w-44 px-3 py-2.5 text-center">Trạng thái hiệu lực</th>
                    <th className="w-24 px-3 py-2.5 text-center">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((item) => {
                    const checked = selectedIds.includes(item.dataSourcePublicId);
                    const badgeMeta = getEffectiveStateBadge(
                      item,
                      agent.isEnabled,
                      activeTab === 'assigned',
                    );
                    return (
                      <tr key={item.dataSourcePublicId} className="hover:bg-background/50">
                        <td className="px-3 py-2.5 text-center">
                          <Checkbox
                            checked={checked}
                            onChange={(e) => toggleRow(item.dataSourcePublicId, e.target.checked)}
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-content-primary whitespace-normal break-words">
                            {item.name}
                          </div>
                          <span className="font-mono text-[11px] text-content-secondary">
                            {item.code}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="text-content-primary whitespace-normal break-words">
                            {item.systemName}
                          </div>
                          <span className="font-mono text-[11px] text-content-secondary">
                            {item.systemCode}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <DataSourceTypeBadge type={item.sourceType} />
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <Badge variant={badgeMeta.variant} className="text-[11px]">
                            {badgeMeta.label}
                          </Badge>
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          {activeTab === 'unassigned' ? (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={isMutating}
                              onClick={() => assignMutation.mutate([item.dataSourcePublicId])}
                            >
                              Gán
                            </Button>
                          ) : (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-danger hover:bg-danger/10 hover:text-danger"
                              disabled={isMutating}
                              onClick={() =>
                                setRevokeTarget({
                                  ids: [item.dataSourcePublicId],
                                  label: item.name,
                                })
                              }
                            >
                              Thu hồi
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {totalCount > 0 && (
            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              total={totalCount}
              onPageChange={setPage}
            />
          )}
        </div>
      </Drawer>

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        title="Xác nhận thu hồi nguồn dữ liệu?"
        description={
          revokeTarget
            ? revokeTarget.label
              ? `Bạn có chắc chắn muốn thu hồi nguồn “${revokeTarget.label}” khỏi trợ lý “${agent.name}”?`
              : `Bạn có chắc chắn muốn thu hồi ${revokeTarget.ids.length} nguồn dữ liệu đã chọn khỏi trợ lý “${agent.name}”?`
            : ''
        }
        confirmLabel="Thu hồi"
        cancelLabel="Hủy"
        variant="danger"
        isLoading={revokeMutation.isPending}
        onClose={() => {
          if (!revokeMutation.isPending) setRevokeTarget(null);
        }}
        onConfirm={() => {
          if (revokeTarget) revokeMutation.mutate(revokeTarget.ids);
        }}
      />
    </>
  );
};
