import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Archive,
  ArrowLeft,
  ChevronUp,
  Loader2,
  LogOut,
  MessageSquarePlus,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Sun,
  User,
  X,
} from 'lucide-react';
import { Avatar, Button, DropdownMenu, Skeleton, Tooltip } from '@/components/ui';
import { BrandLogo, ConfirmDialog } from '@/components/common';
import { ConversationSidebarItem } from './ConversationSidebarItem';
import { useDebounce } from '@/hooks/useDebounce';
import { useMyProfile } from '@/hooks/useMyProfile';
import { useChatReadiness } from '@/features/chat/useChatReadiness';
import { queryClient } from '@/lib/queryClient';
import { authService } from '@/services/authService';
import {
  getConversationErrorMessage,
  type ConversationDto,
} from '@/services/conversationService';
import { useAuthStore } from '@/stores/authStore';
import { useChatStore } from '@/stores/chatStore';
import { useConversationStore } from '@/stores/conversationStore';
import { toast } from '@/stores/toastStore';
import { useUIStore } from '@/stores/uiStore';
import { cn } from '@/utils/cn';
import { getConversationTimeGroup, type ConversationTimeGroup } from '@/utils/format';
import { isValidGuid, sameGuid } from '@/utils/uuid';

export interface ConversationSidebarProps {
  collapsed: boolean;
  isMobile?: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
}

const TIME_GROUP_ORDER: ConversationTimeGroup[] = [
  'Hôm nay',
  'Hôm qua',
  '7 ngày trước',
  '30 ngày trước',
  'Cũ hơn',
];

