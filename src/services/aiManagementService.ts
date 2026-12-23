import { APP_CONFIG } from '@/lib/config';
import { httpClient } from '@/lib/axios';
import {
  mockDb,
  paginateArray,
  recordMockAudit,
  simulateApiCall,
} from '@/mocks/mockDb';
import type {
  AIAgent,
  AIModel,
  AIProvider,
  ApiActionResponse,
  ListQueryParams,
  ModelSelectorOption,
  PaginatedResult,
  PromptTemplate,
} from '@/types';
import {
  type BackendPagedResponse,
  mapBackendPagedResult,
  toBackendQueryParams,
} from './apiMappers';

export const aiManagementService = {
  // ===== MODEL SELECTOR OPTIONS =====
  async getModelSelectorOptions(): Promise<ModelSelectorOption[]> {
    if (!APP_CONFIG.useMockApi) {
      const { data } = await httpClient.get<ModelSelectorOption[]>('/models/selector-options');
      return data;
    }
    return simulateApiCall(
      () => structuredClone(mockDb.modelSelectorOptions.filter((m) => m.enabled)),
      { delayMs: 120 },
    );
  },

  // ===== AI AGENTS =====
  async getAgents(params: ListQueryParams = {}): Promise<PaginatedResult<AIAgent>> {
    if (!APP_CONFIG.useMockApi) {
      const { data } = await httpClient.get<BackendPagedResponse<AIAgent>>('/agents', {
        params: toBackendQueryParams(params),
      });
      return mapBackendPagedResult(data);
    }
    return simulateApiCall(() => {
      let filtered = [...mockDb.agents];
      if (params.search) {
        const q = params.search.toLowerCase();
        filtered = filtered.filter(
          (a) =>
            a.name.toLowerCase().includes(q) ||
            a.code.toLowerCase().includes(q) ||
            a.description.toLowerCase().includes(q) ||
            a.department.toLowerCase().includes(q),
        );
      }
      if (params.status && params.status !== 'all') {
        filtered = filtered.filter((a) => a.status === params.status);
      }
      if (params.department && params.department !== 'all') {
        filtered = filtered.filter((a) => a.department === params.department);
      }
      return structuredClone(
        paginateArray(filtered, params.page ?? 1, params.pageSize ?? 20),
      );
    });
  },

  async getAgentById(id: string): Promise<AIAgent> {
    if (!APP_CONFIG.useMockApi) {
      const { data } = await httpClient.get<AIAgent>(`/agents/${id}`);
      return data;
    }
    return simulateApiCall(() => {
      const found = mockDb.agents.find((a) => a.id === id);
      if (!found) throw new Error('Không tìm thấy trợ lý AI yêu cầu.');
      return structuredClone(found);
    });
  },

  async createAgent(
    payload: Omit<AIAgent, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<AIAgent> {
    if (!APP_CONFIG.useMockApi) {
      const { data } = await httpClient.post<AIAgent>('/agents', payload);
      return data;
    }
    return simulateApiCall(() => {
      const now = new Date().toISOString();
      const created: AIAgent = {
        ...payload,
        id: `ag-${Date.now()}`,
        createdAt: now,
        updatedAt: now,
      };
      mockDb.agents.unshift(created);
      recordMockAudit('CREATE_AGENT', 'AI Agents', created.name, `Khởi tạo trợ lý ${created.code}`);
      return structuredClone(created);
    });
  },

  async updateAgent(id: string, payload: Partial<AIAgent>): Promise<AIAgent> {
    if (!APP_CONFIG.useMockApi) {
      const { data } = await httpClient.put<AIAgent>(`/agents/${id}`, payload);
      return data;
    }
    return simulateApiCall(() => {
      const idx = mockDb.agents.findIndex((a) => a.id === id);
      if (idx === -1) throw new Error('Không tìm thấy trợ lý AI.');
      const updated: AIAgent = {
        ...mockDb.agents[idx],
        ...payload,
        id,
        updatedAt: new Date().toISOString(),
      };
      mockDb.agents[idx] = updated;
      recordMockAudit('UPDATE_AGENT', 'AI Agents', updated.name, `Cập nhật cấu hình ${updated.code}`);
      return structuredClone(updated);
    });
  },

  async cloneAgent(id: string): Promise<AIAgent> {
    if (!APP_CONFIG.useMockApi) {
      const { data } = await httpClient.post<AIAgent>(`/agents/${id}/duplicate`);
      return data;
    }
    return simulateApiCall(() => {
      const source = mockDb.agents.find((a) => a.id === id);
      if (!source) throw new Error('Không tìm thấy trợ lý AI để nhân bản.');
      const now = new Date().toISOString();
      const cloned: AIAgent = {
        ...structuredClone(source),
        id: `ag-copy-${Date.now()}`,
        code: `${source.code}_COPY`,
        name: `${source.name} (Bản sao)`,
        status: 'draft',
        createdAt: now,
        updatedAt: now,
      };
      mockDb.agents.unshift(cloned);
      recordMockAudit('CLONE_AGENT', 'AI Agents', cloned.name, `Nhân bản từ ${source.name}`);
      return structuredClone(cloned);
    });
  },

  async deleteAgent(id: string): Promise<ApiActionResponse> {
    if (!APP_CONFIG.useMockApi) {
      await httpClient.delete(`/agents/${id}`);
      return { success: true, message: 'Đã xóa trợ lý AI thành công.' };
    }
    return simulateApiCall(() => {
      const found = mockDb.agents.find((a) => a.id === id);
      mockDb.agents = mockDb.agents.filter((a) => a.id !== id);
      recordMockAudit('DELETE_AGENT', 'AI Agents', found?.name || id, 'Xóa trợ lý AI khỏi danh mục');
      return { success: true, message: 'Đã xóa trợ lý AI thành công.' };
    });
  },

  // ===== AI PROVIDERS (KHÔNG LƯU API KEY THẬT) =====
  async getProviders(params: ListQueryParams = {}): Promise<PaginatedResult<AIProvider>> {
    if (!APP_CONFIG.useMockApi) {
      const { data } = await httpClient.get<BackendPagedResponse<AIProvider>>('/providers', {
        params: toBackendQueryParams(params),
      });
      return mapBackendPagedResult(data);
    }
    return simulateApiCall(() => {
      let filtered = [...mockDb.providers];
      if (params.search) {
        const q = params.search.toLowerCase();
        filtered = filtered.filter(
          (p) =>
            p.providerName.toLowerCase().includes(q) ||
            p.providerCode.toLowerCase().includes(q),
        );
      }
      if (params.status && params.status !== 'all') {
        filtered = filtered.filter((p) =>
          params.status === 'enabled' ? p.enabled : !p.enabled,
        );
      }
      return structuredClone(paginateArray(filtered, params.page ?? 1, params.pageSize ?? 10));
    });
  },

  async saveProvider(
    payload: Partial<AIProvider> & {
      id?: string;
      hasSimulatedKeyInput?: boolean;
      secretReferenceKey?: string;
    },
  ): Promise<AIProvider> {
    if (!APP_CONFIG.useMockApi) {
      if (payload.id) {
        const { data } = await httpClient.put<AIProvider>(`/providers/${payload.id}`, payload);
        return data;
      }
      const { data } = await httpClient.post<AIProvider>('/providers', payload);
      return data;
    }
    return simulateApiCall(() => {
      const now = new Date().toISOString();
      if (payload.id) {
        const idx = mockDb.providers.findIndex((p) => p.id === payload.id);
        if (idx === -1) throw new Error('Không tìm thấy Provider.');
        const existing = mockDb.providers[idx];
        const updated: AIProvider = {
          ...existing,
          providerName: payload.providerName ?? existing.providerName,
          providerCode: payload.providerCode ?? existing.providerCode,
          baseUrl: payload.baseUrl ?? existing.baseUrl,
          defaultModel: payload.defaultModel ?? existing.defaultModel,
          timeout: payload.timeout ?? existing.timeout,
          enabled: payload.enabled ?? existing.enabled,
          apiKeyStatus: payload.hasSimulatedKeyInput ? 'configured' : existing.apiKeyStatus,
          updatedAt: now,
        };
        mockDb.providers[idx] = updated;
        recordMockAudit('UPDATE_PROVIDER', 'AI Providers', updated.providerName, 'Cập nhật cấu hình nhà cung cấp AI (không lưu khóa tại trình duyệt).');
        return structuredClone(updated);
      }

      const created: AIProvider = {
        id: `prv-${Date.now()}`,
        providerName: payload.providerName || 'New AI Provider',
        providerCode: payload.providerCode || `PRV_${Date.now()}`,
        baseUrl: payload.baseUrl || 'https://ai-gateway.mock.local/custom',
        apiKeyStatus: payload.hasSimulatedKeyInput ? 'configured' : 'missing',
        connectionStatus: payload.hasSimulatedKeyInput ? 'connected' : 'disconnected',
        defaultModel: payload.defaultModel || 'cfg-gemini-flash-lite',
        timeout: payload.timeout ?? 30000,
        enabled: payload.enabled ?? true,
        createdAt: now,
        updatedAt: now,
      };
      mockDb.providers.unshift(created);
      recordMockAudit('CREATE_PROVIDER', 'AI Providers', created.providerName, 'Thêm mới nhà cung cấp AI.');
      return structuredClone(created);
    });
  },

  async testProviderConnection(
    id: string,
  ): Promise<ApiActionResponse<{ latencyMs: number; modelsCount?: number; defaultModelAvailable?: boolean }>> {
    if (!APP_CONFIG.useMockApi) {
      const { data } = await httpClient.post<{
        success: boolean;
        message: string;
        latencyMs: number;
        availableModelCount?: number;
        defaultModelVisible?: boolean;
      }>(`/providers/${id}/test`);
      if (!data.success) {
        throw new Error(data.message || 'Kiểm tra kết nối AI Provider thất bại.');
      }
      return {
        success: true,
        message: data.message,
        data: {
          latencyMs: data.latencyMs,
          modelsCount: data.availableModelCount,
          defaultModelAvailable: data.defaultModelVisible,
        },
      };
    }
    return simulateApiCall(() => {
      const provider = mockDb.providers.find((p) => p.id === id);
      if (!provider) throw new Error('Không tìm thấy Provider.');
      if (provider.apiKeyStatus === 'missing') {
        provider.connectionStatus = 'disconnected';
        throw new Error(
          `Chưa cấu hình khóa xác thực mô phỏng cho ${provider.providerName}.`,
        );
      }
      provider.connectionStatus = 'connected';
      provider.updatedAt = new Date().toISOString();
      const latencyMs = Math.floor(140 + Math.random() * 260);
      return {
        success: true,
        message: `Kết nối mô phỏng tới ${provider.providerName} ổn định (${latencyMs}ms).`,
        data: { latencyMs },
      };
    }, { delayMs: 500 });
  },

  async deleteProvider(id: string): Promise<ApiActionResponse> {
    if (!APP_CONFIG.useMockApi) {
      await httpClient.delete(`/providers/${id}`);
      return { success: true, message: 'Đã xóa AI Provider.' };
    }
    return simulateApiCall(() => {
      mockDb.providers = mockDb.providers.filter((p) => p.id !== id);
      return { success: true, message: 'Đã xóa AI Provider.' };
    });
  },

  // ===== AI MODELS =====
  async getModels(params: ListQueryParams = {}): Promise<PaginatedResult<AIModel>> {
    if (!APP_CONFIG.useMockApi) {
      const { data } = await httpClient.get<BackendPagedResponse<AIModel>>('/models', {
        params: toBackendQueryParams(params),
      });
      return mapBackendPagedResult(data);
    }
    return simulateApiCall(() => {
      let filtered = [...mockDb.models];
      if (params.search) {
        const q = params.search.toLowerCase();
        filtered = filtered.filter(
          (m) =>
            m.modelName.toLowerCase().includes(q) ||
            m.modelCode.toLowerCase().includes(q) ||
            m.provider.toLowerCase().includes(q),
        );
      }
      if (params.providerCode && params.providerCode !== 'all') {
        filtered = filtered.filter((m) => m.providerCode === params.providerCode);
      }
      if (params.status && params.status !== 'all') {
        filtered = filtered.filter((m) =>
          params.status === 'enabled' ? m.enabled : !m.enabled,
        );
      }
      return structuredClone(paginateArray(filtered, params.page ?? 1, params.pageSize ?? 10));
    });
  },

  async saveModel(payload: Partial<AIModel> & { id?: string }): Promise<AIModel> {
    if (!APP_CONFIG.useMockApi) {
      if (payload.id) {
        const { data } = await httpClient.put<AIModel>(`/models/${payload.id}`, payload);
        return data;
      }
      const { data } = await httpClient.post<AIModel>('/models', payload);
      return data;
    }
    return simulateApiCall(() => {
      const now = new Date().toISOString();
      if (payload.id) {
        const idx = mockDb.models.findIndex((m) => m.id === payload.id);
        if (idx === -1) throw new Error('Không tìm thấy Model.');
        mockDb.models[idx] = {
          ...mockDb.models[idx],
          ...payload,
          id: payload.id,
          updatedAt: now,
        };
        return structuredClone(mockDb.models[idx]);
      }

      const created: AIModel = {
        id: `mdl-${Date.now()}`,
        modelName: payload.modelName || 'Custom Model',
        modelCode: payload.modelCode || `cfg-custom-${Date.now()}`,
        provider: payload.provider || 'Google Gemini',
        providerCode: payload.providerCode || 'GOOGLE_GEMINI',
        contextWindow: payload.contextWindow ?? 128000,
        maxOutputTokens: payload.maxOutputTokens ?? 8192,
        inputPrice: payload.inputPrice ?? 10,
        outputPrice: payload.outputPrice ?? 30,
        currency: payload.currency ?? 'VND',
        temperature: payload.temperature ?? 0.3,
        supportsStreaming: payload.supportsStreaming ?? true,
        supportsTools: payload.supportsTools ?? true,
        supportsVision: payload.supportsVision ?? false,
        supportsEmbedding: payload.supportsEmbedding ?? false,
        enabled: payload.enabled ?? true,
        description: payload.description,
        updatedAt: now,
      };
      mockDb.models.unshift(created);
      return structuredClone(created);
    });
  },

  async deleteModel(id: string): Promise<ApiActionResponse> {
    if (!APP_CONFIG.useMockApi) {
      await httpClient.delete(`/models/${id}`);
      return { success: true, message: 'Đã xóa cấu hình AI Model.' };
    }
    return simulateApiCall(() => {
      mockDb.models = mockDb.models.filter((m) => m.id !== id);
      return { success: true, message: 'Đã xóa cấu hình AI Model.' };
    });
  },

  // ===== PROMPT TEMPLATES =====
  async getPrompts(params: ListQueryParams = {}): Promise<PaginatedResult<PromptTemplate>> {
    if (!APP_CONFIG.useMockApi) {
      const { data } = await httpClient.get<BackendPagedResponse<PromptTemplate>>('/prompts', {
        params: toBackendQueryParams(params),
      });
      return mapBackendPagedResult(data);
    }
    return simulateApiCall(() => {
      let filtered = [...mockDb.prompts];
      if (params.search) {
        const q = params.search.toLowerCase();
        filtered = filtered.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.code.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q),
        );
      }
      if (params.status && params.status !== 'all') {
        filtered = filtered.filter((p) => p.status === params.status);
      }
      return structuredClone(paginateArray(filtered, params.page ?? 1, params.pageSize ?? 10));
    });
  },

  async savePrompt(payload: Partial<PromptTemplate> & { id?: string }): Promise<PromptTemplate> {
    if (!APP_CONFIG.useMockApi) {
      if (payload.id) {
        const { data } = await httpClient.put<PromptTemplate>(`/prompts/${payload.id}`, payload);
        return data;
      }
      const { data } = await httpClient.post<PromptTemplate>('/prompts', payload);
      return data;
    }
    return simulateApiCall(() => {
      const now = new Date().toISOString();
      if (payload.id) {
        const idx = mockDb.prompts.findIndex((p) => p.id === payload.id);
        if (idx === -1) throw new Error('Không tìm thấy Prompt Template.');
        mockDb.prompts[idx] = {
          ...mockDb.prompts[idx],
          ...payload,
          id: payload.id,
          updatedAt: now,
        };
        return structuredClone(mockDb.prompts[idx]);
      }

      const created: PromptTemplate = {
        id: `prm-${Date.now()}`,
        code: payload.code || `PRM_${Date.now()}`,
        name: payload.name || 'Mẫu Prompt mới',
        category: payload.category || 'Nghiệp vụ chung',
        description: payload.description || '',
        templateContent: payload.templateContent || '',
        variables: payload.variables || [],
        version: payload.version || 'v1.0',
        status: payload.status || 'active',
        updatedBy: 'Nguyễn Minh Quản Trị',
        updatedAt: now,
      };
      mockDb.prompts.unshift(created);
      return structuredClone(created);
    });
  },

  async deletePrompt(id: string): Promise<ApiActionResponse> {
    if (!APP_CONFIG.useMockApi) {
      await httpClient.delete(`/prompts/${id}`);
      return { success: true, message: 'Đã xóa Prompt Template.' };
    }
    return simulateApiCall(() => {
      mockDb.prompts = mockDb.prompts.filter((p) => p.id !== id);
      return { success: true, message: 'Đã xóa Prompt Template.' };
    });
  },
};
