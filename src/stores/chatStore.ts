import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { APP_CONFIG } from '@/lib/config';
import { generateUuid, isValidGuid } from '@/utils/uuid';
import { chatStreamService } from '@/services/chatStreamService';
import { conversationApiService } from '@/services/conversationApiService';
import {
  generateMockAssistantResponse,
  INITIAL_CONVERSATIONS,
} from '@/mocks/monitoringAndConversationsData';
import { useUIStore } from './uiStore';
import { toast } from './toastStore';
import type {
  ChatAttachment,
  ChatMessage,
  Conversation,
  MessageFeedback,
} from '@/types';

let activeStreamInterval: number | null = null;
let activeRealAbortController: AbortController | null = null;
let activeRealRequestId: string | null = null;

function clearActiveStreamTimer(): void {
  if (activeStreamInterval !== null) {
    window.clearInterval(activeStreamInterval);
    activeStreamInterval = null;
  }
}

function abortActiveRealStream(notifyServer = false): void {
  const reqId = activeRealRequestId;
  activeRealRequestId = null;

  if (activeRealAbortController) {
    activeRealAbortController.abort();
    activeRealAbortController = null;
  }

  if (notifyServer && reqId && !APP_CONFIG.useMockApi) {
    void chatStreamService.cancelChatRequest(reqId).catch(() => {
      // Best-effort server cancellation; stream abort already triggers RequestAborted
    });
  }
}

const memoryOnlyStorage: StateStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

interface ChatState {
  conversations: Conversation[];
  isLoadingConversations: boolean;
  selectedModelCode: string;
  selectedAgentId: string;
  selectedKnowledgeBaseIds: string[];
  streamingConversationId: string | null;
  streamingMessageId: string | null;

  setSelectedModelCode: (code: string) => void;
  setSelectedAgentId: (agentId: string) => void;
  setSelectedKnowledgeBaseIds: (kbIds: string[]) => void;

  loadRealConversations: () => Promise<void>;
  loadRealConversationDetail: (conversationId: string) => Promise<void>;
  resetForLogout: () => void;

  createConversation: (params?: {
    userId?: string;
    agentId?: string;
    modelCode?: string;
    initialTitle?: string;
  }) => Conversation;
  renameConversation: (conversationId: string, newTitle: string) => void;
  togglePinConversation: (conversationId: string) => void;
  deleteConversation: (conversationId: string) => void;
  setMessageFeedback: (
    conversationId: string,
    messageId: string,
    feedback: MessageFeedback,
  ) => void;

  sendMessageAndStream: (params: {
    conversationId?: string;
    userId: string;
    content: string;
    attachments?: ChatAttachment[];
    simulateError?: boolean;
  }) => Promise<string>;

  stopStreaming: () => void;
  regenerateAssistantMessage: (conversationId: string, assistantMessageId: string) => void;
}

