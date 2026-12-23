import { vaiHttpClient } from '@/lib/axios';

export type AiUsageOperationType =
  | 'Chat'
  | 'ConnectionTest'
  | 'ModelTest'
  | 'ConversationSummary'
  | 'Embedding'
  | (string & {});

export type AiUsageStatus = 'Succeeded' | 'Failed' | 'Cancelled' | (string & {});

export type AiUsageSource = 'ProviderReported' | 'Partial' | 'Unavailable' | (string & {});

export type AiUsageGranularity = 'hour' | 'day' | 'month';

export interface AiUsageFilterParams {
  fromDate?: string;
  toDate?: string;
  employeeCode?: string;
  providerCode?: string;
  modelCode?: string;
  operationType?: string;
  status?: string;
}

export interface AiUsageOverviewDto {
  totalRequests: number | null;
  succeededRequests: number | null;
  failedRequests: number | null;
  cancelledRequests: number | null;
  totalInputTokens: number | null;
  totalOutputTokens: number | null;
  totalTokens: number | null;
  totalCacheReadTokens: number | null;
  totalCacheWriteTokens: number | null;
  uniqueEmployees: number | null;
  uniqueConversations: number | null;
  averageDurationMs: number | null;
  averageFirstTokenLatencyMs: number | null;
  unavailableUsageCount: number | null;
  partialUsageCount: number | null;
  fullUsageRatePercent: number | null;
}

export interface AiUsageTimelineBucketDto {
  label: string;
  bucketStart: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
  requestCount: number | null;
}

export interface AiUsageTimelineDto {
  granularity: AiUsageGranularity;
  timeZone: string | null;
  buckets: AiUsageTimelineBucketDto[];
}

export interface AiUsageEmployeeRowDto {
  employeeCode: string | null;
  employeeFullName: string | null;
  totalRequests: number | null;
  totalInputTokens: number | null;
  totalOutputTokens: number | null;
  totalTokens: number | null;
  totalCacheReadTokens: number | null;
  totalCacheWriteTokens: number | null;
  conversationCount: number | null;
  lastUsedAt: string | null;
}

export interface AiUsagePagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasNextPage: boolean;
}

export interface AiUsageProviderRowDto {
  providerCode: string | null;
  providerName: string | null;
  totalRequests: number | null;
  totalInputTokens: number | null;
  totalOutputTokens: number | null;
  totalTokens: number | null;
  totalCacheReadTokens: number | null;
  totalCacheWriteTokens: number | null;
  sharePercent: number | null;
}

export interface AiUsageModelRowDto {
  providerCode: string | null;
  providerName: string | null;
  modelCode: string | null;
  modelDisplayName: string | null;
  externalModelId: string | null;
  totalRequests: number | null;
  totalInputTokens: number | null;
  totalOutputTokens: number | null;
  totalTokens: number | null;
  totalCacheReadTokens: number | null;
  totalCacheWriteTokens: number | null;
  sharePercent: number | null;
}

export interface AiUsageLogItemDto {
  publicId: string | null;
  requestId: string | null;
  conversationPublicId: string | null;
  employeeCode: string | null;
  employeeFullName: string | null;
  providerCode: string | null;
  providerName: string | null;
  modelCode: string | null;
  modelName: string | null;
  externalModelId: string | null;
  adapterType: string | null;
  operationType: AiUsageOperationType | null;
  inputTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
  cacheReadTokens: number | null;
  cacheWriteTokens: number | null;
  usageSource: AiUsageSource | null;
  durationMs: number | null;
  firstTokenLatencyMs: number | null;
  startedAt: string | null;
  completedAt: string | null;
  status: AiUsageStatus | null;
  errorCode: string | null;
}

function asRecord(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  return raw as Record<string, unknown>;
}

/**
 * Đọc số giữ nguyên null/undefined (tuyệt đối KHÔNG ép null thành 0).
 */
