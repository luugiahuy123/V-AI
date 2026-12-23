import { useNavigate } from 'react-router-dom';
import { APP_CONFIG } from '@/lib/config';
import { isValidGuid } from '@/utils/uuid';
import { useChatStore } from '@/stores/chatStore';
import { useAuthStore } from '@/stores/authStore';
import type { AIAgent } from '@/types';

export function useConversationActions() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const createConversation = useChatStore((s) => s.createConversation);
  const setSelectedAgentId = useChatStore((s) => s.setSelectedAgentId);
  const setSelectedModelCode = useChatStore((s) => s.setSelectedModelCode);
  const setSelectedKnowledgeBaseIds = useChatStore((s) => s.setSelectedKnowledgeBaseIds);

  const openAgentWorkspace = (agent: AIAgent) => {
    setSelectedAgentId(agent.id);
    setSelectedModelCode(agent.defaultModel || 'auto');
    if (!APP_CONFIG.useMockApi) {
      setSelectedKnowledgeBaseIds(agent.knowledgeBases.filter(isValidGuid));
      navigate('/chat');
      return;
    }
    setSelectedKnowledgeBaseIds(agent.knowledgeBases);
    const created = createConversation({
      userId: user?.id || 'usr-admin-01',
      agentId: agent.id,
      modelCode: agent.defaultModel,
      initialTitle: `Làm việc cùng ${agent.name}`,
    });
    navigate(`/chat/${created.id}`);
  };

  return { openAgentWorkspace };
}
