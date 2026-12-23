import { useUIStore } from '@/stores/uiStore';
import type { PaginatedResult } from '@/types';
import {
  INITIAL_ROLES,
  INITIAL_USERS,
  MOCK_PERMISSIONS,
} from './authAndRbacData';
import {
  INITIAL_AGENTS,
  INITIAL_MODELS,
  INITIAL_PROMPTS,
  INITIAL_PROVIDERS,
  MODEL_SELECTOR_OPTIONS,
} from './aiCoreData';
import {
  INITIAL_API_TOOLS,
  INITIAL_APPLICATIONS,
  INITIAL_DATA_SOURCES,
  INITIAL_DOCUMENTS,
  INITIAL_INTEGRATION_LOGS,
  INITIAL_KNOWLEDGE_BASES,
} from './knowledgeAndIntegrationData';
import {
  INITIAL_AI_LOGS,
  INITIAL_AUDIT_LOGS,
  INITIAL_BUDGETS,
  INITIAL_DAILY_METRICS,
  INITIAL_SYSTEM_ALERTS,
  INITIAL_SYSTEM_SETTINGS,
} from './monitoringAndConversationsData';

/**
 * Tầng lưu trữ dữ liệu mô phỏng (Mock In-Memory Repository).
 * Tuyệt đối không lưu API Key thật hoặc thông tin nhạy cảm.
 */
export const mockDb = {
  permissions: [...MOCK_PERMISSIONS],
  roles: structuredClone(INITIAL_ROLES),
  users: structuredClone(INITIAL_USERS),
  providers: structuredClone(INITIAL_PROVIDERS),
  models: structuredClone(INITIAL_MODELS),
  modelSelectorOptions: structuredClone(MODEL_SELECTOR_OPTIONS),
  agents: structuredClone(INITIAL_AGENTS),
  prompts: structuredClone(INITIAL_PROMPTS),
  knowledgeBases: structuredClone(INITIAL_KNOWLEDGE_BASES),
  documents: structuredClone(INITIAL_DOCUMENTS),
  dataSources: structuredClone(INITIAL_DATA_SOURCES),
  applications: structuredClone(INITIAL_APPLICATIONS),
  tools: structuredClone(INITIAL_API_TOOLS),
  integrationLogs: structuredClone(INITIAL_INTEGRATION_LOGS),
  dailyMetrics: structuredClone(INITIAL_DAILY_METRICS),
  budgets: structuredClone(INITIAL_BUDGETS),
  systemAlerts: structuredClone(INITIAL_SYSTEM_ALERTS),
  aiLogs: structuredClone(INITIAL_AI_LOGS),
  auditLogs: structuredClone(INITIAL_AUDIT_LOGS),
  settings: structuredClone(INITIAL_SYSTEM_SETTINGS),
};

export async function simulateApiCall<T>(
  work: () => T,
  options?: { delayMs?: number; forceError?: boolean },
): Promise<T> {
  const delay = options?.delayMs ?? 240;
  await new Promise((resolve) => window.setTimeout(resolve, delay));

  const globalSimulateError = useUIStore.getState().simulateNetworkError;
  if (options?.forceError || globalSimulateError) {
    throw new Error(
      'Lỗi kết nối dịch vụ mô phỏng (Simulated Error State đang bật). Vui lòng tắt chế độ giả lập lỗi hoặc thử lại.',
    );
  }

  return work();
}

export function paginateArray<T>(
  items: T[],
  page = 1,
  pageSize = 8,
): PaginatedResult<T> {
  const safePage = Math.max(1, page);
  const safeSize = Math.max(1, pageSize);
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / safeSize));
  const normalizedPage = Math.min(safePage, totalPages);
  const start = (normalizedPage - 1) * safeSize;
  const pagedItems = items.slice(start, start + safeSize);

  return {
    items: pagedItems,
    total,
    page: normalizedPage,
    pageSize: safeSize,
    totalPages,
  };
}

export function recordMockAudit(action: string, module: string, targetName: string, details: string): void {
  mockDb.auditLogs.unshift({
    id: `aud-${Date.now()}`,
    timestamp: new Date().toISOString(),
    actorName: 'Phiên Quản trị Hiện tại',
    actorUsername: 'admin',
    actorRole: 'System Administrator',
    module,
    action,
    targetName,
    ipAddress: '127.0.0.1 (Mock)',
    status: 'success',
    details,
  });
}