export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => ({
      conversations: APP_CONFIG.useMockApi ? structuredClone(INITIAL_CONVERSATIONS) : [],
      isLoadingConversations: false,
      selectedModelCode: 'auto',
      selectedAgentId: APP_CONFIG.useMockApi ? 'ag-general' : '',
      selectedKnowledgeBaseIds: APP_CONFIG.useMockApi ? ['kb-sop', 'kb-policy'] : [],
      streamingConversationId: null,
      streamingMessageId: null,

      setSelectedModelCode: (code) => set({ selectedModelCode: code }),
      setSelectedAgentId: (agentId) => set({ selectedAgentId: agentId }),
      setSelectedKnowledgeBaseIds: (kbIds) => set({ selectedKnowledgeBaseIds: kbIds }),

      resetForLogout: () => {
        clearActiveStreamTimer();
        abortActiveRealStream(false);
        set({
          conversations: APP_CONFIG.useMockApi ? structuredClone(INITIAL_CONVERSATIONS) : [],
          isLoadingConversations: false,
          streamingConversationId: null,
          streamingMessageId: null,
        });
      },

      loadRealConversations: async () => {
        if (APP_CONFIG.useMockApi) return;
        set({ isLoadingConversations: true });
        try {
          const paged = await conversationApiService.getMyConversations({ page: 1, pageSize: 50 });
          set((prev) => {
            const existingById = new Map(prev.conversations.map((c) => [c.id, c]));
            const merged = paged.items.map((item) => ({
              ...item,
              messages: item.messages ?? existingById.get(item.id)?.messages ?? [],
            }));
            return { conversations: merged, isLoadingConversations: false };
          });
        } catch (err) {
          set({ isLoadingConversations: false });
          toast.error(
            'Không thể tải lịch sử hội thoại',
            err instanceof Error ? err.message : undefined,
          );
        }
      },

      loadRealConversationDetail: async (conversationId: string) => {
        if (APP_CONFIG.useMockApi || !conversationId) return;
        // Do not overwrite an actively streaming conversation mid-stream
        if (get().streamingConversationId === conversationId) return;
        try {
          const detail = await conversationApiService.getConversationById(conversationId);
          set((prev) => {
            if (prev.streamingConversationId === conversationId) return prev;
            const existing = prev.conversations.find((c) => c.id === detail.id);
            const nextList = existing
              ? prev.conversations.map((c) => (c.id === detail.id ? detail : c))
              : [detail, ...prev.conversations];
            return { conversations: nextList };
          });
        } catch (err) {
          toast.error(
            'Không thể tải chi tiết cuộc trò chuyện',
            err instanceof Error ? err.message : undefined,
          );
        }
      },

      createConversation: (params) => {
        const state = get();
        const now = new Date().toISOString();
        const conv: Conversation = {
          id: `conv-${Date.now()}`,
          userId: params?.userId || 'usr-admin-01',
          title: params?.initialTitle || 'Cuộc trò chuyện mới',
          agentId: params?.agentId || state.selectedAgentId,
          modelCode: params?.modelCode || state.selectedModelCode,
          knowledgeBaseIds: [...state.selectedKnowledgeBaseIds],
          isPinned: false,
          createdAt: now,
          updatedAt: now,
          messages: [],
        };
        set((prev) => ({
          conversations: [conv, ...prev.conversations],
        }));
        return conv;
      },

      renameConversation: (conversationId, newTitle) => {
        const trimmed = newTitle.trim();
        if (!trimmed) return;

        if (!APP_CONFIG.useMockApi) {
          void conversationApiService
            .patchConversation(conversationId, { title: trimmed })
            .then((updated) => {
              set((prev) => ({
                conversations: prev.conversations.map((c) =>
                  c.id === conversationId
                    ? { ...c, title: updated.title, updatedAt: updated.updatedAt }
                    : c,
                ),
              }));
            })
            .catch((err) => {
              toast.error('Đổi tên thất bại', err instanceof Error ? err.message : undefined);
            });
          return;
        }

        set((prev) => ({
          conversations: prev.conversations.map((c) =>
            c.id === conversationId
              ? { ...c, title: trimmed, updatedAt: new Date().toISOString() }
              : c,
          ),
        }));
      },

      togglePinConversation: (conversationId) => {
        const target = get().conversations.find((c) => c.id === conversationId);
        if (!target) return;

        if (!APP_CONFIG.useMockApi) {
          void conversationApiService
            .patchConversation(conversationId, { isPinned: !target.isPinned })
            .then((updated) => {
              set((prev) => ({
                conversations: prev.conversations.map((c) =>
                  c.id === conversationId ? { ...c, isPinned: updated.isPinned } : c,
                ),
              }));
            })
            .catch((err) => {
              toast.error('Cập nhật ghim thất bại', err instanceof Error ? err.message : undefined);
            });
          return;
        }

        set((prev) => ({
          conversations: prev.conversations.map((c) =>
            c.id === conversationId ? { ...c, isPinned: !c.isPinned } : c,
          ),
        }));
      },

      deleteConversation: (conversationId) => {
        if (get().streamingConversationId === conversationId) {
          get().stopStreaming();
        }

        if (!APP_CONFIG.useMockApi) {
          void conversationApiService
            .deleteConversation(conversationId)
            .then(() => {
              set((prev) => ({
                conversations: prev.conversations.filter((c) => c.id !== conversationId),
              }));
            })
            .catch((err) => {
              toast.error('Xóa cuộc trò chuyện thất bại', err instanceof Error ? err.message : undefined);
            });
          return;
        }

        set((prev) => ({
          conversations: prev.conversations.filter((c) => c.id !== conversationId),
        }));
      },

      setMessageFeedback: (conversationId, messageId, feedback) => {
        if (!APP_CONFIG.useMockApi) {
          if (messageId.startsWith('notice-')) return;
          void conversationApiService
            .setMessageFeedback(conversationId, messageId, feedback)
            .then(() => {
              set((prev) => ({
                conversations: prev.conversations.map((c) =>
                  c.id === conversationId
                    ? {
                        ...c,
                        messages: c.messages.map((m) =>
                          m.id === messageId ? { ...m, feedback } : m,
                        ),
                      }
                    : c,
                ),
              }));
            })
            .catch((err) => {
              toast.error('Gửi đánh giá thất bại', err instanceof Error ? err.message : undefined);
            });
          return;
        }

        set((prev) => ({
          conversations: prev.conversations.map((c) =>
            c.id === conversationId
              ? {
                  ...c,
                  messages: c.messages.map((m) =>
                    m.id === messageId ? { ...m, feedback } : m,
                  ),
                }
              : c,
          ),
        }));
      },

      stopStreaming: () => {
        clearActiveStreamTimer();
        abortActiveRealStream(true);
        const { streamingConversationId, streamingMessageId } = get();
        if (!streamingConversationId || !streamingMessageId) return;

        set((prev) => ({
          streamingConversationId: null,
          streamingMessageId: null,
          conversations: prev.conversations.map((c) =>
            c.id === streamingConversationId
              ? {
                  ...c,
                  messages: c.messages.map((m) =>
                    m.id === streamingMessageId
                      ? {
                          ...m,
                          isStreaming: false,
                          isStopped: true,
                          content:
                            m.content ||
                            '*(Đã dừng phản hồi theo yêu cầu của người dùng)*',
                        }
                      : m,
                  ),
                }
              : c,
          ),
        }));
      },

      sendMessageAndStream: async ({
        conversationId,
        userId,
        content,
        attachments = [],
        simulateError = false,
      }) => {
        clearActiveStreamTimer();
        abortActiveRealStream(false);
        const state = get();
        const trimmedContent = content.trim();
        const generatedTitle =
          trimmedContent.length > 48
            ? `${trimmedContent.slice(0, 48)}...`
            : trimmedContent || 'Cuộc trò chuyện mới';

        // ===== REAL API MODE: Phase 05 OpenAI Cloud SSE Streaming (NO fallback to Mock!) =====
        if (!APP_CONFIG.useMockApi) {
          if (attachments.length > 0) {
            throw new Error(
              'Tải tệp đính kèm lên Cloud AI chưa được hỗ trợ ở Phase 05. Vui lòng gửi câu hỏi văn bản.',
            );
          }

          const validAgentId = isValidGuid(state.selectedAgentId) ? state.selectedAgentId : null;
          const validKbIds = state.selectedKnowledgeBaseIds.filter(isValidGuid);
          const safeModelCode = state.selectedModelCode?.trim() || 'auto';

          let activeConvId = isValidGuid(conversationId) ? conversationId : undefined;
          if (!activeConvId || !state.conversations.some((c) => c.id === activeConvId)) {
            const created = await conversationApiService.createConversation({
              title: generatedTitle,
              agentId: validAgentId || undefined,
              modelCode: safeModelCode,
              knowledgeBaseIds: validKbIds,
            });
            activeConvId = created.id;
            set((prev) => ({
              conversations: [
                created,
                ...prev.conversations.filter((c) => c.id !== conversationId),
              ],
            }));
          }

          const clientRequestId = generateUuid();
          const nowIso = new Date().toISOString();
          let currentUserMsgId = `temp-u-${clientRequestId}`;
          let currentAssistantMsgId = `temp-a-${clientRequestId}`;

          const optimisticUserMsg: ChatMessage = {
            id: currentUserMsgId,
            conversationId: activeConvId,
            role: 'user',
            content: trimmedContent,
            createdAt: nowIso,
          };

          const optimisticAssistantMsg: ChatMessage = {
            id: currentAssistantMsgId,
            conversationId: activeConvId,
            role: 'assistant',
            content: '',
            agentId: state.selectedAgentId || undefined,
            modelCode: state.selectedModelCode || 'auto',
            createdAt: new Date(Date.now() + 20).toISOString(),
            isStreaming: true,
          };

          const abortController = new AbortController();
          activeRealAbortController = abortController;
          activeRealRequestId = null;

          set((prev) => ({
            streamingConversationId: activeConvId!,
            streamingMessageId: currentAssistantMsgId,
            conversations: prev.conversations.map((c) =>
              c.id === activeConvId
                ? {
                    ...c,
                    updatedAt: nowIso,
                    messages: [...c.messages, optimisticUserMsg, optimisticAssistantMsg],
                  }
                : c,
            ),
          }));

          const targetConvId = activeConvId;

          // Run SSE stream asynchronously so ChatWorkspacePage can navigate immediately
          void chatStreamService
            .streamChat(
              {
                conversationId: targetConvId,
                agentId: validAgentId,
                modelCode: safeModelCode,
                message: trimmedContent,
                clientRequestId,
                isRegenerate: false,
                knowledgeBaseIds: validKbIds.length > 0 ? validKbIds : undefined,
              },
              {
                onRequestStarted: (payload) => {
                  activeRealRequestId = payload.requestId;
                  if (payload.budgetWarning) {
                    toast.warning('Cảnh báo ngân sách AI', payload.budgetWarning);
                  }
                  if (payload.modelCode) {
                    set((prev) => ({
                      conversations: prev.conversations.map((c) =>
                        c.id === targetConvId
                          ? {
                              ...c,
                              messages: c.messages.map((m) =>
                                m.id === currentAssistantMsgId
                                  ? { ...m, modelCode: payload.modelCode }
                                  : m,
                              ),
                            }
                          : c,
                      ),
                    }));
                  }
                },
                onMessageCreated: (payload) => {
                  const prevUserId = currentUserMsgId;
                  const prevAssistantId = currentAssistantMsgId;
                  if (payload.userMessageId) currentUserMsgId = payload.userMessageId;
                  if (payload.assistantMessageId) currentAssistantMsgId = payload.assistantMessageId;

                  set((prev) => ({
                    streamingMessageId:
                      prev.streamingMessageId === prevAssistantId
                        ? currentAssistantMsgId
                        : prev.streamingMessageId,
                    conversations: prev.conversations.map((c) =>
                      c.id === targetConvId
                        ? {
                            ...c,
                            messages: c.messages.map((m) => {
                              if (m.id === prevUserId && payload.userMessageId) {
                                return { ...m, id: payload.userMessageId };
                              }
                              if (m.id === prevAssistantId && payload.assistantMessageId) {
                                return { ...m, id: payload.assistantMessageId };
                              }
                              return m;
                            }),
                          }
                        : c,
                    ),
                  }));
                },
                onDelta: (delta) => {
                  set((prev) => ({
                    conversations: prev.conversations.map((c) =>
                      c.id === targetConvId
                        ? {
                            ...c,
                            messages: c.messages.map((m) =>
                              m.id === currentAssistantMsgId
                                ? { ...m, content: `${m.content}${delta}` }
                                : m,
                            ),
                          }
                        : c,
                    ),
                  }));
                },
                onRagStatus: (payload) => {
                  set((prev) => ({
                    conversations: prev.conversations.map((c) =>
                      c.id === targetConvId
                        ? {
                            ...c,
                            messages: c.messages.map((m) =>
                              m.id === currentAssistantMsgId
                                ? { ...m, ragStatusText: payload.message ?? payload.status }
                                : m,
                            ),
                          }
                        : c,
                    ),
                  }));
                },
                onCitationsReady: (payload) => {
                  set((prev) => ({
                    conversations: prev.conversations.map((c) =>
                      c.id === targetConvId
                        ? {
                            ...c,
                            messages: c.messages.map((m) =>
                              m.id === currentAssistantMsgId
                                ? { ...m, citations: payload.citations }
                                : m,
                            ),
                          }
                        : c,
                    ),
                  }));
                },
                onUsageUpdated: (usage) => {
                  set((prev) => ({
                    conversations: prev.conversations.map((c) =>
                      c.id === targetConvId
                        ? {
                            ...c,
                            messages: c.messages.map((m) =>
                              m.id === currentAssistantMsgId
                                ? {
                                    ...m,
                                    inputTokens: usage.inputTokens,
                                    outputTokens: usage.outputTokens,
                                  }
                                : m,
                            ),
                          }
                        : c,
                    ),
                  }));
                },
                onCompleted: (payload) => {
                  activeRealRequestId = null;
                  activeRealAbortController = null;
                  set((prev) => ({
                    streamingConversationId:
                      prev.streamingConversationId === targetConvId
                        ? null
                        : prev.streamingConversationId,
                    streamingMessageId:
                      prev.streamingMessageId === currentAssistantMsgId
                        ? null
                        : prev.streamingMessageId,
                    conversations: prev.conversations.map((c) =>
                      c.id === targetConvId
                        ? {
                            ...c,
                            updatedAt: new Date().toISOString(),
                            messages: c.messages.map((m) =>
                              m.id === currentAssistantMsgId
                                ? {
                                    ...m,
                                    id: payload.messageId || m.id,
                                    isStreaming: false,
                                    isStopped: false,
                                    isError: false,
                                    inputTokens: payload.usage?.inputTokens ?? m.inputTokens,
                                    outputTokens: payload.usage?.outputTokens ?? m.outputTokens,
                                  }
                                : m,
                            ),
                          }
                        : c,
                    ),
                  }));
                },
                onCancelled: () => {
                  activeRealRequestId = null;
                  activeRealAbortController = null;
                  set((prev) => ({
                    streamingConversationId: null,
                    streamingMessageId: null,
                    conversations: prev.conversations.map((c) =>
                      c.id === targetConvId
                        ? {
                            ...c,
                            messages: c.messages.map((m) =>
                              m.id === currentAssistantMsgId
                                ? {
                                    ...m,
                                    isStreaming: false,
                                    isStopped: true,
                                    content:
                                      m.content ||
                                      '*(Đã dừng phản hồi theo yêu cầu của người dùng)*',
                                  }
                                : m,
                            ),
                          }
                        : c,
                    ),
                  }));
                },
                onFailed: (payload) => {
                  activeRealRequestId = null;
                  activeRealAbortController = null;
                  set((prev) => ({
                    streamingConversationId: null,
                    streamingMessageId: null,
                    conversations: prev.conversations.map((c) =>
                      c.id === targetConvId
                        ? {
                            ...c,
                            messages: c.messages.map((m) =>
                              m.id === currentAssistantMsgId
                                ? {
                                    ...m,
                                    isStreaming: false,
                                    isError: true,
                                    errorMessage: payload.message,
                                    content: m.content || payload.message,
                                  }
                                : m,
                            ),
                          }
                        : c,
                    ),
                  }));
                },
              },
              abortController.signal,
            )
            .catch((err: unknown) => {
              if (abortController.signal.aborted) return;
              activeRealRequestId = null;
              activeRealAbortController = null;
              const message =
                err instanceof Error
                  ? err.message
                  : 'Không thể kết nối tới dịch vụ AI. Vui lòng thử lại.';
              set((prev) => ({
                streamingConversationId: null,
                streamingMessageId: null,
                conversations: prev.conversations.map((c) =>
                  c.id === targetConvId
                    ? {
                        ...c,
                        messages: c.messages.map((m) =>
                          m.id === currentAssistantMsgId
                            ? {
                                ...m,
                                isStreaming: false,
                                isError: true,
                                errorMessage: message,
                                content: m.content || message,
                              }
                            : m,
                        ),
                      }
                    : c,
                ),
              }));
            });

          return targetConvId;
        }

        // ===== MOCK MODE (Development Simulation) =====
        let targetConvId = conversationId;
        const now = new Date().toISOString();

        if (!targetConvId || !state.conversations.some((c) => c.id === targetConvId)) {
          const created = state.createConversation({
            userId,
            agentId: state.selectedAgentId,
            modelCode: state.selectedModelCode,
            initialTitle: generatedTitle,
          });
          targetConvId = created.id;
        }

        const userMsgId = `msg-u-${Date.now()}`;
        const assistantMsgId = `msg-a-${Date.now() + 1}`;

        const userMsg: ChatMessage = {
          id: userMsgId,
          conversationId: targetConvId,
          role: 'user',
          content: content.trim(),
          attachments: attachments.length > 0 ? attachments : undefined,
          createdAt: now,
        };

        const shouldError = simulateError || useUIStore.getState().simulateNetworkError;

        const assistantPlaceholder: ChatMessage = {
          id: assistantMsgId,
          conversationId: targetConvId,
          role: 'assistant',
          content: '',
          agentId: state.selectedAgentId,
          modelCode: state.selectedModelCode,
          createdAt: new Date(Date.now() + 50).toISOString(),
          isStreaming: !shouldError,
          isError: shouldError,
          errorMessage: shouldError
            ? 'Không thể hoàn tất phản hồi do dịch vụ AI mô phỏng gặp gián đoạn kết nối. Vui lòng bấm Thử lại.'
            : undefined,
        };

        set((prev) => ({
          streamingConversationId: shouldError ? null : targetConvId!,
          streamingMessageId: shouldError ? null : assistantMsgId,
          conversations: prev.conversations.map((c) => {
            if (c.id !== targetConvId) return c;
            const shouldRename =
              c.messages.length === 0 && c.title === 'Cuộc trò chuyện mới';
            return {
              ...c,
              title: shouldRename ? generatedTitle : c.title,
              agentId: state.selectedAgentId,
              modelCode: state.selectedModelCode,
              knowledgeBaseIds: [...state.selectedKnowledgeBaseIds],
              updatedAt: now,
              messages: [...c.messages, userMsg, assistantPlaceholder],
            };
          }),
        }));

        if (shouldError) {
          return targetConvId;
        }

        const mockGenerated = generateMockAssistantResponse({
          prompt: content,
          agentId: state.selectedAgentId,
          modelCode: state.selectedModelCode,
          attachmentNames: attachments.map((a) => a.name),
        });

        const tokens = mockGenerated.content.split(/(\s+)/);
        let cursor = 0;

        activeStreamInterval = window.setInterval(() => {
          const step = 4;
          cursor += step;
          const partialText = tokens.slice(0, cursor).join('');
          const done = cursor >= tokens.length;

          if (done) {
            clearActiveStreamTimer();
          }

          set((prev) => ({
            streamingConversationId: done ? null : prev.streamingConversationId,
            streamingMessageId: done ? null : prev.streamingMessageId,
            conversations: prev.conversations.map((c) =>
              c.id === targetConvId
                ? {
                    ...c,
                    updatedAt: new Date().toISOString(),
                    messages: c.messages.map((m) =>
                      m.id === assistantMsgId
                        ? {
                            ...m,
                            content: done ? mockGenerated.content : partialText,
                            isStreaming: !done,
                            citations: done ? mockGenerated.citations : undefined,
                            toolCallName: mockGenerated.toolCallName,
                            inputTokens: done ? Math.max(80, content.length * 2) : undefined,
                            outputTokens: done
                              ? Math.max(120, Math.round(mockGenerated.content.length / 3))
                              : undefined,
                          }
                        : m,
                    ),
                  }
                : c,
            ),
          }));
        }, 35);

        return targetConvId;
      },

      regenerateAssistantMessage: (conversationId, assistantMessageId) => {
        const state = get();
        const conv = state.conversations.find((c) => c.id === conversationId);
        if (!conv) return;

        const targetIdx = conv.messages.findIndex((m) => m.id === assistantMessageId);
        if (targetIdx === -1) return;

        let previousUserPrompt = 'Hãy tổng hợp lại câu trả lời chi tiết hơn.';
        for (let i = targetIdx - 1; i >= 0; i -= 1) {
          if (conv.messages[i].role === 'user') {
            previousUserPrompt = conv.messages[i].content;
            break;
          }
        }

        if (!APP_CONFIG.useMockApi) {
          clearActiveStreamTimer();
          abortActiveRealStream(false);

          const clientRequestId = generateUuid();
          let currentAssistantMsgId = assistantMessageId;
          const abortController = new AbortController();
          activeRealAbortController = abortController;
          activeRealRequestId = null;

          set((prev) => ({
            streamingConversationId: conversationId,
            streamingMessageId: currentAssistantMsgId,
            conversations: prev.conversations.map((c) =>
              c.id === conversationId
                ? {
                    ...c,
                    messages: c.messages.map((m) =>
                      m.id === assistantMessageId
                        ? {
                            ...m,
                            content: '',
                            isStreaming: true,
                            isStopped: false,
                            isError: false,
                            errorMessage: undefined,
                            feedback: null,
                            modelCode: state.selectedModelCode,
                          }
                        : m,
                    ),
                  }
                : c,
            ),
          }));

          void chatStreamService
            .streamChat(
              {
                conversationId,
                agentId: conv.agentId || state.selectedAgentId || null,
                modelCode: state.selectedModelCode || conv.modelCode || 'auto',
                message: previousUserPrompt,
                clientRequestId,
                isRegenerate: true,
              },
              {
                onRequestStarted: (payload) => {
                  activeRealRequestId = payload.requestId;
                  if (payload.budgetWarning) {
                    toast.warning('Cảnh báo ngân sách AI', payload.budgetWarning);
                  }
                },
                onMessageCreated: (payload) => {
                  if (payload.assistantMessageId) {
                    const prevId = currentAssistantMsgId;
                    currentAssistantMsgId = payload.assistantMessageId;
                    set((prev) => ({
                      streamingMessageId:
                        prev.streamingMessageId === prevId
                          ? currentAssistantMsgId
                          : prev.streamingMessageId,
                      conversations: prev.conversations.map((c) =>
                        c.id === conversationId
                          ? {
                              ...c,
                              messages: c.messages.map((m) =>
                                m.id === prevId ? { ...m, id: currentAssistantMsgId } : m,
                              ),
                            }
                          : c,
                      ),
                    }));
                  }
                },
                onDelta: (delta) => {
                  set((prev) => ({
                    conversations: prev.conversations.map((c) =>
                      c.id === conversationId
                        ? {
                            ...c,
                            messages: c.messages.map((m) =>
                              m.id === currentAssistantMsgId
                                ? { ...m, content: `${m.content}${delta}` }
                                : m,
                            ),
                          }
                        : c,
                    ),
                  }));
                },
                onUsageUpdated: (usage) => {
                  set((prev) => ({
                    conversations: prev.conversations.map((c) =>
                      c.id === conversationId
                        ? {
                            ...c,
                            messages: c.messages.map((m) =>
                              m.id === currentAssistantMsgId
                                ? {
                                    ...m,
                                    inputTokens: usage.inputTokens,
                                    outputTokens: usage.outputTokens,
                                  }
                                : m,
                            ),
                          }
                        : c,
                    ),
                  }));
                },
                onCompleted: (payload) => {
                  activeRealRequestId = null;
                  activeRealAbortController = null;
                  set((prev) => ({
                    streamingConversationId: null,
                    streamingMessageId: null,
                    conversations: prev.conversations.map((c) =>
                      c.id === conversationId
                        ? {
                            ...c,
                            updatedAt: new Date().toISOString(),
                            messages: c.messages.map((m) =>
                              m.id === currentAssistantMsgId
                                ? {
                                    ...m,
                                    id: payload.messageId || m.id,
                                    isStreaming: false,
                                    isError: false,
                                    inputTokens: payload.usage?.inputTokens ?? m.inputTokens,
                                    outputTokens: payload.usage?.outputTokens ?? m.outputTokens,
                                  }
                                : m,
                            ),
                          }
                        : c,
                    ),
                  }));
                },
                onCancelled: () => {
                  activeRealRequestId = null;
                  activeRealAbortController = null;
                  set((prev) => ({
                    streamingConversationId: null,
                    streamingMessageId: null,
                    conversations: prev.conversations.map((c) =>
                      c.id === conversationId
                        ? {
                            ...c,
                            messages: c.messages.map((m) =>
                              m.id === currentAssistantMsgId
                                ? {
                                    ...m,
                                    isStreaming: false,
                                    isStopped: true,
                                    content:
                                      m.content ||
                                      '*(Đã dừng phản hồi theo yêu cầu của người dùng)*',
                                  }
                                : m,
                            ),
                          }
                        : c,
                    ),
                  }));
                },
                onFailed: (payload) => {
                  activeRealRequestId = null;
                  activeRealAbortController = null;
                  set((prev) => ({
                    streamingConversationId: null,
                    streamingMessageId: null,
                    conversations: prev.conversations.map((c) =>
                      c.id === conversationId
                        ? {
                            ...c,
                            messages: c.messages.map((m) =>
                              m.id === currentAssistantMsgId
                                ? {
                                    ...m,
                                    isStreaming: false,
                                    isError: true,
                                    errorMessage: payload.message,
                                    content: m.content || payload.message,
                                  }
                                : m,
                            ),
                          }
                        : c,
                    ),
                  }));
                },
              },
              abortController.signal,
            )
            .catch((err: unknown) => {
              if (abortController.signal.aborted) return;
              activeRealRequestId = null;
              activeRealAbortController = null;
              const message =
                err instanceof Error ? err.message : 'Không thể tạo lại phản hồi AI.';
              set((prev) => ({
                streamingConversationId: null,
                streamingMessageId: null,
                conversations: prev.conversations.map((c) =>
                  c.id === conversationId
                    ? {
                        ...c,
                        messages: c.messages.map((m) =>
                          m.id === currentAssistantMsgId
                            ? {
                                ...m,
                                isStreaming: false,
                                isError: true,
                                errorMessage: message,
                                content: m.content || message,
                              }
                            : m,
                        ),
                      }
                    : c,
                ),
              }));
            });
          return;
        }

        clearActiveStreamTimer();
        const mockGenerated = generateMockAssistantResponse({
          prompt: previousUserPrompt,
          agentId: conv.agentId,
          modelCode: state.selectedModelCode,
        });

        set((prev) => ({
          streamingConversationId: conversationId,
          streamingMessageId: assistantMessageId,
          conversations: prev.conversations.map((c) =>
            c.id === conversationId
              ? {
                  ...c,
                  messages: c.messages.map((m) =>
                    m.id === assistantMessageId
                      ? {
                          ...m,
                          content: '',
                          isStreaming: true,
                          isStopped: false,
                          isError: false,
                          errorMessage: undefined,
                          feedback: null,
                          modelCode: state.selectedModelCode,
                        }
                      : m,
                  ),
                }
              : c,
          ),
        }));

        const tokens = mockGenerated.content.split(/(\s+)/);
        let cursor = 0;

        activeStreamInterval = window.setInterval(() => {
          cursor += 5;
          const partialText = tokens.slice(0, cursor).join('');
          const done = cursor >= tokens.length;

          if (done) clearActiveStreamTimer();

          set((prev) => ({
            streamingConversationId: done ? null : prev.streamingConversationId,
            streamingMessageId: done ? null : prev.streamingMessageId,
            conversations: prev.conversations.map((c) =>
              c.id === conversationId
                ? {
                    ...c,
                    messages: c.messages.map((m) =>
                      m.id === assistantMessageId
                        ? {
                            ...m,
                            content: done ? mockGenerated.content : partialText,
                            isStreaming: !done,
                            citations: done ? mockGenerated.citations : undefined,
                            toolCallName: mockGenerated.toolCallName,
                          }
                        : m,
                    ),
                  }
                : c,
            ),
          }));
        }, 35);
      },
    }),
    {
      name: APP_CONFIG.useMockApi
        ? 'vai-conversations-mock-storage'
        : 'vai-conversations-real-memory',
      storage: createJSONStorage(() =>
        APP_CONFIG.useMockApi ? window.localStorage : memoryOnlyStorage,
      ),
      partialize: (state) =>
        APP_CONFIG.useMockApi
          ? {
              conversations: state.conversations.map((c) => ({
                ...c,
                messages: c.messages.map((m) =>
                  m.isStreaming ? { ...m, isStreaming: false, isStopped: true } : m,
                ),
              })),
              selectedModelCode: state.selectedModelCode,
              selectedAgentId: state.selectedAgentId,
              selectedKnowledgeBaseIds: state.selectedKnowledgeBaseIds,
            }
          : {},
    },
  ),
);