export const ConversationSidebar: React.FC<ConversationSidebarProps> = ({
  collapsed,
  isMobile = false,
  onToggleCollapse,
  onCloseMobile,
}) => {
  const navigate = useNavigate();
  const { conversationId: routeConversationId } = useParams<{ conversationId: string }>();
  const activeRoutePublicId = isValidGuid(routeConversationId) ? routeConversationId : null;

  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const resetForLogout = useChatStore((s) => s.resetForLogout);
  const theme = useUIStore((s) => s.theme);
  const toggleTheme = useUIStore((s) => s.toggleTheme);

  // Đồng bộ hồ sơ nhân sự từ Backend khi đã đăng nhập
  useMyProfile();

  const viewMode = useConversationStore((s) => s.viewMode);
  const searchQuery = useConversationStore((s) => s.searchQuery);
  const conversations = useConversationStore((s) => s.conversations);
  const hasNextPage = useConversationStore((s) => s.hasNextPage);
  const isLoadingList = useConversationStore((s) => s.isLoadingList);
  const isLoadingMoreList = useConversationStore((s) => s.isLoadingMoreList);
  const listError = useConversationStore((s) => s.listError);

  const setViewMode = useConversationStore((s) => s.setViewMode);
  const setSearchQuery = useConversationStore((s) => s.setSearchQuery);
  const fetchConversations = useConversationStore((s) => s.fetchConversations);
  const startNewChat = useConversationStore((s) => s.startNewChat);
  const renameConversation = useConversationStore((s) => s.renameConversation);
  const togglePinConversation = useConversationStore((s) => s.togglePinConversation);
  const toggleArchiveConversation = useConversationStore((s) => s.toggleArchiveConversation);
  const deleteConversation = useConversationStore((s) => s.deleteConversation);
  const resetConversations = useConversationStore((s) => s.reset);

  const { isReady: isAiReady, message: readinessMessage } = useChatReadiness();
  const [deleteTarget, setDeleteTarget] = useState<ConversationDto | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const loadMoreTriggerRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const debouncedSearch = useDebounce(searchQuery, 300);

  // Tải danh sách hội thoại khi mở app hoặc đổi từ khóa tìm kiếm / chế độ lưu trữ
  useEffect(() => {
    void fetchConversations({
      reset: true,
      search: debouncedSearch,
      isArchived: viewMode === 'archived',
    });
  }, [debouncedSearch, viewMode, fetchConversations]);

  // Tự động tải thêm khi cuộn xuống cuối danh sách
  useEffect(() => {
    if (collapsed || !hasNextPage || isLoadingList || isLoadingMoreList) return;
    const trigger = loadMoreTriggerRef.current;
    const root = scrollContainerRef.current;
    if (!trigger || !root) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void fetchConversations({ reset: false });
        }
      },
      { root, rootMargin: '80px' },
    );

    observer.observe(trigger);
    return () => observer.disconnect();
  }, [collapsed, hasNextPage, isLoadingList, isLoadingMoreList, fetchConversations]);

  const groupedConversations = useMemo(() => {
    const groups: Array<{ label: string; items: ConversationDto[] }> = [];

    if (viewMode === 'active') {
      const pinned = conversations.filter((c) => c.isPinned);
      if (pinned.length > 0) {
        groups.push({ label: 'Đã ghim', items: pinned });
      }
      const unpinned = conversations.filter((c) => !c.isPinned);
      const timeBuckets = new Map<ConversationTimeGroup, ConversationDto[]>();
      for (const item of unpinned) {
        const groupKey = getConversationTimeGroup(item.lastMessageAt || item.createdAt);
        const existing = timeBuckets.get(groupKey);
        if (existing) {
          existing.push(item);
        } else {
          timeBuckets.set(groupKey, [item]);
        }
      }
      for (const label of TIME_GROUP_ORDER) {
        const bucket = timeBuckets.get(label);
        if (bucket && bucket.length > 0) {
          groups.push({ label, items: bucket });
        }
      }
      return groups;
    }

    const archivedBuckets = new Map<ConversationTimeGroup, ConversationDto[]>();
    for (const item of conversations) {
      const groupKey = getConversationTimeGroup(item.lastMessageAt || item.createdAt);
      const existing = archivedBuckets.get(groupKey);
      if (existing) {
        existing.push(item);
      } else {
        archivedBuckets.set(groupKey, [item]);
      }
    }
    for (const label of TIME_GROUP_ORDER) {
      const bucket = archivedBuckets.get(label);
      if (bucket && bucket.length > 0) {
        groups.push({ label, items: bucket });
      }
    }
    return groups;
  }, [conversations, viewMode]);

  const handleNewChat = () => {
    if (!isAiReady) return;
    startNewChat();
    onCloseMobile();
    navigate('/chat');
  };

  const handleSelectConversation = (conv: ConversationDto) => {
    onCloseMobile();
    navigate(`/chat/${conv.publicId}`);
  };

  const handleRename = async (publicId: string, title: string) => {
    try {
      await renameConversation(publicId, title);
      toast.success('Đã đổi tên cuộc trò chuyện');
    } catch (err) {
      const info = getConversationErrorMessage(err, 'Không thể đổi tên cuộc trò chuyện.');
      toast.error('Không thể đổi tên', info.message);
      throw err;
    }
  };

  const handleTogglePin = async (publicId: string, nextPinned: boolean) => {
    try {
      await togglePinConversation(publicId, nextPinned);
      toast.success(nextPinned ? 'Đã ghim cuộc trò chuyện' : 'Đã bỏ ghim cuộc trò chuyện');
    } catch (err) {
      const info = getConversationErrorMessage(err, 'Không thể cập nhật trạng thái ghim.');
      toast.error('Thao tác thất bại', info.message);
    }
  };

  const handleToggleArchive = async (publicId: string, nextArchived: boolean) => {
    try {
      await toggleArchiveConversation(publicId, nextArchived);
      toast.success(
        nextArchived ? 'Đã lưu trữ cuộc trò chuyện' : 'Đã khôi phục cuộc trò chuyện',
      );
    } catch (err) {
      const info = getConversationErrorMessage(err, 'Không thể cập nhật trạng thái lưu trữ.');
      toast.error('Thao tác thất bại', info.message);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    const targetPublicId = deleteTarget.publicId;
    try {
      await deleteConversation(targetPublicId);
      setDeleteTarget(null);
      toast.success('Đã xóa cuộc trò chuyện');
      if (sameGuid(activeRoutePublicId, targetPublicId)) {
        onCloseMobile();
        navigate('/chat', { replace: true });
      }
    } catch (err) {
      const info = getConversationErrorMessage(err, 'Không thể xóa cuộc trò chuyện.');
      toast.error('Không thể xóa', info.message);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleLogout = async () => {
    await authService.logout();
    logout();
    resetForLogout();
    resetConversations();
    queryClient.clear();
    toast.info('Đã đăng xuất khỏi V-AI');
    navigate('/login', { replace: true });
  };

  const accountMenuItems = [
    {
      key: 'profile',
      label: 'Thông tin cá nhân',
      icon: <User className="h-4 w-4 text-primary" />,
      onClick: () => {
        onCloseMobile();
        navigate('/profile');
      },
    },
    ...(user?.isSystemAdmin
      ? [
          {
            key: 'system-settings',
            label: 'Cài đặt hệ thống',
            icon: <Settings className="h-4 w-4 text-primary" />,
            onClick: () => {
              onCloseMobile();
              navigate('/settings/ai/connections');
            },
          },
        ]
      : []),
    {
      key: 'theme',
      label: theme === 'light' ? 'Giao diện tối' : 'Giao diện sáng',
      icon: theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />,
      onClick: toggleTheme,
    },
    {
      key: 'logout',
      label: 'Đăng xuất',
      icon: <LogOut className="h-4 w-4" />,
      danger: true,
      onClick: () => {
        void handleLogout();
      },
    },
  ];

  return (
    <div className="flex h-full flex-col bg-sidebar">
      {/* Header: Logo + Collapse / Close */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-3">
        <Link
          to="/chat"
          onClick={handleNewChat}
          className="flex items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
        >
          <BrandLogo collapsed={collapsed} />
        </Link>

        {isMobile ? (
          <Button
            variant="ghost"
            size="icon"
            className="h-10 w-10"
            onClick={onCloseMobile}
            aria-label="Đóng thanh bên"
          >
            <X className="h-4 w-4" />
          </Button>
        ) : (
          <Tooltip
            content={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
            position="right"
          >
            <Button
              variant="ghost"
              size="icon"
              onClick={onToggleCollapse}
              className="hidden lg:inline-flex"
              aria-label={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </Button>
          </Tooltip>
        )}
      </div>

      {/* Top Actions: New Chat & Search */}
      <div className="shrink-0 space-y-2 p-2.5">
        {collapsed ? (
          <Tooltip
            content={isAiReady ? 'Cuộc trò chuyện mới' : readinessMessage}
            position="right"
            className="w-full justify-center"
          >
            <Button
              variant="primary"
              size="icon"
              disabled={!isAiReady}
              onClick={handleNewChat}
              className="h-10 w-10"
              aria-label="Cuộc trò chuyện mới"
            >
              <MessageSquarePlus className="h-4 w-4" />
            </Button>
          </Tooltip>
        ) : (
          <Button
            variant="primary"
            disabled={!isAiReady}
            title={!isAiReady ? readinessMessage : undefined}
            onClick={handleNewChat}
            leftIcon={<MessageSquarePlus className="h-4 w-4" />}
            className="min-h-[42px] w-full justify-start px-3.5 text-sm font-medium"
          >
            Cuộc trò chuyện mới
          </Button>
        )}

        {collapsed ? (
          <Tooltip content="Tìm kiếm cuộc trò chuyện" position="right" className="w-full justify-center">
            <button
              type="button"
              onClick={() => {
                onToggleCollapse();
                window.setTimeout(() => searchInputRef.current?.focus(), 120);
              }}
              aria-label="Tìm kiếm cuộc trò chuyện"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface text-content-secondary transition-colors hover:bg-background hover:text-content-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
            >
              <Search className="h-4 w-4" />
            </button>
          </Tooltip>
        ) : (
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-content-secondary" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              maxLength={200}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm kiếm cuộc trò chuyện..."
              aria-label="Tìm kiếm cuộc trò chuyện"
              className="h-9 w-full rounded-lg border border-border bg-surface pl-8 pr-8 text-xs text-content-primary placeholder:text-content-secondary/75 transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-2 rounded p-1 text-content-secondary hover:bg-background hover:text-content-primary"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Archived Header Banner */}
      {!collapsed && viewMode === 'archived' && (
        <div className="mx-2.5 mb-1.5 flex items-center justify-between rounded-lg border border-border bg-background/70 px-2.5 py-1.5">
          <span className="text-xs font-semibold text-content-primary">Đã lưu trữ</span>
          <button
            type="button"
            onClick={() => setViewMode('active')}
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium text-primary hover:bg-primary-light"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Quay lại</span>
          </button>
        </div>
      )}

      {/* Scrollable Conversation List */}
      {!collapsed ? (
        <div
          ref={scrollContainerRef}
          className="flex-1 overflow-y-auto overflow-x-hidden px-2.5 pb-2"
        >
          {isLoadingList ? (
            <div className="space-y-2 py-2">
              {Array.from({ length: 6 }).map((_, idx) => (
                <Skeleton key={idx} className="h-9 w-full rounded-lg" />
              ))}
            </div>
          ) : listError ? (
            <div className="rounded-lg border border-danger/25 bg-danger/5 p-3 text-center">
              <p className="text-xs text-danger">{listError}</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-2"
                onClick={() => void fetchConversations({ reset: true })}
              >
                Thử lại
              </Button>
            </div>
          ) : groupedConversations.length === 0 ? (
            <div className="px-2 py-8 text-center text-xs leading-relaxed text-content-secondary">
              {searchQuery.trim()
                ? 'Không tìm thấy cuộc trò chuyện phù hợp.'
                : viewMode === 'archived'
                  ? 'Chưa có cuộc trò chuyện nào được lưu trữ.'
                  : 'Chưa có cuộc trò chuyện nào. Hãy bắt đầu cuộc trò chuyện mới!'}
            </div>
          ) : (
            <div className="space-y-4 py-1">
              {groupedConversations.map((group) => (
                <div key={group.label} className="space-y-0.5">
                  <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-content-muted">
                    {group.label}
                  </div>
                  {group.items.map((conv) => (
                    <ConversationSidebarItem
                      key={conv.publicId}
                      conversation={conv}
                      isActive={sameGuid(activeRoutePublicId, conv.publicId)}
                      onSelect={handleSelectConversation}
                      onRename={handleRename}
                      onTogglePin={handleTogglePin}
                      onToggleArchive={handleToggleArchive}
                      onRequestDelete={setDeleteTarget}
                    />
                  ))}
                </div>
              ))}

              {/* Infinite scroll sentinel */}
              <div ref={loadMoreTriggerRef} className="h-2" />
              {isLoadingMoreList && (
                <div className="flex items-center justify-center py-2 text-xs text-content-secondary">
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin text-primary" />
                  <span>Đang tải thêm...</span>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1" />
      )}

      {/* Bottom Section: Archived Toggle + Account Info */}
      <div className="shrink-0 space-y-1.5 border-t border-border p-2.5">
        {collapsed ? (
          <Tooltip
            content={viewMode === 'archived' ? 'Quay lại hội thoại' : 'Đã lưu trữ'}
            position="right"
            className="w-full justify-center"
          >
            <button
              type="button"
              onClick={() => {
                onToggleCollapse();
                setViewMode(viewMode === 'archived' ? 'active' : 'archived');
              }}
              aria-label="Đã lưu trữ"
              className={cn(
                'flex h-10 w-10 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30',
                viewMode === 'archived'
                  ? 'bg-primary-light text-primary'
                  : 'text-content-secondary hover:bg-background hover:text-content-primary',
              )}
            >
              <Archive className="h-4 w-4" />
            </button>
          </Tooltip>
        ) : (
          <button
            type="button"
            onClick={() => setViewMode(viewMode === 'archived' ? 'active' : 'archived')}
            className={cn(
              'flex min-h-[40px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30',
              viewMode === 'archived'
                ? 'bg-primary-light text-primary'
                : 'text-content-secondary hover:bg-background hover:text-content-primary',
            )}
          >
            <Archive className="h-4 w-4 shrink-0" />
            <span>Đã lưu trữ</span>
          </button>
        )}

        {user && (
          <DropdownMenu
            align="left"
            className="w-full"
            items={accountMenuItems}
            header={
              <div className="space-y-0.5">
                <div className="text-sm font-semibold text-content-primary whitespace-normal break-words">
                  {user.fullName}
                </div>
                {user.employeeCode && (
                  <div className="text-xs text-content-secondary">
                    Mã NV:{' '}
                    <span className="font-mono font-medium text-content-primary">
                      {user.employeeCode}
                    </span>
                  </div>
                )}
                {user.email && (
                  <div className="text-xs text-content-secondary whitespace-normal break-all">
                    {user.email}
                  </div>
                )}
              </div>
            }
            trigger={
              collapsed ? (
                <Tooltip content={user.fullName} position="right" className="w-full justify-center">
                  <button
                    type="button"
                    aria-label="Mở menu tài khoản"
                    className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                  >
                    <Avatar name={user.fullName} src={user.avatar} size="sm" />
                  </button>
                </Tooltip>
              ) : (
                <button
                  type="button"
                  aria-label="Mở menu tài khoản"
                  className="flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                >
                  <Avatar name={user.fullName} src={user.avatar} size="sm" />
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="text-xs font-semibold text-content-primary whitespace-normal break-words">
                      {user.fullName}
                    </div>
                    {user.employeeCode && (
                      <div className="font-mono text-[11px] text-content-secondary">
                        {user.employeeCode}
                      </div>
                    )}
                  </div>
                  <ChevronUp className="h-4 w-4 shrink-0 text-content-secondary" />
                </button>
              )
            }
          />
        )}
      </div>

      {/* Delete Confirmation Modal */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!isDeleting) setDeleteTarget(null);
        }}
        onConfirm={() => void handleConfirmDelete()}
        title="Xóa cuộc trò chuyện?"
        description={`Bạn có chắc chắn muốn xóa cuộc trò chuyện "${deleteTarget?.title ?? ''}" khỏi lịch sử?`}
        cancelLabel="Hủy"
        confirmLabel="Xóa cuộc trò chuyện"
        variant="danger"
        isLoading={isDeleting}
      />
    </div>
  );
};