function readNullableNumber(obj: Record<string, unknown>, keys: string[]): number | null {
  for (const key of keys) {
    const val = obj[key];
    if (val === null || val === undefined || val === '') continue;
    if (typeof val === 'number' && Number.isFinite(val)) return val;
    if (typeof val === 'string') {
      const parsed = Number(val);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return null;
}

function readNullableString(obj: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string' && val.trim().length > 0) return val.trim();
  }
  return null;
}

function cleanQueryParams(
  params: AiUsageFilterParams & Record<string, string | number | undefined>,
): Record<string, string | number> {
  const query: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed.length > 0) query[key] = trimmed;
    } else if (typeof value === 'number' && Number.isFinite(value)) {
      query[key] = value;
    }
  }
  return query;
}

function extractArray(raw: unknown): Record<string, unknown>[] {
  if (Array.isArray(raw)) {
    return raw.map(asRecord);
  }
  const obj = asRecord(raw);
  if (Array.isArray(obj.items)) return obj.items.map(asRecord);
  if (Array.isArray(obj.data)) return obj.data.map(asRecord);
  return [];
}

function normalizePaged<T>(
  raw: unknown,
  fallbackPage: number,
  fallbackPageSize: number,
  mapItem: (row: Record<string, unknown>) => T,
): AiUsagePagedResult<T> {
  const obj = asRecord(raw);
  const rawItems = extractArray(raw);
  const items = rawItems.map(mapItem);
  const page = readNullableNumber(obj, ['page', 'currentPage']) ?? fallbackPage;
  const pageSize = readNullableNumber(obj, ['pageSize', 'limit']) ?? fallbackPageSize;
  const totalCount =
    readNullableNumber(obj, ['totalCount', 'total', 'totalItems']) ?? items.length;
  const totalPages =
    readNullableNumber(obj, ['totalPages']) ?? Math.max(1, Math.ceil(totalCount / Math.max(1, pageSize)));
  const hasNextPage =
    typeof obj.hasNextPage === 'boolean' ? obj.hasNextPage : page < totalPages;

  return { items, page, pageSize, totalCount, totalPages, hasNextPage };
}

function normalizeOverview(raw: unknown): AiUsageOverviewDto {
  const o = asRecord(raw);
  return {
    totalRequests: readNullableNumber(o, ['totalRequests']),
    succeededRequests: readNullableNumber(o, ['succeededRequests']),
    failedRequests: readNullableNumber(o, ['failedRequests']),
    cancelledRequests: readNullableNumber(o, ['cancelledRequests']),
    totalInputTokens: readNullableNumber(o, ['totalInputTokens']),
    totalOutputTokens: readNullableNumber(o, ['totalOutputTokens']),
    totalTokens: readNullableNumber(o, ['totalTokens']),
    totalCacheReadTokens: readNullableNumber(o, ['totalCacheReadTokens']),
    totalCacheWriteTokens: readNullableNumber(o, ['totalCacheWriteTokens']),
    uniqueEmployees: readNullableNumber(o, ['uniqueEmployees']),
    uniqueConversations: readNullableNumber(o, ['uniqueConversations']),
    averageDurationMs: readNullableNumber(o, ['averageDurationMs']),
    averageFirstTokenLatencyMs: readNullableNumber(o, ['averageFirstTokenLatencyMs']),
    unavailableUsageCount: readNullableNumber(o, ['unavailableUsageCount']),
    partialUsageCount: readNullableNumber(o, ['partialUsageCount']),
    fullUsageRatePercent: readNullableNumber(o, ['fullUsageRatePercent']),
  };
}

