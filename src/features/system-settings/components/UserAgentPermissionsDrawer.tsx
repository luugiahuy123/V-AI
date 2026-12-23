import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  CheckSquare,
  RefreshCw,
  Square,
  User,
  Users,
} from 'lucide-react';
import { Badge, Button, Checkbox, Drawer, Skeleton } from '@/components/ui';
import { ConfirmDialog, EmptyState, ErrorState, Pagination, SearchInput } from '@/components/common';
import { useDebounce } from '@/hooks/useDebounce';
import {
  aiAgentPermissionsService,
  getAgentPermissionErrorMessage,
  type AgentPermissionBatchResultDto,
  type EligibleAiUserDto,
} from '@/services/aiAgentPermissionsService';
import { toast } from '@/stores/toastStore';
import { cn } from '@/utils/cn';
import { AgentIcon } from './AgentIconPicker';
import {
  PermissionBatchResultBanner,
  formatBatchSummaryMessage,
} from './PermissionBatchResultBanner';

const PAGE_SIZE = 20;

export interface UserAgentPermissionsDrawerProps {
  open: boolean;
  onClose: () => void;
}

type PendingNavigation =
  | { type: 'close' }
  | { type: 'select-user'; user: EligibleAiUserDto }
  | { type: 'mobile-back' };

