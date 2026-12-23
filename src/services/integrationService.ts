import { APP_CONFIG } from '@/lib/config';
import { httpClient } from '@/lib/axios';
import {
  mockDb,
  paginateArray,
  recordMockAudit,
  simulateApiCall,
} from '@/mocks/mockDb';
import type {
  ApiActionResponse,
  ApiTool,
  ConnectedApplication,
  IntegrationLogItem,
  ListQueryParams,
  PaginatedResult,
} from '@/types';
import {
  type BackendPagedResponse,
  mapBackendPagedResult,
  toBackendQueryParams,
} from './apiMappers';

export const integrationService = {
  // ===== CONNECTED APPLICATIONS =====
  async getApplications(
    params: ListQueryParams = {},
  ): Promise<PaginatedResult<ConnectedApplication>> {
    if (!APP_CONFIG.useMockApi) {
      const { data } = await httpClient.get<BackendPagedResponse<ConnectedApplication>>(
        '/applications',
        { params: toBackendQueryParams(params) },
      );
      return mapBackendPagedResult(data);
    }
    return simulateApiCall(() => {
      let filtered = [...mockDb.applications];
      if (params.search) {
        const q = params.search.toLowerCase();
        filtered = filtered.filter(
          (app) =>
            app.applicationName.toLowerCase().includes(q) ||
            app.applicationCode.toLowerCase().includes(q) ||
            app.description.toLowerCase().includes(q),
        );
      }
      if (params.status && params.status !== 'all') {
        filtered = filtered.filter((app) =>
          params.status === 'enabled' ? app.enabled : !app.enabled,
        );
      }
      return structuredClone(paginateArray(filtered, params.page ?? 1, params.pageSize ?? 10));
    });
  },

  async saveApplication(
    payload: Partial<ConnectedApplication> & { id?: string; secretReferenceKey?: string },
  ): Promise<ConnectedApplication> {
    if (!APP_CONFIG.useMockApi) {
      if (payload.id) {
        const { data } = await httpClient.put<ConnectedApplication>(
          `/applications/${payload.id}`,
          payload,
        );
        return data;
      }
      const { data } = await httpClient.post<ConnectedApplication>('/applications', payload);
      return data;
    }
    return simulateApiCall(() => {
      const now = new Date().toISOString();
      if (payload.id) {
        const idx = mockDb.applications.findIndex((a) => a.id === payload.id);
        if (idx === -1) throw new Error('Không tìm thấy ứng dụng kết nối.');
        mockDb.applications[idx] = {
          ...mockDb.applications[idx],
          ...payload,
          id: payload.id,
          updatedAt: now,
        };
        recordMockAudit(
          'UPDATE_APPLICATION',
          'Tích hợp',
          mockDb.applications[idx].applicationName,
          'Cập nhật cấu hình kết nối ứng dụng nội bộ.',
        );
        return structuredClone(mockDb.applications[idx]);
      }

      const created: ConnectedApplication = {
        id: `app-${Date.now()}`,
        applicationName: payload.applicationName || 'Ứng dụng mới',
        applicationCode: payload.applicationCode || `APP_${Date.now()}`,
        description: payload.description || '',
        department: payload.department || 'Toàn công ty',
        baseUrl: payload.baseUrl || 'mock-connector://custom-app.internal',
        authenticationType: payload.authenticationType || 'ServiceToken',
        credentialStatus: payload.credentialStatus || 'configured',
        connectionStatus: 'connected',
        allowedAgents: payload.allowedAgents || [],
        allowedTools: payload.allowedTools || [],
        enabled: payload.enabled ?? true,
        lastConnectedAt: now,
        updatedAt: now,
      };
      mockDb.applications.unshift(created);
      return structuredClone(created);
    });
  },

  async testApplicationConnection(id: string): Promise<ApiActionResponse<{ latencyMs: number }>> {
    if (!APP_CONFIG.useMockApi) {
      throw new Error(
        'Kết nối trực tiếp tới hệ thống nội bộ Vinh Gia chưa được kích hoạt ở Phase 03.',
      );
    }
    return simulateApiCall(() => {
      const app = mockDb.applications.find((a) => a.id === id);
      if (!app) throw new Error('Không tìm thấy ứng dụng.');
      const latencyMs = Math.floor(95 + Math.random() * 190);
      app.connectionStatus = 'connected';
      app.lastConnectedAt = new Date().toISOString();

      mockDb.integrationLogs.unshift({
        id: `ilog-${Date.now()}`,
        timestamp: app.lastConnectedAt,
        applicationCode: app.applicationCode,
        applicationName: app.applicationName,
        toolCode: 'health_check_ping',
        httpMethod: 'GET',
        statusCode: 200,
        durationMs: latencyMs,
        status: 'success',
        actor: 'Quản trị viên',
        message: `Kiểm tra kết nối giả lập tới ${app.applicationName} thành công (${latencyMs}ms).`,
      });

      return {
        success: true,
        message: `Kết nối giả lập tới ${app.applicationName} hoạt động tốt (${latencyMs}ms).`,
        data: { latencyMs },
      };
    }, { delayMs: 450 });
  },

  // ===== API TOOLS =====
  async getTools(params: ListQueryParams = {}): Promise<PaginatedResult<ApiTool>> {
    if (!APP_CONFIG.useMockApi) {
      const { data } = await httpClient.get<BackendPagedResponse<ApiTool>>('/tools', {
        params: toBackendQueryParams(params),
      });
      return mapBackendPagedResult({
        ...data,
        items: (data.items ?? []).map((t) => ({
          ...t,
          mockSampleResponse: t.mockSampleResponse || '{\n  "status": "schema_registered"\n}',
        })),
      });
    }
    return simulateApiCall(() => {
      let filtered = [...mockDb.tools];
      if (params.search) {
        const q = params.search.toLowerCase();
        filtered = filtered.filter(
          (t) =>
            t.toolName.toLowerCase().includes(q) ||
            t.toolCode.toLowerCase().includes(q) ||
            t.description.toLowerCase().includes(q),
        );
      }
      if (params.applicationCode && params.applicationCode !== 'all') {
        filtered = filtered.filter((t) => t.application === params.applicationCode);
      }
      if (params.status && params.status !== 'all') {
        filtered = filtered.filter((t) =>
          params.status === 'enabled' ? t.enabled : !t.enabled,
        );
      }
      return structuredClone(paginateArray(filtered, params.page ?? 1, params.pageSize ?? 10));
    });
  },

  async saveTool(payload: Partial<ApiTool> & { id?: string }): Promise<ApiTool> {
    if (!APP_CONFIG.useMockApi) {
      const body = {
        ...payload,
        applicationCode: payload.application,
      };
      if (payload.id) {
        const { data } = await httpClient.put<ApiTool>(`/tools/${payload.id}`, body);
        return { ...data, mockSampleResponse: payload.mockSampleResponse || '{}' };
      }
      const { data } = await httpClient.post<ApiTool>('/tools', body);
      return { ...data, mockSampleResponse: payload.mockSampleResponse || '{}' };
    }
    return simulateApiCall(() => {
      const app = mockDb.applications.find((a) => a.applicationCode === payload.application);
      const now = new Date().toISOString();

      if (payload.id) {
        const idx = mockDb.tools.findIndex((t) => t.id === payload.id);
        if (idx === -1) throw new Error('Không tìm thấy API Tool.');
        mockDb.tools[idx] = {
          ...mockDb.tools[idx],
          ...payload,
          applicationName: app?.applicationName || mockDb.tools[idx].applicationName,
          id: payload.id,
          updatedAt: now,
        };
        return structuredClone(mockDb.tools[idx]);
      }

      const created: ApiTool = {
        id: `tool-${Date.now()}`,
        toolName: payload.toolName || 'API Tool mới',
        toolCode: payload.toolCode || `custom_tool_${Date.now()}`,
        description: payload.description || '',
        application: payload.application || 'V_HRM',
        applicationName: app?.applicationName || 'V-HRM',
        httpMethod: payload.httpMethod || 'GET',
        endpoint: payload.endpoint || '/mock-contract/custom/action',
        inputSchema: payload.inputSchema || '{\n  "type": "object",\n  "properties": {}\n}',
        outputSchema: payload.outputSchema || '{\n  "type": "object",\n  "properties": {}\n}',
        mockSampleResponse:
          payload.mockSampleResponse || '{\n  "simulated": true,\n  "status": "ok"\n}',
        permissionCode: payload.permissionCode || 'CHAT:USE',
        timeout: payload.timeout ?? 10000,
        readOnly: payload.readOnly ?? true,
        requiresConfirmation: payload.requiresConfirmation ?? false,
        enabled: payload.enabled ?? true,
        updatedAt: now,
      };
      mockDb.tools.unshift(created);
      recordMockAudit('CREATE_TOOL', 'Tích hợp', created.toolCode, `Khai báo công cụ ${created.toolName}`);
      return structuredClone(created);
    });
  },

  async simulateToolExecution(
    id: string,
    sampleInputJson: string,
  ): Promise<{ latencyMs: number; parsedInput: Record<string, unknown>; outputJson: string }> {
    if (!APP_CONFIG.useMockApi) {
      throw new Error(
        'Thực thi HTTP Tool tới phần mềm nghiệp vụ thuộc phạm vi Phase 07 và bị khóa ở Phase 03.',
      );
    }
    return simulateApiCall(() => {
      const tool = mockDb.tools.find((t) => t.id === id);
      if (!tool) throw new Error('Không tìm thấy API Tool.');

      let parsedInput: Record<string, unknown> = {};
      try {
        parsedInput = JSON.parse(sampleInputJson || '{}') as Record<string, unknown>;
      } catch {
        throw new Error('Dữ liệu Input JSON không đúng cú pháp. Vui lòng kiểm tra lại dấu ngoặc/dấu phẩy.');
      }

      const latencyMs = Math.floor(110 + Math.random() * 210);
      mockDb.integrationLogs.unshift({
        id: `ilog-${Date.now()}`,
        timestamp: new Date().toISOString(),
        applicationCode: tool.application,
        applicationName: tool.applicationName,
        toolCode: tool.toolCode,
        httpMethod: tool.httpMethod,
        statusCode: 200,
        durationMs: latencyMs,
        status: 'success',
        actor: 'Sandbox Test UI',
        message: `Chạy thử giả lập công cụ ${tool.toolCode} (Không gọi HTTP thật).`,
      });

      return {
        latencyMs,
        parsedInput,
        outputJson: tool.mockSampleResponse,
      };
    }, { delayMs: 400 });
  },

  async deleteTool(id: string): Promise<ApiActionResponse> {
    if (!APP_CONFIG.useMockApi) {
      await httpClient.delete(`/tools/${id}`);
      return { success: true, message: 'Đã xóa API Tool.' };
    }
    return simulateApiCall(() => {
      mockDb.tools = mockDb.tools.filter((t) => t.id !== id);
      return { success: true, message: 'Đã xóa API Tool.' };
    });
  },

  // ===== INTEGRATION LOGS =====
  async getIntegrationLogs(
    params: ListQueryParams = {},
  ): Promise<PaginatedResult<IntegrationLogItem>> {
    if (!APP_CONFIG.useMockApi) {
      const { data } = await httpClient.get<BackendPagedResponse<IntegrationLogItem>>(
        '/integration-logs',
        { params: toBackendQueryParams(params) },
      );
      return mapBackendPagedResult(data);
    }
    return simulateApiCall(() => {
      let filtered = [...mockDb.integrationLogs];
      if (params.applicationCode && params.applicationCode !== 'all') {
        filtered = filtered.filter((l) => l.applicationCode === params.applicationCode);
      }
      if (params.status && params.status !== 'all') {
        filtered = filtered.filter((l) => l.status === params.status);
      }
      if (params.search) {
        const q = params.search.toLowerCase();
        filtered = filtered.filter(
          (l) =>
            l.toolCode.toLowerCase().includes(q) ||
            l.applicationName.toLowerCase().includes(q) ||
            l.message.toLowerCase().includes(q),
        );
      }
      return structuredClone(paginateArray(filtered, params.page ?? 1, params.pageSize ?? 8));
    });
  },
};