function normalizeTimeline(
  raw: unknown,
  fallbackGranularity: AiUsageGranularity,
): AiUsageTimelineDto {
  const o = asRecord(raw);
  const rawBuckets = Array.isArray(o.buckets) ? o.buckets.map(asRecord) : extractArray(raw);
  const gRaw = readNullableString(o, ['granularity'])?.toLowerCase();
  const granularity: AiUsageGranularity =
    gRaw === 'hour' || gRaw === 'day' || gRaw === 'month' ? gRaw : fallbackGranularity;

  return {
    granularity,
    timeZone: readNullableString(o, ['timeZone', 'timezone']),
    buckets: rawBuckets.map((b) => {
      const bucketStart = readNullableString(b, [
        'bucketStart',
        'timestamp',
        'periodStart',
        'periodKey',
        'date',
        'period',
        'label',
      ]);
      const label =
        readNullableString(b, ['label', 'periodKey', 'period', 'date', 'bucketStart', 'timestamp']) ?? '—';
      return {
        label,
        bucketStart,
        inputTokens: readNullableNumber(b, ['inputTokens', 'totalInputTokens']),
        outputTokens: readNullableNumber(b, ['outputTokens', 'totalOutputTokens']),
        totalTokens: readNullableNumber(b, ['totalTokens']),
        requestCount: readNullableNumber(b, ['requestCount', 'totalRequests']),
      };
    }),
  };
}

function mapEmployeeRow(row: Record<string, unknown>): AiUsageEmployeeRowDto {
  return {
    employeeCode: readNullableString(row, ['employeeCode']),
    employeeFullName: readNullableString(row, ['employeeFullName']),
    totalRequests: readNullableNumber(row, ['totalRequests']),
    totalInputTokens: readNullableNumber(row, ['totalInputTokens']),
    totalOutputTokens: readNullableNumber(row, ['totalOutputTokens']),
    totalTokens: readNullableNumber(row, ['totalTokens']),
    totalCacheReadTokens: readNullableNumber(row, ['totalCacheReadTokens']),
    totalCacheWriteTokens: readNullableNumber(row, ['totalCacheWriteTokens']),
    conversationCount: readNullableNumber(row, ['conversationCount']),
    lastUsedAt: readNullableString(row, ['lastUsedAt']),
  };
}

function mapProviderRow(row: Record<string, unknown>): AiUsageProviderRowDto {
  return {
    providerCode: readNullableString(row, ['providerCode']),
    providerName: readNullableString(row, ['providerName']),
    totalRequests: readNullableNumber(row, ['totalRequests', 'requestCount']),
    totalInputTokens: readNullableNumber(row, ['totalInputTokens', 'inputTokens']),
    totalOutputTokens: readNullableNumber(row, ['totalOutputTokens', 'outputTokens']),
    totalTokens: readNullableNumber(row, ['totalTokens']),
    totalCacheReadTokens: readNullableNumber(row, ['totalCacheReadTokens']),
    totalCacheWriteTokens: readNullableNumber(row, ['totalCacheWriteTokens']),
    sharePercent: readNullableNumber(row, ['sharePercent', 'usagePercent', 'tokenSharePercent']),
  };
}

function mapModelRow(row: Record<string, unknown>): AiUsageModelRowDto {
  return {
    providerCode: readNullableString(row, ['providerCode']),
    providerName: readNullableString(row, ['providerName']),
    modelCode: readNullableString(row, ['modelCode']),
    modelDisplayName: readNullableString(row, ['modelDisplayName', 'displayName', 'modelName']),
    externalModelId: readNullableString(row, ['externalModelId']),
    totalRequests: readNullableNumber(row, ['totalRequests', 'requestCount']),
    totalInputTokens: readNullableNumber(row, ['totalInputTokens', 'inputTokens']),
    totalOutputTokens: readNullableNumber(row, ['totalOutputTokens', 'outputTokens']),
    totalTokens: readNullableNumber(row, ['totalTokens']),
    totalCacheReadTokens: readNullableNumber(row, ['totalCacheReadTokens']),
    totalCacheWriteTokens: readNullableNumber(row, ['totalCacheWriteTokens']),
    sharePercent: readNullableNumber(row, ['sharePercent', 'usagePercent', 'tokenSharePercent']),
  };
}

