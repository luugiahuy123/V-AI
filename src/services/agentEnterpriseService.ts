import { httpClient } from '@/lib/axios';
import { APP_CONFIG } from '@/lib/config';
import type { AuthorizedKnowledgeBaseItem } from '@/types';

export interface AgentConfigurationDto {
  agentId: string;
  code: string;
  name: string;
  shortDescription: string;
  description: string;
  category: string;
  department: string;
  departmentCode?: string | null;
  icon: string;
  avatarUrl?: string | null;
  status: string;
  isEnabled: boolean;
  isPublished: boolean;
  sortOrder: number;
  visibilityScope: string;
  defaultModelSelectorCode: string;
  defaultModelId?: string | null;
  modelSelectionMode: string;
  allowedModelCodes: string[];
  allowGeneralKnowledge: boolean;
  requireKnowledgeBase: boolean;
  enableRag: boolean;
  allowUserKnowledgeSelection: boolean;
  enableTools: boolean;
  maximumInputTokens?: number | null;
  maximumOutputTokens?: number | null;
  maximumHistoryMessages?: number | null;
  maximumRagContextTokens?: number | null;
  retrievalTopK?: number | null;
  monthlyBudgetVnd?: number | null;
  dailyRequestLimit?: number | null;
  promptTemplateId?: string | null;
  activePromptVersionId?: string | null;
  activePromptVersionTag?: string | null;
  systemPrompt: string;
  suggestedPrompts: string[];
  rowVersionBase64: string;
  createdAt: string;
  updatedAt: string;
}

export interface AgentKnowledgeBindingDto {
  knowledgeBaseId: string;
  code: string;
  name: string;
  department: string;
  dataClassification: string;
  cloudProcessingAllowed: boolean;
  status: string;
  priority: number;
  isDefault: boolean;
}

export interface AgentPermissionsDto {
  agentId: string;
  visibilityScope: string;
  allowedRoleIds: string[];
  allowedRoleCodes: string[];
  allowedUserIds: string[];
  allowedDepartments: { departmentCode: string; departmentName: string }[];
}

export interface AgentPromptVersionDto {
  id: string;
  promptTemplateId: string;
  versionTag: string;
  templateContent: string;
  changeSummary?: string | null;
  status: 'Draft' | 'Published' | 'Archived' | string;
  isActiveForAgent: boolean;
  publishedAt?: string | null;
  createdAt: string;
}

export interface AgentBudgetDto {
  agentId: string;
  agentCode: string;
  monthlyBudgetVnd?: number | null;
  dailyRequestLimit?: number | null;
  currentMonthUsedVnd: number;
  todayRequestCount: number;
  systemMonthlyLimitVnd: number;
  systemRemainingVnd: number;
}

export interface AgentUsageAnalyticsDto {
  agentId: string;
  agentCode: string;
  agentName: string;
  dateRange: string;
  totalRequests: number;
  completedRequests: number;
  failedRequests: number;
  cancelledRequests: number;
  uniqueUsers: number;
  conversations: number;
  inputTokens: number;
  outputTokens: number;
  queryEmbeddingTokens: number;
  estimatedCostVnd: number;
  averageLatencyMs: number;
  ragRetrievalCount: number;
  citationCount: number;
  noKnowledgeResultCount: number;
  feedbackPositive: number;
  feedbackNegative: number;
}

export interface AvailableAgentWorkspaceDto {
  id: string;
  code: string;
  name: string;
  shortDescription: string;
  description: string;
  category: string;
  department: string;
  icon: string;
  avatarUrl?: string | null;
  availabilityState: string;
  modelSelectionMode: string;
  defaultModel: string;
  allowedModels: string[];
  enableRag: boolean;
  requireKnowledgeBase: boolean;
  allowGeneralKnowledge: boolean;
  allowUserKnowledgeSelection: boolean;
  enableTools: boolean;
  suggestedPrompts: string[];
  authorizedKnowledgeBases: AuthorizedKnowledgeBaseItem[];
}

export interface ResolvedAgentRuntimePreview {
  agentId: string;
  agentCode: string;
  agentName: string;
  category: string;
  department: string;
  targetModel: {
    modelCode: string;
    externalModelId: string;
    providerCode: string;
  };
  prompt: {
    promptVersionId?: string | null;
    versionTag: string;
    isDraftPreview: boolean;
    composedSystemInstructions: string;
  };
  effectiveKnowledgeBaseIds: string[];
  authorizedKnowledgeBases: AuthorizedKnowledgeBaseItem[];
  enableRag: boolean;
  requireKnowledgeBase: boolean;
  allowGeneralKnowledge: boolean;
  enableTools: boolean;
  effectiveMaxOutputTokens: number;
  effectiveMaxHistoryMessages: number;
  effectiveMaxRagContextTokens: number;
  effectiveRetrievalTopK: number;
  budgetCheck: {
    isAllowed: boolean;
    blockReason?: string | null;
    agentMonthlyLimitVnd?: number | null;
    agentMonthUsedVnd: number;
    dailyRequestLimit?: number | null;
    todayRequestCount: number;
  };
}

