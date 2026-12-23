import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Eye, MessageSquarePlus, ShieldCheck } from 'lucide-react';
import { Badge, Button, Card, Select, Skeleton } from '@/components/ui';
import {
  DynamicIcon,
  EmptyState,
  ErrorState,
  FilterBar,
  PageHeader,
  SearchInput,
  StatusBadge,
} from '@/components/common';
import { aiManagementService } from '@/services/aiManagementService';
import { agentEnterpriseService } from '@/services/agentEnterpriseService';
import { APP_CONFIG } from '@/lib/config';
import { useAuthStore } from '@/stores/authStore';
import { useChatStore } from '@/stores/chatStore';
import { toast } from '@/stores/toastStore';
import type { AIAgent } from '@/types';

export const AssistantsDirectoryPage: React.FC = () => {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const setSelectedAgentId = useChatStore((s) => s.setSelectedAgentId);
  const setSelectedModelCode = useChatStore((s) => s.setSelectedModelCode);
  const setSelectedKnowledgeBaseIds = useChatStore((s) => s.setSelectedKnowledgeBaseIds);
  const createConversation = useChatStore((s) => s.createConversation);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['assistants-directory', search, statusFilter],
    queryFn: async () => {
      if (!APP_CONFIG.useMockApi) {
        const available = await agentEnterpriseService.getAvailableAgents();
        const mapped: AIAgent[] = available
          .filter((a) => {
            if (search.trim()) {
              const s = search.trim().toLowerCase();
              if (
                !a.name.toLowerCase().includes(s) &&
                !a.code.toLowerCase().includes(s) &&
                !a.department.toLowerCase().includes(s)
              ) {
                return false;
              }
            }
            if (statusFilter !== 'all' && statusFilter !== 'active') return false;
            return true;
          })
          .map((a) => ({
            id: a.id,
            code: a.code,
            name: a.name,
            description: a.shortDescription || a.description,
            department: a.department,
            icon: a.icon,
            avatar: a.avatarUrl || '',
            systemPrompt: '', // Never expose System Prompt to end-user workspace
            defaultModel: a.defaultModel,
            knowledgeBases: a.authorizedKnowledgeBases.map((k) => k.id),
            allowedTools: [],
            allowedRoles: [user?.roleCode || 'EMPLOYEE'],
            status: 'active',
            suggestedPrompts: a.suggestedPrompts,
            createdAt: '',
            updatedAt: '',
          }));
        return { items: mapped, total: mapped.length, page: 1, pageSize: mapped.length };
      }
      return aiManagementService.getAgents({
        search,
        status: statusFilter,
        pageSize: 24,
      });
    },
  });

  const handleOpenChatWithAgent = (agent: AIAgent) => {
    const canUse =
      user?.roleCode === 'SYSTEM_ADMIN' ||
      agent.allowedRoles.includes(user?.roleCode || '') ||
      user?.allowedAgentIds.includes(agent.id);

    if (!canUse) {
      toast.warning(
        'Giới hạn quyền sử dụng Agent',
        `Trợ lý "${agent.name}" chỉ dành cho vai trò được phân quyền.`,
      );
      return;
    }

    setSelectedAgentId(agent.id);
    setSelectedModelCode(agent.defaultModel || 'auto');
    setSelectedKnowledgeBaseIds(agent.knowledgeBases);
    if (!APP_CONFIG.useMockApi) {
      navigate('/chat');
      return;
    }
    const conv = createConversation({
      userId: user?.id,
      agentId: agent.id,
      modelCode: agent.defaultModel,
      initialTitle: `Trao đổi cùng ${agent.name}`,
    });
    navigate(`/chat/${conv.id}`);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <PageHeader
        title="Danh mục Trợ lý AI chuyên biệt"
        subtitle="Chọn trợ lý AI theo từng lĩnh vực nghiệp vụ của Vinh Gia để bắt đầu phiên làm việc."
        badgeText={`${data?.total ?? 0} Agents`}
      />

      <FilterBar
        onReset={() => {
          setSearch('');
          setStatusFilter('all');
        }}
      >
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Tìm theo tên trợ lý, mã hoặc phòng ban..."
          className="w-full sm:w-80"
        />
        <div className="w-full sm:w-48">
          <Select
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'all', label: 'Tất cả trạng thái' },
              { value: 'active', label: 'Đang hoạt động' },
              { value: 'inactive', label: 'Tạm ngưng' },
              { value: 'draft', label: 'Bản nháp' },
            ]}
          />
        </div>
      </FilterBar>

      {isError ? (
        <ErrorState
          message={error instanceof Error ? error.message : undefined}
          onRetry={() => refetch()}
        />
      ) : isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Card key={idx} className="space-y-3">
              <Skeleton className="h-10 w-10 rounded-lg" />
              <Skeleton className="h-5 w-44" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-8 w-full" />
            </Card>
          ))}
        </div>
      ) : !data || data.items.length === 0 ? (
        <Card>
          <EmptyState
            title="Không tìm thấy Trợ lý AI"
            description="Không có trợ lý nào khớp với bộ lọc hiện tại."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.items.map((agent) => {
            const isAllowed =
              user?.roleCode === 'SYSTEM_ADMIN' ||
              agent.allowedRoles.includes(user?.roleCode || '') ||
              user?.allowedAgentIds.includes(agent.id);

            return (
              <Card key={agent.id} className="flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary">
                        <DynamicIcon name={agent.icon} className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-content-primary">{agent.name}</h3>
                        <span className="text-xs text-content-secondary">{agent.department}</span>
                      </div>
                    </div>
                    <StatusBadge status={agent.status} />
                  </div>

                  <p className="line-clamp-3 text-xs leading-relaxed text-content-secondary">
                    {agent.description}
                  </p>

                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="outline">Model: {agent.defaultModel}</Badge>
                    <Badge variant="outline">{agent.knowledgeBases.length} Kho tri thức</Badge>
                    <Badge variant="outline">{agent.allowedTools.length} Tools</Badge>
                    {!isAllowed && (
                      <Badge variant="warning">
                        <ShieldCheck className="h-3 w-3" /> Giới hạn vai trò
                      </Badge>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(`/assistants/${agent.id}`)}
                    leftIcon={<Eye className="h-3.5 w-3.5" />}
                  >
                    Chi tiết
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={agent.status !== 'active' || !isAllowed}
                    onClick={() => handleOpenChatWithAgent(agent)}
                    leftIcon={<MessageSquarePlus className="h-3.5 w-3.5" />}
                  >
                    Trò chuyện ngay
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
