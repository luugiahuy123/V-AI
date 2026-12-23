import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  ArrowUpDown,
  Bot,
  Database,
  Eye,
  KeyRound,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  type DropdownMenuItem,
  RowContextMenu,
  Select,
  Skeleton,
  Switch,
} from '@/components/ui';
import { ConfirmDialog, EmptyState, ErrorState, Pagination, SearchInput } from '@/components/common';
import { useDebounce } from '@/hooks/useDebounce';
import {
  aiSystemsDataSourcesService,
  CONNECTION_TEST_STATUS_META,
  DATA_SOURCE_TYPE_LABELS,
  getSystemsDataSourcesErrorMessage,
  type DataSourceDto,
  type DataSourceType,
} from '@/services/aiSystemsDataSourcesService';
import { toast } from '@/stores/toastStore';
import { cn } from '@/utils/cn';
import { formatDateTime } from '@/utils/format';
import { DataSourceAgentsModal } from './DataSourceAgentsModal';
import { ConnectionTestStatusBadge, DataSourceTypeBadge } from './DataSourceBadges';
import { DataSourceDetailDrawer } from './DataSourceDetailDrawer';
import { DataSourceEditorDrawer } from './DataSourceEditorDrawer';
import { DataSourceReorderModal } from './DataSourceReorderModal';
import {
  ADMIN_PAGINATION_FOOTER_CLASS,
  ADMIN_TABLE_CLASS,
  ADMIN_TBODY_ROW_CLASS,
  ADMIN_THEAD_ROW_CLASS,
  ADMIN_TOOLBAR_CARD_CLASS,
} from './SettingsModuleHeader';
import { DataSourceSecretModal } from './DataSourceSecretModal';

type StatusFilter = 'all' | 'enabled' | 'disabled';

const PAGE_SIZE = 20;

const TYPE_FILTER_OPTIONS = [
  { value: 'all', label: 'Tất cả loại nguồn' },
  { value: 'RestApi', label: DATA_SOURCE_TYPE_LABELS.RestApi },
  { value: 'SqlServerReadOnly', label: DATA_SOURCE_TYPE_LABELS.SqlServerReadOnly },
  { value: 'DocumentStore', label: DATA_SOURCE_TYPE_LABELS.DocumentStore },
];

const STATUS_OPTIONS = [
  { value: 'all', label: 'Tất cả trạng thái' },
  { value: 'enabled', label: 'Đang bật' },
  { value: 'disabled', label: 'Đang tắt' },
];

export interface DataSourcesTabProps {
  systemFilter: string;
  onSystemFilterChange: (systemPublicId: string) => void;
}

