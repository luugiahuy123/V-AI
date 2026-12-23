import { create } from 'zustand';
import type { MyAvailableAiAgentDto } from '@/services/availableAgentsService';
import {
  conversationService,
  getConversationErrorMessage,
  isRequestCanceled,
  type ConversationDto,
  type ConversationErrorInfo,
  type MessageDto,
} from '@/services/conversationService';
import {
  AGENT_BLOCKING_ERROR_CODES,
  VaiChatStreamError,
  vaiChatStreamService,
} from '@/services/vaiChatStreamService';
import { generateUuid, normalizeGuid, sameGuid } from '@/utils/uuid';

export type ConversationViewMode = 'active' | 'archived';
export type StreamingPhase =
  | 'idle'
  | 'sending'
  | 'waiting'
  | 'streaming'
  | 'cancelling'
  | 'cancelled'
  | 'completed'
  | 'failed';

export interface CancelNotice {
  conversationPublicId: string | null;
  clientRequestId: string;
  message: string;
  canRetryCheck: boolean;
}

export interface AgentAccessErrorNotice {
  conversationPublicId: string | null;
  errorCode: string;
  message: string;
}

export interface SendChatMessageResult {
  ok: boolean;
  restoreDraft?: boolean;
  conversationPublicId?: string | null;
  errorMessage?: string;
  errorCode?: string;
  isAuthExpired?: boolean;
  isAborted?: boolean;
  isTurnLimitReached?: boolean;
  handledInline?: boolean;
}

interface CancelContext {
  clientRequestId: string;
  conversationPublicId: string | null;
  isRetry: boolean;
  retryingMessageId: number | null;
  targetAssistantMessageId: number | null;
  previousRetryContent: string | null;
  hadRetryDelta: boolean;
}

const controllers = new Map<string, AbortController>();
let activeStreamSessionId = 0;
let cancelSessionId = 0;
let streamInFlight = false;
let cancelInFlight = false;
let activeCancelTimer: number | null = null;
let lastCancelContext: CancelContext | null = null;
let activeRetrySnapshot: { messageId: number; previousContent: string; hasDelta: boolean } | null =
  null;
let tempMessageSeq = -1;

const MAX_CANCELLING_POLLS = 12;
const MAX_CANCEL_TOTAL_MS = 10_000;
const MAX_NOT_FOUND_RETRIES = 2;
const MAX_NETWORK_CANCEL_RETRIES = 3;

function clearCancelTimer(): void {
  if (activeCancelTimer !== null) {
    window.clearTimeout(activeCancelTimer);
    activeCancelTimer = null;
  }
}

function detachActiveStreamForCancel(): void {
  const ctx = lastCancelContext;
  if (!ctx || cancelInFlight) return;
  // Gửi yêu cầu hủy độc lập để Backend giải phóng khóa hội thoại cũ khi người dùng chuyển hội thoại
  abortRequest('chatStream');
  streamInFlight = false;
  void vaiChatStreamService
    .cancelChat({
      conversationPublicId: ctx.conversationPublicId,
      clientRequestId: ctx.clientRequestId,
    })
    .catch(() => undefined);
}

function nextTempMessageId(): number {
  tempMessageSeq -= 1;
  return tempMessageSeq;
}

function startRequest(key: string): AbortController {
  const existing = controllers.get(key);
  if (existing) {
    existing.abort();
  }
  const next = new AbortController();
  controllers.set(key, next);
  return next;
}

function clearRequest(key: string, controller: AbortController): void {
  if (controllers.get(key) === controller) {
    controllers.delete(key);
  }
}

function abortRequest(key: string): void {
  const existing = controllers.get(key);
  if (existing) {
    existing.abort();
    controllers.delete(key);
  }
}

function abortAllRequests(): void {
  controllers.forEach((controller) => controller.abort());
  controllers.clear();
}

function getConversationKey(publicId: string): string {
  return normalizeGuid(publicId) || publicId;
}

function preserveTurnLimit(
  prev: ConversationDto | null,
  incoming: ConversationDto,
): ConversationDto {
  if (incoming.turnLimit !== undefined && incoming.turnLimit !== null) {
    return incoming;
  }
  if (prev && sameGuid(prev.publicId, incoming.publicId) && prev.turnLimit !== undefined) {
    return {
      ...incoming,
      turnLimit: prev.turnLimit,
    };
  }
  return incoming;
}

function mergeUniqueConversations(
  existing: ConversationDto[],
  incoming: ConversationDto[],
): ConversationDto[] {
  const map = new Map<string, ConversationDto>();
  for (const item of existing) {
    map.set(getConversationKey(item.publicId), item);
  }
  for (const item of incoming) {
    map.set(getConversationKey(item.publicId), item);
  }
  return Array.from(map.values());
}

function mergeUniqueMessages(existing: MessageDto[], incoming: MessageDto[]): MessageDto[] {
  const map = new Map<number, MessageDto>();
  for (const msg of existing) {
    map.set(msg.id, msg);
  }
  for (const msg of incoming) {
    const prev = map.get(msg.id);
    map.set(msg.id, prev?.clientKey ? { ...msg, clientKey: prev.clientKey } : msg);
  }
  return Array.from(map.values()).sort((a, b) => a.id - b.id);
}

function sortConversationsForSidebar(items: ConversationDto[]): ConversationDto[] {
  return [...items].sort((a, b) => {
    if (a.isPinned !== b.isPinned) {
      return a.isPinned ? -1 : 1;
    }
    const timeA = new Date(a.lastMessageAt || a.createdAt).getTime();
    const timeB = new Date(b.lastMessageAt || b.createdAt).getTime();
    return timeB - timeA;
  });
}

interface FetchConversationsOptions {
  reset?: boolean;
  search?: string;
  isArchived?: boolean;
}

interface SendChatMessageOptions {
  onConversationCreated?: (publicId: string) => void;
}

interface ConversationState {
  viewMode: ConversationViewMode;
  searchQuery: string;
  conversations: ConversationDto[];
  page: number;
  hasNextPage: boolean;
  totalCount: number;
  isLoadingList: boolean;
  isLoadingMoreList: boolean;
  listError: string | null;

  currentConversation: ConversationDto | null;
  isLoadingConversation: boolean;
  conversationError: ConversationErrorInfo | null;

  selectedAgentPublicId: string | null;
  selectedAgentSnapshot: MyAvailableAiAgentDto | null;
  agentAccessError: AgentAccessErrorNotice | null;

  messages: MessageDto[];
  hasMoreMessages: boolean;
  nextCursor: number | null;
  isLoadingMessages: boolean;
  isLoadingOlderMessages: boolean;
  messagesError: string | null;

  isSending: boolean;
  isStreaming: boolean;
  isCancelling: boolean;
  isRetryStream: boolean;
  retryingMessageId: number | null;
  streamingPhase: StreamingPhase;
  activeStreamConversationPublicId: string | null;
  activeClientRequestId: string | null;
  activeRequestId: string | null;
  cancelNotice: CancelNotice | null;
  pendingNetworkSyncConversationId: string | null;
  composerFocusNonce: number;

  setViewMode: (mode: ConversationViewMode) => void;
  setSearchQuery: (query: string) => void;
  setConversationError: (error: ConversationErrorInfo | null) => void;
  selectAgentForNewChat: (agent: MyAvailableAiAgentDto | null) => void;
  clearAgentAccessError: () => void;
  fetchConversations: (options?: FetchConversationsOptions) => Promise<void>;
  openConversation: (publicId: string) => Promise<ConversationErrorInfo | null>;
  refreshCurrentConversationDetail: (publicId: string) => Promise<void>;
  loadOlderMessages: (publicId: string) => Promise<number>;
  startNewChat: (options?: { agent?: MyAvailableAiAgentDto | null }) => void;
  sendChatMessage: (
    content: string,
    options?: SendChatMessageOptions,
  ) => Promise<SendChatMessageResult>;
  retryAssistantMessage: (assistantMessageId: number) => Promise<SendChatMessageResult>;
  stopStreaming: () => void;
  recheckCancelStatus: () => Promise<void>;
  reconcileConversationMessages: (publicId: string) => Promise<void>;
  renameConversation: (publicId: string, title: string) => Promise<ConversationDto>;
  togglePinConversation: (publicId: string, nextPinned: boolean) => Promise<ConversationDto>;
  toggleArchiveConversation: (publicId: string, nextArchived: boolean) => Promise<ConversationDto>;
  deleteConversation: (publicId: string) => Promise<void>;
  reset: () => void;
}

