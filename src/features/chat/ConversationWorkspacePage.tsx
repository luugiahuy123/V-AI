import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  ArchiveRestore,
  ArrowDown,
  Check,
  Copy,
  Info,
  Loader2,
  MessageSquare,
  MessageSquareLock,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { Button, Skeleton } from '@/components/ui';
import { formatNumber } from '@/utils/format';
import { ChatAgentSelector } from './components/ChatAgentSelector';
import { MessageBubble } from './components/MessageBubble';
import {
  MessageComposer,
  type MessageComposerSendResult,
} from './components/MessageComposer';
import { useAvailableAgents } from './useAvailableAgents';
import { useChatReadiness } from './useChatReadiness';
import { AgentIcon } from '@/features/system-settings/components/AgentIconPicker';
import { queryClient } from '@/lib/queryClient';
import { authService } from '@/services/authService';
import { getConversationErrorMessage } from '@/services/conversationService';
import { useAuthStore } from '@/stores/authStore';
import { useChatStore } from '@/stores/chatStore';
import { useConversationStore } from '@/stores/conversationStore';
import { toast } from '@/stores/toastStore';
import { isValidGuid, sameGuid } from '@/utils/uuid';

export const ConversationWorkspacePage: React.FC = () => {
  const navigate = useNavigate();
  const { conversationId } = useParams<{ conversationId: string }>();

  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const resetForLogout = useChatStore((s) => s.resetForLogout);

  const currentConversation = useConversationStore((s) => s.currentConversation);
  const isLoadingConversation = useConversationStore((s) => s.isLoadingConversation);
  const conversationError = useConversationStore((s) => s.conversationError);
  const messages = useConversationStore((s) => s.messages);
  const hasMoreMessages = useConversationStore((s) => s.hasMoreMessages);
  const isLoadingMessages = useConversationStore((s) => s.isLoadingMessages);
  const isLoadingOlderMessages = useConversationStore((s) => s.isLoadingOlderMessages);
  const messagesError = useConversationStore((s) => s.messagesError);
  const isStreaming = useConversationStore((s) => s.isStreaming);
  const isCancelling = useConversationStore((s) => s.isCancelling);
  const isRetryStream = useConversationStore((s) => s.isRetryStream);
  const cancelNotice = useConversationStore((s) => s.cancelNotice);
  const pendingNetworkSyncConversationId = useConversationStore(
    (s) => s.pendingNetworkSyncConversationId,
  );
  const composerFocusNonce = useConversationStore((s) => s.composerFocusNonce);

  const fetchConversations = useConversationStore((s) => s.fetchConversations);
  const openConversation = useConversationStore((s) => s.openConversation);
  const refreshCurrentConversationDetail = useConversationStore(
    (s) => s.refreshCurrentConversationDetail,
  );
  const loadOlderMessages = useConversationStore((s) => s.loadOlderMessages);
  const startNewChat = useConversationStore((s) => s.startNewChat);
  const selectAgentForNewChat = useConversationStore((s) => s.selectAgentForNewChat);
  const clearAgentAccessError = useConversationStore((s) => s.clearAgentAccessError);
  const selectedAgentPublicId = useConversationStore((s) => s.selectedAgentPublicId);
  const selectedAgentSnapshot = useConversationStore((s) => s.selectedAgentSnapshot);
  const agentAccessError = useConversationStore((s) => s.agentAccessError);
  const sendChatMessage = useConversationStore((s) => s.sendChatMessage);
  const retryAssistantMessage = useConversationStore((s) => s.retryAssistantMessage);
  const reconcileConversationMessages = useConversationStore(
    (s) => s.reconcileConversationMessages,
  );
  const stopStreaming = useConversationStore((s) => s.stopStreaming);
  const recheckCancelStatus = useConversationStore((s) => s.recheckCancelStatus);
  const toggleArchiveConversation = useConversationStore((s) => s.toggleArchiveConversation);
  const setConversationError = useConversationStore((s) => s.setConversationError);
  const resetConversations = useConversationStore((s) => s.reset);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const bottomAnchorRef = useRef<HTMLDivElement>(null);
  const prependScrollSnapshotRef = useRef<{
    scrollHeight: number;
    scrollTop: number;
  } | null>(null);
  const shouldScrollToBottomRef = useRef(false);
  const isNearBottomRef = useRef(true);

  const [showScrollToBottom, setShowScrollToBottom] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [unsentLimitDraft, setUnsentLimitDraft] = useState<{
    conversationPublicId: string;
    content: string;
  } | null>(null);
  const [copiedDraft, setCopiedDraft] = useState(false);
  const lastDetailSyncRef = useRef(0);

  const {
    isReady: isAiReady,
    isFetching: isCheckingReadiness,
    message: readinessMessage,
    refetch: refetchReadiness,
  } = useChatReadiness();
  const { agents: availableAgents, isLoading: isLoadingAvailableAgents } = useAvailableAgents();

  const chatReadinessBanner = !isAiReady ? readinessMessage : null;
  const routePublicId = isValidGuid(conversationId) ? conversationId : null;

  const turnLimit = currentConversation?.turnLimit ?? null;
  const isLimitReached = Boolean(turnLimit?.isEnabled && turnLimit.isLimitReached);
  const shouldShowTurnWarning = Boolean(
    turnLimit?.isEnabled && turnLimit.shouldWarn && !turnLimit.isLimitReached,
  );

  // Xóa bản nháp giữ lại khi đổi hội thoại hoặc khi hội thoại được mở lại (tăng/tắt giới hạn)
  useEffect(() => {
    setUnsentLimitDraft(null);
    setCopiedDraft(false);
  }, [routePublicId]);

  useEffect(() => {
    if (!isLimitReached) {
      setUnsentLimitDraft(null);
      setCopiedDraft(false);
    }
  }, [isLimitReached]);

  // Đồng bộ trạng thái giới hạn khi người dùng quay lại tab (không polling, không gọi API Settings)
  useEffect(() => {
    if (!routePublicId) return undefined;

    const syncDetail = () => {
      const now = Date.now();
      if (now - lastDetailSyncRef.current < 2000) return;
      lastDetailSyncRef.current = now;
      void refreshCurrentConversationDetail(routePublicId);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncDetail();
      }
    };

    window.addEventListener('focus', syncDetail);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('focus', syncDetail);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [routePublicId, refreshCurrentConversationDetail]);

  // Khi kết nối mạng khôi phục, đồng bộ lại trạng thái tin nhắn từ Backend (không tự động gọi AI/retry)
  useEffect(() => {
    if (!routePublicId) return undefined;

    const handleOnline = () => {
      const store = useConversationStore.getState();
      if (store.isStreaming) return;
      const hasPendingSync = sameGuid(store.pendingNetworkSyncConversationId, routePublicId);
      const hasDisconnectedOrStaleStreaming = store.messages.some(
        (m) => m.isNetworkDisconnected || (!m.uiState && m.status === 'Streaming'),
      );
      if (hasPendingSync || hasDisconnectedOrStaleStreaming) {
        void reconcileConversationMessages(routePublicId);
        void refreshCurrentConversationDetail(routePublicId);
      }
    };

    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [
    routePublicId,
    pendingNetworkSyncConversationId,
    reconcileConversationMessages,
    refreshCurrentConversationDetail,
  ]);

  // Đồng bộ URL /chat và /chat/:publicId với Store
  useEffect(() => {
    let cancelled = false;

    if (!conversationId) {
      if (useConversationStore.getState().currentConversation !== null) {
        startNewChat();
      } else {
        setConversationError(null);
      }
      return undefined;
    }

    if (!routePublicId) {
      startNewChat();
      void fetchConversations({ reset: true });
      navigate('/chat', { replace: true });
      return undefined;
    }

    if (!sameGuid(useConversationStore.getState().currentConversation?.publicId, routePublicId)) {
      shouldScrollToBottomRef.current = true;
      isNearBottomRef.current = true;
      void openConversation(routePublicId).then((errInfo) => {
        if (cancelled) return;
        if (errInfo?.status === 404) {
          toast.error('Cuộc trò chuyện không tồn tại hoặc bạn không có quyền truy cập.');
          startNewChat();
          navigate('/chat', { replace: true });
        }
      });
    }

    return () => {
      cancelled = true;
    };
  }, [
    conversationId,
    routePublicId,
    fetchConversations,
    openConversation,
    startNewChat,
    setConversationError,
    navigate,
  ]);

  // Cuộn xuống cuối khi mở hội thoại mới hoặc vừa gửi tin nhắn
  useEffect(() => {
    if (!isLoadingMessages && shouldScrollToBottomRef.current) {
      shouldScrollToBottomRef.current = false;
      isNearBottomRef.current = true;
      bottomAnchorRef.current?.scrollIntoView({ behavior: 'auto' });
      setShowScrollToBottom(false);
    }
  }, [isLoadingMessages, messages.length]);

  // Tự động cuộn theo nội dung AI đang stream nếu người dùng đang ở cuối hội thoại
  const lastMessageContentLength =
    messages.length > 0 ? messages[messages.length - 1]?.content.length ?? 0 : 0;

  useEffect(() => {
    if (!isStreaming || isRetryStream || !isNearBottomRef.current) return;
    const container = scrollContainerRef.current;
    if (!container) return;

    const rafId = window.requestAnimationFrame(() => {
      container.scrollTop = container.scrollHeight;
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [isStreaming, isRetryStream, messages.length, lastMessageContentLength]);

  // Giữ nguyên vị trí cuộn khi chèn thêm tin nhắn cũ ở đầu danh sách
  useLayoutEffect(() => {
    const snapshot = prependScrollSnapshotRef.current;
    const container = scrollContainerRef.current;
    if (snapshot && container) {
      const heightDiff = container.scrollHeight - snapshot.scrollHeight;
      container.scrollTop = snapshot.scrollTop + heightDiff;
      prependScrollSnapshotRef.current = null;
    }
  }, [messages]);

  const handleScroll = () => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    isNearBottomRef.current = distanceFromBottom <= 80;
    setShowScrollToBottom(distanceFromBottom > 120);

    if (
      container.scrollTop <= 80 &&
      hasMoreMessages &&
      !isLoadingOlderMessages &&
      !isLoadingMessages &&
      !isStreaming &&
      routePublicId
    ) {
      prependScrollSnapshotRef.current = {
        scrollHeight: container.scrollHeight,
        scrollTop: container.scrollTop,
      };
      void loadOlderMessages(routePublicId);
    }
  };

  const scrollToBottom = () => {
    isNearBottomRef.current = true;
    setShowScrollToBottom(false);
    bottomAnchorRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleCreateNewConversation = () => {
    if (!isAiReady) return;
    setUnsentLimitDraft(null);
    setCopiedDraft(false);
    startNewChat();
    navigate('/chat');
  };

  const handleCopyUnsentDraft = async () => {
    if (!unsentLimitDraft?.content) return;
    try {
      await navigator.clipboard.writeText(unsentLimitDraft.content);
      setCopiedDraft(true);
      toast.success('Đã sao chép nội dung vừa nhập');
      window.setTimeout(() => setCopiedDraft(false), 2000);
    } catch {
      toast.error('Không thể sao chép nội dung. Vui lòng chọn và sao chép thủ công.');
    }
  };

  const handleSend = async (content: string): Promise<MessageComposerSendResult> => {
    if (!isAiReady) {
      toast.warning('Trợ lý AI chưa sẵn sàng', readinessMessage);
      return { ok: false, restoreDraft: true };
    }

    if (isLimitReached) {
      return { ok: false, restoreDraft: true };
    }

    shouldScrollToBottomRef.current = true;
    isNearBottomRef.current = true;

    const result = await sendChatMessage(content, {
      onConversationCreated: (newPublicId) => {
        navigate(`/chat/${newPublicId}`, { replace: true });
      },
    });

    if (result.isAuthExpired) {
      toast.error('Phiên đăng nhập đã hết hạn', 'Vui lòng đăng nhập lại.');
      await authService.logout().catch(() => undefined);
      logout();
      resetForLogout();
      resetConversations();
      queryClient.clear();
      navigate('/login', { replace: true });
      return { ok: false, restoreDraft: false };
    }

    if (result.isTurnLimitReached) {
      const targetId = result.conversationPublicId || currentConversation?.publicId || routePublicId || '';
      setUnsentLimitDraft({
        conversationPublicId: targetId,
        content,
      });
      setCopiedDraft(false);
      return { ok: false, restoreDraft: false };
    }

    if (!result.ok && !result.isAborted && !result.handledInline && result.errorMessage) {
      toast.error('Không thể hoàn tất câu trả lời', result.errorMessage);
    }

    return {
      ok: result.ok,
      restoreDraft: result.restoreDraft,
    };
  };

  const handleRetryMessage = async (assistantMessageId: number) => {
    if (!isAiReady) {
      toast.warning('Trợ lý AI chưa sẵn sàng', readinessMessage);
      return;
    }
    if (isLimitReached || isStreaming || currentConversation?.isArchived) {
      return;
    }

    const result = await retryAssistantMessage(assistantMessageId);

    if (result.isAuthExpired) {
      toast.error('Phiên đăng nhập đã hết hạn', 'Vui lòng đăng nhập lại.');
      await authService.logout().catch(() => undefined);
      logout();
      resetForLogout();
      resetConversations();
      queryClient.clear();
      navigate('/login', { replace: true });
      return;
    }

    if (
      !result.ok &&
      !result.isAborted &&
      !result.isTurnLimitReached &&
      !result.handledInline &&
      result.errorMessage
    ) {
      toast.error('Không thể hỏi lại câu trả lời', result.errorMessage);
    }
  };

  const handleRestoreConversation = async () => {
    if (!currentConversation || isRestoring) return;
    setIsRestoring(true);
    try {
      await toggleArchiveConversation(currentConversation.publicId, false);
      toast.success('Đã khôi phục cuộc trò chuyện');
    } catch (err) {
      const info = getConversationErrorMessage(err, 'Không thể khôi phục cuộc trò chuyện.');
      toast.error('Không thể khôi phục', info.message);
    } finally {
      setIsRestoring(false);
    }
  };

  const renderReadinessBanner = (compact = false) => {
    if (!chatReadinessBanner) return null;
    return (
      <div
        role="status"
        className={
          compact
            ? 'flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200'
            : 'flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200'
        }
      >
        <div className="flex min-w-0 flex-1 items-start gap-2">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="whitespace-normal break-words">{chatReadinessBanner}</span>
        </div>
        <button
          type="button"
          disabled={isCheckingReadiness}
          onClick={() => void refetchReadiness()}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-amber-300/80 bg-white/80 px-2.5 py-1 text-[11px] font-medium text-amber-900 transition-colors hover:bg-white disabled:opacity-60 dark:border-amber-700/60 dark:bg-amber-900/40 dark:text-amber-100 dark:hover:bg-amber-900/60"
        >
          <RefreshCw className={`h-3 w-3 ${isCheckingReadiness ? 'animate-spin' : ''}`} />
          <span>Thử lại</span>
        </button>
      </div>
    );
  };

  // Trạng thái trống (chưa có hội thoại và chưa có tin nhắn tạm nào)
  if (!conversationId && messages.length === 0 && !isStreaming) {
    const activeNewAgent = selectedAgentPublicId
      ? availableAgents.find((a) => sameGuid(a.publicId, selectedAgentPublicId)) ??
        selectedAgentSnapshot
      : null;

    return (
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6">
        <div className="mx-auto flex w-full max-w-3xl flex-col items-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary font-bold text-white shadow-sm">
            {activeNewAgent ? (
              <AgentIcon name={activeNewAgent.icon} className="h-6 w-6 text-white" />
            ) : (
              <>
                <span className="text-xl tracking-tight">V</span>
                <span className="ml-0.5 h-2 w-2 rounded-full bg-sky-300" />
              </>
            )}
          </div>

          <h2 className="text-center text-xl font-bold tracking-tight text-content-primary sm:text-2xl">
            Xin chào{user?.fullName ? `, ${user.fullName}` : ''}
          </h2>
          <p className="mt-1.5 max-w-lg text-center text-sm text-content-secondary">
            {activeNewAgent
              ? activeNewAgent.description ||
                `Bạn đang trò chuyện với ${activeNewAgent.name}. Hãy nhập câu hỏi bên dưới.`
              : 'Hãy chọn trợ lý phù hợp và nhập nội dung bên dưới để bắt đầu cuộc trò chuyện mới cùng V-AI.'}
          </p>

          <div className="mt-6 w-full space-y-3">
            <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-xs font-medium text-content-secondary">
                Trợ lý AI đang sử dụng
              </span>
              <ChatAgentSelector
                agents={availableAgents}
                isLoading={isLoadingAvailableAgents}
                activeConversation={null}
                selectedAgentPublicId={selectedAgentPublicId}
                selectedAgentSnapshot={selectedAgentSnapshot}
                disabled={isStreaming || isCancelling}
                className="w-full sm:w-[320px]"
                onSelectAgent={(agent) => selectAgentForNewChat(agent)}
              />
            </div>

            {agentAccessError && !agentAccessError.conversationPublicId && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-xs text-danger"
              >
                <div className="flex min-w-0 flex-1 items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span className="whitespace-normal break-words">{agentAccessError.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    clearAgentAccessError();
                    selectAgentForNewChat(null);
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-danger/30 bg-surface px-2.5 py-1 text-[11px] font-medium text-content-primary transition-colors hover:bg-background"
                >
                  Đóng
                </button>
              </div>
            )}

            {renderReadinessBanner(false)}
            <MessageComposer
              isStreaming={isStreaming}
              disabled={!isAiReady}
              autoFocus
              focusNonce={composerFocusNonce}
              onSend={handleSend}
              onStop={stopStreaming}
              placeholder={
                !isAiReady
                  ? 'Trợ lý AI hiện chưa sẵn sàng...'
                  : activeNewAgent
                    ? `Nhập câu hỏi cho ${activeNewAgent.name}...`
                    : 'Nhập câu hỏi hoặc nội dung cần hỗ trợ...'
              }
            />
          </div>
        </div>
      </div>
    );
  }

  // Trạng thái đang tải chi tiết hoặc tin nhắn lần đầu
  if (isLoadingConversation || isLoadingMessages) {
    return (
      <div className="flex flex-1 flex-col">
        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
          <div className="mx-auto max-w-3xl space-y-5">
            <div className="flex justify-end">
              <Skeleton className="h-12 w-2/3 rounded-2xl" />
            </div>
            <div className="flex justify-start gap-3">
              <Skeleton className="h-8 w-8 rounded-lg" />
              <Skeleton className="h-20 w-3/4 rounded-2xl" />
            </div>
            <div className="flex justify-end">
              <Skeleton className="h-10 w-1/2 rounded-2xl" />
            </div>
          </div>
        </div>
        <div className="shrink-0 border-t border-border/60 bg-background px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
          <div className="mx-auto max-w-3xl">
            <Skeleton className="h-14 w-full rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  // Trạng thái lỗi tải hội thoại (403, 5xx, mất mạng)
  if (conversationError) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-10 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-danger/10 text-danger">
          <AlertCircle className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-content-primary">
          Không thể mở cuộc trò chuyện
        </h2>
        <p className="mt-1.5 max-w-md text-sm text-content-secondary">
          {conversationError.message}
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {conversationError.isNetworkError && routePublicId && (
            <Button
              variant="outline"
              onClick={() => void openConversation(routePublicId)}
            >
              Thử lại
            </Button>
          )}
          <Button
            variant="primary"
            onClick={() => {
              startNewChat();
              navigate('/chat');
            }}
          >
            Cuộc trò chuyện mới
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {/* Message List */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-4 py-5 sm:px-6"
      >
        <div className="mx-auto max-w-3xl space-y-5">
          {isLoadingOlderMessages && (
            <div className="flex items-center justify-center py-2 text-xs text-content-secondary">
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin text-primary" />
              <span>Đang tải tin nhắn cũ...</span>
            </div>
          )}

          {messagesError && (
            <div className="rounded-lg border border-danger/25 bg-danger/5 px-3 py-2 text-center text-xs text-danger">
              {messagesError}
            </div>
          )}

          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-light text-primary">
                <MessageSquare className="h-5 w-5" />
              </div>
              <p className="mt-3 text-sm font-medium text-content-primary">
                Chưa có tin nhắn nào trong cuộc trò chuyện này
              </p>
              <p className="mt-1 text-xs text-content-secondary">
                Hãy nhập nội dung bên dưới để gửi tin nhắn đầu tiên.
              </p>
            </div>
          ) : (
            messages.map((msg) => (
              <MessageBubble
                key={msg.clientKey ?? msg.id}
                message={msg}
                onRetry={(id) => void handleRetryMessage(id)}
                isAnyStreaming={isStreaming || isCancelling}
                isConversationArchived={Boolean(currentConversation?.isArchived)}
                isTurnLimitReached={isLimitReached}
                isAiReady={isAiReady}
              />
            ))
          )}

          <div ref={bottomAnchorRef} />
        </div>
      </div>

      {/* Scroll to bottom floating button */}
      {showScrollToBottom && (
        <div className="pointer-events-none absolute bottom-24 left-0 right-0 flex justify-center">
          <button
            type="button"
            onClick={scrollToBottom}
            aria-label="Cuộn xuống cuối"
            className="pointer-events-auto flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 text-xs font-medium text-content-primary shadow-popover transition-all hover:bg-background active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
          >
            <ArrowDown className="h-3.5 w-3.5 text-primary" />
            <span>Cuộn xuống cuối</span>
          </button>
        </div>
      )}

      {/* Bottom Area: Archived Banner OR Turn Limit Reached OR Composer */}
      <div className="shrink-0 border-t border-border/60 bg-background px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
        <div className="mx-auto max-w-3xl space-y-2.5">
          {!currentConversation?.isArchived && renderReadinessBanner(true)}
          {agentAccessError &&
            currentConversation &&
            sameGuid(agentAccessError.conversationPublicId, currentConversation.publicId) && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-xs text-danger"
              >
                <div className="flex min-w-0 flex-1 items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span className="whitespace-normal break-words">{agentAccessError.message}</span>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Plus className="h-3.5 w-3.5" />}
                  onClick={() => {
                    clearAgentAccessError();
                    startNewChat({ agent: null });
                    navigate('/chat');
                  }}
                >
                  Tạo cuộc trò chuyện mới
                </Button>
              </div>
            )}
          {currentConversation?.isArchived ? (
            <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 sm:flex-row">
              <div className="flex items-center gap-2.5 text-sm text-content-primary">
                <Archive className="h-4 w-4 shrink-0 text-warning" />
                <span>Cuộc trò chuyện này đang được lưu trữ.</span>
              </div>
              <Button
                variant="primary"
                size="sm"
                isLoading={isRestoring}
                leftIcon={<ArchiveRestore className="h-4 w-4" />}
                onClick={() => void handleRestoreConversation()}
                className="w-full shrink-0 sm:w-auto"
              >
                Khôi phục cuộc trò chuyện
              </Button>
            </div>
          ) : isLimitReached ? (
            <div className="space-y-3 rounded-2xl border border-border bg-surface p-4 shadow-card sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                    <MessageSquareLock className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <h3 className="text-sm font-semibold text-content-primary">
                      Cuộc trò chuyện đã đạt giới hạn
                    </h3>
                    <p className="text-xs leading-relaxed text-content-secondary">
                      Bạn đã sử dụng hết số lượt trao đổi cho cuộc trò chuyện này. Vui lòng tạo cuộc
                      trò chuyện mới để tiếp tục.
                    </p>
                  </div>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={!isAiReady}
                  leftIcon={<Plus className="h-4 w-4" />}
                  onClick={handleCreateNewConversation}
                  className="min-h-[40px] w-full shrink-0 sm:w-auto"
                >
                  Tạo cuộc trò chuyện mới
                </Button>
              </div>

              {unsentLimitDraft &&
                sameGuid(unsentLimitDraft.conversationPublicId, currentConversation?.publicId) && (
                  <div className="rounded-xl border border-border bg-background/70 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-content-secondary">
                        Nội dung bạn vừa nhập chưa được gửi:
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopyUnsentDraft()}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-content-primary transition-colors hover:bg-background"
                      >
                        {copiedDraft ? (
                          <>
                            <Check className="h-3 w-3 text-success" />
                            <span>Đã sao chép</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>Sao chép</span>
                          </>
                        )}
                      </button>
                    </div>
                    <p className="mt-1.5 max-h-24 overflow-y-auto whitespace-pre-wrap break-words text-xs text-content-primary">
                      {unsentLimitDraft.content}
                    </p>
                  </div>
                )}
            </div>
          ) : (
            <>
              {shouldShowTurnWarning && (
                <div
                  role="status"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-amber-50/90 px-3.5 py-2 text-xs text-amber-800 dark:border-amber-800/50 dark:bg-amber-950/35 dark:text-amber-200"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span className="whitespace-normal break-words">
                      Cuộc trò chuyện này còn {formatNumber(turnLimit?.remainingTurns ?? 0)} lượt
                      trao đổi.
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={!isAiReady || isStreaming}
                    onClick={handleCreateNewConversation}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-amber-300/80 bg-white/80 px-2.5 py-1 text-[11px] font-medium text-amber-900 transition-colors hover:bg-white disabled:opacity-50 dark:border-amber-700/60 dark:bg-amber-900/40 dark:text-amber-100 dark:hover:bg-amber-900/60"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Tạo cuộc trò chuyện mới</span>
                  </button>
                </div>
              )}

              {cancelNotice &&
                (!cancelNotice.conversationPublicId ||
                  sameGuid(cancelNotice.conversationPublicId, currentConversation?.publicId)) && (
                  <div
                    role="status"
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-amber-50/90 px-3.5 py-2 text-xs text-amber-800 dark:border-amber-800/50 dark:bg-amber-950/35 dark:text-amber-200"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span className="whitespace-normal break-words">{cancelNotice.message}</span>
                    </div>
                    {cancelNotice.canRetryCheck && (
                      <button
                        type="button"
                        disabled={isCancelling}
                        onClick={() => void recheckCancelStatus()}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-amber-300/80 bg-white/85 px-2.5 py-1 text-[11px] font-medium text-amber-900 transition-colors hover:bg-white disabled:opacity-50 dark:border-amber-700/60 dark:bg-amber-900/40 dark:text-amber-100 dark:hover:bg-amber-900/60"
                      >
                        <RefreshCw className="h-3 w-3" />
                        <span>Kiểm tra lại trạng thái</span>
                      </button>
                    )}
                  </div>
                )}

              <MessageComposer
                isStreaming={isStreaming}
                isCancelling={isCancelling}
                disabled={!isAiReady}
                focusNonce={composerFocusNonce}
                onSend={handleSend}
                onStop={stopStreaming}
                placeholder={
                  isAiReady ? 'Nhập tin nhắn...' : 'Trợ lý AI hiện chưa sẵn sàng...'
                }
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
};