export const UserAgentPermissionsDrawer: React.FC<UserAgentPermissionsDrawerProps> = ({
  open,
  onClose,
}) => {
  const queryClient = useQueryClient();

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 300);
  const [page, setPage] = useState(1);

  const [selectedUser, setSelectedUser] = useState<EligibleAiUserDto | null>(null);
  const [mobileStep, setMobileStep] = useState<'list' | 'detail'>('list');

  const [draftAgentIds, setDraftAgentIds] = useState<Set<string>>(new Set());
  const [hydratedKey, setHydratedKey] = useState<string | null>(null);
  const [batchResult, setBatchResult] = useState<AgentPermissionBatchResultDto | null>(null);
  const [pendingNav, setPendingNav] = useState<PendingNavigation | null>(null);

  useEffect(() => {
    if (!open) return;
    setSearchInput('');
    setPage(1);
    setSelectedUser(null);
    setMobileStep('list');
    setDraftAgentIds(new Set());
    setHydratedKey(null);
    setBatchResult(null);
    setPendingNav(null);
  }, [open]);

  const usersQuery = useQuery({
    queryKey: ['ai-agent-permissions', 'eligible-users', page, PAGE_SIZE, debouncedSearch],
    queryFn: ({ signal }) =>
      aiAgentPermissionsService.getEligibleUsers(
        { page, pageSize: PAGE_SIZE, search: debouncedSearch },
        signal,
      ),
    enabled: open,
    staleTime: 10_000,
  });

  const selectedUserId = selectedUser?.userId ?? null;

  const userPermissionsQuery = useQuery({
    queryKey: ['ai-user-agent-permissions', selectedUserId],
    queryFn: ({ signal }) => aiAgentPermissionsService.getUserPermissions(selectedUserId!, signal),
    enabled: open && selectedUserId !== null,
    staleTime: 0,
  });

  const userPermData =
    userPermissionsQuery.data && userPermissionsQuery.data.userId === selectedUserId
      ? userPermissionsQuery.data
      : null;

  const agents = useMemo(() => userPermData?.agents ?? [], [userPermData?.agents]);

  // Hydrate checkbox state strictly when matching user's data arrives
  useEffect(() => {
    if (!userPermData) return;
    const nextKey = `${userPermData.userId}:${userPermData.agents.map((a) => `${a.agentPublicId}=${a.hasPermission ? 1 : 0}`).join(',')}`;
    if (hydratedKey === nextKey) return;
    const initialSet = new Set(
      userPermData.agents.filter((a) => a.hasPermission).map((a) => a.agentPublicId),
    );
    setDraftAgentIds(initialSet);
    setHydratedKey(nextKey);
  }, [userPermData, hydratedKey]);

  const originalSet = useMemo(
    () => new Set(agents.filter((a) => a.hasPermission).map((a) => a.agentPublicId)),
    [agents],
  );

  const { grantAgentPublicIds, revokeAgentPublicIds } = useMemo(() => {
    const grant: string[] = [];
    const revoke: string[] = [];

    for (const agent of agents) {
      const id = agent.agentPublicId;
      const had = originalSet.has(id);
      const has = draftAgentIds.has(id);
      if (!had && has) grant.push(id);
      if (had && !has) revoke.push(id);
    }

    return {
      grantAgentPublicIds: grant,
      revokeAgentPublicIds: revoke,
    };
  }, [agents, originalSet, draftAgentIds]);

  const isDirty = grantAgentPublicIds.length > 0 || revokeAgentPublicIds.length > 0;
  const isUserServiceAvailable =
    userPermData?.isUserServiceAvailable ?? usersQuery.data?.isUserServiceAvailable ?? true;
  const userServiceWarning =
    userPermData?.userServiceWarning ?? usersQuery.data?.userServiceWarning ?? null;
  const userIsEligible = userPermData?.isEligibleForAi ?? selectedUser?.isEligibleForAi ?? true;
  const canGrantNew = isUserServiceAvailable && userIsEligible;

  const saveMutation = useMutation({
    mutationFn: () =>
      aiAgentPermissionsService.updateUserPermissions(selectedUserId!, {
        grantAgentPublicIds: canGrantNew ? grantAgentPublicIds : [],
        revokeAgentPublicIds,
      }),
    onSuccess: (result) => {
      setBatchResult(result);
      const msg = formatBatchSummaryMessage('update', result, 'trợ lý');
      if (result.invalidCount > 0 || result.succeededCount === 0) {
        toast.warning(msg);
      } else {
        toast.success(msg);
      }
      void queryClient.invalidateQueries({
        queryKey: ['ai-user-agent-permissions', selectedUserId],
      });
      void queryClient.invalidateQueries({ queryKey: ['ai-agent-permissions'] });
      setHydratedKey(null);
    },
    onError: (err) => {
      toast.error(getAgentPermissionErrorMessage(err, 'Không thể lưu thay đổi phân quyền.'));
    },
  });

  const canSave =
    Boolean(selectedUserId) &&
    Boolean(userPermData) &&
    !saveMutation.isPending &&
    (revokeAgentPublicIds.length > 0 || (canGrantNew && grantAgentPublicIds.length > 0));

  const executeNavigation = (nav: PendingNavigation) => {
    setBatchResult(null);
    if (nav.type === 'close') {
      onClose();
    } else if (nav.type === 'mobile-back') {
      setMobileStep('list');
    } else if (nav.type === 'select-user') {
      setSelectedUser(nav.user);
      setDraftAgentIds(new Set());
      setHydratedKey(null);
      setMobileStep('detail');
    }
  };

  const requestNavigation = (nav: PendingNavigation) => {
    if (saveMutation.isPending) return;
    if (isDirty) {
      setPendingNav(nav);
      return;
    }
    executeNavigation(nav);
  };

  const handleToggleAgent = (agentPublicId: string) => {
    if (saveMutation.isPending) return;
    const hadPermission = originalSet.has(agentPublicId);
    const currentlyChecked = draftAgentIds.has(agentPublicId);

    // Block checking new agent when user lost access or User Service is down
    if (!currentlyChecked && !hadPermission && !canGrantNew) {
      return;
    }

    setDraftAgentIds((prev) => {
      const next = new Set(prev);
      if (next.has(agentPublicId)) {
        next.delete(agentPublicId);
      } else {
        next.add(agentPublicId);
      }
      return next;
    });
  };

  const handleSelectAll = () => {
    if (saveMutation.isPending) return;
    const next = new Set(draftAgentIds);
    for (const agent of agents) {
      if (canGrantNew || originalSet.has(agent.agentPublicId)) {
        next.add(agent.agentPublicId);
      }
    }
    setDraftAgentIds(next);
  };

  const handleDeselectAll = () => {
    if (saveMutation.isPending) return;
    setDraftAgentIds(new Set());
  };

  const handleResetChanges = () => {
    setDraftAgentIds(new Set(originalSet));
    setBatchResult(null);
  };

  const resolveAgentLabel = (item: AgentPermissionBatchResultDto['items'][number]): string => {
    const matched = agents.find((a) => a.agentPublicId === item.agentPublicId);
    return matched ? `${matched.name} (${matched.code})` : `Trợ lý ${item.agentPublicId.slice(0, 8)}`;
  };

  const users = usersQuery.data?.items ?? [];

  return (
    <>
      <Drawer
        open={open}
        onClose={() => requestNavigation({ type: 'close' })}
        title="Phân quyền theo người dùng"
        description="Chọn tài khoản hợp lệ của V-AI để cấp hoặc thu hồi quyền sử dụng nhiều trợ lý cùng lúc."
        widthClassName="max-w-5xl"
        footer={
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-content-secondary">
              {isDirty ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="warning">Chưa lưu thay đổi</Badge>
                  {grantAgentPublicIds.length > 0 && (
                    <span className="font-medium text-emerald-700 dark:text-emerald-400">
                      +{grantAgentPublicIds.length} cấp mới
                    </span>
                  )}
                  {revokeAgentPublicIds.length > 0 && (
                    <span className="font-medium text-danger">
                      -{revokeAgentPublicIds.length} thu hồi
                    </span>
                  )}
                </div>
              ) : (
                <span>Chọn tài khoản và điều chỉnh danh sách trợ lý được phép sử dụng.</span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {selectedUserId && isDirty && (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={saveMutation.isPending}
                  onClick={handleResetChanges}
                >
                  Hủy thay đổi
                </Button>
              )}
              <Button
                variant="outline"
                disabled={saveMutation.isPending}
                onClick={() => requestNavigation({ type: 'close' })}
              >
                Đóng
              </Button>
              <Button
                variant="primary"
                disabled={!canSave}
                isLoading={saveMutation.isPending}
                onClick={() => saveMutation.mutate()}
              >
                Lưu thay đổi
              </Button>
            </div>
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[340px_1fr]">
          {/* LEFT COLUMN: ELIGIBLE USERS */}
          <div
            className={cn(
              'flex flex-col space-y-3 rounded-xl border border-border bg-background/40 p-3.5',
              mobileStep === 'detail' && 'hidden lg:flex',
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-content-secondary">
                Tài khoản V-AI
              </h4>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                aria-label="Làm mới danh sách tài khoản"
                isLoading={usersQuery.isFetching && !usersQuery.isLoading}
                onClick={() => void usersQuery.refetch()}
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </Button>
            </div>

            <SearchInput
              value={searchInput}
              onChange={(val) => {
                setSearchInput(val);
                setPage(1);
              }}
              placeholder="Tìm mã NV, họ tên, tài khoản..."
            />

            {!isUserServiceAvailable && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-300/80 bg-amber-50/80 p-2.5 text-[11px] text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/35 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>
                  {userServiceWarning || 'Dịch vụ tài khoản tạm thời gián đoạn.'}
                </span>
              </div>
            )}

            <div className="max-h-[52vh] flex-1 space-y-1.5 overflow-y-auto pr-0.5">
              {usersQuery.isLoading ? (
                Array.from({ length: 6 }).map((_, idx) => (
                  <Skeleton key={idx} className="h-14 w-full rounded-lg" />
                ))
              ) : usersQuery.isError ? (
                <ErrorState
                  title="Lỗi tải danh sách"
                  message={getAgentPermissionErrorMessage(usersQuery.error)}
                  onRetry={() => void usersQuery.refetch()}
                />
              ) : users.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border py-8 text-center text-xs text-content-secondary">
                  Không tìm thấy tài khoản phù hợp.
                </div>
              ) : (
                users.map((user) => {
                  const isActive = selectedUserId === user.userId;
                  return (
                    <button
                      key={user.userId}
                      type="button"
                      onClick={() => {
                        if (isActive) {
                          setMobileStep('detail');
                          return;
                        }
                        requestNavigation({ type: 'select-user', user });
                      }}
                      className={cn(
                        'flex w-full items-start gap-2.5 rounded-lg border p-2.5 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30',
                        isActive
                          ? 'border-primary bg-primary-light/70 shadow-xs'
                          : 'border-border bg-surface hover:border-primary/40',
                      )}
                    >
                      <div
                        className={cn(
                          'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full',
                          isActive
                            ? 'bg-primary text-white'
                            : 'bg-background text-content-secondary',
                        )}
                      >
                        <User className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="text-xs font-semibold text-content-primary whitespace-normal break-words">
                          {user.displayName}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-content-secondary">
                          <span className="font-mono">{user.employeeCode || '—'}</span>
                          {user.username && <span>• {user.username}</span>}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {usersQuery.data && usersQuery.data.totalCount > 0 && (
              <div className="overflow-hidden rounded-lg border border-border bg-surface">
                <Pagination
                  page={page}
                  pageSize={PAGE_SIZE}
                  total={usersQuery.data.totalCount}
                  onPageChange={setPage}
                />
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: SELECTED USER & AGENTS */}
          <div
            className={cn(
              'flex flex-col space-y-4 rounded-xl border border-border bg-surface p-4',
              mobileStep === 'list' && 'hidden lg:flex',
            )}
          >
            <div className="lg:hidden">
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
                onClick={() => requestNavigation({ type: 'mobile-back' })}
              >
                Quay lại danh sách tài khoản
              </Button>
            </div>

            {!selectedUser ? (
              <div className="flex min-h-[260px] flex-1 items-center justify-center">
                <EmptyState
                  icon={<Users className="h-6 w-6 text-primary" />}
                  title="Chọn một tài khoản ở danh sách bên trái"
                  description="Sau khi chọn, toàn bộ trợ lý AI chưa bị xóa sẽ hiển thị để bạn thiết lập quyền sử dụng."
                />
              </div>
            ) : (
              <>
                {/* Selected User Card */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background/60 p-3.5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-light text-primary">
                      <User className="h-5 w-5" />
                    </div>
                    <div className="space-y-0.5">
                      <div className="text-sm font-semibold text-content-primary whitespace-normal break-words">
                        {userPermData?.displayName || selectedUser.displayName}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-content-secondary">
                        <span>
                          Mã NV:{' '}
                          <span className="font-mono font-medium text-content-primary">
                            {userPermData?.employeeCode ?? selectedUser.employeeCode ?? '—'}
                          </span>
                        </span>
                        {(userPermData?.username || selectedUser.username) && (
                          <span>
                            • Tài khoản:{' '}
                            <span className="font-medium text-content-primary">
                              {userPermData?.username || selectedUser.username}
                            </span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {!isUserServiceAvailable ? (
                    <Badge variant="warning">Chưa xác minh V-AI</Badge>
                  ) : !userIsEligible ? (
                    <Badge variant="danger">Không còn quyền truy cập V-AI</Badge>
                  ) : (
                    <Badge variant="success">Tài khoản hợp lệ</Badge>
                  )}
                </div>

                {!canGrantNew && (
                  <div className="flex items-start gap-2 rounded-xl border border-amber-300/80 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/35 dark:text-amber-200">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                    <span>
                      {!isUserServiceAvailable
                        ? userServiceWarning ||
                          'Dịch vụ tài khoản tạm thời gián đoạn nên chưa thể cấp thêm quyền mới. Bạn vẫn có thể thu hồi quyền đã cấp.'
                        : 'Tài khoản hiện không còn quyền truy cập V-AI nên chỉ có thể thu hồi quyền cũ, không thể cấp thêm quyền mới.'}
                    </span>
                  </div>
                )}

                {batchResult && (
                  <PermissionBatchResultBanner
                    actionLabel="update"
                    result={batchResult}
                    unitLabel="trợ lý"
                    resolveTargetLabel={resolveAgentLabel}
                    onDismiss={() => setBatchResult(null)}
                  />
                )}

                {/* Quick Actions */}
                {agents.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
                    <span className="text-xs font-medium text-content-secondary">
                      Đã chọn{' '}
                      <strong className="tabular-nums text-content-primary">
                        {draftAgentIds.size}
                      </strong>{' '}
                      / {agents.length} trợ lý
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={saveMutation.isPending}
                        onClick={handleSelectAll}
                        leftIcon={<CheckSquare className="h-3.5 w-3.5" />}
                      >
                        Chọn tất cả
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={saveMutation.isPending || draftAgentIds.size === 0}
                        onClick={handleDeselectAll}
                        leftIcon={<Square className="h-3.5 w-3.5" />}
                      >
                        Bỏ chọn tất cả
                      </Button>
                    </div>
                  </div>
                )}

                {/* Agent Checkboxes List */}
                {userPermissionsQuery.isLoading || (userPermissionsQuery.isFetching && !userPermData) ? (
                  <div className="space-y-2.5">
                    {Array.from({ length: 4 }).map((_, idx) => (
                      <Skeleton key={idx} className="h-16 w-full rounded-xl" />
                    ))}
                  </div>
                ) : userPermissionsQuery.isError ? (
                  <ErrorState
                    title="Không thể tải quyền trợ lý của tài khoản này"
                    message={getAgentPermissionErrorMessage(userPermissionsQuery.error)}
                    onRetry={() => void userPermissionsQuery.refetch()}
                  />
                ) : agents.length === 0 ? (
                  <EmptyState
                    title="Chưa có trợ lý AI nào khả dụng"
                    description="Hiện hệ thống chưa có trợ lý nào chưa bị xóa để phân quyền."
                  />
                ) : (
                  <div className="max-h-[48vh] space-y-2 overflow-y-auto pr-0.5">
                    {agents.map((agent) => {
                      const isChecked = draftAgentIds.has(agent.agentPublicId);
                      const hadPermission = originalSet.has(agent.agentPublicId);
                      const checkboxDisabled =
                        saveMutation.isPending || (!isChecked && !hadPermission && !canGrantNew);

                      return (
                        <div
                          key={agent.agentPublicId}
                          onClick={() => {
                            if (!checkboxDisabled) handleToggleAgent(agent.agentPublicId);
                          }}
                          className={cn(
                            'flex items-start gap-3 rounded-xl border p-3 transition-all duration-150',
                            checkboxDisabled
                              ? 'cursor-not-allowed opacity-70 border-border bg-background/40'
                              : 'cursor-pointer',
                            isChecked
                              ? 'border-primary/50 bg-primary-light/40'
                              : 'border-border bg-surface hover:border-primary/35',
                          )}
                        >
                          <div
                            className="pt-0.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Checkbox
                              checked={isChecked}
                              disabled={checkboxDisabled}
                              onChange={() => handleToggleAgent(agent.agentPublicId)}
                              aria-label={`Cho phép sử dụng ${agent.name}`}
                            />
                          </div>

                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary-light text-primary">
                            <AgentIcon name={agent.icon} className="h-4 w-4" />
                          </div>

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-semibold text-content-primary whitespace-normal break-words">
                                {agent.name}
                              </span>
                              <Badge variant="default" className="font-mono text-[11px]">
                                {agent.code}
                              </Badge>
                              {agent.isEnabled ? (
                                <Badge variant="success" className="text-[11px]">
                                  Đang bật
                                </Badge>
                              ) : (
                                <Badge variant="warning" className="text-[11px]">
                                  Trợ lý chưa hoạt động
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs leading-relaxed text-content-secondary whitespace-normal break-words">
                              {agent.description?.trim() || 'Chưa có mô tả ngắn cho trợ lý này.'}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </Drawer>

      <ConfirmDialog
        open={Boolean(pendingNav)}
        title="Bỏ thay đổi phân quyền chưa lưu?"
        description="Bạn đang có thay đổi quyền chưa được lưu cho tài khoản hiện tại. Nếu tiếp tục, các thay đổi đó sẽ bị hủy."
        confirmLabel="Bỏ thay đổi"
        cancelLabel="Tiếp tục chỉnh sửa"
        variant="primary"
        onClose={() => setPendingNav(null)}
        onConfirm={() => {
          const target = pendingNav;
          setPendingNav(null);
          if (target) executeNavigation(target);
        }}
      />
    </>
  );
};
