import { APP_CONFIG } from '@/lib/config';
import { httpClient } from '@/lib/axios';
import {
  mockDb,
  paginateArray,
  recordMockAudit,
  simulateApiCall,
} from '@/mocks/mockDb';
import type {
  AIRequestLogItem,
  ApiActionResponse,
  AuditLogItem,
  BudgetPolicy,
  DashboardOverviewData,
  ListQueryParams,
  PaginatedResult,
  PermissionDefinition,
  RoleItem,
  SystemSettingsConfig,
  UsageAnalyticsData,
  UserItem,
} from '@/types';
import {
  type BackendPagedResponse,
  mapBackendPagedResult,
  toBackendQueryParams,
} from './apiMappers';

function getDateMultiplier(range: ListQueryParams['dateRange']): number {
  switch (range) {
    case '7d':
      return 0.5;
    case '90d':
      return 2.6;
    case 'this_month':
      return 1;
    case '30d':
    default:
      return 1.15;
  }
}

export const governanceService = {
  // ===== DASHBOARD =====
  async getDashboardOverview(
    dateRange: ListQueryParams['dateRange'] = 'this_month',
  ): Promise<DashboardOverviewData> {
    if (!APP_CONFIG.useMockApi) {
      const { data } = await httpClient.get<DashboardOverviewData>('/usage/dashboard', {
        params: { dateRange },
      });
      return data;
    }
    return simulateApiCall(() => {
      const factor = getDateMultiplier(dateRange);
      const metricsSlice =
        dateRange === '7d' ? mockDb.dailyMetrics.slice(-7) : mockDb.dailyMetrics;

      const systemBudget = mockDb.budgets.find((b) => b.scope === 'system');
      const monthlyLimit = systemBudget?.monthlyLimitVnd ?? APP_CONFIG.defaultMonthlyBudgetVnd;
      const monthlyUsed = systemBudget?.usedAmountVnd ?? 351000;

      return {
        isSimulatedData: true,
        kpis: {
          totalUsers: 178,
          activeUsers: Math.min(178, Math.round(134 * (dateRange === '7d' ? 0.85 : 1))),
          totalConversations: Math.round(1240 * factor),
          totalAiRequests: Math.round(4323 * factor),
          totalInputTokens: Math.round(2_632_000 * factor),
          totalOutputTokens: Math.round(1_255_000 * factor),
          monthlyCostVnd: monthlyUsed,
          remainingBudgetVnd: Math.max(0, monthlyLimit - monthlyUsed),
          totalAgents: mockDb.agents.length,
          connectedAppsCount: mockDb.applications.filter((a) => a.enabled).length,
        },
        dailyMetrics: structuredClone(metricsSlice),
        tokenByProvider: [
          {
            name: 'Google Gemini',
            requests: 2680,
            inputTokens: 1_580_000,
            outputTokens: 740_000,
            totalTokens: 2_320_000,
            costVnd: 162000,
            percentage: 59.7,
          },
          {
            name: 'OpenAI',
            requests: 1090,
            inputTokens: 690_000,
            outputTokens: 325_000,
            totalTokens: 1_015_000,
            costVnd: 118000,
            percentage: 26.1,
          },
          {
            name: 'Anthropic Claude',
            requests: 553,
            inputTokens: 362_000,
            outputTokens: 190_000,
            totalTokens: 552_000,
            costVnd: 71000,
            percentage: 14.2,
          },
        ],
        costByApplication: [
          { name: 'V-Production', requests: 1120, inputTokens: 780_000, outputTokens: 360_000, totalTokens: 1_140_000, costVnd: 104000, percentage: 29.6 },
          { name: 'V-Sales', requests: 940, inputTokens: 610_000, outputTokens: 290_000, totalTokens: 900_000, costVnd: 86500, percentage: 24.6 },
          { name: 'V-HRM', requests: 890, inputTokens: 480_000, outputTokens: 230_000, totalTokens: 710_000, costVnd: 54000, percentage: 15.4 },
          { name: 'V-eSign', requests: 610, inputTokens: 412_000, outputTokens: 205_000, totalTokens: 617_000, costVnd: 58500, percentage: 16.7 },
          { name: 'WorkflowVG', requests: 443, inputTokens: 210_000, outputTokens: 105_000, totalTokens: 315_000, costVnd: 28000, percentage: 8.0 },
          { name: 'V-IT', requests: 320, inputTokens: 140_000, outputTokens: 65_000, totalTokens: 205_000, costVnd: 20000, percentage: 5.7 },
        ],
        topAgents: [
          { name: 'Trợ lý sản xuất', requests: 1040, inputTokens: 720_000, outputTokens: 330_000, totalTokens: 1_050_000, costVnd: 96000, percentage: 27.4 },
          { name: 'Trợ lý nhân sự', requests: 885, inputTokens: 470_000, outputTokens: 225_000, totalTokens: 695_000, costVnd: 52000, percentage: 14.8 },
          { name: 'Trợ lý kinh doanh', requests: 820, inputTokens: 560_000, outputTokens: 265_000, totalTokens: 825_000, costVnd: 81000, percentage: 23.1 },
          { name: 'Trợ lý AI tổng hợp', requests: 690, inputTokens: 390_000, outputTokens: 185_000, totalTokens: 575_000, costVnd: 44000, percentage: 12.5 },
          { name: 'Trợ lý văn bản', requests: 510, inputTokens: 320_000, outputTokens: 175_000, totalTokens: 495_000, costVnd: 51000, percentage: 14.5 },
        ],
        topDepartments: [
          { name: 'Khối Sản xuất', requests: 1290, inputTokens: 840_000, outputTokens: 390_000, totalTokens: 1_230_000, costVnd: 126000, percentage: 35.9 },
          { name: 'Phòng Kinh doanh', requests: 980, inputTokens: 630_000, outputTokens: 295_000, totalTokens: 925_000, costVnd: 88500, percentage: 25.2 },
          { name: 'Hành chính Nhân sự', requests: 760, inputTokens: 420_000, outputTokens: 205_000, totalTokens: 625_000, costVnd: 52500, percentage: 15.0 },
          { name: 'Văn phòng & Pháp chế', requests: 540, inputTokens: 350_000, outputTokens: 185_000, totalTokens: 535_000, costVnd: 46000, percentage: 13.1 },
          { name: 'Công nghệ thông tin', requests: 430, inputTokens: 240_000, outputTokens: 110_000, totalTokens: 350_000, costVnd: 23000, percentage: 6.5 },
        ],
        recentActivities: structuredClone(mockDb.aiLogs.slice(0, 6)),
        systemAlerts: structuredClone(mockDb.systemAlerts),
        providerStatuses: structuredClone(mockDb.providers),
        applicationStatuses: structuredClone(mockDb.applications),
      };
    });
  },

  // ===== USAGE ANALYTICS =====
  async getUsageAnalytics(
    dateRange: ListQueryParams['dateRange'] = 'this_month',
  ): Promise<UsageAnalyticsData> {
    if (!APP_CONFIG.useMockApi) {
      const { data } = await httpClient.get<UsageAnalyticsData>('/usage/analytics', {
        params: { dateRange },
      });
      return data;
    }
    const overview = await this.getDashboardOverview(dateRange);
    return {
      isSimulatedData: true,
      summary: {
        totalRequests: overview.kpis.totalAiRequests,
        inputTokens: overview.kpis.totalInputTokens,
        outputTokens: overview.kpis.totalOutputTokens,
        totalTokens: overview.kpis.totalInputTokens + overview.kpis.totalOutputTokens,
        estimatedCostVnd: overview.kpis.monthlyCostVnd,
      },
      dailyCost: overview.dailyMetrics,
      byUser: [
        { name: 'Phạm Quốc Bảo (Khối Sản xuất)', requests: 342, inputTokens: 248_000, outputTokens: 112_000, totalTokens: 360_000, costVnd: 38500, percentage: 11.0 },
        { name: 'Võ Thanh Thảo (Kinh doanh)', requests: 310, inputTokens: 215_000, outputTokens: 98_000, totalTokens: 313_000, costVnd: 34200, percentage: 9.7 },
        { name: 'Lê Hoàng Nam (Ban Giám đốc)', requests: 195, inputTokens: 190_000, outputTokens: 86_000, totalTokens: 276_000, costVnd: 31800, percentage: 9.1 },
        { name: 'Đặng Minh Tuấn (QA & ISO)', requests: 264, inputTokens: 178_000, outputTokens: 92_000, totalTokens: 270_000, costVnd: 28400, percentage: 8.1 },
        { name: 'Trần Thu Hà (HCNS)', requests: 288, inputTokens: 152_000, outputTokens: 74_000, totalTokens: 226_000, costVnd: 19600, percentage: 5.6 },
      ],
      byAgent: overview.topAgents,
      byProvider: overview.tokenByProvider,
      byApplication: overview.costByApplication,
    };
  },

  // ===== BUDGETS =====
  async getBudgets(params: ListQueryParams = {}): Promise<PaginatedResult<BudgetPolicy>> {
    if (!APP_CONFIG.useMockApi) {
      const { data } = await httpClient.get<BackendPagedResponse<BudgetPolicy>>('/budgets', {
        params: toBackendQueryParams(params),
      });
      return mapBackendPagedResult(data);
    }
    return simulateApiCall(() => {
      let filtered = [...mockDb.budgets];
      if (params.category && params.category !== 'all') {
        filtered = filtered.filter((b) => b.scope === params.category);
      }
      if (params.search) {
        const q = params.search.toLowerCase();
        filtered = filtered.filter(
          (b) =>
            b.name.toLowerCase().includes(q) || b.targetName.toLowerCase().includes(q),
        );
      }
      return structuredClone(paginateArray(filtered, params.page ?? 1, params.pageSize ?? 10));
    });
  },

  async saveBudget(payload: Partial<BudgetPolicy> & { id?: string }): Promise<BudgetPolicy> {
    if (!APP_CONFIG.useMockApi) {
      if (payload.id) {
        const { data } = await httpClient.put<BudgetPolicy>(`/budgets/${payload.id}`, payload);
        return data;
      }
      const { data } = await httpClient.post<BudgetPolicy>('/budgets', payload);
      return data;
    }
    return simulateApiCall(() => {
      const now = new Date().toISOString();
      const limit = payload.monthlyLimitVnd ?? APP_CONFIG.defaultMonthlyBudgetVnd;
      const used = payload.usedAmountVnd ?? 0;
      const warn = payload.warningThresholdPercent ?? 80;
      const ratio = limit > 0 ? (used / limit) * 100 : 0;
      const computedStatus: BudgetPolicy['status'] =
        ratio >= 100 ? 'exceeded' : ratio >= warn ? 'warning' : 'healthy';

      if (payload.id) {
        const idx = mockDb.budgets.findIndex((b) => b.id === payload.id);
        if (idx === -1) throw new Error('Không tìm thấy chính sách ngân sách.');
        mockDb.budgets[idx] = {
          ...mockDb.budgets[idx],
          ...payload,
          status: computedStatus,
          updatedAt: now,
        };
        recordMockAudit('UPDATE_BUDGET', 'Ngân sách', mockDb.budgets[idx].name, `Cập nhật hạn mức ${limit} VNĐ`);
        return structuredClone(mockDb.budgets[idx]);
      }

      const created: BudgetPolicy = {
        id: `bdg-${Date.now()}`,
        name: payload.name || 'Chính sách ngân sách mới',
        scope: payload.scope || 'department',
        targetName: payload.targetName || 'Phòng ban',
        monthlyLimitVnd: limit,
        usedAmountVnd: used,
        warningThresholdPercent: warn,
        hardLimitPercent: payload.hardLimitPercent ?? 100,
        overrunAction: payload.overrunAction || 'notify_only',
        status: computedStatus,
        enabled: payload.enabled ?? true,
        updatedAt: now,
      };
      mockDb.budgets.unshift(created);
      return structuredClone(created);
    });
  },

  async deleteBudget(id: string): Promise<ApiActionResponse> {
    if (!APP_CONFIG.useMockApi) {
      await httpClient.delete(`/budgets/${id}`);
      return { success: true, message: 'Đã xóa chính sách ngân sách.' };
    }
    return simulateApiCall(() => {
      mockDb.budgets = mockDb.budgets.filter((b) => b.id !== id);
      return { success: true, message: 'Đã xóa chính sách ngân sách.' };
    });
  },

  // ===== AI LOGS =====
  async getAiLogs(params: ListQueryParams = {}): Promise<PaginatedResult<AIRequestLogItem>> {
    if (!APP_CONFIG.useMockApi) {
      const { data } = await httpClient.get<BackendPagedResponse<AIRequestLogItem>>(
        '/usage/logs',
        { params: toBackendQueryParams(params) },
      );
      return mapBackendPagedResult(data);
    }
    return simulateApiCall(() => {
      let filtered = [...mockDb.aiLogs];
      if (params.status && params.status !== 'all') {
        filtered = filtered.filter((l) => l.status === params.status);
      }
      if (params.search) {
        const q = params.search.toLowerCase();
        filtered = filtered.filter(
          (l) =>
            l.userFullName.toLowerCase().includes(q) ||
            l.agentName.toLowerCase().includes(q) ||
            l.modelName.toLowerCase().includes(q) ||
            l.department.toLowerCase().includes(q),
        );
      }
      return structuredClone(paginateArray(filtered, params.page ?? 1, params.pageSize ?? 8));
    });
  },

  // ===== USERS & RBAC =====
  async getPermissionsCatalog(): Promise<PermissionDefinition[]> {
    if (!APP_CONFIG.useMockApi) {
      const { data } = await httpClient.get<PermissionDefinition[]>('/permissions');
      return data;
    }
    return simulateApiCall(() => structuredClone(mockDb.permissions), { delayMs: 100 });
  },

  async getUsers(params: ListQueryParams = {}): Promise<PaginatedResult<UserItem>> {
    if (!APP_CONFIG.useMockApi) {
      const { data } = await httpClient.get<BackendPagedResponse<UserItem>>('/users', {
        params: toBackendQueryParams(params),
      });
      return mapBackendPagedResult(data);
    }
    return simulateApiCall(() => {
      let filtered = [...mockDb.users];
      if (params.status && params.status !== 'all') {
        filtered = filtered.filter((u) => u.status === params.status);
      }
      if (params.category && params.category !== 'all') {
        filtered = filtered.filter((u) => u.roleCode === params.category);
      }
      if (params.search) {
        const q = params.search.toLowerCase();
        filtered = filtered.filter(
          (u) =>
            u.fullName.toLowerCase().includes(q) ||
            u.username.toLowerCase().includes(q) ||
            u.email.toLowerCase().includes(q) ||
            u.department.toLowerCase().includes(q),
        );
      }
      return structuredClone(paginateArray(filtered, params.page ?? 1, params.pageSize ?? 8));
    });
  },

  async saveUser(payload: Partial<UserItem> & { id?: string }): Promise<UserItem> {
    if (!APP_CONFIG.useMockApi) {
      if (payload.id) {
        const { data } = await httpClient.put<UserItem>(`/users/${payload.id}`, payload);
        return data;
      }
      const { data } = await httpClient.post<UserItem>('/users', payload);
      return data;
    }
    return simulateApiCall(() => {
      const role =
        mockDb.roles.find((r) => r.id === payload.roleId) ||
        mockDb.roles.find((r) => r.code === 'EMPLOYEE')!;
      const now = new Date().toISOString();

      if (payload.id) {
        const idx = mockDb.users.findIndex((u) => u.id === payload.id);
        if (idx === -1) throw new Error('Không tìm thấy người dùng.');
        mockDb.users[idx] = {
          ...mockDb.users[idx],
          ...payload,
          roleId: role.id,
          roleCode: role.code,
          roleName: role.name,
          permissions: payload.permissions ?? role.permissions,
          canAccessAdminPortal:
            payload.canAccessAdminPortal ?? role.canAccessAdminPortal,
        };
        recordMockAudit('UPDATE_USER', 'Người dùng', mockDb.users[idx].fullName, `Cập nhật vai trò ${role.name}`);
        return structuredClone(mockDb.users[idx]);
      }

      const created: UserItem = {
        id: `usr-${Date.now()}`,
        username: payload.username || `nv.${Date.now()}`,
        fullName: payload.fullName || 'Nhân sự mới',
        email: payload.email || 'user@vinhgia.vn',
        department: payload.department || 'Phòng Hành chính Nhân sự',
        position: payload.position || 'Chuyên viên',
        roleId: role.id,
        roleCode: role.code,
        roleName: role.name,
        permissions: role.permissions,
        allowedAgentIds: payload.allowedAgentIds ?? role.allowedAgentIds,
        allowedKnowledgeBaseIds:
          payload.allowedKnowledgeBaseIds ?? role.allowedKnowledgeBaseIds,
        canAccessAdminPortal: payload.canAccessAdminPortal ?? role.canAccessAdminPortal,
        status: payload.status || 'active',
        mfaEnabled: payload.mfaEnabled ?? true,
        lastLoginAt: '—',
        createdAt: now,
      };
      mockDb.users.unshift(created);
      recordMockAudit('CREATE_USER', 'Người dùng', created.fullName, `Tạo mới tài khoản ${created.username}`);
      return structuredClone(created);
    });
  },

  async deleteUser(id: string): Promise<ApiActionResponse> {
    if (!APP_CONFIG.useMockApi) {
      await httpClient.delete(`/users/${id}`);
      return { success: true, message: 'Đã xóa người dùng khỏi danh sách.' };
    }
    return simulateApiCall(() => {
      const target = mockDb.users.find((u) => u.id === id);
      if (target?.username === 'admin') {
        throw new Error('Không thể xóa tài khoản Quản trị hệ thống mặc định.');
      }
      mockDb.users = mockDb.users.filter((u) => u.id !== id);
      return { success: true, message: 'Đã xóa người dùng khỏi danh sách.' };
    });
  },

  async getRoles(): Promise<RoleItem[]> {
    if (!APP_CONFIG.useMockApi) {
      const { data } = await httpClient.get<RoleItem[]>('/roles');
      return data;
    }
    return simulateApiCall(() => structuredClone(mockDb.roles));
  },

  async saveRole(payload: Partial<RoleItem> & { id?: string }): Promise<RoleItem> {
    if (!APP_CONFIG.useMockApi) {
      if (payload.id) {
        const { data } = await httpClient.put<RoleItem>(`/roles/${payload.id}`, payload);
        return data;
      }
      const { data } = await httpClient.post<RoleItem>('/roles', payload);
      return data;
    }
    return simulateApiCall(() => {
      const now = new Date().toISOString();
      if (payload.id) {
        const idx = mockDb.roles.findIndex((r) => r.id === payload.id);
        if (idx === -1) throw new Error('Không tìm thấy vai trò.');
        mockDb.roles[idx] = {
          ...mockDb.roles[idx],
          ...payload,
          id: payload.id,
          updatedAt: now,
        };
        recordMockAudit('UPDATE_ROLE', 'Phân quyền', mockDb.roles[idx].name, 'Cập nhật ma trận quyền hạn RBAC.');
        return structuredClone(mockDb.roles[idx]);
      }

      const created: RoleItem = {
        id: `role-${Date.now()}`,
        code: payload.code || `CUSTOM_ROLE_${Date.now()}`,
        name: payload.name || 'Vai trò tùy chỉnh',
        description: payload.description || '',
        permissions: payload.permissions || ['CHAT:USE', 'AGENT:VIEW'],
        allowedAgentIds: payload.allowedAgentIds || ['ag-general'],
        allowedKnowledgeBaseIds: payload.allowedKnowledgeBaseIds || ['kb-policy'],
        canAccessAdminPortal: payload.canAccessAdminPortal ?? false,
        userCount: 0,
        isSystem: false,
        updatedAt: now,
      };
      mockDb.roles.push(created);
      recordMockAudit('CREATE_ROLE', 'Phân quyền', created.name, `Tạo vai trò mới ${created.code}`);
      return structuredClone(created);
    });
  },

  async deleteRole(id: string): Promise<ApiActionResponse> {
    if (!APP_CONFIG.useMockApi) {
      await httpClient.delete(`/roles/${id}`);
      return { success: true, message: 'Đã xóa vai trò.' };
    }
    return simulateApiCall(() => {
      const role = mockDb.roles.find((r) => r.id === id);
      if (role?.isSystem) {
        throw new Error('Không thể xóa vai trò cốt lõi của hệ thống.');
      }
      mockDb.roles = mockDb.roles.filter((r) => r.id !== id);
      return { success: true, message: 'Đã xóa vai trò.' };
    });
  },

  // ===== AUDIT LOGS & SYSTEM SETTINGS =====
  async getAuditLogs(params: ListQueryParams = {}): Promise<PaginatedResult<AuditLogItem>> {
    if (!APP_CONFIG.useMockApi) {
      const { data } = await httpClient.get<BackendPagedResponse<AuditLogItem>>(
        '/audit-logs',
        { params: toBackendQueryParams(params) },
      );
      return mapBackendPagedResult(data);
    }
    return simulateApiCall(() => {
      let filtered = [...mockDb.auditLogs];
      if (params.status && params.status !== 'all') {
        filtered = filtered.filter((l) => l.status === params.status);
      }
      if (params.search) {
        const q = params.search.toLowerCase();
        filtered = filtered.filter(
          (l) =>
            l.actorName.toLowerCase().includes(q) ||
            l.action.toLowerCase().includes(q) ||
            l.module.toLowerCase().includes(q) ||
            l.targetName.toLowerCase().includes(q),
        );
      }
      return structuredClone(paginateArray(filtered, params.page ?? 1, params.pageSize ?? 8));
    });
  },

  async getSystemSettings(): Promise<SystemSettingsConfig> {
    if (!APP_CONFIG.useMockApi) {
      const { data } = await httpClient.get<SystemSettingsConfig>('/settings');
      return data;
    }
    return simulateApiCall(() => structuredClone(mockDb.settings));
  },

  async updateSystemSettings(
    payload: Partial<SystemSettingsConfig>,
  ): Promise<SystemSettingsConfig> {
    if (!APP_CONFIG.useMockApi) {
      const { data } = await httpClient.put<SystemSettingsConfig>('/settings', payload);
      return data;
    }
    return simulateApiCall(() => {
      mockDb.settings = {
        ...mockDb.settings,
        ...payload,
        updatedAt: new Date().toISOString(),
      };
      recordMockAudit('UPDATE_SETTINGS', 'Cài đặt hệ thống', 'Cấu hình toàn cục V-AI', 'Lưu tham số vận hành hệ thống.');
      return structuredClone(mockDb.settings);
    });
  },
};