function mapLogItem(row: Record<string, unknown>): AiUsageLogItemDto {
  return {
    publicId: readNullableString(row, ['publicId']),
    requestId: readNullableString(row, ['requestId']),
    conversationPublicId: readNullableString(row, ['conversationPublicId']),
    employeeCode: readNullableString(row, ['employeeCode']),
    employeeFullName: readNullableString(row, ['employeeFullName']),
    providerCode: readNullableString(row, ['providerCode']),
    providerName: readNullableString(row, ['providerName']),
    modelCode: readNullableString(row, ['modelCode']),
    modelName: readNullableString(row, ['modelName', 'modelDisplayName']),
    externalModelId: readNullableString(row, ['externalModelId']),
    adapterType: readNullableString(row, ['adapterType']),
    operationType: readNullableString(row, ['operationType']),
    inputTokens: readNullableNumber(row, ['inputTokens']),
    outputTokens: readNullableNumber(row, ['outputTokens']),
    totalTokens: readNullableNumber(row, ['totalTokens']),
    cacheReadTokens: readNullableNumber(row, ['cacheReadTokens']),
    cacheWriteTokens: readNullableNumber(row, ['cacheWriteTokens']),
    usageSource: readNullableString(row, ['usageSource']),
    durationMs: readNullableNumber(row, ['durationMs']),
    firstTokenLatencyMs: readNullableNumber(row, ['firstTokenLatencyMs']),
    startedAt: readNullableString(row, ['startedAt']),
    completedAt: readNullableString(row, ['completedAt']),
    status: readNullableString(row, ['status']),
    errorCode: readNullableString(row, ['errorCode']),
  };
}

export const aiUsageService = {
  async getOverview(params: AiUsageFilterParams): Promise<AiUsageOverviewDto> {
    const res = await vaiHttpClient.get<unknown>('/settings/ai/usage/overview', {
      params: cleanQueryParams({ ...params }),
    });
    return normalizeOverview(res.data);
  },

  async getTimeline(
    params: AiUsageFilterParams & { granularity: AiUsageGranularity },
  ): Promise<AiUsageTimelineDto> {
    const res = await vaiHttpClient.get<unknown>('/settings/ai/usage/timeline', {
      params: cleanQueryParams({ ...params }),
    });
    return normalizeTimeline(res.data, params.granularity);
  },

  async getEmployees(
    params: AiUsageFilterParams & { page: number; pageSize: number },
  ): Promise<AiUsagePagedResult<AiUsageEmployeeRowDto>> {
    const safePage = Math.max(1, params.page);
    const safePageSize = Math.min(Math.max(1, params.pageSize), 100);
    const res = await vaiHttpClient.get<unknown>('/settings/ai/usage/employees', {
      params: cleanQueryParams({ ...params, page: safePage, pageSize: safePageSize }),
    });
    return normalizePaged(res.data, safePage, safePageSize, mapEmployeeRow);
  },

  async getProviders(params: AiUsageFilterParams): Promise<AiUsageProviderRowDto[]> {
    const res = await vaiHttpClient.get<unknown>('/settings/ai/usage/providers', {
      params: cleanQueryParams({ ...params }),
    });
    return extractArray(res.data).map(mapProviderRow);
  },

  async getModels(params: AiUsageFilterParams): Promise<AiUsageModelRowDto[]> {
    const res = await vaiHttpClient.get<unknown>('/settings/ai/usage/models', {
      params: cleanQueryParams({ ...params }),
    });
    return extractArray(res.data).map(mapModelRow);
  },

  async getLogs(
    params: AiUsageFilterParams & { page: number; pageSize: number },
  ): Promise<AiUsagePagedResult<AiUsageLogItemDto>> {
    const safePage = Math.max(1, params.page);
    const safePageSize = Math.min(Math.max(1, params.pageSize), 100);
    const res = await vaiHttpClient.get<unknown>('/settings/ai/usage/logs', {
      params: cleanQueryParams({ ...params, page: safePage, pageSize: safePageSize }),
    });
    return normalizePaged(res.data, safePage, safePageSize, mapLogItem);
  },
};
