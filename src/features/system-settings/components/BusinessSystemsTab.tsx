import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowUpDown,
  Database,
  ExternalLink,
  Eye,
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
  getSystemsDataSourcesErrorMessage,
  type BusinessSystemDto,
} from '@/services/aiSystemsDataSourcesService';
import { toast } from '@/stores/toastStore';
import { cn } from '@/utils/cn';
import { AgentIcon } from './AgentIconPicker';
import { BusinessSystemDetailDrawer } from './BusinessSystemDetailDrawer';
import { BusinessSystemEditorDrawer } from './BusinessSystemEditorDrawer';
import { BusinessSystemReorderModal } from './BusinessSystemReorderModal';
import {
  ADMIN_PAGINATION_FOOTER_CLASS,
  ADMIN_TABLE_CLASS,
  ADMIN_TBODY_ROW_CLASS,
  ADMIN_THEAD_ROW_CLASS,
  ADMIN_TOOLBAR_CARD_CLASS,
} from './SettingsModuleHeader';

type StatusFilter = 'all' | 'enabled' | 'disabled';

const PAGE_SIZE = 20;

const STATUS_OPTIONS = [
  { value: 'all', label: 'Tất cả trạng thái' },
  { value: 'enabled', label: 'Đang bật' },
  { value: 'disabled', label: 'Đang tắt' },
];

export interface BusinessSystemsTabProps {
  onSelectSystemDataSources: (system: BusinessSystemDto) => void;
}