export const DataSourcesTab: React.FC<DataSourcesTabProps> = ({
  systemFilter,
  onSystemFilterChange,
}) => {
  const queryClient = useQueryClient();

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 300);
  const [sourceTypeFilter, setSourceTypeFilter] = useState<'all' | DataSourceType>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [includeDeleted, setIncludeDeleted] = useState(false);
  const [page, setPage] = useState(1);

  const [editorState, setEditorState] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    dataSource: DataSourceDto | null;
  }>({ open: false, mode: 'create', dataSource: null });
  const [detailTarget, setDetailTarget] = useState<DataSourceDto | null>(null);
  const [secretTarget, setSecretTarget] = useState<DataSourceDto | null>(null);
  const [agentsTarget, setAgentsTarget] = useState<DataSourceDto | null>(null);
  const [reorderOpen, setReorderOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DataSourceDto | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    dataSource: DataSourceDto;
  } | null>(null);

  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});
  const [testingIds, setTestingIds] = useState<Record<string, boolean>>({});

  const systemsQuery = useQuery({
    queryKey: ['ai-systems-all'],
    queryFn: ({ signal }) => aiSystemsDataSourcesService.getAllActiveSystems(signal),
    staleTime: 30_000,
  });

  const systems = useMemo(() => systemsQuery.data ?? [], [systemsQuery.data]);
  const systemFilterOptions = useMemo(
    () => [
      { value: 'all', label: 'Tất cả hệ thống' },
      ...systems.map((s) => ({ value: s.publicId, label: `${s.name} (${s.code})` })),
    ],
    [systems],
  );

  const isEnabledParam =
    statusFilter === 'enabled' ? true : statusFilter === 'disabled' ? false : undefined;
  const effectiveSystemId = systemFilter && systemFilter !== 'all' ? systemFilter : undefined;
  const effectiveType = sourceTypeFilter !== 'all' ? sourceTypeFilter : undefined;

  const sourcesQuery = useQuery({
    queryKey: [
      'ai-data-sources',
      page,
      PAGE_SIZE,
      debouncedSearch,
      effectiveSystemId,
      effectiveType,
      isEnabledParam,
      includeDeleted,
    ],
    queryFn: ({ signal }) =>
      aiSystemsDataSourcesService.getDataSources(
        {
          page,
          pageSize: PAGE_SIZE,
          search: debouncedSearch,
          systemPublicId: effectiveSystemId,
          sourceType: effectiveType,
          isEnabled: isEnabledParam,
          includeDeleted,
        },
        signal,
      ),
    placeholderData: (prev) => prev,
  });

  const sources = useMemo(() => sourcesQuery.data?.items ?? [], [sourcesQuery.data?.items]);
  const totalCount = sourcesQuery.data?.totalCount ?? 0;

  const nextDefaultOrder = useMemo(() => {
    const activeOrders = sources.filter((s) => !s.isDeleted).map((s) => s.displayOrder);
    return activeOrders.length > 0 ? Math.max(...activeOrders) + 1 : 1;
  }, [sources]);

  const setMapFlag = (
    setter: React.Dispatch<React.SetStateAction<Record<string, boolean>>>,
    id: string,
    flag: boolean,
  ) => {
    setter((prev) => {
      if (flag) return { ...prev, [id]: true };
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['ai-data-sources'] });
    void queryClient.invalidateQueries({ queryKey: ['ai-systems'] });
  };

  const handleToggleStatus = async (ds: DataSourceDto) => {
    if (ds.isDeleted || busyIds[ds.publicId]) return;
    const nextEnabled = !ds.isEnabled;
    setMapFlag(setBusyIds, ds.publicId, true);
    try {
      await aiSystemsDataSourcesService.updateDataSourceStatus(ds.publicId, nextEnabled);
      toast.success(
        nextEnabled
          ? `Đã bật nguồn dữ liệu “${ds.name}”.`
          : `Đã tắt nguồn dữ liệu “${ds.name}”.`,
      );
      invalidateAll();
    } catch (err) {
      toast.error(
        getSystemsDataSourcesErrorMessage(err, 'Không thể thay đổi trạng thái nguồn dữ liệu.'),
      );
    } finally {
      setMapFlag(setBusyIds, ds.publicId, false);
    }
  };

  const handleTestConnection = async (ds: DataSourceDto) => {
    if (ds.isDeleted || testingIds[ds.publicId]) return;
    setMapFlag(setTestingIds, ds.publicId, true);
    try {
      const result = await aiSystemsDataSourcesService.testDataSourceConnection(ds.publicId);
      const statusLabel =
        CONNECTION_TEST_STATUS_META[result.status]?.label ?? result.status;
      const msSuffix = result.responseTimeMs != null ? ` (${result.responseTimeMs} ms)` : '';
      if (result.isSuccess && result.status === 'Succeeded') {
        toast.success(`${ds.name}: ${statusLabel}${msSuffix}.`);
      } else if (result.status === 'NotAllowed') {
        toast.warning(
          `${ds.name}: ${statusLabel}. Vui lòng liên hệ quản trị máy chủ để bổ sung địa chỉ vào danh sách cho phép.`,
        );
      } else if (result.status === 'NotSupported') {
        toast.warning(
          `${ds.name}: ${
            result.message ||
            'Chưa cấu hình đường dẫn kiểm tra kết nối (Health Check Path) hoặc nguồn chưa hỗ trợ kiểm tra tự động.'
          }`,
        );
      } else {
        toast.error(
          `${ds.name}: ${statusLabel}${msSuffix}.${result.message ? ` ${result.message}` : ''}`,
        );
      }

      if (detailTarget?.publicId === ds.publicId) {
        setDetailTarget((prev) =>
          prev
            ? {
                ...prev,
                lastTestStatus: result.status,
                lastTestMessage: result.message,
                lastTestResponseTimeMs: result.responseTimeMs,
                lastTestedAt: result.testedAt,
                lastReadOnlyPermissionVerified: result.readOnlyPermissionVerified,
              }
            : null,
        );
      }
      invalidateAll();
    } catch (err) {
      toast.error(getSystemsDataSourcesErrorMessage(err, 'Không thể kiểm tra kết nối.'));
    } finally {
      setMapFlag(setTestingIds, ds.publicId, false);
    }
  };

  const deleteMutation = useMutation({
    mutationFn: (ds: DataSourceDto) => aiSystemsDataSourcesService.deleteDataSource(ds.publicId),
    onSuccess: (_res, ds) => {
      toast.success(`Đã xóa mềm nguồn dữ liệu “${ds.name}”.`);
      setDeleteTarget(null);
      if (detailTarget?.publicId === ds.publicId) setDetailTarget(null);
      invalidateAll();
    },
    onError: (err) => {
      toast.error(getSystemsDataSourcesErrorMessage(err, 'Không thể xóa nguồn dữ liệu.'));
    },
  });

  const handleRestore = async (ds: DataSourceDto) => {
    if (!ds.isDeleted || busyIds[ds.publicId]) return;
    setMapFlag(setBusyIds, ds.publicId, true);
    try {
      const restored = await aiSystemsDataSourcesService.restoreDataSource(ds.publicId);
      toast.success(`Đã khôi phục nguồn “${restored.name}”. Nguồn vẫn ở trạng thái tắt.`);
      if (detailTarget?.publicId === ds.publicId) setDetailTarget(restored);
      invalidateAll();
    } catch (err) {
      toast.error(getSystemsDataSourcesErrorMessage(err, 'Không thể khôi phục nguồn dữ liệu.'));
    } finally {
      setMapFlag(setBusyIds, ds.publicId, false);
    }
  };

  const buildActions = (ds: DataSourceDto): DropdownMenuItem[] => {
    const busy = Boolean(busyIds[ds.publicId]);
    const testing = Boolean(testingIds[ds.publicId]);

    if (ds.isDeleted) {
      return [
        {
          key: 'detail',
          label: 'Xem chi tiết',
          icon: <Eye className="h-4 w-4" />,
          onClick: () => setDetailTarget(ds),
        },
        {
          key: 'restore',
          label: 'Khôi phục nguồn dữ liệu',
          icon: <RotateCcw className="h-4 w-4" />,
          disabled: busy,
          onClick: () => void handleRestore(ds),
        },
      ];
    }

    const actions: DropdownMenuItem[] = [
      {
        key: 'detail',
        label: 'Xem chi tiết',
        icon: <Eye className="h-4 w-4" />,
        onClick: () => setDetailTarget(ds),
      },
      {
        key: 'edit',
        label: 'Chỉnh sửa',
        icon: <Pencil className="h-4 w-4" />,
        onClick: () => setEditorState({ open: true, mode: 'edit', dataSource: ds }),
      },
      {
        key: 'test',
        label: 'Kiểm tra kết nối',
        icon: <Activity className="h-4 w-4" />,
        disabled: testing,
        onClick: () => void handleTestConnection(ds),
      },
    ];

    if (ds.sourceType !== 'DocumentStore') {
      actions.push({
        key: 'secret',
        label: 'Thay đổi thông tin xác thực',
        icon: <KeyRound className="h-4 w-4" />,
        onClick: () => setSecretTarget(ds),
      });
    }

    actions.push(
      {
        key: 'agents',
        label: 'Trợ lý đang sử dụng',
        icon: <Bot className="h-4 w-4" />,
        onClick: () => setAgentsTarget(ds),
      },
      {
        key: 'toggle',
        label: ds.isEnabled ? 'Tắt nguồn' : 'Bật nguồn',
        icon: <Power className="h-4 w-4" />,
        disabled: busy,
        onClick: () => void handleToggleStatus(ds),
      },
      {
        key: 'delete',
        label: 'Xóa mềm nguồn',
        icon: <Trash2 className="h-4 w-4" />,
        danger: true,
        disabled: busy,
        onClick: () => setDeleteTarget(ds),
      },
    );

    return actions;
  };

  const hasFilter =
    Boolean(debouncedSearch.trim()) ||
    Boolean(effectiveSystemId) ||
    sourceTypeFilter !== 'all' ||
    statusFilter !== 'all' ||
    includeDeleted;

  return (
    <div className="space-y-4">
      <Card className={ADMIN_TOOLBAR_CARD_CLASS}>
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
            <SearchInput
              value={searchInput}
              onChange={(val) => {
                setSearchInput(val);
                setPage(1);
              }}
              placeholder="Tìm theo mã hoặc tên nguồn..."
              className="w-full"
            />
            <Select
              options={systemFilterOptions}
              value={systemFilter || 'all'}
              aria-label="Lọc theo hệ thống"
              onChange={(val) => {
                onSystemFilterChange(val);
                setPage(1);
              }}
            />
            <Select
              options={TYPE_FILTER_OPTIONS}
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
              aria-label="Lọc theo trạng thái"
              onChange={(val) => {
                setStatusFilter(val as StatusFilter);
                setPage(1);
              }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-content-secondary select-none">
              <Switch
                checked={includeDeleted}
                onCheckedChange={(checked) => {
                  setIncludeDeleted(checked);
                  setPage(1);
                }}
              />
              <span>Hiển thị bản ghi đã xóa</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                isLoading={sourcesQuery.isFetching && !sourcesQuery.isLoading}
                onClick={() => void sourcesQuery.refetch()}
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              >
                Làm mới
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={systems.length === 0}
                onClick={() => setReorderOpen(true)}
                leftIcon={<ArrowUpDown className="h-3.5 w-3.5" />}
              >
                Sắp xếp thứ tự
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={systems.length === 0}
                onClick={() => setEditorState({ open: true, mode: 'create', dataSource: null })}
                leftIcon={<Plus className="h-3.5 w-3.5" />}
              >
                Thêm nguồn dữ liệu
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {sourcesQuery.isLoading ? (
        <Card className="space-y-3 p-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-lg" />
          ))}
        </Card>
      ) : sourcesQuery.isError ? (
        <Card className="p-6">
          <ErrorState
            title="Không thể tải danh sách nguồn dữ liệu"
            message={getSystemsDataSourcesErrorMessage(sourcesQuery.error)}
            onRetry={() => void sourcesQuery.refetch()}
          />
        </Card>
      ) : sources.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<Database className="h-6 w-6 text-primary" />}
            title={
              hasFilter
                ? 'Không tìm thấy nguồn dữ liệu phù hợp'
                : 'Chưa có nguồn dữ liệu nào được khai báo'
            }
            description={
              hasFilter
                ? 'Thử thay đổi bộ lọc hệ thống, loại nguồn hoặc từ khóa tìm kiếm.'
                : 'Nhấn “Thêm nguồn dữ liệu” để khai báo REST API, SQL Server chỉ đọc hoặc Kho tài liệu.'
            }
            action={
              <Button
                variant={hasFilter ? 'outline' : 'primary'}
                size="sm"
                onClick={() => {
                  if (hasFilter) {
                    setSearchInput('');
                    onSystemFilterChange('all');
                    setSourceTypeFilter('all');
                    setStatusFilter('all');
                    setIncludeDeleted(false);
                    setPage(1);
                  } else {
                    setEditorState({ open: true, mode: 'create', dataSource: null });
                  }
                }}
              >
                {hasFilter ? 'Xóa bộ lọc' : 'Thêm nguồn dữ liệu'}
              </Button>
            }
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="border-b border-border bg-background/40 px-4 py-2 text-[11px] text-content-secondary">
            Mẹo: Nhấp chuột phải vào một dòng để mở menu thao tác.
          </div>
          <div className="overflow-x-auto">
            <table className={cn(ADMIN_TABLE_CLASS, 'min-w-[960px]')}>
              <thead>
                <tr className={ADMIN_THEAD_ROW_CLASS}>
                  <th className="w-12 px-3.5 py-2.5 text-center">STT</th>
                  <th className="px-3.5 py-2.5 text-left">Mã & Tên nguồn</th>
                  <th className="px-3.5 py-2.5 text-left">Hệ thống</th>
                  <th className="w-40 px-3.5 py-2.5 text-center">Loại nguồn</th>
                  <th className="w-28 px-3.5 py-2.5 text-center">Hoạt động</th>
                  <th className="w-56 px-3.5 py-2.5 text-left">Kiểm tra kết nối gần nhất</th>
                  <th className="w-24 px-3.5 py-2.5 text-center">Trợ lý</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {sources.map((ds, idx) => {
                  const rowNo = (page - 1) * PAGE_SIZE + idx + 1;
                  const busy = Boolean(busyIds[ds.publicId]);

                  return (
                    <tr
                      key={ds.publicId}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setContextMenu({ x: e.clientX, y: e.clientY, dataSource: ds });
                      }}
                      className={cn(
                        ADMIN_TBODY_ROW_CLASS,
                        'cursor-context-menu',
                        ds.isDeleted && 'bg-background/40 opacity-80',
                      )}
                    >
                      <td className="px-3 py-3 text-center text-xs text-content-secondary tabular-nums">
                        {rowNo}
                      </td>
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => setDetailTarget(ds)}
                          className="text-left font-semibold text-content-primary hover:text-primary whitespace-normal break-words"
                        >
                          {ds.name}
                        </button>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <Badge variant="default" className="font-mono text-[11px]">
                            {ds.code}
                          </Badge>
                          <span className="text-[11px] text-content-secondary tabular-nums">
                            #{ds.displayOrder}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs">
                        <div className="font-medium text-content-primary whitespace-normal break-words">
                          {ds.systemName}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1">
                          <span className="font-mono text-[11px] text-content-secondary">
                            {ds.systemCode}
                          </span>
                          {!ds.systemIsEnabled && (
                            <Badge variant="warning" className="text-[10px]">
                              Đang tắt
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-center">
                        <DataSourceTypeBadge type={ds.sourceType} />
                      </td>
                      <td className="px-3 py-3 text-center">
                        {ds.isDeleted ? (
                          <Badge variant="danger">Đã xóa</Badge>
                        ) : (
                          <Switch
                            checked={ds.isEnabled}
                            disabled={busy}
                            onCheckedChange={() => void handleToggleStatus(ds)}
                          />
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <div className="space-y-1">
                          <ConnectionTestStatusBadge status={ds.lastTestStatus} />
                          {(ds.lastTestResponseTimeMs != null || ds.lastTestedAt) && (
                            <div className="text-[11px] text-content-secondary tabular-nums">
                              {ds.lastTestResponseTimeMs != null
                                ? `${ds.lastTestResponseTimeMs} ms`
                                : ''}
                              {ds.lastTestResponseTimeMs != null && ds.lastTestedAt ? ' • ' : ''}
                              {ds.lastTestedAt ? formatDateTime(ds.lastTestedAt) : ''}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => setAgentsTarget(ds)}
                          className="inline-flex items-center justify-center gap-1 rounded-full border border-border bg-background px-2.5 py-1 text-xs font-semibold text-content-primary transition-colors hover:border-primary/40 hover:text-primary tabular-nums"
                        >
                          <Bot className="h-3 w-3" />
                          <span>{ds.assignedAgentCount}</span>
                        </button>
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

      <DataSourceEditorDrawer
        open={editorState.open}
        mode={editorState.mode}
        dataSource={editorState.dataSource}
        systems={systems}
        defaultSystemPublicId={effectiveSystemId}
        defaultDisplayOrder={nextDefaultOrder}
        onClose={() => setEditorState((prev) => ({ ...prev, open: false }))}
      />

      <DataSourceDetailDrawer
        open={Boolean(detailTarget)}
        dataSource={detailTarget}
        isTesting={detailTarget ? Boolean(testingIds[detailTarget.publicId]) : false}
        onClose={() => setDetailTarget(null)}
        onEdit={(ds) => {
          setDetailTarget(null);
          setEditorState({ open: true, mode: 'edit', dataSource: ds });
        }}
        onManageSecret={(ds) => setSecretTarget(ds)}
        onTestConnection={(ds) => void handleTestConnection(ds)}
        onViewAgents={(ds) => setAgentsTarget(ds)}
        onRestore={(ds) => void handleRestore(ds)}
      />

      <DataSourceSecretModal
        open={Boolean(secretTarget)}
        dataSource={secretTarget}
        onClose={() => setSecretTarget(null)}
      />

      <DataSourceAgentsModal
        open={Boolean(agentsTarget)}
        dataSource={agentsTarget}
        onClose={() => setAgentsTarget(null)}
      />

      <DataSourceReorderModal
        open={reorderOpen}
        systems={systems}
        initialSystemPublicId={effectiveSystemId}
        onClose={() => setReorderOpen(false)}
      />

      <RowContextMenu
        open={Boolean(contextMenu)}
        x={contextMenu?.x ?? 0}
        y={contextMenu?.y ?? 0}
        title={contextMenu?.dataSource.name}
        items={contextMenu ? buildActions(contextMenu.dataSource) : []}
        onClose={() => setContextMenu(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xác nhận xóa mềm nguồn dữ liệu?"
        description={
          deleteTarget
            ? `Bạn có chắc chắn muốn xóa mềm nguồn “${deleteTarget.name}” (${deleteTarget.code})? Nguồn sẽ tự động tắt và ngừng hiệu lực đối với ${deleteTarget.assignedAgentCount} trợ lý đang được gán.`
            : ''
        }
        confirmLabel="Xóa mềm"
        cancelLabel="Hủy"
        variant="danger"
        isLoading={deleteMutation.isPending}
        onClose={() => {
          if (!deleteMutation.isPending) setDeleteTarget(null);
        }}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget);
        }}
      />
    </div>
  );
};
