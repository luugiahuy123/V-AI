import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, BookOpen, MessageSquarePlus, Shield, Wrench } from 'lucide-react';
import { Badge, Button, Card, Skeleton } from '@/components/ui';
import { DynamicIcon, ErrorState, StatusBadge } from '@/components/common';
import { aiManagementService } from '@/services/aiManagementService';
import { knowledgeService } from '@/services/knowledgeService';
import { useAuthStore } from '@/stores/authStore';
import { useChatStore } from '@/stores/chatStore';
import { formatDateTime } from '@/utils/format';

export const AssistantDetailPage: React.FC = () => {
  const navigate = useNavigate();
  const { agentId } = useParams<{ agentId: string }>();
  const user = useAuthStore((s) => s.user);

  const setSelectedAgentId = useChatStore((s) => s.setSelectedAgentId);
  const setSelectedModelCode = useChatStore((s) => s.setSelectedModelCode);
  const setSelectedKnowledgeBaseIds = useChatStore((s) => s.setSelectedKnowledgeBaseIds);
  const sendMessageAndStream = useChatStore((s) => s.sendMessageAndStream);

  const { data: agent, isLoading, isError, refetch } = useQuery({
    queryKey: ['assistant-detail', agentId],
    queryFn: () => aiManagementService.getAgentById(agentId || ''),
    enabled: Boolean(agentId),
  });

  const { data: kbList } = useQuery({
    queryKey: ['all-kbs-lookup'],
    queryFn: () => knowledgeService.getKnowledgeBases({ pageSize: 20 }),
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 p-6">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-44 w-full" />
      </div>
    );
  }

  if (isError || !agent) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <ErrorState onRetry={() => refetch()} />
      </div>
    );
  }

  const mappedKbs = (kbList?.items ?? []).filter((kb) => agent.knowledgeBases.includes(kb.id));

  const startWithPrompt = (promptText?: string) => {
    setSelectedAgentId(agent.id);
    setSelectedModelCode(agent.defaultModel);
    setSelectedKnowledgeBaseIds(agent.knowledgeBases);

    if (promptText) {
      const convId = sendMessageAndStream({
        userId: user?.id || 'usr-admin-01',
        content: promptText,
      });
      navigate(`/chat/${convId}`);
    } else {
      navigate('/chat');
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
      <div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/assistants')}
          leftIcon={<ArrowLeft className="h-4 w-4" />}
        >
          Danh mục Trợ lý AI
        </Button>
      </div>

      <Card padding="lg" className="space-y-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="flex items-start gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary">
              <DynamicIcon name={agent.icon} className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-content-primary">{agent.name}</h1>
                <StatusBadge status={agent.status} />
              </div>
              <p className="mt-0.5 text-xs text-content-secondary">
                Mã định danh: <code className="font-mono font-semibold">{agent.code}</code> • Phòng
                ban: {agent.department}
              </p>
            </div>
          </div>

          <Button
            variant="primary"
            onClick={() => startWithPrompt()}
            leftIcon={<MessageSquarePlus className="h-4 w-4" />}
          >
            Mở cuộc trò chuyện
          </Button>
        </div>

        <p className="text-sm leading-relaxed text-content-primary">{agent.description}</p>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-border bg-background/60 p-4">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-content-primary">
              <BookOpen className="h-4 w-4 text-primary" />
              <span>Kho tri thức kết nối ({mappedKbs.length})</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {mappedKbs.map((kb) => (
                <Badge key={kb.id} variant="primary">
                  {kb.name}
                </Badge>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-border bg-background/60 p-4">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-content-primary">
              <Wrench className="h-4 w-4 text-primary" />
              <span>API Tools được phép sử dụng ({agent.allowedTools.length})</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {agent.allowedTools.length === 0 ? (
                <span className="text-xs text-content-secondary">Chỉ sử dụng RAG tri thức</span>
              ) : (
                agent.allowedTools.map((toolCode) => (
                  <Badge key={toolCode} variant="outline" className="font-mono">
                    {toolCode}
                  </Badge>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-background/60 p-4">
          <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-content-primary">
            <Shield className="h-4 w-4 text-primary" />
            <span>Chỉ dẫn hệ thống (System Prompt)</span>
          </div>
          <p className="font-mono text-xs leading-relaxed text-content-secondary">
            {agent.systemPrompt}
          </p>
        </div>

        {agent.suggestedPrompts.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-content-secondary">
              Câu hỏi mẫu gợi ý
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {agent.suggestedPrompts.map((prompt, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => startWithPrompt(prompt)}
                  className="rounded-md border border-border bg-surface p-3 text-left text-xs font-medium text-content-primary transition-colors hover:border-primary hover:bg-primary-light/30"
                >
                  “{prompt}”
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-content-secondary">
          <span>Model mặc định: {agent.defaultModel}</span>
          <span>Cập nhật gần nhất: {formatDateTime(agent.updatedAt)}</span>
        </div>
      </Card>
    </div>
  );
};