const INITIAL_STATE = {
  viewMode: 'active' as ConversationViewMode,
  searchQuery: '',
  conversations: [] as ConversationDto[],
  page: 1,
  hasNextPage: false,
  totalCount: 0,
  isLoadingList: false,
  isLoadingMoreList: false,
  listError: null as string | null,

  currentConversation: null as ConversationDto | null,
  isLoadingConversation: false,
  conversationError: null as ConversationErrorInfo | null,

  selectedAgentPublicId: null as string | null,
  selectedAgentSnapshot: null as MyAvailableAiAgentDto | null,
  agentAccessError: null as AgentAccessErrorNotice | null,

  messages: [] as MessageDto[],
  hasMoreMessages: false,
  nextCursor: null as number | null,
  isLoadingMessages: false,
  isLoadingOlderMessages: false,
  messagesError: null as string | null,

  isSending: false,
  isStreaming: false,
  isCancelling: false,
  isRetryStream: false,
  retryingMessageId: null as number | null,
  streamingPhase: 'idle' as StreamingPhase,
  activeStreamConversationPublicId: null as string | null,
  activeClientRequestId: null as string | null,
  activeRequestId: null as string | null,
  cancelNotice: null as CancelNotice | null,
  pendingNetworkSyncConversationId: null as string | null,
  composerFocusNonce: 0,
};

