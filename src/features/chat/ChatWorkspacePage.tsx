import React, { useEffect, useMemo, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChatHome } from './components/ChatHome';
import { ChatMessageItem } from './components/ChatMessageItem';
import { ChatComposer } from './components/ChatComposer';
import { aiManagementService } from '@/services/aiManagementService';
import { knowledgeService } from '@/services/knowledgeService';
import { APP_CONFIG } from '@/lib/config';
import { sameGuid } from '@/utils/uuid';
import { useAuthStore } from '@/stores/authStore';
import { useChatStore } from '@/stores/chatStore';
import { toast } from '@/stores/toastStore';
import type { ChatAttachment } from '@/types';

/**
 * Unified Chat Workspace (Master Prompt 38 — Section 3 & 20):
 * - Single Chat UI, single ConversationId, single Message History.
 * - ZERO manual "Phân tích dữ liệu SQL" toggle and ZERO technical API endpoint banners.
 * - Backend RealChatOrchestrator automatically routes General Chat, RAG, Direct SQL,
 *   Semantic Query, Forecast, Production Planning & Cross-Database turns seamlessly.
 */
export const ChatWorkspacePage: React.FC = () => {
  const navigate = useNavigate();
  const { conversationId } = useParams<{ conversationId: string }>();
  const bottomAnchorRef = useRef<HTMLDivElement>(null);

  const user = useAuthStore((s) => s.user);
  const conversations = useChatStore((s) => s.conversations);
  const selectedAgentId = useChatStore((s) => s.selectedAgentId);
  const selectedModelCode = useChatStore((s) => s.selectedModelCode);
  const selectedKnowledgeBaseIds = useChatStore((s) => s.selectedKnowledgeBaseIds);
  const streamingConversationId = useChatStore((s) => s.streamingConversationId);

  const setSelectedAgentId = useChatStore((s) => s.setSelectedAgentId);
  const setSelectedModelCode = useChatStore((s) => s.setSelectedModelCode);
  const setSelectedKnowledgeBaseIds = useChatStore((s) => s.setSelectedKnowledgeBaseIds);
  const sendMessageAndStream = useChatStore((s) => s.sendMessageAndStream);
  const loadRealConversationDetail = useChatStore((s) => s.loadRealConversationDetail);
  const stopStreaming = useChatStore((s) => s.stopStreaming);
  const setMessageFeedback = useChatStore((s) => s.setMessageFeedback);
  const regenerateAssistantMessage = useChatStore((s) => s.regenerateAssistantMessage);

  const { data: agentsRes } = useQuery({
    queryKey: ['chat-agents'],
    queryFn: () => aiManagementService.getAgents({ status: 'active', pageSize: 20 }),
  });

  const { data: modelOptions = [] } = useQuery({
    queryKey: ['model-selector-options'],
    queryFn: () => aiManagementService.getModelSelectorOptions(),
  });

  const { data: kbRes } = useQuery({
    queryKey: ['chat-kbs', selectedAgentId],
    queryFn: async () => {
      if (!APP_CONFIG.useMockApi) {
        const authorized = await knowledgeService.getAuthorizedKnowledgeBases(selectedAgentId || undefined);
        return {
          items: authorized.map((k) => ({
            id: k.id,
            code: k.code,
            name: k.name,
            department: k.department ?? '',
            description: '',
            owner: '',
            accessScope: 'company' as const,
            allowedRoles: [],
            documentCount: 0,
            chunkCount: 0,
            status: 'active' as const,
            lastIndexedAt: '',
            createdAt: '',
            updatedAt: '',
            dataClassification: (k.classification as 'PUBLIC' | 'INTERNAL' | 'CONFIDENTIAL' | 'RESTRICTED') ?? 'INTERNAL',
            cloudProcessingAllowed: k.cloudProcessingAllowed,
            isDefaultForAgent: k.isDefaultForAgent,
          })),
        };
      }
      return knowledgeService.getKnowledgeBases({ status: 'active', pageSize: 20 });
    },
  });

  const accessibleAgents = useMemo(() => {
    const all = agentsRes?.items ?? [];
    if (!user) return all;
    return all.filter(
      (ag) =>
        user.roleCode === 'SYSTEM_ADMIN' ||
        ag.allowedRoles.includes(user.roleCode) ||
        user.allowedAgentIds.includes(ag.id),
    );
  }, [agentsRes, user]);

  const activeConversation = useMemo(
    () => conversations.find((c) => sameGuid(c.id, conversationId)) ?? null,
    [conversations, conversationId],
  );

  const activeAgent = useMemo(() => {
    const targetId = activeConversation?.agentId || selectedAgentId;
    return accessibleAgents.find((a) => a.id === targetId) ?? accessibleAgents[0];
  }, [accessibleAgents, activeConversation, selectedAgentId]);

  useEffect(() => {
    if (!APP_CONFIG.useMockApi && conversationId) {
      void loadRealConversationDetail(conversationId);
    }
  }, [conversationId, loadRealConversationDetail]);

  useEffect(() => {
    if (!selectedAgentId && accessibleAgents.length > 0) {
      setSelectedAgentId(accessibleAgents[0].id);
    }
  }, [accessibleAgents, selectedAgentId, setSelectedAgentId]);

  // Auto-sync selectedKnowledgeBaseIds with current Agent's authorized & default KBs (zero cross-agent KB leakage!)
  useEffect(() => {
    if (APP_CONFIG.useMockApi || !kbRes) return;
    const allowedIds = new Set(kbRes.items.map((k) => k.id));
    const currentValid = selectedKnowledgeBaseIds.filter((id) => allowedIds.has(id));
    if (currentValid.length !== selectedKnowledgeBaseIds.length) {
      setSelectedKnowledgeBaseIds(currentValid);
      return;
    }
    if (currentValid.length === 0 && kbRes.items.length > 0) {
      const defaults = kbRes.items
        .filter((k) => ('isDefaultForAgent' in k ? Boolean(k.isDefaultForAgent) : false))
        .map((k) => k.id);
      const nextIds = defaults.length > 0 ? defaults : kbRes.items.map((k) => k.id);
      setSelectedKnowledgeBaseIds(nextIds);
    }
  }, [kbRes, selectedAgentId, selectedKnowledgeBaseIds, setSelectedKnowledgeBaseIds]);

  useEffect(() => {
    bottomAnchorRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConversation?.messages.length, streamingConversationId]);

  const handleSendMessage = async (content: string, attachments: ChatAttachment[]) => {
    try {
      const targetId = await sendMessageAndStream({
        conversationId: activeConversation?.id,
        userId: user?.id || 'usr-admin-01',
        content,
        attachments,
      });
      if (!conversationId || !sameGuid(conversationId, targetId)) {
        navigate(`/chat/${targetId}`);
      }
    } catch (err) {
      toast.error(
        'Không thể gửi tin nhắn',
        err instanceof Error ? err.message : 'Vui lòng thử lại.',
      );
    }
  };

  const handleSelectSuggestedPrompt = async (prompt: string, agentCode?: string) => {
    if (agentCode) {
      const matched = accessibleAgents.find((a) => a.code === agentCode);
      if (matched) {
        setSelectedAgentId(matched.id);
      }
    }
    try {
      const targetId = await sendMessageAndStream({
        conversationId: activeConversation?.id,
        userId: user?.id || 'usr-admin-01',
        content: prompt,
        attachments: [],
      });
      if (!conversationId || !sameGuid(conversationId, targetId)) {
        navigate(`/chat/${targetId}`);
      }
    } catch (err) {
      toast.error(
        'Không thể gửi câu hỏi gợi ý',
        err instanceof Error ? err.message : 'Vui lòng thử lại.',
      );
    }
  };

  return (
    <div className="flex h-full flex-col">
      {activeConversation && activeConversation.messages.length > 0 ? (
        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
          <div className="mx-auto max-w-3xl space-y-6">
            {activeConversation.messages.map((msg) => {
              const msgAgent = accessibleAgents.find((a) => a.id === msg.agentId) || activeAgent;
              return (
                <ChatMessageItem
                  key={msg.id}
                  message={msg}
                  userFullName={user?.fullName || 'Người dùng'}
                  agent={msgAgent}
                  onFeedback={(msgId, fb) =>
                    setMessageFeedback(activeConversation.id, msgId, fb)
                  }
                  onRegenerate={(msgId) =>
                    regenerateAssistantMessage(activeConversation.id, msgId)
                  }
                />
              );
            })}
            <div ref={bottomAnchorRef} />
          </div>
        </div>
      ) : (
        <div className="flex flex-1 overflow-y-auto">
          <ChatHome activeAgent={activeAgent} onSelectPrompt={handleSelectSuggestedPrompt} />
        </div>
      )}

      <ChatComposer
        agents={accessibleAgents}
        models={modelOptions}
        knowledgeBases={kbRes?.items ?? []}
        selectedAgentId={selectedAgentId}
        selectedModelCode={selectedModelCode}
        selectedKnowledgeBaseIds={selectedKnowledgeBaseIds}
        isStreaming={Boolean(streamingConversationId)}
        onSelectAgent={(id) => {
          setSelectedAgentId(id);
          const ag = accessibleAgents.find((a) => a.id === id);
          if (ag) {
            setSelectedModelCode(ag.defaultModel);
            setSelectedKnowledgeBaseIds(ag.knowledgeBases);
          }
        }}
        onSelectModel={setSelectedModelCode}
        onChangeKnowledgeBases={setSelectedKnowledgeBaseIds}
        onSend={handleSendMessage}
        onStop={stopStreaming}
      />
    </div>
  );
};