export const BusinessSystemsTab: React.FC<BusinessSystemsTabProps> = ({
  onSelectSystemDataSources,
}) => {
  const queryClient = useQueryClient();

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 300);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [includeDeleted, setIncludeDeleted] = useState(false);
  const [page, setPage] = useState(1);

  const [editorState, setEditorState] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    system: BusinessSystemDto | null;
  }>({ open: false, mode: 'create', system: null });
  const [detailTarget, setDetailTarget] = useState<BusinessSystemDto | null>(null);
  const [reorderOpen, setReorderOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BusinessSystemDto | null>(null);
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    system: BusinessSystemDto;
  } | null>(null);

  const isEnabledParam =
    statusFilter === 'enabled' ? true : statusFilter === 'disabled' ? false : undefined;

  const systemsQuery = useQuery({
    queryKey: ['ai-systems', page, PAGE_SIZE, debouncedSearch, isEnabledParam, includeDeleted],
    queryFn: ({ signal }) =>
      aiSystemsDataSourcesService.getSystems(
        {
          page,
          pageSize: PAGE_SIZE,
          search: debouncedSearch,
          isEnabled: isEnabledParam,
          includeDeleted,
        },
        signal,
      ),
    placeholderData: (prev) => prev,
  });

  const systems = useMemo(() => systemsQuery.data?.items ?? [], [systemsQuery.data?.items]);
  const totalCount = systemsQuery.data?.totalCount ?? 0;

  const nextDefaultOrder = useMemo(() => {
    const activeOrders = systems.filter((s) => !s.isDeleted).map((s) => s.displayOrder);
    return activeOrders.length > 0 ? Math.max(...activeOrders) + 1 : 1;
  }, [systems]);

  const setBusy = (id: string, busy: boolean) => {
    setBusyIds((prev) => {
      if (busy) return { ...prev, [id]: true };
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['ai-systems'] });
    void queryClient.invalidateQueries({ queryKey: ['ai-systems-all'] });
    void queryClient.invalidateQueries({ queryKey: ['ai-data-sources'] });
  };

  const handleToggleStatus = async (system: BusinessSystemDto) => {
    if (system.isDeleted || busyIds[system.publicId]) return;
    const nextEnabled = !system.isEnabled;
    setBusy(system.publicId, true);
    try {
      await aiSystemsDataSourcesService.updateSystemStatus(system.publicId, nextEnabled);
      toast.success(
        nextEnabled
          ? `Đã bật hệ thống “${system.name}”.`
          : `Đã tắt hệ thống “${system.name}”. Các nguồn dữ liệu thuộc hệ thống sẽ tạm ngừng hiệu lực.`,
      );
      invalidateAll();
    } catch (err) {
      toast.error(
        getSystemsDataSourcesErrorMessage(err, 'Không thể thay đổi trạng thái hệ thống.'),
      );
    } finally {
      setBusy(system.publicId, false);
    }
  };

  const deleteMutation = useMutation({
    mutationFn: (system: BusinessSystemDto) =>
      aiSystemsDataSourcesService.deleteSystem(system.publicId),
    onSuccess: (_res, system) => {
      toast.success(`Đã xóa mềm hệ thống “${system.name}”.`);
      setDeleteTarget(null);
      if (detailTarget?.publicId === system.publicId) setDetailTarget(null);
      invalidateAll();
    },
    onError: (err) => {
      toast.error(getSystemsDataSourcesErrorMessage(err, 'Không thể xóa hệ thống nghiệp vụ.'));
    },
  });

  const handleRestore = async (system: BusinessSystemDto) => {
    if (!system.isDeleted || busyIds[system.publicId]) return;
    setBusy(system.publicId, true);
    try {
      const restored = await aiSystemsDataSourcesService.restoreSystem(system.publicId);
      toast.success(`Đã khôi phục hệ thống “${restored.name}”. Hệ thống vẫn ở trạng thái tắt.`);
      if (detailTarget?.publicId === system.publicId) setDetailTarget(restored);
      invalidateAll();
    } catch (err) {
      toast.error(getSystemsDataSourcesErrorMessage(err, 'Không thể khôi phục hệ thống.'));
    } finally {
      setBusy(system.publicId, false);
    }
  };

  const buildActions = (system: BusinessSystemDto): DropdownMenuItem[] => {
    const busy = Boolean(busyIds[system.publicId]);
    if (system.isDeleted) {
      return [
        {
          key: 'detail',
          label: 'Xem chi tiết',
          icon: <Eye className="h-4 w-4" />,
          onClick: () => setDetailTarget(system),
        },
        {
          key: 'restore',
          label: 'Khôi phục hệ thống',
          icon: <RotateCcw className="h-4 w-4" />,
          disabled: busy,
          onClick: () => void handleRestore(system),
        },
      ];
    }

    return [
      {
        key: 'detail',
        label: 'Xem chi tiết',
        icon: <Eye className="h-4 w-4" />,
        onClick: () => setDetailTarget(system),
      },
      {
        key: 'edit',
        label: 'Chỉnh sửa',
        icon: <Pencil className="h-4 w-4" />,
        onClick: () => setEditorState({ open: true, mode: 'edit', system }),
      },
      {
        key: 'sources',
        label: 'Xem nguồn dữ liệu',
        icon: <Database className="h-4 w-4" />,
        onClick: () => onSelectSystemDataSources(system),
      },
      {
        key: 'toggle',
        label: system.isEnabled ? 'Tắt hệ thống' : 'Bật hệ thống',
        icon: <Power className="h-4 w-4" />,
        disabled: busy,
        onClick: () => void handleToggleStatus(system),
      },
      {
        key: 'delete',
        label: 'Xóa mềm hệ thống',
        icon: <Trash2 className="h-4 w-4" />,
        danger: true,
        disabled: busy,
        onClick: () => setDeleteTarget(system),
      },
    ];
  };

  const hasFilter = Boolean(debouncedSearch.trim()) || statusFilter !== 'all' || includeDeleted;

  return (
    <div className="space-y-4">
      <Card className={ADMIN_TOOLBAR_CARD_CLASS}>
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
            <SearchInput
              value={searchInput}
              onChange={(val) => {
                setSearchInput(val);
                setPage(1);
              }}
              placeholder="Tìm theo mã hoặc tên hệ thống..."
              className="w-full sm:max-w-sm"
            />
            <div className="w-full sm:w-48">
              <Select
                options={STATUS_OPTIONS}
                value={statusFilter}
                aria-label="Lọc theo trạng thái hệ thống"
                onChange={(val) => {
                  setStatusFilter(val as StatusFilter);
                  setPage(1);
                }}
              />
            </div>
            <div className="inline-flex items-center gap-2 text-xs font-medium text-content-secondary select-none">
              <Switch
                checked={includeDeleted}
                onCheckedChange={(checked) => {
                  setIncludeDeleted(checked);
                  setPage(1);
                }}
              />
              <span className="whitespace-nowrap">Xem hệ thống đã xóa</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              isLoading={systemsQuery.isFetching && !systemsQuery.isLoading}
              onClick={() => void systemsQuery.refetch()}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Làm mới
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setReorderOpen(true)}
              leftIcon={<ArrowUpDown className="h-3.5 w-3.5" />}
            >
              Sắp xếp thứ tự
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setEditorState({ open: true, mode: 'create', system: null })}
              leftIcon={<Plus className="h-3.5 w-3.5" />}
            >
              Thêm hệ thống
            </Button>
          </div>
        </div>
      </Card>

      {systemsQuery.isLoading ? (
        <Card className="space-y-3 p-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-lg" />
          ))}
        </Card>
      ) : systemsQuery.isError ? (
        <Card className="p-6">
          <ErrorState
            title="Không thể tải danh sách hệ thống nghiệp vụ"
            message={getSystemsDataSourcesErrorMessage(systemsQuery.error)}
            onRetry={() => void systemsQuery.refetch()}
          />
        </Card>
      ) : systems.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<Database className="h-6 w-6 text-primary" />}
            title={
              hasFilter
                ? 'Không tìm thấy hệ thống nghiệp vụ phù hợp'
                : 'Chưa có hệ thống nghiệp vụ nào'
            }
            description={
              hasFilter
                ? 'Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc trạng thái.'
                : 'Nhấn “Thêm hệ thống” để khai báo hệ thống nghiệp vụ đầu tiên.'
            }
            action={
              <Button
                variant={hasFilter ? 'outline' : 'primary'}
                size="sm"
                onClick={() => {
                  if (hasFilter) {
                    setSearchInput('');
                    setStatusFilter('all');
                    setIncludeDeleted(false);
                    setPage(1);
                  } else {
                    setEditorState({ open: true, mode: 'create', system: null });
                  }
                }}
              >
                {hasFilter ? 'Xóa bộ lọc' : 'Thêm hệ thống'}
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
            <table className={cn(ADMIN_TABLE_CLASS, 'min-w-[820px]')}>
              <thead>
                <tr className={ADMIN_THEAD_ROW_CLASS}>
                  <th className="w-12 px-3.5 py-2.5 text-center">STT</th>
                  <th className="px-3.5 py-2.5 text-left">Hệ thống</th>
                  <th className="px-3.5 py-2.5 text-left">Mô tả</th>
                  <th className="px-3.5 py-2.5 text-left">Website</th>
                  <th className="w-28 px-3.5 py-2.5 text-center">Nguồn dữ liệu</th>
                  <th className="w-28 px-3.5 py-2.5 text-center">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {systems.map((system, idx) => {
                  const rowNo = (page - 1) * PAGE_SIZE + idx + 1;
                  const busy = Boolean(busyIds[system.publicId]);
                  return (
                    <tr
                      key={system.publicId}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setContextMenu({ x: e.clientX, y: e.clientY, system });
                      }}
                      className={cn(
                        ADMIN_TBODY_ROW_CLASS,
                        'cursor-context-menu',
                        system.isDeleted && 'bg-background/40 opacity-80',
                      )}
                    >
                      <td className="px-3 py-3 text-center text-xs text-content-secondary tabular-nums">
                        {rowNo}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-start gap-2.5">
                          <div
                            className={cn(
                              'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border',
                              system.isDeleted
                                ? 'border-border bg-background text-content-secondary'
                                : 'border-primary/20 bg-primary-light text-primary',
                            )}
                          >
                            <AgentIcon name={system.icon} className="h-4 w-4" />
                          </div>
                          <div className="min-w-0 space-y-0.5">
                            <button
                              type="button"
                              onClick={() => setDetailTarget(system)}
                              className="text-left font-semibold text-content-primary hover:text-primary whitespace-normal break-words"
                            >
                              {system.name}
                            </button>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge variant="default" className="font-mono text-[11px]">
                                {system.code}
                              </Badge>
                              <span className="text-[11px] text-content-secondary tabular-nums">
                                #{system.displayOrder}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs text-content-secondary whitespace-normal break-words">
                        {system.description || '—'}
                      </td>
                      <td className="px-3 py-3 text-xs">
                        {system.websiteUrl ? (
                          <a
                            href={system.websiteUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-primary hover:underline break-all"
                          >
                            <span>{system.websiteUrl}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        ) : (
                          <span className="text-content-secondary">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => onSelectSystemDataSources(system)}
                          className="inline-flex items-center justify-center gap-1 rounded-full border border-primary/25 bg-primary-light/60 px-2.5 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary-light tabular-nums"
                        >
                          <Database className="h-3 w-3" />
                          <span>{system.dataSourceCount}</span>
                        </button>
                      </td>
                      <td className="px-3 py-3 text-center">
                        {system.isDeleted ? (
                          <Badge variant="danger">Đã xóa</Badge>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <Switch
                              checked={system.isEnabled}
                              disabled={busy}
                              onCheckedChange={() => void handleToggleStatus(system)}
                            />
                          </div>
                        )}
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

      <BusinessSystemEditorDrawer
        open={editorState.open}
        mode={editorState.mode}
        system={editorState.system}
        defaultDisplayOrder={nextDefaultOrder}
        onClose={() => setEditorState((prev) => ({ ...prev, open: false }))}
      />

      <BusinessSystemDetailDrawer
        open={Boolean(detailTarget)}
        system={detailTarget}
        onClose={() => setDetailTarget(null)}
        onEdit={(system) => {
          setDetailTarget(null);
          setEditorState({ open: true, mode: 'edit', system });
        }}
        onRestore={(system) => void handleRestore(system)}
        onViewDataSources={(system) => {
          setDetailTarget(null);
          onSelectSystemDataSources(system);
        }}
      />

      <BusinessSystemReorderModal open={reorderOpen} onClose={() => setReorderOpen(false)} />

      <RowContextMenu
        open={Boolean(contextMenu)}
        x={contextMenu?.x ?? 0}
        y={contextMenu?.y ?? 0}
        title={contextMenu?.system.name}
        items={contextMenu ? buildActions(contextMenu.system) : []}
        onClose={() => setContextMenu(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xác nhận xóa mềm hệ thống?"
        description={
          deleteTarget
            ? `Bạn có chắc chắn muốn xóa mềm hệ thống “${deleteTarget.name}” (${deleteTarget.code})? Hệ thống sẽ tự động tắt và có thể ảnh hưởng đến ${deleteTarget.dataSourceCount} nguồn dữ liệu liên quan. Bạn vẫn có thể khôi phục sau đó (trạng thái tắt).`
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
