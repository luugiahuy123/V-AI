import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Info,
  RefreshCw,
  ShieldCheck,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react';
import { Badge, Button, Checkbox, Drawer, Skeleton, Tabs } from '@/components/ui';
import { ConfirmDialog, EmptyState, ErrorState, Pagination, SearchInput } from '@/components/common';
import { useDebounce } from '@/hooks/useDebounce';
import type { AiAgentDto } from '@/services/aiAgentsService';
import {
  aiAgentPermissionsService,
  getAgentPermissionErrorMessage,
  type AgentPermissionBatchResultDto,
  type EligibleAiUserDto,
} from '@/services/aiAgentPermissionsService';
import { toast } from '@/stores/toastStore';
import { formatDateTime } from '@/utils/format';
import { AgentIcon } from './AgentIconPicker';
import {
  PermissionBatchResultBanner,
  formatBatchSummaryMessage,
} from './PermissionBatchResultBanner';

type PermissionTab = 'assigned' | 'unassigned';

const PAGE_SIZE = 20;

export interface AgentPermissionsDrawerProps {
  open: boolean;
  agent: AiAgentDto | null;
  onClose: () => void;
}

export const AgentPermissionsDrawer: React.FC<AgentPermissionsDrawerProps> = ({
  open,
  agent,
  onClose,
}) => {
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<PermissionTab>('assigned');
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 300);
  const [page, setPage] = useState(1);
  const [selectedUserIds, setSelectedUserIds] = useState<number[]>([]);
  const [knownUsersMap, setKnownUsersMap] = useState<Record<number, EligibleAiUserDto>>({});

  const [batchFeedback, setBatchFeedback] = useState<{
    action: 'grant' | 'revoke';
    result: AgentPermissionBatchResultDto;
  } | null>(null);

  const [revokeConfirmTarget, setRevokeConfirmTarget] = useState<{
    userIds: number[];
    label?: string;
  } | null>(null);

  const agentId = agent?.publicId ?? '';

  // Reset state when opening drawer for a different agent
  useEffect(() => {
    if (!open) return;
    setActiveTab('assigned');
    setSearchInput('');
    setPage(1);
    setSelectedUserIds([]);
    setBatchFeedback(null);
    setRevokeConfirmTarget(null);
    setKnownUsersMap({});
  }, [open, agentId]);

  // Clear row selection whenever tab, page, or search changes
  useEffect(() => {
    setSelectedUserIds([]);
  }, [activeTab, page, debouncedSearch]);

  const assignedQuery = useQuery({
    queryKey: ['ai-agent-permissions', agentId, 'assigned', page, PAGE_SIZE, debouncedSearch],
    queryFn: ({ signal }) =>
      aiAgentPermissionsService.getAssignedUsers(
        agentId,
        { page, pageSize: PAGE_SIZE, search: debouncedSearch },
        signal,
      ),
    enabled: open && Boolean(agentId) && activeTab === 'assigned',
    staleTime: 10_000,
  });

  const unassignedQuery = useQuery({
    queryKey: ['ai-agent-permissions', agentId, 'unassigned', page, PAGE_SIZE, debouncedSearch],
    queryFn: ({ signal }) =>
      aiAgentPermissionsService.getUnassignedUsers(
        agentId,
        { page, pageSize: PAGE_SIZE, search: debouncedSearch },
        signal,
      ),
    enabled: open && Boolean(agentId) && activeTab === 'unassigned',
    staleTime: 10_000,
  });

  const activeQuery = activeTab === 'assigned' ? assignedQuery : unassignedQuery;
  const activeData = activeQuery.data;
  const rows = useMemo(() => activeData?.items ?? [], [activeData?.items]);

  // Remember user names so batch result details remain readable after list refresh
  useEffect(() => {
    if (rows.length === 0) return;
    setKnownUsersMap((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const user of rows) {
        if (!next[user.userId] || next[user.userId].displayName !== user.displayName) {
          next[user.userId] = user;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [rows]);

  const totalAssignedCount =
    assignedQuery.data?.totalAssignedCount ?? unassignedQuery.data?.totalAssignedCount ?? null;
  const totalUnassignedCount =
    assignedQuery.data?.totalUnassignedCount ?? unassignedQuery.data?.totalUnassignedCount ?? null;

  const isUserServiceAvailable = activeData?.isUserServiceAvailable ?? true;
  const userServiceWarning = activeData?.userServiceWarning ?? null;
  const isDeletedAgent = Boolean(agent?.isDeleted);
  const canGrant = !isDeletedAgent && isUserServiceAvailable;

  const selectableRows = useMemo(() => {
    if (activeTab === 'unassigned') {
      if (!canGrant) return [];
      return rows.filter((u) => u.isEligibleForAi);
    }
    return rows.filter((u) => u.canRevoke);
  }, [activeTab, rows, canGrant]);

  const allCurrentPageSelected =
    selectableRows.length > 0 &&
    selectableRows.every((row) => selectedUserIds.includes(row.userId));

  const toggleSelectAllCurrentPage = () => {
    if (allCurrentPageSelected) {
      setSelectedUserIds([]);
      return;
    }
    setSelectedUserIds(selectableRows.map((row) => row.userId));
  };

  const toggleSelectUser = (userId: number) => {
    setSelectedUserIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId],
    );
  };

  const invalidatePermissionQueries = () => {
    void queryClient.invalidateQueries({ queryKey: ['ai-agent-permissions', agentId] });
    void queryClient.invalidateQueries({ queryKey: ['ai-user-agent-permissions'] });
  };

  const grantMutation = useMutation({
    mutationFn: (userIds: number[]) =>
      aiAgentPermissionsService.grantAgentPermissions(agentId, userIds),
    onSuccess: (result) => {
      setBatchFeedback({ action: 'grant', result });
      setSelectedUserIds([]);
      const msg = formatBatchSummaryMessage('grant', result, 'tài khoản');
      if (result.invalidCount > 0 || result.succeededCount === 0) {
        toast.warning(msg);
      } else {
        toast.success(msg);
      }
      invalidatePermissionQueries();
    },
    onError: (err) => {
      toast.error(getAgentPermissionErrorMessage(err, 'Không thể cấp quyền sử dụng trợ lý.'));
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (userIds: number[]) =>
      aiAgentPermissionsService.revokeAgentPermissions(agentId, userIds),
    onSuccess: (result) => {
      setBatchFeedback({ action: 'revoke', result });
      setSelectedUserIds([]);
      setRevokeConfirmTarget(null);
      const msg = formatBatchSummaryMessage('revoke', result, 'tài khoản');
      if (result.invalidCount > 0 || result.succeededCount === 0) {
        toast.warning(msg);
      } else {
        toast.success(msg);
      }
      invalidatePermissionQueries();
    },
    onError: (err) => {
      setRevokeConfirmTarget(null);
      toast.error(getAgentPermissionErrorMessage(err, 'Không thể thu hồi quyền sử dụng trợ lý.'));
    },
  });

  const isMutating = grantMutation.isPending || revokeMutation.isPending;

  const handleTabChange = (nextKey: string) => {
    const nextTab = nextKey as PermissionTab;
    if (nextTab === activeTab) return;
    setActiveTab(nextTab);
    setPage(1);
    setSearchInput('');
    setSelectedUserIds([]);
  };

  const handleGrantSelected = () => {
    if (!canGrant || isMutating || selectedUserIds.length === 0) return;
    grantMutation.mutate(selectedUserIds);
  };

  const handleOpenRevokeSelected = () => {
    if (isMutating || selectedUserIds.length === 0) return;
    setRevokeConfirmTarget({ userIds: [...selectedUserIds] });
  };

  const handleOpenRevokeSingle = (user: EligibleAiUserDto) => {
    if (isMutating || !user.canRevoke) return;
    setRevokeConfirmTarget({
      userIds: [user.userId],
      label: user.employeeCode ? `${user.displayName} (${user.employeeCode})` : user.displayName,
    });
  };

  const tabItems = [
    {
      key: 'assigned',
      label: 'Đã cấp quyền',
      icon: <ShieldCheck className="h-4 w-4" />,
      badge: totalAssignedCount !== null ? totalAssignedCount : undefined,
    },
    {
      key: 'unassigned',
      label: 'Chưa cấp quyền',
      icon: <Users className="h-4 w-4" />,
      badge: totalUnassignedCount !== null ? totalUnassignedCount : undefined,
    },
  ];

  const resolveBatchTargetLabel = (
    item: AgentPermissionBatchResultDto['items'][number],
  ): string => {
    const user = knownUsersMap[item.userId];
    if (!user) return `Tài khoản #${item.userId}`;
    return user.employeeCode ? `${user.displayName} (${user.employeeCode})` : user.displayName;
  };

  const revokeDescription = (() => {
    if (!revokeConfirmTarget || !agent) return '';
    if (revokeConfirmTarget.userIds.length === 1 && revokeConfirmTarget.label) {
      return `Bạn có chắc chắn muốn thu hồi quyền sử dụng ${agent.name} của tài khoản ${revokeConfirmTarget.label}?`;
    }
    return `Bạn có chắc chắn muốn thu hồi quyền sử dụng ${agent.name} của ${revokeConfirmTarget.userIds.length} tài khoản đã chọn?`;
  })();

  return (
    <>
      <Drawer
        open={open}
        onClose={() => {
          if (!isMutating) onClose();
        }}
        title={agent ? `Phân quyền sử dụng – ${agent.name}` : 'Phân quyền sử dụng trợ lý'}
        description="Quản lý danh sách tài khoản được phép sử dụng trợ lý AI này."
        widthClassName="max-w-4xl"
        footer={
          <div className="flex w-full items-center justify-end">
            <Button variant="outline" disabled={isMutating} onClick={onClose}>
              Đóng
            </Button>
          </div>
        }
      >
        {agent && (
          <div className="space-y-4">
            {/* Agent Summary */}
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-background/60 p-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary-light text-primary">
                <AgentIcon name={agent.icon} className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-content-primary whitespace-normal break-words">
                    {agent.name}
                  </span>
                  <Badge variant="default" className="font-mono text-[11px]">
                    {agent.code}
                  </Badge>
                  {agent.isDeleted ? (
                    <Badge variant="danger">Đã xóa</Badge>
                  ) : agent.isEnabled ? (
                    <Badge variant="success">Đang bật</Badge>
                  ) : (
                    <Badge variant="default">Đang tắt</Badge>
                  )}
                </div>
              </div>
            </div>

            {/* Disabled Agent Info */}
            {!agent.isEnabled && !agent.isDeleted && (
              <div className="flex items-start gap-2 rounded-xl border border-blue-200/80 bg-blue-50/70 px-3.5 py-2.5 text-xs text-blue-900 dark:border-blue-800/60 dark:bg-blue-950/30 dark:text-blue-200">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                <span>
                  Trợ lý đang tắt. Bạn vẫn có thể thiết lập quyền trước khi kích hoạt trợ lý.
                </span>
              </div>
            )}

            {/* Deleted Agent Warning */}
            {isDeletedAgent && (
              <div className="flex items-start gap-2 rounded-xl border border-red-200/80 bg-red-50/70 px-3.5 py-2.5 text-xs text-danger dark:border-red-900/60 dark:bg-red-950/30">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Trợ lý đã bị xóa nên không thể cấp quyền mới. Vui lòng khôi phục trợ lý trước khi
                  phân quyền.
                </span>
              </div>
            )}

            {/* User Service Unavailable Warning */}
            {!isUserServiceAvailable && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-300/80 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/35 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>
                  {userServiceWarning ||
                    'Dịch vụ tài khoản tạm thời gián đoạn nên chưa thể xác minh hoặc cấp quyền mới. Bạn vẫn có thể xem danh sách đã cấp và thu hồi quyền khi hệ thống cho phép.'}
                </span>
              </div>
            )}

            {/* Batch Result Banner */}
            {batchFeedback && (
              <PermissionBatchResultBanner
                actionLabel={batchFeedback.action}
                result={batchFeedback.result}
                unitLabel="tài khoản"
                resolveTargetLabel={resolveBatchTargetLabel}
                onDismiss={() => setBatchFeedback(null)}
              />
            )}

            {/* Tabs */}
            <Tabs items={tabItems} activeKey={activeTab} onChange={handleTabChange} />

            {/* Search & Refresh Toolbar */}
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <SearchInput
                value={searchInput}
                onChange={(val) => {
                  setSearchInput(val);
                  setPage(1);
                }}
                placeholder="Tìm theo mã nhân viên, họ tên hoặc tên đăng nhập..."
                className="w-full sm:max-w-md"
              />
              <Button
                variant="outline"
                size="sm"
                isLoading={activeQuery.isFetching && !activeQuery.isLoading}
                onClick={() => {
                  void assignedQuery.refetch();
                  void unassignedQuery.refetch();
                }}
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              >
                Làm mới
              </Button>
            </div>

            {/* Bulk Selection Action Bar */}
            {selectedUserIds.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-primary/30 bg-primary-light/60 px-3.5 py-2.5">
                <span className="text-xs font-medium text-content-primary">
                  Đã chọn <strong className="tabular-nums">{selectedUserIds.length}</strong> tài
                  khoản trên trang hiện tại
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={isMutating}
                    onClick={() => setSelectedUserIds([])}
                  >
                    Bỏ chọn
                  </Button>
                  {activeTab === 'unassigned' ? (
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={!canGrant || isMutating}
                      isLoading={grantMutation.isPending}
                      onClick={handleGrantSelected}
                      leftIcon={<UserPlus className="h-3.5 w-3.5" />}
                    >
                      Cấp quyền ({selectedUserIds.length})
                    </Button>
                  ) : (
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={isMutating}
                      isLoading={revokeMutation.isPending}
                      onClick={handleOpenRevokeSelected}
                      leftIcon={<UserMinus className="h-3.5 w-3.5" />}
                    >
                      Thu hồi quyền ({selectedUserIds.length})
                    </Button>
                  )}
                </div>
              </div>
            )}

            {/* Table Content */}
            {activeQuery.isLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 5 }).map((_, idx) => (
                  <Skeleton key={idx} className="h-12 w-full rounded-lg" />
                ))}
              </div>
            ) : activeQuery.isError ? (
              <ErrorState
                title="Không thể tải danh sách tài khoản"
                message={getAgentPermissionErrorMessage(activeQuery.error)}
                onRetry={() => void activeQuery.refetch()}
              />
            ) : rows.length === 0 ? (
              <div className="rounded-xl border border-border bg-background/40 p-6">
                <EmptyState
                  icon={<Users className="h-6 w-6 text-primary" />}
                  title={
                    debouncedSearch.trim()
                      ? 'Không tìm thấy tài khoản phù hợp'
                      : activeTab === 'assigned'
                        ? 'Chưa có tài khoản nào được cấp quyền'
                        : 'Tất cả tài khoản hợp lệ đã được cấp quyền'
                  }
                  description={
                    debouncedSearch.trim()
                      ? 'Thử thay đổi từ khóa tìm kiếm để xem thêm kết quả.'
                      : activeTab === 'assigned'
                        ? 'Chuyển sang tab “Chưa cấp quyền” để thêm tài khoản được phép sử dụng trợ lý này.'
                        : 'Hiện không còn tài khoản nào đủ điều kiện chưa được cấp quyền cho trợ lý này.'
                  }
                />
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-border bg-surface">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-border bg-background/70 text-[11px] font-semibold text-content-secondary">
                        <th className="w-10 px-3 py-2.5 text-center">
                          <Checkbox
                            checked={allCurrentPageSelected}
                            disabled={selectableRows.length === 0 || isMutating}
                            onChange={toggleSelectAllCurrentPage}
                            aria-label="Chọn tất cả tài khoản trên trang hiện tại"
                          />
                        </th>
                        <th className="w-12 px-2 py-2.5 text-center">STT</th>
                        <th className="px-3 py-2.5 text-center whitespace-nowrap">Mã nhân viên</th>
                        <th className="min-w-[160px] px-3 py-2.5">Họ và tên</th>
                        <th className="min-w-[120px] px-3 py-2.5">Tên đăng nhập</th>
                        <th className="px-3 py-2.5 text-center whitespace-nowrap">
                          Quyền truy cập V-AI
                        </th>
                        {activeTab === 'assigned' && (
                          <th className="px-3 py-2.5 text-center whitespace-nowrap">
                            Thời gian cấp
                          </th>
                        )}
                        <th className="px-3 py-2.5 text-right whitespace-nowrap">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {rows.map((user, idx) => {
                        const rowNumber = (page - 1) * PAGE_SIZE + idx + 1;
                        const isSelected = selectedUserIds.includes(user.userId);
                        const rowSelectable =
                          activeTab === 'unassigned'
                            ? canGrant && user.isEligibleForAi
                            : user.canRevoke;
                        const lostAccess = isUserServiceAvailable && !user.isEligibleForAi;

                        return (
                          <tr
                            key={user.userId}
                            className="transition-colors hover:bg-background/60"
                          >
                            <td className="px-3 py-2.5 text-center">
                              <Checkbox
                                checked={isSelected}
                                disabled={!rowSelectable || isMutating}
                                onChange={() => toggleSelectUser(user.userId)}
                                aria-label={`Chọn tài khoản ${user.displayName}`}
                              />
                            </td>
                            <td className="px-2 py-2.5 text-center tabular-nums text-content-secondary">
                              {rowNumber}
                            </td>
                            <td className="px-3 py-2.5 text-center font-mono text-content-primary whitespace-nowrap">
                              {user.employeeCode || '—'}
                            </td>
                            <td className="px-3 py-2.5 font-medium text-content-primary whitespace-normal break-words">
                              {user.displayName}
                            </td>
                            <td className="px-3 py-2.5 text-content-secondary whitespace-normal break-words">
                              {user.username || '—'}
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              {!isUserServiceAvailable ? (
                                <Badge variant="warning">Chưa xác minh</Badge>
                              ) : lostAccess ? (
                                <Badge variant="danger">Không còn quyền truy cập V-AI</Badge>
                              ) : (
                                <Badge variant="success">Hợp lệ</Badge>
                              )}
                            </td>
                            {activeTab === 'assigned' && (
                              <td className="px-3 py-2.5 text-center text-content-secondary whitespace-nowrap">
                                {user.grantedAt ? formatDateTime(user.grantedAt) : '—'}
                              </td>
                            )}
                            <td className="px-3 py-2.5 text-right whitespace-nowrap">
                              {activeTab === 'unassigned' ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled={!canGrant || !user.isEligibleForAi || isMutating}
                                  onClick={() => grantMutation.mutate([user.userId])}
                                  leftIcon={<UserPlus className="h-3.5 w-3.5" />}
                                >
                                  Cấp quyền
                                </Button>
                              ) : (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-danger hover:bg-red-50 hover:text-danger dark:hover:bg-red-950/40"
                                  disabled={!user.canRevoke || isMutating}
                                  onClick={() => handleOpenRevokeSingle(user)}
                                  leftIcon={<UserMinus className="h-3.5 w-3.5" />}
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

                {activeData && activeData.totalCount > 0 && (
                  <Pagination
                    page={page}
                    pageSize={PAGE_SIZE}
                    total={activeData.totalCount}
                    onPageChange={setPage}
                  />
                )}
              </div>
            )}
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(revokeConfirmTarget)}
        title="Xác nhận thu hồi quyền sử dụng"
        description={revokeDescription}
        confirmLabel="Thu hồi quyền"
        cancelLabel="Hủy"
        variant="danger"
        isLoading={revokeMutation.isPending}
        onClose={() => {
          if (!revokeMutation.isPending) setRevokeConfirmTarget(null);
        }}
        onConfirm={() => {
          if (revokeConfirmTarget) {
            revokeMutation.mutate(revokeConfirmTarget.userIds);
          }
        }}
      />
    </>
  );
};
