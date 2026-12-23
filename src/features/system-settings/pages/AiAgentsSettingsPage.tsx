import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowUpDown,
  Bot,
  Cpu,
  Database,
  Eye,
  MoreVertical,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  RotateCcw,
  Shield,
  Trash2,
  Users,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  DropdownMenu,
  type DropdownMenuItem,
  RowContextMenu,
  Select,
  Skeleton,
  Switch,
} from '@/components/ui';
import { ConfirmDialog, EmptyState, ErrorState, Pagination, SearchInput } from '@/components/common';
import { useDebounce } from '@/hooks/useDebounce';
import {
  aiAgentsService,
  getAiAgentErrorMessage,
  type AiAgentDto,
} from '@/services/aiAgentsService';
import { toast } from '@/stores/toastStore';
import { cn } from '@/utils/cn';
import { AgentIcon } from '../components/AgentIconPicker';
import { AgentDetailDrawer } from '../components/AgentDetailDrawer';
import { AgentEditorDrawer } from '../components/AgentEditorDrawer';
import { AgentReorderModal } from '../components/AgentReorderModal';
import { AgentPermissionsDrawer } from '../components/AgentPermissionsDrawer';
import { UserAgentPermissionsDrawer } from '../components/UserAgentPermissionsDrawer';
import { AgentDataSourcesDrawer } from '../components/AgentDataSourcesDrawer';
import {
  ADMIN_PAGE_CONTAINER_CLASS,
  ADMIN_TOOLBAR_CARD_CLASS,
  SettingsModuleHeader,
} from '../components/SettingsModuleHeader';

type StatusFilter = 'all' | 'enabled' | 'disabled';

const PAGE_SIZE = 12;

const STATUS_FILTER_OPTIONS = [
  { value: 'all', label: 'Tất cả trạng thái' },
  { value: 'enabled', label: 'Đang bật' },
  { value: 'disabled', label: 'Đang tắt' },
];