export const agentEnterpriseService = {
  async getAvailableAgents(): Promise<AvailableAgentWorkspaceDto[]> {
    if (APP_CONFIG.useMockApi) return [];
    const { data } = await httpClient.get<AvailableAgentWorkspaceDto[]>('/agents/available');
    return data;
  },

  async getConfiguration(agentId: string): Promise<AgentConfigurationDto> {
    const { data } = await httpClient.get<AgentConfigurationDto>(`/agents/${agentId}/configuration`);
    return data;
  },

  async updateConfiguration(
    agentId: string,
    payload: Partial<AgentConfigurationDto>,
  ): Promise<AgentConfigurationDto> {
    const { data } = await httpClient.put<AgentConfigurationDto>(`/agents/${agentId}/configuration`, payload);
    return data;
  },

  async publishAgent(agentId: string): Promise<AgentConfigurationDto> {
    const { data } = await httpClient.post<AgentConfigurationDto>(`/agents/${agentId}/publish`);
    return data;
  },

  async unpublishAgent(agentId: string): Promise<AgentConfigurationDto> {
    const { data } = await httpClient.post<AgentConfigurationDto>(`/agents/${agentId}/unpublish`);
    return data;
  },

  async enableAgent(agentId: string): Promise<AgentConfigurationDto> {
    const { data } = await httpClient.post<AgentConfigurationDto>(`/agents/${agentId}/enable`);
    return data;
  },

  async disableAgent(agentId: string): Promise<AgentConfigurationDto> {
    const { data } = await httpClient.post<AgentConfigurationDto>(`/agents/${agentId}/disable`);
    return data;
  },

  async getKnowledgeBases(agentId: string): Promise<AgentKnowledgeBindingDto[]> {
    const { data } = await httpClient.get<AgentKnowledgeBindingDto[]>(`/agents/${agentId}/knowledge-bases`);
    return data;
  },

  async updateKnowledgeBases(
    agentId: string,
    items: { knowledgeBaseId: string; priority: number; isDefault: boolean }[],
  ): Promise<AgentKnowledgeBindingDto[]> {
    const { data } = await httpClient.put<AgentKnowledgeBindingDto[]>(`/agents/${agentId}/knowledge-bases`, {
      items,
    });
    return data;
  },

  async getPermissions(agentId: string): Promise<AgentPermissionsDto> {
    const { data } = await httpClient.get<AgentPermissionsDto>(`/agents/${agentId}/permissions`);
    return data;
  },

  async updatePermissions(
    agentId: string,
    payload: {
      visibilityScope: string;
      allowedRoleIds: string[];
      allowedUserIds: string[];
      allowedDepartments: { departmentCode: string; departmentName: string }[];
    },
  ): Promise<AgentPermissionsDto> {
    const { data } = await httpClient.put<AgentPermissionsDto>(`/agents/${agentId}/permissions`, payload);
    return data;
  },

  async getSuggestions(agentId: string): Promise<string[]> {
    const { data } = await httpClient.get<string[]>(`/agents/${agentId}/suggestions`);
    return data;
  },

  async updateSuggestions(agentId: string, suggestions: string[]): Promise<string[]> {
    const { data } = await httpClient.put<string[]>(`/agents/${agentId}/suggestions`, { suggestions });
    return data;
  },

  async getPromptVersions(agentId: string): Promise<AgentPromptVersionDto[]> {
    const { data } = await httpClient.get<AgentPromptVersionDto[]>(`/agents/${agentId}/prompt-versions`);
    return data;
  },

  async createPromptVersion(
    agentId: string,
    payload: { templateContent: string; changeSummary?: string; publishImmediately?: boolean },
  ): Promise<AgentPromptVersionDto> {
    const { data } = await httpClient.post<AgentPromptVersionDto>(`/agents/${agentId}/prompt-versions`, payload);
    return data;
  },

  async publishPromptVersion(agentId: string, versionId: string): Promise<AgentPromptVersionDto> {
    const { data } = await httpClient.post<AgentPromptVersionDto>(
      `/agents/${agentId}/prompt-versions/${versionId}/publish`,
    );
    return data;
  },

  async getUsage(agentId: string, dateRange = '30d'): Promise<AgentUsageAnalyticsDto> {
    const { data } = await httpClient.get<AgentUsageAnalyticsDto>(`/agents/${agentId}/usage`, {
      params: { dateRange },
    });
    return data;
  },

  async getBudgets(agentId: string): Promise<AgentBudgetDto> {
    const { data } = await httpClient.get<AgentBudgetDto>(`/agents/${agentId}/budgets`);
    return data;
  },

  async updateBudgets(
    agentId: string,
    payload: { monthlyBudgetVnd?: number | null; dailyRequestLimit?: number | null },
  ): Promise<AgentBudgetDto> {
    const { data } = await httpClient.put<AgentBudgetDto>(`/agents/${agentId}/budgets`, payload);
    return data;
  },

  async resolvePlaygroundRuntime(
    agentId: string,
    payload: { promptVersionId?: string | null; modelCode?: string | null; knowledgeBaseIds?: string[] | null },
  ): Promise<ResolvedAgentRuntimePreview> {
    const { data } = await httpClient.post<ResolvedAgentRuntimePreview>(
      `/agents/${agentId}/playground/resolve`,
      payload,
    );
    return data;
  },

  async runPlaygroundTest(
    agentId: string,
    payload: {
      message: string;
      promptVersionId?: string | null;
      modelCode?: string | null;
      knowledgeBaseIds?: string[] | null;
    },
  ): Promise<PlaygroundRunResponse> {
    const { data } = await httpClient.post<PlaygroundRunResponse>(
      `/agents/${agentId}/playground/run`,
      payload,
    );
    return data;
  },
};

export interface PlaygroundRunCitationDto {
  citationIndex: number;
  documentId: string;
  documentVersionId?: string | null;
  chunkId?: string | null;
  documentTitle: string;
  knowledgeBaseName: string;
  section?: string | null;
  snippet: string;
  relevanceScore: number;
}

export interface PlaygroundRunResponse {
  requestId: string;
  conversationId: string;
  messageId: string;
  status: string;
  modelCode: string;
  promptVersionTag: string;
  content: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  estimatedCostVnd: number;
  usageAccuracy: string;
  citations: PlaygroundRunCitationDto[];
}