export const useConversationStore = create<ConversationState>()((set, get) => ({
  ...INITIAL_STATE,

  setViewMode: (mode) => {
    set({
      viewMode: mode,
      conversations: [],
      page: 1,
      hasNextPage: false,
      totalCount: 0,
      listError: null,
    });
    void get().fetchConversations({ reset: true, isArchived: mode === 'archived' });
  },

  setSearchQuery: (query) => set({ searchQuery: query }),

  setConversationError: (error) => set({ conversationError: error }),

  selectAgentForNewChat: (agent) =>
    set({
      selectedAgentPublicId: agent?.publicId ?? null,
      selectedAgentSnapshot: agent ?? null,
      agentAccessError: null,
    }),

  clearAgentAccessError: () => set({ agentAccessError: null }),

  fetchConversations: async (options = {}) => {
    const state = get();
    const reset = options.reset ?? true;
    const isArchived = options.isArchived ?? state.viewMode === 'archived';
    const search = options.search ?? state.searchQuery;

    if (!reset && (!state.hasNextPage || state.isLoadingMoreList || state.isLoadingList)) {
      return;
    }

    const nextPage = reset ? 1 : state.page + 1;
    const controller = startRequest('list');

    if (reset) {
      set({ isLoadingList: true, listError: null });
    } else {
      set({ isLoadingMoreList: true, listError: null });
    }

    try {
      const response = await conversationService.getConversations(
        {
          page: nextPage,
          pageSize: 20,
          search,
          isArchived,
        },
        controller.signal,
      );

      if (controller.signal.aborted) return;

      set((prev) => {
        const merged = reset
          ? response.items
          : mergeUniqueConversations(prev.conversations, response.items);
        return {
          conversations: sortConversationsForSidebar(merged),
          page: response.page,
          hasNextPage: response.hasNextPage,
          totalCount: response.totalCount,
          isLoadingList: false,
          isLoadingMoreList: false,
          listError: null,
        };
      });
    } catch (err) {
      if (isRequestCanceled(err) || controller.signal.aborted) return;
      const errInfo = getConversationErrorMessage(
        err,
        'Không thể tải danh sách cuộc trò chuyện.',
      );
      set({
        isLoadingList: false,
        isLoadingMoreList: false,
        listError: errInfo.message,
      });
    } finally {
      clearRequest('list', controller);
    }
  },

  openConversation: async (publicId) => {
    const prevState = get();
    if (prevState.isStreaming && prevState.activeClientRequestId) {
      lastCancelContext = {
        clientRequestId: prevState.activeClientRequestId,
        conversationPublicId: prevState.activeStreamConversationPublicId,
        isRetry: prevState.isRetryStream,
        retryingMessageId: prevState.retryingMessageId,
        targetAssistantMessageId: null,
        previousRetryContent: null,
        hadRetryDelta: false,
      };
      detachActiveStreamForCancel();
    }
    activeStreamSessionId += 1;
    cancelSessionId += 1;
    clearCancelTimer();
    cancelInFlight = false;
    streamInFlight = false;
    lastCancelContext = null;
    activeRetrySnapshot = null;
    abortRequest('chatStream');
    const detailController = startRequest('detail');
    const messagesController = startRequest('messages');
    abortRequest('detailRefresh');
    abortRequest('olderMessages');

    set({
      isLoadingConversation: true,
      isLoadingMessages: true,
      conversationError: null,
      agentAccessError: null,
      messagesError: null,
      isSending: false,
      isStreaming: false,
      isCancelling: false,
      isRetryStream: false,
      retryingMessageId: null,
      streamingPhase: 'idle',
      activeStreamConversationPublicId: null,
      activeClientRequestId: null,
      activeRequestId: null,
      cancelNotice: null,
      pendingNetworkSyncConversationId: null,
      messages: [],
      hasMoreMessages: false,
      nextCursor: null,
    });

    try {
      const [detail, messagePage] = await Promise.all([
        conversationService.getConversationById(publicId, detailController.signal),
        conversationService.getMessages(publicId, { pageSize: 30 }, messagesController.signal),
      ]);

      if (detailController.signal.aborted || messagesController.signal.aborted) return null;

      set({
        currentConversation: detail,
        messages: mergeUniqueMessages([], messagePage.items),
        hasMoreMessages: messagePage.hasMore,
        nextCursor: messagePage.nextCursor,
        isLoadingConversation: false,
        isLoadingMessages: false,
        conversationError: null,
        messagesError: null,
      });
      return null;
    } catch (err) {
      if (
        isRequestCanceled(err) ||
        detailController.signal.aborted ||
        messagesController.signal.aborted
      ) {
        return null;
      }
      const errInfo = getConversationErrorMessage(err, 'Không thể tải cuộc trò chuyện.');
      set({
        currentConversation: null,
        messages: [],
        isLoadingConversation: false,
        isLoadingMessages: false,
        conversationError: errInfo,
      });
      return errInfo;
    } finally {
      clearRequest('detail', detailController);
      clearRequest('messages', messagesController);
    }
  },

  refreshCurrentConversationDetail: async (publicId) => {
    const state = get();
    if (
      state.isStreaming ||
      state.isSending ||
      state.isLoadingConversation ||
      !sameGuid(state.currentConversation?.publicId, publicId)
    ) {
      return;
    }

    const controller = startRequest('detailRefresh');
    try {
      const detail = await conversationService.getConversationById(publicId, controller.signal);
      if (controller.signal.aborted) return;
      set((prev) => {
        if (
          prev.isStreaming ||
          prev.isSending ||
          !sameGuid(prev.currentConversation?.publicId, publicId)
        ) {
          return prev;
        }
        return {
          currentConversation: detail,
        };
      });
    } catch {
      // Im lặng khi đồng bộ nền thất bại để không làm gián đoạn trải nghiệm trò chuyện
    } finally {
      clearRequest('detailRefresh', controller);
    }
  },

  loadOlderMessages: async (publicId) => {
    const state = get();
    if (
      !state.hasMoreMessages ||
      state.nextCursor === null ||
      state.isLoadingOlderMessages ||
      state.isLoadingMessages
    ) {
      return 0;
    }

    const controller = startRequest('olderMessages');
    set({ isLoadingOlderMessages: true, messagesError: null });

    try {
      const response = await conversationService.getMessages(
        publicId,
        {
          pageSize: 30,
          beforeMessageId: state.nextCursor,
        },
        controller.signal,
      );

      if (controller.signal.aborted) return 0;

      let addedCount = 0;
      set((prev) => {
        if (!sameGuid(prev.currentConversation?.publicId, publicId)) {
          return { isLoadingOlderMessages: false };
        }
        const merged = mergeUniqueMessages(prev.messages, response.items);
        addedCount = merged.length - prev.messages.length;
        return {
          messages: merged,
          hasMoreMessages: response.hasMore,
          nextCursor: response.nextCursor,
          isLoadingOlderMessages: false,
        };
      });

      return addedCount;
    } catch (err) {
      if (isRequestCanceled(err) || controller.signal.aborted) return 0;
      const errInfo = getConversationErrorMessage(err, 'Không thể tải thêm tin nhắn cũ.');
      set({
        isLoadingOlderMessages: false,
        messagesError: errInfo.message,
      });
      return 0;
    } finally {
      clearRequest('olderMessages', controller);
    }
  },

  startNewChat: (options) => {
    const prevState = get();
    if (prevState.isStreaming && prevState.activeClientRequestId) {
      lastCancelContext = {
        clientRequestId: prevState.activeClientRequestId,
        conversationPublicId: prevState.activeStreamConversationPublicId,
        isRetry: prevState.isRetryStream,
        retryingMessageId: prevState.retryingMessageId,
        targetAssistantMessageId: null,
        previousRetryContent: null,
        hadRetryDelta: false,
      };
      detachActiveStreamForCancel();
    }
    activeStreamSessionId += 1;
    cancelSessionId += 1;
    clearCancelTimer();
    cancelInFlight = false;
    streamInFlight = false;
    lastCancelContext = null;
    activeRetrySnapshot = null;
    abortRequest('chatStream');
    abortRequest('detail');
    abortRequest('detailRefresh');
    abortRequest('messages');
    abortRequest('olderMessages');
    const hasAgentOption = Boolean(options && 'agent' in options);
    const nextAgent = options?.agent ?? null;
    set((prev) => ({
      currentConversation: null,
      isLoadingConversation: false,
      conversationError: null,
      agentAccessError: null,
      ...(hasAgentOption
        ? {
            selectedAgentPublicId: nextAgent?.publicId ?? null,
            selectedAgentSnapshot: nextAgent,
          }
        : {}),
      messages: [],
      hasMoreMessages: false,
      nextCursor: null,
      isLoadingMessages: false,
      isLoadingOlderMessages: false,
      messagesError: null,
      isSending: false,
      isStreaming: false,
      isCancelling: false,
      isRetryStream: false,
      retryingMessageId: null,
      streamingPhase: 'idle',
      activeStreamConversationPublicId: null,
      activeClientRequestId: null,
      activeRequestId: null,
      cancelNotice: null,
      pendingNetworkSyncConversationId: null,
      composerFocusNonce: prev.composerFocusNonce + 1,
    }));
  },

  sendChatMessage: async (content, options) => {
    const current = get().currentConversation;
    if (current?.turnLimit?.isEnabled && current.turnLimit.isLimitReached) {
      return { ok: false, isTurnLimitReached: true };
    }
    if (streamInFlight || cancelInFlight || get().isStreaming || get().isSending || get().isCancelling) {
      return { ok: false };
    }

    streamInFlight = true;
    const sessionId = ++activeStreamSessionId;
    const clientRequestId = generateUuid();
    const controller = startRequest('chatStream');
    const targetConversationPublicId = get().currentConversation?.publicId ?? null;
    const effectiveAgentPublicId = current
      ? current.agentPublicId ?? null
      : get().selectedAgentPublicId ?? null;
    const agentSnapshotForNewConv =
      !current && effectiveAgentPublicId && get().selectedAgentSnapshot?.publicId === effectiveAgentPublicId
        ? get().selectedAgentSnapshot
        : null;
    activeRetrySnapshot = null;

    let currentUserMsgId = nextTempMessageId();
    let currentAssistantMsgId = nextTempMessageId();
    const userClientKey = `u-${clientRequestId}`;
    const assistantClientKey = `a-${clientRequestId}`;
    const nowIso = new Date().toISOString();

    let resolvedConversationPublicId = targetConversationPublicId;
    let hasCreatedConversation = false;
    let hasPersistedOnServer = false;
    let terminalErrorMessage: string | undefined;
    let handledInline = false;

    const tempUserMsg: MessageDto = {
      id: currentUserMsgId,
      clientKey: userClientKey,
      conversationPublicId: targetConversationPublicId ?? '',
      role: 'user',
      content,
      status: 'Pending',
      createdAt: nowIso,
      updatedAt: null,
    };

    const tempAssistantMsg: MessageDto = {
      id: currentAssistantMsgId,
      clientKey: assistantClientKey,
      conversationPublicId: targetConversationPublicId ?? '',
      role: 'assistant',
      content: '',
      status: 'Streaming',
      uiState: 'waiting',
      createdAt: nowIso,
      updatedAt: null,
    };

    set((prev) => ({
      isSending: true,
      isStreaming: true,
      isCancelling: false,
      isRetryStream: false,
      retryingMessageId: null,
      streamingPhase: 'sending',
      activeStreamConversationPublicId: targetConversationPublicId,
      activeClientRequestId: clientRequestId,
      activeRequestId: null,
      cancelNotice: null,
      agentAccessError: null,
      messagesError: null,
      messages: [...prev.messages, tempUserMsg, tempAssistantMsg],
    }));

    try {
      await vaiChatStreamService.streamChat(
        {
          conversationPublicId: targetConversationPublicId,
          ...(effectiveAgentPublicId ? { agentPublicId: effectiveAgentPublicId } : {}),
          clientRequestId,
          content,
        },
        {
          onRequestStarted: (payload) => {
            if (sessionId !== activeStreamSessionId) return;
            if (payload.conversationPublicId) {
              resolvedConversationPublicId = payload.conversationPublicId;
            }
            set({
              activeRequestId: payload.requestId || null,
              activeStreamConversationPublicId: resolvedConversationPublicId,
            });
          },

          onConversationCreated: (payload) => {
            if (sessionId !== activeStreamSessionId) return;
            hasCreatedConversation = true;
            hasPersistedOnServer = true;
            resolvedConversationPublicId = payload.conversationPublicId;

            const createdConv: ConversationDto = {
              publicId: payload.conversationPublicId,
              title: payload.title || 'Cuộc trò chuyện mới',
              isPinned: false,
              isArchived: false,
              createdAt: payload.createdAt,
              updatedAt: payload.createdAt,
              lastMessageAt: payload.createdAt,
              agentPublicId: payload.agentPublicId ?? effectiveAgentPublicId ?? null,
              agentCode: payload.agentCode ?? agentSnapshotForNewConv?.code ?? null,
              agentName: payload.agentName ?? agentSnapshotForNewConv?.name ?? null,
              agentIcon: payload.agentIcon ?? agentSnapshotForNewConv?.icon ?? null,
            };

            set((prev) => {
              const shouldInsert =
                prev.viewMode === 'active' && !prev.searchQuery.trim();
              const nextConversations = shouldInsert
                ? sortConversationsForSidebar(
                    mergeUniqueConversations(prev.conversations, [createdConv]),
                  )
                : prev.conversations;

              return {
                currentConversation: createdConv,
                activeStreamConversationPublicId: payload.conversationPublicId,
                conversations: nextConversations,
                messages: prev.messages.map((msg) =>
                  msg.id === currentUserMsgId || msg.id === currentAssistantMsgId
                    ? { ...msg, conversationPublicId: payload.conversationPublicId }
                    : msg,
                ),
              };
            });

            options?.onConversationCreated?.(payload.conversationPublicId);
          },

          onMessageStarted: (payload) => {
            if (sessionId !== activeStreamSessionId) return;
            hasPersistedOnServer = true;
            const prevUserId = currentUserMsgId;
            const prevAssistantId = currentAssistantMsgId;
            if (payload.userMessageId > 0) {
              currentUserMsgId = payload.userMessageId;
            }
            if (payload.assistantMessageId > 0) {
              currentAssistantMsgId = payload.assistantMessageId;
            }
            if (payload.conversationPublicId) {
              resolvedConversationPublicId = payload.conversationPublicId;
            }

            set((prev) => ({
              messages: prev.messages.map((msg) => {
                if (msg.id === prevUserId) {
                  return {
                    ...msg,
                    id: currentUserMsgId,
                    conversationPublicId:
                      payload.conversationPublicId || msg.conversationPublicId,
                    status: 'Completed',
                  };
                }
                if (msg.id === prevAssistantId) {
                  return {
                    ...msg,
                    id: currentAssistantMsgId,
                    conversationPublicId:
                      payload.conversationPublicId || msg.conversationPublicId,
                  };
                }
                return msg;
              }),
            }));
          },

          onMessageDelta: (payload) => {
            if (sessionId !== activeStreamSessionId) return;
            set((prev) => ({
              streamingPhase: 'streaming',
              messages: prev.messages.map((msg) => {
                const isTarget =
                  msg.id === currentAssistantMsgId ||
                  (payload.messageId > 0 && msg.id === payload.messageId);
                if (!isTarget) return msg;
                return {
                  ...msg,
                  content: msg.content + payload.content,
                  uiState: 'streaming',
                };
              }),
            }));
          },

          onMessageCompleted: (payload) => {
            if (sessionId !== activeStreamSessionId) return;
            set((prev) => ({
              messages: prev.messages.map((msg) => {
                const isTarget =
                  msg.id === currentAssistantMsgId ||
                  (payload.messageId > 0 && msg.id === payload.messageId);
                if (!isTarget) return msg;
                return {
                  ...msg,
                  status: payload.status || 'Completed',
                  uiState: 'completed',
                  errorCode: null,
                  canRetry: false,
                  interruptionMessage: null,
                  errorMessage: null,
                  isNetworkDisconnected: false,
                };
              }),
            }));
          },

          onRequestCompleted: (payload) => {
            if (sessionId !== activeStreamSessionId) return;
            const completedAt = new Date().toISOString();
            const convId = payload.conversationPublicId || resolvedConversationPublicId;

            set((prev) => {
              const isTargetCurrent = Boolean(
                prev.currentConversation && sameGuid(prev.currentConversation.publicId, convId),
              );
              const nextTurnLimit =
                payload.turnLimit !== undefined
                  ? payload.turnLimit
                  : prev.currentConversation?.turnLimit;
              const reachedLimitNow = Boolean(
                isTargetCurrent && nextTurnLimit?.isEnabled && nextTurnLimit.isLimitReached,
              );

              const updatedCurrent =
                isTargetCurrent && prev.currentConversation
                  ? {
                      ...prev.currentConversation,
                      lastMessageAt: completedAt,
                      updatedAt: completedAt,
                      turnLimit: nextTurnLimit,
                    }
                  : prev.currentConversation;

              const updatedList = convId
                ? sortConversationsForSidebar(
                    prev.conversations.map((c) =>
                      sameGuid(c.publicId, convId)
                        ? { ...c, lastMessageAt: completedAt, updatedAt: completedAt }
                        : c,
                    ),
                  )
                : prev.conversations;

              return {
                isSending: false,
                isStreaming: false,
                isRetryStream: false,
                retryingMessageId: null,
                streamingPhase: 'idle',
                activeRequestId: null,
                activeStreamConversationPublicId: null,
                composerFocusNonce: reachedLimitNow
                  ? prev.composerFocusNonce
                  : prev.composerFocusNonce + 1,
                currentConversation: updatedCurrent,
                conversations: updatedList,
                messages: prev.messages.map((msg) =>
                  msg.id === currentAssistantMsgId && msg.uiState !== 'completed'
                    ? {
                        ...msg,
                        status: 'Completed',
                        uiState: 'completed',
                        errorCode: null,
                        canRetry: false,
                        interruptionMessage: null,
                        errorMessage: null,
                        isNetworkDisconnected: false,
                      }
                    : msg,
                ),
              };
            });
          },

          onRequestFailed: (payload) => {
            if (sessionId !== activeStreamSessionId) return;
            terminalErrorMessage = payload.message;
            handledInline = true;
            const isAgentBlocking = AGENT_BLOCKING_ERROR_CODES.has(payload.errorCode);
            set((prev) => ({
              isSending: false,
              isStreaming: false,
              isRetryStream: false,
              retryingMessageId: null,
              streamingPhase: 'idle',
              activeRequestId: null,
              activeStreamConversationPublicId: null,
              ...(isAgentBlocking
                ? {
                    agentAccessError: {
                      conversationPublicId: resolvedConversationPublicId,
                      errorCode: payload.errorCode,
                      message: payload.message,
                    },
                  }
                : {}),
              messages: prev.messages.map((msg) => {
                const isTarget =
                  msg.id === currentAssistantMsgId ||
                  (payload.messageId !== null && msg.id === payload.messageId);
                if (!isTarget) return msg;
                return {
                  ...msg,
                  status: 'Failed',
                  uiState: 'failed',
                  errorCode: payload.errorCode,
                  canRetry: payload.canRetry ?? false,
                  interruptionMessage: payload.interruptionMessage ?? null,
                  errorMessage: payload.message,
                  isNetworkDisconnected: false,
                };
              }),
            }));
          },

          onRequestCancelled: (payload) => {
            if (sessionId !== activeStreamSessionId) return;
            set((prev) => ({
              isSending: false,
              isStreaming: false,
              isCancelling: false,
              isRetryStream: false,
              retryingMessageId: null,
              streamingPhase: 'cancelled',
              activeClientRequestId: null,
              activeRequestId: null,
              activeStreamConversationPublicId: null,
              composerFocusNonce: prev.composerFocusNonce + 1,
              messages: prev.messages
                .map((msg) => {
                  const isTarget =
                    msg.id === currentAssistantMsgId ||
                    (payload.messageId !== null && msg.id === payload.messageId);
                  if (!isTarget) return msg;
                  return {
                    ...msg,
                    status: 'Cancelled',
                    uiState: 'cancelled' as const,
                    canRetry: false,
                    isNetworkDisconnected: false,
                  };
                })
                .filter(
                  (msg) =>
                    !(
                      (msg.id === currentAssistantMsgId ||
                        (payload.messageId !== null && msg.id === payload.messageId)) &&
                      msg.role === 'assistant' &&
                      !msg.content.trim()
                    ),
                ),
            }));
          },

          onUnexpectedEnd: () => {
            if (sessionId !== activeStreamSessionId) return;
            const interruptedMsg =
              'Mất kết nối. Câu trả lời đã bị gián đoạn.';
            terminalErrorMessage = interruptedMsg;
            handledInline = true;
            set((prev) => ({
              isSending: false,
              isStreaming: false,
              isRetryStream: false,
              retryingMessageId: null,
              streamingPhase: 'idle',
              activeRequestId: null,
              activeStreamConversationPublicId: null,
              pendingNetworkSyncConversationId: resolvedConversationPublicId,
              messages: prev.messages.map((msg) =>
                msg.id === currentAssistantMsgId
                  ? {
                      ...msg,
                      status: 'Failed',
                      uiState: 'failed',
                      canRetry: false,
                      isNetworkDisconnected: true,
                      errorMessage: interruptedMsg,
                    }
                  : msg,
              ),
            }));
            if (resolvedConversationPublicId && navigator.onLine !== false) {
              void get().reconcileConversationMessages(resolvedConversationPublicId);
            }
          },
        },
        controller.signal,
      );

      if (sessionId !== activeStreamSessionId) {
        return { ok: false, isAborted: true };
      }

      return {
        ok: !terminalErrorMessage,
        conversationPublicId: resolvedConversationPublicId,
        errorMessage: terminalErrorMessage,
        handledInline,
      };
    } catch (err) {
      if (sessionId !== activeStreamSessionId) {
        return { ok: false, isAborted: true };
      }

      const wasAborted =
        controller.signal.aborted ||
        (err instanceof DOMException && err.name === 'AbortError') ||
        (err instanceof VaiChatStreamError && err.errorCode === 'REQUEST_CANCELLED');

      if (wasAborted) {
        if (sessionId === activeStreamSessionId) {
          set((prev) => ({
            isSending: false,
            isStreaming: false,
            streamingPhase: 'cancelled',
            activeClientRequestId: null,
            activeRequestId: null,
            activeStreamConversationPublicId: null,
            messages: prev.messages
              .map((msg) =>
                msg.id === currentAssistantMsgId
                  ? { ...msg, status: 'Cancelled', uiState: 'cancelled' as const, canRetry: false }
                  : msg,
              )
              .filter(
                (msg) =>
                  !(
                    msg.id === currentAssistantMsgId &&
                    msg.role === 'assistant' &&
                    !msg.content.trim()
                  ),
              ),
          }));
        }
        return { ok: false, isAborted: true, conversationPublicId: resolvedConversationPublicId };
      }

      const streamErr =
        err instanceof VaiChatStreamError
          ? err
          : new VaiChatStreamError('Trợ lý AI gặp gián đoạn khi trả lời. Vui lòng thử lại sau.');

      // Lỗi trước khi Backend lưu hội thoại hoặc tin nhắn
      if (!hasCreatedConversation && !hasPersistedOnServer) {
        const shouldSyncExistingHistory =
          streamErr.isNetworkError && Boolean(targetConversationPublicId);
        const isTurnLimitReached = streamErr.errorCode === 'CONVERSATION_TURN_LIMIT_REACHED';
        const isAgentBlocking = Boolean(
          streamErr.errorCode && AGENT_BLOCKING_ERROR_CODES.has(streamErr.errorCode),
        );

        set((prev) => {
          const filteredMessages = prev.messages.filter(
            (msg) => msg.id !== currentUserMsgId && msg.id !== currentAssistantMsgId,
          );

          const isArchivedConflict = streamErr.errorCode === 'CONVERSATION_ARCHIVED';

          let updatedCurrent = prev.currentConversation;
          if (
            isTurnLimitReached &&
            prev.currentConversation &&
            sameGuid(prev.currentConversation.publicId, targetConversationPublicId)
          ) {
            updatedCurrent = {
              ...prev.currentConversation,
              turnLimit: {
                isEnabled: true,
                maxTurns:
                  streamErr.maxTurns ?? prev.currentConversation.turnLimit?.maxTurns ?? null,
                usedTurns:
                  streamErr.usedTurns ?? prev.currentConversation.turnLimit?.usedTurns ?? null,
                remainingTurns: streamErr.remainingTurns ?? 0,
                shouldWarn: false,
                isLimitReached: true,
              },
            };
          } else if (isArchivedConflict && prev.currentConversation) {
            updatedCurrent = { ...prev.currentConversation, isArchived: true };
          }

          const updatedConversations =
            isArchivedConflict && updatedCurrent && prev.viewMode === 'active'
              ? prev.conversations.filter((c) => !sameGuid(c.publicId, updatedCurrent.publicId))
              : prev.conversations;

          return {
            isSending: false,
            isStreaming: false,
            streamingPhase: 'idle',
            activeRequestId: null,
            activeStreamConversationPublicId: null,
            ...(isAgentBlocking && streamErr.errorCode
              ? {
                  agentAccessError: {
                    conversationPublicId: targetConversationPublicId,
                    errorCode: streamErr.errorCode,
                    message: streamErr.message,
                  },
                }
              : {}),
            messages: filteredMessages,
            currentConversation: updatedCurrent,
            conversations: updatedConversations,
          };
        });

        if (shouldSyncExistingHistory && targetConversationPublicId) {
          void get().reconcileConversationMessages(targetConversationPublicId);
        }

        return {
          ok: false,
          restoreDraft: isTurnLimitReached ? true : !shouldSyncExistingHistory,
          conversationPublicId: targetConversationPublicId,
          errorMessage: streamErr.message,
          errorCode: streamErr.errorCode,
          isAuthExpired: streamErr.isAuthExpired,
          isTurnLimitReached,
          handledInline: isAgentBlocking,
        };
      }

      // Lỗi xảy ra sau khi đã tạo hội thoại hoặc đã lưu tin nhắn trên Backend
      set((prev) => ({
        isSending: false,
        isStreaming: false,
        isRetryStream: false,
        retryingMessageId: null,
        streamingPhase: 'idle',
        activeRequestId: null,
        activeStreamConversationPublicId: null,
        pendingNetworkSyncConversationId: streamErr.isNetworkError
          ? resolvedConversationPublicId
          : prev.pendingNetworkSyncConversationId,
        messages: prev.messages.map((msg) =>
          msg.id === currentAssistantMsgId
            ? {
                ...msg,
                status: 'Failed',
                uiState: 'failed',
                canRetry: false,
                isNetworkDisconnected: streamErr.isNetworkError,
                errorMessage: streamErr.message,
              }
            : msg,
        ),
      }));

      if (streamErr.isNetworkError && resolvedConversationPublicId && navigator.onLine !== false) {
        void get().reconcileConversationMessages(resolvedConversationPublicId);
      }

      return {
        ok: false,
        restoreDraft: false,
        conversationPublicId: resolvedConversationPublicId,
        errorMessage: streamErr.message,
        isAuthExpired: streamErr.isAuthExpired,
        handledInline: true,
      };
    } finally {
      clearRequest('chatStream', controller);
      if (sessionId === activeStreamSessionId) {
        streamInFlight = false;
        if (get().isStreaming && !get().isCancelling) {
          set({
            isSending: false,
            isStreaming: false,
            isRetryStream: false,
            retryingMessageId: null,
            streamingPhase: 'idle',
            activeClientRequestId: null,
            activeRequestId: null,
            activeStreamConversationPublicId: null,
          });
        }
      }
    }
  },

  retryAssistantMessage: async (assistantMessageId) => {
    const state = get();
    const current = state.currentConversation;
    if (!current || current.isArchived) {
      return { ok: false };
    }
    if (current.turnLimit?.isEnabled && current.turnLimit.isLimitReached) {
      return { ok: false, isTurnLimitReached: true };
    }
    if (
      streamInFlight ||
      cancelInFlight ||
      state.isStreaming ||
      state.isSending ||
      state.isCancelling ||
      state.retryingMessageId !== null
    ) {
      return { ok: false };
    }

    const targetMsg = state.messages.find(
      (m) => m.id === assistantMessageId && m.role === 'assistant' && m.id > 0,
    );
    if (!targetMsg || targetMsg.canRetry !== true) {
      return { ok: false };
    }

    streamInFlight = true;
    const sessionId = ++activeStreamSessionId;
    const clientRequestId = generateUuid();
    const controller = startRequest('chatStream');
    const convPublicId = current.publicId;

    const previousSnapshot = {
      content: targetMsg.content,
      status: targetMsg.status,
      errorCode: targetMsg.errorCode ?? null,
      canRetry: targetMsg.canRetry ?? false,
      interruptionMessage: targetMsg.interruptionMessage ?? null,
      errorMessage: targetMsg.errorMessage ?? null,
    };
    activeRetrySnapshot = {
      messageId: assistantMessageId,
      previousContent: targetMsg.content,
      hasDelta: false,
    };

    let hasReplacedWithFirstDelta = false;
    let terminalErrorMessage: string | undefined;
    let handledInline = false;
    let isTurnLimitReached = false;

    set((prev) => ({
      isSending: true,
      isStreaming: true,
      isCancelling: false,
      isRetryStream: true,
      retryingMessageId: assistantMessageId,
      streamingPhase: 'sending',
      activeStreamConversationPublicId: convPublicId,
      activeClientRequestId: clientRequestId,
      activeRequestId: null,
      cancelNotice: null,
      messagesError: null,
      messages: prev.messages.map((msg) =>
        msg.id === assistantMessageId
          ? {
              ...msg,
              isRetrying: true,
              uiState: 'waiting',
              isNetworkDisconnected: false,
            }
          : msg,
      ),
    }));

    try {
      await vaiChatStreamService.retryChat(
        {
          conversationPublicId: convPublicId,
          assistantMessageId,
          clientRequestId,
        },
        {
          onRequestStarted: (payload) => {
            if (sessionId !== activeStreamSessionId) return;
            set({
              activeRequestId: payload.requestId || null,
              activeStreamConversationPublicId: payload.conversationPublicId || convPublicId,
            });
          },

          onMessageStarted: () => {
            if (sessionId !== activeStreamSessionId) return;
          },

          onMessageDelta: (payload) => {
            if (
              sessionId !== activeStreamSessionId ||
              !sameGuid(get().currentConversation?.publicId, convPublicId)
            ) {
              return;
            }
            const isFirstDelta = !hasReplacedWithFirstDelta;
            if (isFirstDelta) {
              hasReplacedWithFirstDelta = true;
              if (activeRetrySnapshot && activeRetrySnapshot.messageId === assistantMessageId) {
                activeRetrySnapshot.hasDelta = true;
              }
            }
            set((prev) => ({
              streamingPhase: 'streaming',
              messages: prev.messages.map((msg) => {
                if (msg.id !== assistantMessageId) return msg;
                return {
                  ...msg,
                  content: isFirstDelta ? payload.content : msg.content + payload.content,
                  status: 'Streaming',
                  uiState: 'streaming',
                  errorCode: null,
                  canRetry: false,
                  interruptionMessage: null,
                  errorMessage: null,
                  isNetworkDisconnected: false,
                };
              }),
            }));
          },

          onMessageCompleted: (payload) => {
            if (sessionId !== activeStreamSessionId) return;
            set((prev) => ({
              messages: prev.messages.map((msg) => {
                if (msg.id !== assistantMessageId) return msg;
                return {
                  ...msg,
                  status: payload.status || 'Completed',
                  uiState: 'completed',
                  isRetrying: false,
                  errorCode: null,
                  canRetry: false,
                  interruptionMessage: null,
                  errorMessage: null,
                  isNetworkDisconnected: false,
                };
              }),
            }));
          },

          onRequestCompleted: (payload) => {
            if (sessionId !== activeStreamSessionId) return;
            set((prev) => {
              const isTargetCurrent = Boolean(
                prev.currentConversation &&
                  sameGuid(prev.currentConversation.publicId, convPublicId),
              );
              const nextTurnLimit =
                payload.turnLimit !== undefined
                  ? payload.turnLimit
                  : prev.currentConversation?.turnLimit;

              const updatedCurrent =
                isTargetCurrent && prev.currentConversation
                  ? {
                      ...prev.currentConversation,
                      turnLimit: nextTurnLimit,
                    }
                  : prev.currentConversation;

              return {
                isSending: false,
                isStreaming: false,
                isRetryStream: false,
                retryingMessageId: null,
                streamingPhase: 'idle',
                activeRequestId: null,
                activeStreamConversationPublicId: null,
                pendingNetworkSyncConversationId: sameGuid(
                  prev.pendingNetworkSyncConversationId,
                  convPublicId,
                )
                  ? null
                  : prev.pendingNetworkSyncConversationId,
                currentConversation: updatedCurrent,
                messages: prev.messages.map((msg) =>
                  msg.id === assistantMessageId
                    ? {
                        ...msg,
                        status: 'Completed',
                        uiState: 'completed',
                        isRetrying: false,
                        errorCode: null,
                        canRetry: false,
                        interruptionMessage: null,
                        errorMessage: null,
                        isNetworkDisconnected: false,
                      }
                    : msg,
                ),
              };
            });
          },

          onRequestFailed: (payload) => {
            if (sessionId !== activeStreamSessionId) return;
            terminalErrorMessage = payload.message;
            handledInline = true;
            if (payload.errorCode === 'CONVERSATION_TURN_LIMIT_REACHED') {
              isTurnLimitReached = true;
            }
            const isAgentBlocking = AGENT_BLOCKING_ERROR_CODES.has(payload.errorCode);
            set((prev) => {
              let updatedCurrent = prev.currentConversation;
              if (
                payload.errorCode === 'CONVERSATION_TURN_LIMIT_REACHED' &&
                prev.currentConversation &&
                sameGuid(prev.currentConversation.publicId, convPublicId)
              ) {
                updatedCurrent = {
                  ...prev.currentConversation,
                  turnLimit: {
                    isEnabled: true,
                    maxTurns: prev.currentConversation.turnLimit?.maxTurns ?? null,
                    usedTurns: prev.currentConversation.turnLimit?.usedTurns ?? null,
                    remainingTurns: 0,
                    shouldWarn: false,
                    isLimitReached: true,
                  },
                };
              }

              return {
                isSending: false,
                isStreaming: false,
                isRetryStream: false,
                retryingMessageId: null,
                streamingPhase: 'idle',
                activeRequestId: null,
                activeStreamConversationPublicId: null,
                ...(isAgentBlocking
                  ? {
                      agentAccessError: {
                        conversationPublicId: convPublicId,
                        errorCode: payload.errorCode,
                        message: payload.message,
                      },
                    }
                  : {}),
                currentConversation: updatedCurrent,
                messages: prev.messages.map((msg) => {
                  if (msg.id !== assistantMessageId) return msg;
                  return {
                    ...msg,
                    content: hasReplacedWithFirstDelta ? msg.content : previousSnapshot.content,
                    status: 'Failed',
                    uiState: 'failed',
                    isRetrying: false,
                    errorCode: payload.errorCode,
                    canRetry: payload.canRetry ?? false,
                    interruptionMessage: payload.interruptionMessage ?? null,
                    errorMessage: payload.message,
                    isNetworkDisconnected: false,
                  };
                }),
              };
            });
          },

          onRequestCancelled: () => {
            if (sessionId !== activeStreamSessionId) return;
            set((prev) => ({
              isSending: false,
              isStreaming: false,
              isRetryStream: false,
              retryingMessageId: null,
              streamingPhase: 'idle',
              activeRequestId: null,
              activeStreamConversationPublicId: null,
              messages: prev.messages.map((msg) =>
                msg.id === assistantMessageId
                  ? {
                      ...msg,
                      status: 'Cancelled',
                      uiState: 'cancelled',
                      isRetrying: false,
                      canRetry: false,
                      isNetworkDisconnected: false,
                    }
                  : msg,
              ),
            }));
          },

          onUnexpectedEnd: () => {
            if (sessionId !== activeStreamSessionId) return;
            const interruptedMsg = 'Mất kết nối. Câu trả lời đã bị gián đoạn.';
            terminalErrorMessage = interruptedMsg;
            handledInline = true;
            set((prev) => ({
              isSending: false,
              isStreaming: false,
              isRetryStream: false,
              retryingMessageId: null,
              streamingPhase: 'idle',
              activeRequestId: null,
              activeStreamConversationPublicId: null,
              pendingNetworkSyncConversationId: convPublicId,
              messages: prev.messages.map((msg) =>
                msg.id === assistantMessageId
                  ? {
                      ...msg,
                      content: hasReplacedWithFirstDelta ? msg.content : previousSnapshot.content,
                      status: 'Failed',
                      uiState: 'failed',
                      isRetrying: false,
                      canRetry: false,
                      isNetworkDisconnected: true,
                      errorMessage: interruptedMsg,
                    }
                  : msg,
              ),
            }));
            if (navigator.onLine !== false) {
              void get().reconcileConversationMessages(convPublicId);
            }
          },
        },
        controller.signal,
      );

      if (sessionId !== activeStreamSessionId) {
        return { ok: false, isAborted: true };
      }

      return {
        ok: !terminalErrorMessage,
        conversationPublicId: convPublicId,
        errorMessage: terminalErrorMessage,
        handledInline,
        isTurnLimitReached,
      };
    } catch (err) {
      if (sessionId !== activeStreamSessionId) {
        return { ok: false, isAborted: true };
      }

      const wasAborted =
        controller.signal.aborted ||
        (err instanceof DOMException && err.name === 'AbortError') ||
        (err instanceof VaiChatStreamError && err.errorCode === 'REQUEST_CANCELLED');

      if (wasAborted) {
        if (sessionId === activeStreamSessionId) {
          set((prev) => ({
            isSending: false,
            isStreaming: false,
            isRetryStream: false,
            retryingMessageId: null,
            streamingPhase: 'cancelled',
            activeClientRequestId: null,
            activeRequestId: null,
            activeStreamConversationPublicId: null,
            messages: prev.messages.map((msg) =>
              msg.id === assistantMessageId
                ? {
                    ...msg,
                    content: hasReplacedWithFirstDelta ? msg.content : previousSnapshot.content,
                    status: 'Cancelled',
                    uiState: 'cancelled',
                    isRetrying: false,
                    canRetry: false,
                  }
                : msg,
            ),
          }));
        }
        return { ok: false, isAborted: true, conversationPublicId: convPublicId };
      }

      const streamErr =
        err instanceof VaiChatStreamError
          ? err
          : new VaiChatStreamError('Trợ lý AI gặp gián đoạn khi trả lời. Vui lòng thử lại sau.');

      if (streamErr.errorCode === 'CONVERSATION_TURN_LIMIT_REACHED') {
        set((prev) => ({
          isSending: false,
          isStreaming: false,
          isRetryStream: false,
          retryingMessageId: null,
          streamingPhase: 'idle',
          activeRequestId: null,
          activeStreamConversationPublicId: null,
          currentConversation:
            prev.currentConversation && sameGuid(prev.currentConversation.publicId, convPublicId)
              ? {
                  ...prev.currentConversation,
                  turnLimit: {
                    isEnabled: true,
                    maxTurns:
                      streamErr.maxTurns ?? prev.currentConversation.turnLimit?.maxTurns ?? null,
                    usedTurns:
                      streamErr.usedTurns ?? prev.currentConversation.turnLimit?.usedTurns ?? null,
                    remainingTurns: streamErr.remainingTurns ?? 0,
                    shouldWarn: false,
                    isLimitReached: true,
                  },
                }
              : prev.currentConversation,
          messages: prev.messages.map((msg) =>
            msg.id === assistantMessageId
              ? {
                  ...msg,
                  ...previousSnapshot,
                  isRetrying: false,
                  uiState: undefined,
                }
              : msg,
          ),
        }));
        return {
          ok: false,
          isTurnLimitReached: true,
          conversationPublicId: convPublicId,
          errorMessage: streamErr.message,
        };
      }

      if (streamErr.errorCode && AGENT_BLOCKING_ERROR_CODES.has(streamErr.errorCode)) {
        const errorCode = streamErr.errorCode;
        set((prev) => ({
          isSending: false,
          isStreaming: false,
          isRetryStream: false,
          retryingMessageId: null,
          streamingPhase: 'idle',
          activeRequestId: null,
          activeStreamConversationPublicId: null,
          agentAccessError: {
            conversationPublicId: convPublicId,
            errorCode,
            message: streamErr.message,
          },
          messages: prev.messages.map((msg) =>
            msg.id === assistantMessageId
              ? {
                  ...msg,
                  ...previousSnapshot,
                  isRetrying: false,
                  uiState: undefined,
                }
              : msg,
          ),
        }));
        return {
          ok: false,
          conversationPublicId: convPublicId,
          errorMessage: streamErr.message,
          errorCode,
          handledInline: true,
        };
      }

      const shouldSyncConflict =
        streamErr.errorCode === 'MESSAGE_NOT_FOUND' ||
        streamErr.errorCode === 'MESSAGE_NOT_RETRYABLE' ||
        streamErr.errorCode === 'REQUEST_ALREADY_PROCESSING' ||
        streamErr.status === 404 ||
        streamErr.status === 409;

      if (shouldSyncConflict) {
        set((prev) => ({
          isSending: false,
          isStreaming: false,
          isRetryStream: false,
          retryingMessageId: null,
          streamingPhase: 'idle',
          activeRequestId: null,
          activeStreamConversationPublicId: null,
          messages: prev.messages.map((msg) =>
            msg.id === assistantMessageId
              ? {
                  ...msg,
                  ...previousSnapshot,
                  isRetrying: false,
                  uiState: undefined,
                }
              : msg,
          ),
        }));
        void get().reconcileConversationMessages(convPublicId);
        return {
          ok: false,
          conversationPublicId: convPublicId,
          errorMessage: streamErr.message,
        };
      }

      if (streamErr.isNetworkError) {
        set((prev) => ({
          isSending: false,
          isStreaming: false,
          isRetryStream: false,
          retryingMessageId: null,
          streamingPhase: 'idle',
          activeRequestId: null,
          activeStreamConversationPublicId: null,
          pendingNetworkSyncConversationId: convPublicId,
          messages: prev.messages.map((msg) =>
            msg.id === assistantMessageId
              ? {
                  ...msg,
                  content: hasReplacedWithFirstDelta ? msg.content : previousSnapshot.content,
                  status: 'Failed',
                  uiState: 'failed',
                  isRetrying: false,
                  canRetry: false,
                  isNetworkDisconnected: true,
                  errorMessage: streamErr.message,
                }
              : msg,
          ),
        }));
        if (navigator.onLine !== false) {
          void get().reconcileConversationMessages(convPublicId);
        }
        return {
          ok: false,
          conversationPublicId: convPublicId,
          errorMessage: streamErr.message,
          handledInline: true,
        };
      }

      set((prev) => ({
        isSending: false,
        isStreaming: false,
        isRetryStream: false,
        retryingMessageId: null,
        streamingPhase: 'idle',
        activeRequestId: null,
        activeStreamConversationPublicId: null,
        messages: prev.messages.map((msg) =>
          msg.id === assistantMessageId
            ? {
                ...msg,
                content: hasReplacedWithFirstDelta ? msg.content : previousSnapshot.content,
                status: 'Failed',
                uiState: 'failed',
                isRetrying: false,
                errorMessage: streamErr.message,
              }
            : msg,
        ),
      }));

      return {
        ok: false,
        conversationPublicId: convPublicId,
        errorMessage: streamErr.message,
        isAuthExpired: streamErr.isAuthExpired,
        handledInline: true,
      };
    } finally {
      clearRequest('chatStream', controller);
      if (sessionId === activeStreamSessionId) {
        streamInFlight = false;
        activeRetrySnapshot = null;
        if (get().isStreaming && !get().isCancelling) {
          set({
            isSending: false,
            isStreaming: false,
            isRetryStream: false,
            retryingMessageId: null,
            streamingPhase: 'idle',
            activeClientRequestId: null,
            activeRequestId: null,
            activeStreamConversationPublicId: null,
          });
        }
      }
    }
  },

  stopStreaming: () => {
    const state = get();
    if (state.isCancelling || cancelInFlight) return;
    if (!state.isStreaming && !streamInFlight) return;

    // Bước 1: Lưu lại clientRequestId và conversationPublicId của lượt đang chạy trước khi thay đổi state
    const clientRequestId = state.activeClientRequestId;
    const convPublicId =
      state.activeStreamConversationPublicId || state.currentConversation?.publicId || null;
    const isRetry = state.isRetryStream;
    const retryingMsgId = state.retryingMessageId;
    const activeAssistantMsg =
      (isRetry && retryingMsgId !== null
        ? state.messages.find((m) => m.id === retryingMsgId)
        : [...state.messages]
            .reverse()
            .find(
              (m) =>
                m.role === 'assistant' &&
                (m.uiState === 'waiting' || m.uiState === 'streaming' || m.isRetrying),
            )) ?? null;

    const retrySnap =
      isRetry && activeRetrySnapshot && activeRetrySnapshot.messageId === retryingMsgId
        ? { ...activeRetrySnapshot }
        : null;

    const context: CancelContext | null = clientRequestId
      ? {
          clientRequestId,
          conversationPublicId: convPublicId,
          isRetry,
          retryingMessageId: retryingMsgId,
          targetAssistantMessageId: activeAssistantMsg?.id ?? null,
          previousRetryContent: retrySnap?.previousContent ?? null,
          hadRetryDelta: retrySnap?.hasDelta ?? false,
        }
      : null;

    // Bước 2: Ngắt phiên stream cũ (không cho SSE delta / finally / AbortError cũ ghi đè state) và chuyển sang "Đang dừng..."
    activeStreamSessionId += 1;
    streamInFlight = false;
    activeRetrySnapshot = null;

    set((prev) => ({
      isSending: false,
      isStreaming: false,
      isCancelling: Boolean(context),
      streamingPhase: context ? 'cancelling' : 'cancelled',
      cancelNotice: null,
      messages: prev.messages.map((msg) => {
        if (msg.id !== activeAssistantMsg?.id) return msg;
        if (isRetry) {
          return {
            ...msg,
            uiState: 'streaming',
            isRetrying: false,
          };
        }
        return {
          ...msg,
          uiState: msg.content.trim() ? 'cancelled' : 'waiting',
          isRetrying: false,
          canRetry: false,
        };
      }),
    }));

    // Bước 3: Gọi AbortController.abort() cho request Streaming/Retry đang hoạt động
    abortRequest('chatStream');

    if (!context) {
      set({
        isRetryStream: false,
        retryingMessageId: null,
        activeClientRequestId: null,
        activeRequestId: null,
        activeStreamConversationPublicId: null,
      });
      return;
    }

    lastCancelContext = context;
    const myCancelSession = ++cancelSessionId;
    const startedAt = Date.now();
    let cancellingPolls = 0;
    let notFoundRetries = 0;
    let networkRetries = 0;

    const finalizeCancelled = (resolvedConvId: string | null) => {
      if (myCancelSession !== cancelSessionId) return;
      clearCancelTimer();
      cancelInFlight = false;
      lastCancelContext = null;

      set((prev) => ({
        isSending: false,
        isStreaming: false,
        isCancelling: false,
        isRetryStream: false,
        retryingMessageId: null,
        streamingPhase: 'cancelled',
        activeClientRequestId: null,
        activeRequestId: null,
        activeStreamConversationPublicId: null,
        cancelNotice: null,
        messages: prev.messages
          .map((msg) => {
            if (msg.id !== context.targetAssistantMessageId) return msg;
            if (context.isRetry) {
              const keepContent = context.hadRetryDelta
                ? msg.content
                : (context.previousRetryContent ?? msg.content);
              return {
                ...msg,
                content: keepContent,
                status: 'Cancelled',
                uiState: 'cancelled' as const,
                isRetrying: false,
                canRetry: false,
                isNetworkDisconnected: false,
              };
            }
            return {
              ...msg,
              status: 'Cancelled',
              uiState: 'cancelled' as const,
              isRetrying: false,
              canRetry: false,
              isNetworkDisconnected: false,
            };
          })
          .filter(
            (msg) =>
              !(
                !context.isRetry &&
                msg.id === context.targetAssistantMessageId &&
                msg.role === 'assistant' &&
                !msg.content.trim()
              ),
          ),
      }));

      if (resolvedConvId) {
        window.setTimeout(() => {
          const latest = get();
          if (
            !latest.isStreaming &&
            !latest.isCancelling &&
            sameGuid(latest.currentConversation?.publicId, resolvedConvId)
          ) {
            void latest.reconcileConversationMessages(resolvedConvId);
          }
        }, 250);
      }
    };

    const finalizeAlreadyCompleted = (resolvedConvId: string | null) => {
      if (myCancelSession !== cancelSessionId) return;
      clearCancelTimer();
      cancelInFlight = false;
      lastCancelContext = null;

      set((prev) => ({
        isSending: false,
        isStreaming: false,
        isCancelling: false,
        isRetryStream: false,
        retryingMessageId: null,
        streamingPhase: 'completed',
        activeClientRequestId: null,
        activeRequestId: null,
        activeStreamConversationPublicId: null,
        cancelNotice: null,
        messages: prev.messages.map((msg) =>
          msg.id === context.targetAssistantMessageId
            ? {
                ...msg,
                status: 'Completed',
                uiState: 'completed',
                isRetrying: false,
                canRetry: false,
                isNetworkDisconnected: false,
              }
            : msg,
        ),
      }));

      if (resolvedConvId) {
        void get().reconcileConversationMessages(resolvedConvId);
      }
    };

    const stopWithNotice = (message: string, resolvedConvId: string | null) => {
      if (myCancelSession !== cancelSessionId) return;
      clearCancelTimer();
      cancelInFlight = false;

      set((prev) => ({
        isSending: false,
        isStreaming: false,
        isCancelling: false,
        isRetryStream: false,
        retryingMessageId: null,
        streamingPhase: 'idle',
        activeClientRequestId: null,
        activeRequestId: null,
        activeStreamConversationPublicId: null,
        cancelNotice: {
          conversationPublicId: resolvedConvId,
          clientRequestId: context.clientRequestId,
          message,
          canRetryCheck: true,
        },
        messages: prev.messages.map((msg) =>
          msg.id === context.targetAssistantMessageId
            ? {
                ...msg,
                status: msg.content.trim() ? 'Cancelled' : msg.status,
                uiState: msg.content.trim() ? 'cancelled' : undefined,
                isRetrying: false,
              }
            : msg,
        ),
      }));
    };

    const scheduleNextPoll = (delayMs: number, nextConvId: string | null) => {
      if (myCancelSession !== cancelSessionId) return;
      clearCancelTimer();
      activeCancelTimer = window.setTimeout(() => {
        activeCancelTimer = null;
        void runCancelAttempt(nextConvId);
      }, delayMs);
    };

    // Bước 4 & 5: Gọi POST /api/chat/cancel bằng request độc lập (không dùng AbortSignal đã hủy)
    const runCancelAttempt = async (currentConvId: string | null): Promise<void> => {
      if (myCancelSession !== cancelSessionId) return;
      cancelInFlight = true;

      try {
        const res = await vaiChatStreamService.cancelChat({
          conversationPublicId: currentConvId,
          clientRequestId: context.clientRequestId,
        });

        if (myCancelSession !== cancelSessionId) return;

        const resolvedConvId = res.conversationPublicId || currentConvId;
        context.conversationPublicId = resolvedConvId;
        networkRetries = 0;

        if (res.status === 'AlreadyCompleted') {
          finalizeAlreadyCompleted(resolvedConvId);
          return;
        }

        if (
          res.status === 'Cancelled' &&
          res.lockReleased === true &&
          res.canSendNextMessage === true
        ) {
          finalizeCancelled(resolvedConvId);
          return;
        }

        if (res.lockReleased === true && res.canSendNextMessage === true) {
          finalizeCancelled(resolvedConvId);
          return;
        }

        if (res.status === 'Cancelling' || (!res.lockReleased && res.status !== 'NotFound')) {
          cancellingPolls += 1;
          const elapsed = Date.now() - startedAt;
          if (cancellingPolls >= MAX_CANCELLING_POLLS || elapsed >= MAX_CANCEL_TOTAL_MS) {
            stopWithNotice(
              'Hệ thống đang mất nhiều thời gian hơn bình thường để dừng câu trả lời. Bạn có thể bấm “Kiểm tra lại trạng thái”.',
              resolvedConvId,
            );
            return;
          }
          const delayMs = Math.min(Math.max(res.retryAfterMs ?? 300, 150), 2000);
          scheduleNextPoll(delayMs, resolvedConvId);
          return;
        }

        // NotFound: không mặc định hủy thành công ngay
        if (resolvedConvId) {
          try {
            const msgPage = await conversationService.getMessages(resolvedConvId, {
              pageSize: 10,
            });
            if (myCancelSession !== cancelSessionId) return;
            const lastAssistant = [...msgPage.items]
              .reverse()
              .find((m) => m.role === 'assistant');
            if (lastAssistant && lastAssistant.status === 'Completed') {
              finalizeAlreadyCompleted(resolvedConvId);
              return;
            }
            if (
              lastAssistant &&
              (lastAssistant.status === 'Cancelled' || lastAssistant.status === 'Failed')
            ) {
              finalizeCancelled(resolvedConvId);
              return;
            }
          } catch {
            // Bỏ qua lỗi đồng bộ phụ và tiếp tục thử lại có giới hạn
          }
        }

        notFoundRetries += 1;
        if (notFoundRetries <= MAX_NOT_FOUND_RETRIES) {
          scheduleNextPoll(350, resolvedConvId);
          return;
        }

        stopWithNotice(
          res.message ||
            'Chưa thể xác nhận máy chủ đã dừng hoàn toàn câu trả lời. Vui lòng kiểm tra lại trạng thái trước khi gửi câu hỏi mới.',
          resolvedConvId,
        );
      } catch (err) {
        if (myCancelSession !== cancelSessionId) return;
        const status = (err as { response?: { status?: number } })?.response?.status;
        if (status === 401 || status === 403) {
          stopWithNotice(
            'Phiên đăng nhập không hợp lệ hoặc đã hết hạn khi dừng câu trả lời. Vui lòng đăng nhập lại.',
            currentConvId,
          );
          return;
        }

        networkRetries += 1;
        if (networkRetries <= MAX_NETWORK_CANCEL_RETRIES) {
          scheduleNextPoll(networkRetries * 500, currentConvId);
          return;
        }

        stopWithNotice(
          'Mất kết nối khi gửi yêu cầu dừng trả lời. Bạn có thể bấm “Kiểm tra lại trạng thái” khi mạng ổn định.',
          currentConvId,
        );
      }
    };

    void runCancelAttempt(convPublicId);
  },

  recheckCancelStatus: async () => {
    const notice = get().cancelNotice;
    if (!notice || cancelInFlight) return;

    const myCancelSession = ++cancelSessionId;
    cancelInFlight = true;
    set({
      isCancelling: true,
      streamingPhase: 'cancelling',
    });

    try {
      const res = await vaiChatStreamService.cancelChat({
        conversationPublicId: notice.conversationPublicId,
        clientRequestId: notice.clientRequestId,
      });
      if (myCancelSession !== cancelSessionId) return;

      const resolvedConvId = res.conversationPublicId || notice.conversationPublicId;
      if (res.lockReleased === true && res.canSendNextMessage === true) {
        lastCancelContext = null;
        set({
          isCancelling: false,
          isStreaming: false,
          streamingPhase: res.status === 'AlreadyCompleted' ? 'completed' : 'cancelled',
          cancelNotice: null,
        });
        if (resolvedConvId) {
          void get().reconcileConversationMessages(resolvedConvId);
        }
        return;
      }

      if (resolvedConvId) {
        await get().reconcileConversationMessages(resolvedConvId);
      }

      set({
        isCancelling: false,
        streamingPhase: 'idle',
        cancelNotice: {
          ...notice,
          conversationPublicId: resolvedConvId,
          message:
            res.message ||
            'Máy chủ vẫn chưa xác nhận giải phóng khóa. Vui lòng chờ giây lát và thử kiểm tra lại.',
          canRetryCheck: true,
        },
      });
    } catch {
      if (myCancelSession !== cancelSessionId) return;
      set({
        isCancelling: false,
        streamingPhase: 'idle',
        cancelNotice: {
          ...notice,
          message:
            'Không thể kiểm tra trạng thái dừng do lỗi kết nối. Vui lòng thử lại khi mạng ổn định.',
          canRetryCheck: true,
        },
      });
    } finally {
      cancelInFlight = false;
    }
  },

  reconcileConversationMessages: async (publicId) => {
    const state = get();
    if (state.isStreaming || !sameGuid(state.currentConversation?.publicId, publicId)) {
      return;
    }

    try {
      const response = await conversationService.getMessages(publicId, { pageSize: 30 });
      set((prev) => {
        if (prev.isStreaming || !sameGuid(prev.currentConversation?.publicId, publicId)) {
          return prev;
        }
        const serverItems = response.items;
        if (serverItems.length === 0) return prev;

        // Chỉ giữ nội dung cục bộ nếu vừa bấm Dừng mà server chưa kịp ghi đủ chữ;
        // mọi trường trạng thái/errorCode/canRetry/interruptionMessage lấy thực tế từ Backend
        const cancelledDraftById = new Map<number, MessageDto>();
        for (const m of prev.messages) {
          if (m.role === 'assistant' && m.uiState === 'cancelled' && m.content.length > 0) {
            cancelledDraftById.set(m.id, m);
          }
        }

        const serverById = new Map<number, MessageDto>();
        for (const s of serverItems) {
          serverById.set(s.id, s);
        }

        const updatedOlder = prev.messages
          .filter((m) => m.id > 0 && !serverById.has(m.id))
          .map((m) => m);

        const refreshedServer = serverItems.map((serverMsg) => {
          const prevMsg = prev.messages.find((p) => p.id === serverMsg.id);
          const localDraft = cancelledDraftById.get(serverMsg.id);
          const keepLocalContent =
            localDraft && serverMsg.content.length < localDraft.content.length;

          return {
            ...serverMsg,
            clientKey: prevMsg?.clientKey,
            content: keepLocalContent ? localDraft.content : serverMsg.content,
            uiState: undefined,
            isRetrying: false,
            isNetworkDisconnected: false,
            errorMessage: null,
          };
        });

        const merged = mergeUniqueMessages(updatedOlder, refreshedServer);

        return {
          messages: merged,
          pendingNetworkSyncConversationId: sameGuid(
            prev.pendingNetworkSyncConversationId,
            publicId,
          )
            ? null
            : prev.pendingNetworkSyncConversationId,
          hasMoreMessages: response.hasMore || prev.hasMoreMessages,
          nextCursor:
            updatedOlder.length > 0 ? prev.nextCursor : response.nextCursor,
        };
      });
    } catch {
      // Im lặng khi đối chiếu nền thất bại để không gây nhiễu người dùng
    }
  },

  renameConversation: async (publicId, title) => {
    const updated = await conversationService.updateConversationTitle(publicId, title);
    set((prev) => ({
      conversations: prev.conversations.map((c) =>
        sameGuid(c.publicId, publicId) ? updated : c,
      ),
      currentConversation: sameGuid(prev.currentConversation?.publicId, publicId)
        ? preserveTurnLimit(prev.currentConversation, updated)
        : prev.currentConversation,
    }));
    return updated;
  },

  togglePinConversation: async (publicId, nextPinned) => {
    const updated = await conversationService.updateConversationPin(publicId, nextPinned);
    set((prev) => ({
      conversations: sortConversationsForSidebar(
        prev.conversations.map((c) => (sameGuid(c.publicId, publicId) ? updated : c)),
      ),
      currentConversation: sameGuid(prev.currentConversation?.publicId, publicId)
        ? preserveTurnLimit(prev.currentConversation, updated)
        : prev.currentConversation,
    }));
    return updated;
  },

  toggleArchiveConversation: async (publicId, nextArchived) => {
    const updated = await conversationService.updateConversationArchive(publicId, nextArchived);
    set((prev) => {
      const belongsToCurrentView =
        (prev.viewMode === 'active' && !updated.isArchived) ||
        (prev.viewMode === 'archived' && updated.isArchived);

      const nextList = belongsToCurrentView
        ? sortConversationsForSidebar(
            mergeUniqueConversations(
              prev.conversations.filter((c) => !sameGuid(c.publicId, publicId)),
              [updated],
            ),
          )
        : prev.conversations.filter((c) => !sameGuid(c.publicId, publicId));

      return {
        conversations: nextList,
        currentConversation: sameGuid(prev.currentConversation?.publicId, publicId)
          ? preserveTurnLimit(prev.currentConversation, updated)
          : prev.currentConversation,
      };
    });
    if (
      !nextArchived &&
      updated.turnLimit == null &&
      sameGuid(get().currentConversation?.publicId, publicId)
    ) {
      void get().refreshCurrentConversationDetail(publicId);
    }
    return updated;
  },

  deleteConversation: async (publicId) => {
    await conversationService.deleteConversation(publicId);
    set((prev) => {
      const isCurrent = sameGuid(prev.currentConversation?.publicId, publicId);
      return {
        conversations: prev.conversations.filter((c) => !sameGuid(c.publicId, publicId)),
        ...(isCurrent
          ? {
              currentConversation: null,
              messages: [],
              hasMoreMessages: false,
              nextCursor: null,
              conversationError: null,
              messagesError: null,
            }
          : {}),
      };
    });
  },

  reset: () => {
    activeStreamSessionId += 1;
    cancelSessionId += 1;
    clearCancelTimer();
    cancelInFlight = false;
    streamInFlight = false;
    lastCancelContext = null;
    activeRetrySnapshot = null;
    abortAllRequests();
    set({ ...INITIAL_STATE });
  },
}));