export const AiAgentsSettingsPage: React.FC = () => {
  const queryClient = useQueryClient();

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 300);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [includeDeleted, setIncludeDeleted] = useState(false);
  const [page, setPage] = useState(1);

  const [detailAgent, setDetailAgent] = useState<AiAgentDto | null>(null);
  const [editorState, setEditorState] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    agent: AiAgentDto | null;
  }>({ open: false, mode: 'create', agent: null });
  const [reorderOpen, setReorderOpen] = useState(false);
  const [permissionsAgent, setPermissionsAgent] = useState<AiAgentDto | null>(null);
  const [dataSourcesAgent, setDataSourcesAgent] = useState<AiAgentDto | null>(null);
  const [userPermissionsOpen, setUserPermissionsOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AiAgentDto | null>(null);
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    agent: AiAgentDto;
  } | null>(null);

  const isEnabledParam =
    statusFilter === 'enabled' ? true : statusFilter === 'disabled' ? false : undefined;

  const agentsQuery = useQuery({
    queryKey: ['ai-agents', page, PAGE_SIZE, debouncedSearch, isEnabledParam, includeDeleted],
    queryFn: () =>
      aiAgentsService.getAgents({
        page,
        pageSize: PAGE_SIZE,
        search: debouncedSearch,
        isEnabled: isEnabledParam,
        includeDeleted,
      }),
    placeholderData: (prev) => prev,
  });

  const modelsQuery = useQuery({
    queryKey: ['ai-agents-selectable-models'],
    queryFn: () => aiAgentsService.getSelectableModels(),
    staleTime: 60_000,
  });

  const agents = useMemo(() => agentsQuery.data?.items ?? [], [agentsQuery.data?.items]);
  const totalCount = agentsQuery.data?.totalCount ?? 0;

  const nextDefaultOrder = useMemo(() => {
    const activeOrders = agents.filter((a) => !a.isDeleted).map((a) => a.displayOrder);
    if (activeOrders.length === 0) return 1;
    return Math.max(...activeOrders) + 1;
  }, [agents]);

  const setAgentBusy = (publicId: string, busy: boolean) => {
    setBusyIds((prev) => {
      if (busy) return { ...prev, [publicId]: true };
      const next = { ...prev };
      delete next[publicId];
      return next;
    });
  };

  const invalidateAgents = () => {
    void queryClient.invalidateQueries({ queryKey: ['ai-agents'] });
    void queryClient.invalidateQueries({ queryKey: ['ai-agents-reorder-list'] });
    void queryClient.invalidateQueries({ queryKey: ['ai-agent-detail'] });
  };

  const deleteMutation = useMutation({
    mutationFn: (agent: AiAgentDto) => aiAgentsService.deleteAgent(agent.publicId),
    onSuccess: (_data, agent) => {
      toast.success(`Đã xóa trợ lý “${agent.name}”.`);
      setDeleteTarget(null);
      if (detailAgent?.publicId === agent.publicId) {
        setDetailAgent(null);
      }
      invalidateAgents();
    },
    onError: (err) => {
      toast.error(getAiAgentErrorMessage(err, 'Không thể xóa trợ lý AI.'));
    },
  });

  const handleToggleStatus = async (agent: AiAgentDto) => {
    if (agent.isDeleted || busyIds[agent.publicId]) return;
    const targetEnabled = !agent.isEnabled;
    if (targetEnabled && !agent.isSelectedModelAvailable) {
      toast.warning(
        agent.modelAvailabilityWarning ||
          'Mô hình AI hiện không khả dụng. Vui lòng chọn mô hình hợp lệ trước khi bật.',
      );
      return;
    }

    setAgentBusy(agent.publicId, true);
    try {
      await aiAgentsService.updateAgentStatus(agent.publicId, targetEnabled);
      toast.success(
        targetEnabled
          ? `Đã bật trợ lý “${agent.name}”.`
          : `Đã tắt trợ lý “${agent.name}”.`,
      );
      invalidateAgents();
    } catch (err) {
      toast.error(getAiAgentErrorMessage(err, 'Không thể thay đổi trạng thái trợ lý.'));
      invalidateAgents();
    } finally {
      setAgentBusy(agent.publicId, false);
    }
  };

  const handleRestore = async (agent: AiAgentDto) => {
    if (!agent.isDeleted || busyIds[agent.publicId]) return;
    setAgentBusy(agent.publicId, true);
    try {
      const restored = await aiAgentsService.restoreAgent(agent.publicId);
      toast.success(
        `Đã khôi phục trợ lý “${restored.name}”. Trợ lý đang ở trạng thái tắt.`,
      );
      if (detailAgent?.publicId === agent.publicId) {
        setDetailAgent(restored);
      }
      invalidateAgents();
    } catch (err) {
      toast.error(getAiAgentErrorMessage(err, 'Không thể khôi phục trợ lý AI.'));
    } finally {
      setAgentBusy(agent.publicId, false);
    }
  };

  const getModelSummary = (agent: AiAgentDto): string => {
    if (agent.useDefaultModel) {
      if (modelsQuery.data?.defaultModelDisplayName) {
        return `Mặc định (${modelsQuery.data.defaultModelDisplayName})`;
      }
      return 'Mô hình mặc định';
    }
    if (agent.modelDisplayName) {
      return agent.providerName
        ? `${agent.modelDisplayName} (${agent.providerName})`
        : agent.modelDisplayName;
    }
    return agent.modelCode || 'Mô hình riêng';
  };

  const buildCardActions = (agent: AiAgentDto): DropdownMenuItem[] => {
    const isBusy = Boolean(busyIds[agent.publicId]);
    if (agent.isDeleted) {
      return [
        {
          key: 'detail',
          label: 'Xem chi tiết',
          icon: <Eye className="h-4 w-4" />,
          onClick: () => setDetailAgent(agent),
        },
        {
          key: 'restore',
          label: 'Khôi phục trợ lý',
          icon: <RotateCcw className="h-4 w-4" />,
          disabled: isBusy,
          onClick: () => void handleRestore(agent),
        },
      ];
    }

    return [
      {
        key: 'detail',
        label: 'Xem chi tiết',
        icon: <Eye className="h-4 w-4" />,
        onClick: () => setDetailAgent(agent),
      },
      {
        key: 'edit',
        label: 'Chỉnh sửa',
        icon: <Pencil className="h-4 w-4" />,
        onClick: () => setEditorState({ open: true, mode: 'edit', agent }),
      },
      {
        key: 'permissions',
        label: 'Phân quyền sử dụng',
        icon: <Shield className="h-4 w-4" />,
        onClick: () => setPermissionsAgent(agent),
      },
      {
        key: 'data-sources',
        label: 'Nguồn dữ liệu',
        icon: <Database className="h-4 w-4" />,
        onClick: () => setDataSourcesAgent(agent),
      },
      {
        key: 'toggle',
        label: agent.isEnabled ? 'Tắt trợ lý' : 'Bật trợ lý',
        icon: <Power className="h-4 w-4" />,
        disabled: isBusy || (!agent.isEnabled && !agent.isSelectedModelAvailable),
        onClick: () => void handleToggleStatus(agent),
      },
      {
        key: 'delete',
        label: 'Xóa trợ lý',
        icon: <Trash2 className="h-4 w-4" />,
        danger: true,
        disabled: isBusy,
        onClick: () => setDeleteTarget(agent),
      },
    ];
  };

  const hasActiveFilter = Boolean(debouncedSearch.trim()) || statusFilter !== 'all' || includeDeleted;

  return (
    <div className={ADMIN_PAGE_CONTAINER_CLASS}>
      <SettingsModuleHeader
        icon={<Bot className="h-5 w-5" />}
        title="Quản lý trợ lý AI"
        description="Thiết lập các trợ lý AI theo từng lĩnh vực nghiệp vụ, phạm vi hỗ trợ và mô hình sử dụng trong hệ thống V-AI."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setUserPermissionsOpen(true)}
              leftIcon={<Users className="h-4 w-4" />}
            >
              Phân quyền theo người dùng
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setReorderOpen(true)}
              leftIcon={<ArrowUpDown className="h-4 w-4" />}
            >
              Sắp xếp thứ tự
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setEditorState({ open: true, mode: 'create', agent: null })}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              Thêm trợ lý
            </Button>
          </>
        }
      />

      {/* Toolbar */}
      <Card className={ADMIN_TOOLBAR_CARD_CLASS}>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
            <SearchInput
              value={searchInput}
              onChange={(val) => {
                setSearchInput(val);
                setPage(1);
              }}
              placeholder="Tìm theo mã, tên hoặc mô tả trợ lý..."
              className="w-full sm:max-w-sm"
            />
            <div className="w-full sm:w-48">
              <Select
                options={STATUS_FILTER_OPTIONS}
                value={statusFilter}
                aria-label="Lọc theo trạng thái trợ lý"
                onChange={(val) => {
                  setStatusFilter(val as StatusFilter);
                  setPage(1);
                }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
            <div className="inline-flex items-center gap-2.5 text-sm text-content-primary select-none">
              <Switch
                checked={includeDeleted}
                onCheckedChange={(checked) => {
                  setIncludeDeleted(checked);
                  setPage(1);
                }}
              />
              <span className="whitespace-nowrap text-xs font-medium text-content-secondary">
                Xem trợ lý đã xóa
              </span>
            </div>

            <Button
              variant="outline"
              size="sm"
              isLoading={agentsQuery.isFetching && !agentsQuery.isLoading}
              onClick={() => {
                void agentsQuery.refetch();
                void modelsQuery.refetch();
              }}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Làm mới
            </Button>
          </div>
        </div>
      </Card>

      {/* Content Grid */}
      {agentsQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Skeleton key={idx} className="h-60 w-full rounded-xl" />
          ))}
        </div>
      ) : agentsQuery.isError ? (
        <Card className="p-6">
          <ErrorState
            title="Không thể tải danh sách trợ lý AI"
            message={getAiAgentErrorMessage(agentsQuery.error)}
            onRetry={() => void agentsQuery.refetch()}
          />
        </Card>
      ) : agents.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<Bot className="h-6 w-6 text-primary" />}
            title={
              hasActiveFilter
                ? 'Không tìm thấy trợ lý phù hợp'
                : 'Chưa có trợ lý AI nào được cấu hình'
            }
            description={
              hasActiveFilter
                ? 'Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc trạng thái để xem thêm kết quả.'
                : 'Nhấn “Thêm trợ lý” để tạo trợ lý AI đầu tiên theo lĩnh vực nghiệp vụ.'
            }
            action={
              <Button
                variant={hasActiveFilter ? 'outline' : 'primary'}
                size="sm"
                onClick={() => {
                  if (hasActiveFilter) {
                    setSearchInput('');
                    setStatusFilter('all');
                    setIncludeDeleted(false);
                    setPage(1);
                  } else {
                    setEditorState({ open: true, mode: 'create', agent: null });
                  }
                }}
              >
                {hasActiveFilter ? 'Xóa bộ lọc' : 'Thêm trợ lý'}
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
            {agents.map((agent) => {
              const hasModelWarning =
                !agent.isSelectedModelAvailable || Boolean(agent.modelAvailabilityWarning);
              const isBusy = Boolean(busyIds[agent.publicId]);

              return (
                <Card
                  key={agent.publicId}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setContextMenu({ x: e.clientX, y: e.clientY, agent });
                  }}
                  className={cn(
                    'flex h-full cursor-context-menu flex-col justify-between p-4 transition-all duration-150',
                    agent.isDeleted
                      ? 'border-dashed opacity-85 bg-background/50'
                      : 'hover:border-primary/40 hover:shadow-sm',
                  )}
                >
                  <div className="space-y-3.5">
                    {/* Card Header */}
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex min-w-0 items-start gap-3">
                        <div
                          className={cn(
                            'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border',
                            agent.isDeleted
                              ? 'border-border bg-background text-content-secondary'
                              : 'border-primary/20 bg-primary-light text-primary',
                          )}
                        >
                          <AgentIcon name={agent.icon} className="h-5 w-5" />
                        </div>

                        <div className="min-w-0 space-y-1">
                          <h3 className="text-sm font-semibold leading-snug text-content-primary whitespace-normal break-words">
                            {agent.name}
                          </h3>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="default" className="font-mono text-[11px]">
                              {agent.code}
                            </Badge>
                            {agent.isDeleted ? (
                              <Badge variant="danger" className="text-[11px]">
                                Đã xóa
                              </Badge>
                            ) : agent.isEnabled ? (
                              <Badge variant="success" className="text-[11px]">
                                Đang bật
                              </Badge>
                            ) : (
                              <Badge variant="default" className="text-[11px]">
                                Đang tắt
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>

                      <DropdownMenu
                        align="right"
                        items={buildCardActions(agent)}
                        trigger={
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 shrink-0"
                            aria-label={`Thao tác với trợ lý ${agent.name}`}
                          >
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        }
                      />
                    </div>

                    {/* Description */}
                    <p className="line-clamp-3 min-h-[2.75rem] text-xs leading-relaxed text-content-secondary whitespace-normal break-words">
                      {agent.description?.trim() || 'Chưa có mô tả ngắn cho trợ lý này.'}
                    </p>

                    {/* Model & Order */}
                    <div className="space-y-1.5 rounded-lg border border-border/70 bg-background/50 px-3 py-2 text-xs">
                      <div className="flex items-start gap-1.5 text-content-secondary">
                        <Cpu className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                        <span className="font-medium text-content-primary whitespace-normal break-words">
                          {getModelSummary(agent)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-content-secondary">
                        <span>Thứ tự hiển thị</span>
                        <span className="font-semibold tabular-nums text-content-primary">
                          #{agent.displayOrder}
                        </span>
                      </div>
                    </div>

                    {/* Availability Warning */}
                    {hasModelWarning && !agent.isDeleted && (
                      <div className="flex items-start gap-2 rounded-lg border border-amber-300/70 bg-amber-50 px-2.5 py-2 text-xs text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/35 dark:text-amber-200">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                        <span className="leading-snug">
                          {agent.modelAvailabilityWarning || 'Mô hình AI hiện không khả dụng.'}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Card Footer */}
                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/70 pt-3">
                    {agent.isDeleted ? (
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full"
                        isLoading={isBusy}
                        leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                        onClick={() => void handleRestore(agent)}
                      >
                        Khôi phục trợ lý
                      </Button>
                    ) : (
                      <>
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1"
                          leftIcon={<Pencil className="h-3.5 w-3.5" />}
                          onClick={() => setEditorState({ open: true, mode: 'edit', agent })}
                        >
                          Thiết lập
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1"
                          leftIcon={<Shield className="h-3.5 w-3.5" />}
                          onClick={() => setPermissionsAgent(agent)}
                        >
                          Phân quyền
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1"
                          leftIcon={<Database className="h-3.5 w-3.5" />}
                          onClick={() => setDataSourcesAgent(agent)}
                        >
                          Nguồn dữ liệu
                        </Button>
                      </>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>

          {totalCount > 0 && (
            <Card className="overflow-hidden">
              <Pagination
                page={page}
                pageSize={PAGE_SIZE}
                total={totalCount}
                onPageChange={setPage}
              />
            </Card>
          )}
        </div>
      )}

      {/* Detail Drawer */}
      <AgentDetailDrawer
        open={Boolean(detailAgent)}
        agent={detailAgent}
        selectableModels={modelsQuery.data}
        restoring={detailAgent ? Boolean(busyIds[detailAgent.publicId]) : false}
        onClose={() => setDetailAgent(null)}
        onEdit={(agent) => {
          setDetailAgent(null);
          setEditorState({ open: true, mode: 'edit', agent });
        }}
        onRestore={(agent) => void handleRestore(agent)}
      />

      {/* Create / Edit Drawer */}
      <AgentEditorDrawer
        open={editorState.open}
        mode={editorState.mode}
        agent={editorState.agent}
        selectableModels={modelsQuery.data}
        defaultDisplayOrder={nextDefaultOrder}
        onClose={() => setEditorState((prev) => ({ ...prev, open: false }))}
        onSaved={() => invalidateAgents()}
      />

      {/* Reorder Modal */}
      <AgentReorderModal
        open={reorderOpen}
        onClose={() => setReorderOpen(false)}
        onSuccess={invalidateAgents}
      />

      {/* Agent Permissions Drawer */}
      <AgentPermissionsDrawer
        open={Boolean(permissionsAgent)}
        agent={permissionsAgent}
        onClose={() => setPermissionsAgent(null)}
      />

      {/* Agent Data Sources Drawer */}
      <AgentDataSourcesDrawer
        open={Boolean(dataSourcesAgent)}
        agent={dataSourcesAgent}
        onClose={() => setDataSourcesAgent(null)}
      />

      {/* User Permissions Drawer */}
      <UserAgentPermissionsDrawer
        open={userPermissionsOpen}
        onClose={() => setUserPermissionsOpen(false)}
      />

      <RowContextMenu
        open={Boolean(contextMenu)}
        x={contextMenu?.x ?? 0}
        y={contextMenu?.y ?? 0}
        title={contextMenu?.agent.name}
        items={contextMenu ? buildCardActions(contextMenu.agent) : []}
        onClose={() => setContextMenu(null)}
      />

      {/* Delete Confirm Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xác nhận xóa trợ lý AI"
        description={
          deleteTarget
            ? `Bạn có chắc muốn xóa trợ lý “${deleteTarget.name}” (${deleteTarget.code})? Trợ lý sẽ được chuyển vào danh sách đã xóa và có thể khôi phục lại khi cần.`
            : ''
        }
        confirmLabel="Xóa trợ lý"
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
