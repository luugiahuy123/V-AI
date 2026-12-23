import { ApiRequestError, vaiHttpClient } from '@/lib/axios';

export interface KnowledgeRetrievalLogQueryParams {
  page?: number;
  pageSize?: number;
  requestId?: string;
  agentCode?: string;
  status?: string;
  questionCategory?: string;
}

export interface KnowledgeRetrievalMatchedItemDto {
  knowledgeCode: string;
  title?: string | null;
  knowledgeType?: string | null;
  similarityScore?: number | null;
  isSelected?: boolean | null;
  exclusionReason?: string | null;
}

export interface KnowledgeRetrievalExcludedReasonDto {
  knowledgeCode?: string | null;
  knowledgeType?: string | null;
  reason: string;
  similarityScore?: number | null;
}

export interface KnowledgeRetrievalLogItemDto {
  publicId?: string | null;
  createdAt: string;
  requestId: string;
  agentCode?: string | null;
  agentName?: string | null;
  businessSystemCode?: string | null;
  businessSystemName?: string | null;
  dataSourceCodes: string[];
  dataSourceNames: string[];
  questionCategory?: string | null;
  matchedItems: KnowledgeRetrievalMatchedItemDto[];
  excludedReasons: KnowledgeRetrievalExcludedReasonDto[];
  embeddingDurationMs?: number | null;
  searchDurationMs?: number | null;
  totalCandidateCount?: number | null;
  selectedCount?: number | null;
  status: string;
  errorMessage?: string | null;
}

export interface KnowledgeRetrievalLogListResponseDto {
  items: KnowledgeRetrievalLogItemDto[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasNextPage: boolean;
}

export interface KnowledgeRetrievalLogFetchError {
  message: string;
  status?: number;
  isNotFound: boolean;
}

const SENSITIVE_KEY_PATTERN = /(connectionstring|password|secret|apikey|token|credential)/i;

function sanitizeString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (SENSITIVE_KEY_PATTERN.test(trimmed) && trimmed.includes('=')) {
    return '[Đã ẩn thông tin nhạy cảm]';
  }
  return trimmed;
}

function toNumberOrNull(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function toStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => sanitizeString(item))
      .filter((item): item is string => Boolean(item));
  }
  if (typeof value === 'string' && value.trim()) {
    return value
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean);
  }
  return [];
}

function pickProp(obj: Record<string, unknown>, ...keys: string[]): unknown {
  for (const key of keys) {
    if (key in obj && obj[key] !== undefined && obj[key] !== null) {
      return obj[key];
    }
    const pascalKey = key.charAt(0).toUpperCase() + key.slice(1);
    if (pascalKey in obj && obj[pascalKey] !== undefined && obj[pascalKey] !== null) {
      return obj[pascalKey];
    }
  }
  return undefined;
}

function normalizeMatchedItems(raw: unknown): KnowledgeRetrievalMatchedItemDto[] {
  if (!Array.isArray(raw)) return [];
  const results: KnowledgeRetrievalMatchedItemDto[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const knowledgeCode =
      sanitizeString(pickProp(obj, 'knowledgeCode', 'code', 'itemCode', 'patternCode')) ??
      '(Không có mã)';
    results.push({
      knowledgeCode,
      title: sanitizeString(pickProp(obj, 'title', 'name', 'knowledgeName')),
      knowledgeType: sanitizeString(
        pickProp(obj, 'knowledgeType', 'componentType', 'type', 'category'),
      ),
      similarityScore: toNumberOrNull(
        pickProp(obj, 'similarityScore', 'score', 'similarity', 'cosineSimilarity'),
      ),
      isSelected:
        typeof pickProp(obj, 'isSelected', 'selected', 'included') === 'boolean'
          ? (pickProp(obj, 'isSelected', 'selected', 'included') as boolean)
          : null,
      exclusionReason: sanitizeString(
        pickProp(obj, 'exclusionReason', 'dropReason', 'rejectReason', 'reason'),
      ),
    });
  }
  return results;
}

function normalizeExcludedReasons(raw: unknown): KnowledgeRetrievalExcludedReasonDto[] {
  if (!Array.isArray(raw)) return [];
  const results: KnowledgeRetrievalExcludedReasonDto[] = [];
  for (const entry of raw) {
    if (typeof entry === 'string' && entry.trim()) {
      results.push({ reason: entry.trim() });
      continue;
    }
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const reason =
      sanitizeString(pickProp(obj, 'reason', 'exclusionReason', 'message', 'detail')) ??
      'Bị loại bỏ khỏi ngữ cảnh';
    results.push({
      knowledgeCode: sanitizeString(pickProp(obj, 'knowledgeCode', 'code', 'itemCode')),
      knowledgeType: sanitizeString(pickProp(obj, 'knowledgeType', 'componentType', 'type')),
      reason,
      similarityScore: toNumberOrNull(pickProp(obj, 'similarityScore', 'score', 'similarity')),
    });
  }
  return results;
}

function normalizeLogItem(raw: unknown): KnowledgeRetrievalLogItemDto | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  const matchedItems = normalizeMatchedItems(
    pickProp(obj, 'matchedItems', 'matchedKnowledge', 'knowledgeItems', 'items', 'hits'),
  );
  const excludedReasons = normalizeExcludedReasons(
    pickProp(obj, 'excludedReasons', 'droppedItems', 'rejectedItems', 'exclusionReasons'),
  );

  // Bổ sung lý do loại bỏ nếu item trong matchedItems có exclusionReason nhưng excludedReasons trống
  if (excludedReasons.length === 0) {
    for (const item of matchedItems) {
      if (item.exclusionReason) {
        excludedReasons.push({
          knowledgeCode: item.knowledgeCode,
          knowledgeType: item.knowledgeType,
          reason: item.exclusionReason,
          similarityScore: item.similarityScore,
        });
      }
    }
  }

  const singleKnowledgeCode = sanitizeString(pickProp(obj, 'knowledgeCode', 'matchedCode'));
  const singleKnowledgeType = sanitizeString(pickProp(obj, 'knowledgeType', 'componentType'));
  const singleScore = toNumberOrNull(pickProp(obj, 'similarityScore', 'topScore', 'score'));

  if (matchedItems.length === 0 && singleKnowledgeCode) {
    matchedItems.push({
      knowledgeCode: singleKnowledgeCode,
      knowledgeType: singleKnowledgeType,
      similarityScore: singleScore,
      isSelected: true,
    });
  }

  const singleDataSourceCode = sanitizeString(pickProp(obj, 'dataSourceCode'));
  const singleDataSourceName = sanitizeString(pickProp(obj, 'dataSourceName'));
  const dataSourceCodes = toStringArray(pickProp(obj, 'dataSourceCodes', 'dataSources'));
  const dataSourceNames = toStringArray(pickProp(obj, 'dataSourceNames'));

  if (singleDataSourceCode && !dataSourceCodes.includes(singleDataSourceCode)) {
    dataSourceCodes.push(singleDataSourceCode);
  }
  if (singleDataSourceName && !dataSourceNames.includes(singleDataSourceName)) {
    dataSourceNames.push(singleDataSourceName);
  }

  return {
    publicId: sanitizeString(pickProp(obj, 'publicId', 'id')),
    createdAt:
      sanitizeString(pickProp(obj, 'createdAt', 'timestamp', 'executedAt')) ??
      new Date().toISOString(),
    requestId: sanitizeString(pickProp(obj, 'requestId', 'clientRequestId')) ?? '-',
    agentCode: sanitizeString(pickProp(obj, 'agentCode')),
    agentName: sanitizeString(pickProp(obj, 'agentName')),
    businessSystemCode: sanitizeString(pickProp(obj, 'businessSystemCode', 'systemCode')),
    businessSystemName: sanitizeString(pickProp(obj, 'businessSystemName', 'systemName')),
    dataSourceCodes,
    dataSourceNames,
    questionCategory: sanitizeString(pickProp(obj, 'questionCategory', 'category')),
    matchedItems,
    excludedReasons,
    embeddingDurationMs: toNumberOrNull(
      pickProp(obj, 'embeddingDurationMs', 'embeddingTimeMs', 'embeddingMs'),
    ),
    searchDurationMs: toNumberOrNull(
      pickProp(obj, 'searchDurationMs', 'retrievalDurationMs', 'qdrantSearchMs', 'searchTimeMs'),
    ),
    totalCandidateCount: toNumberOrNull(pickProp(obj, 'totalCandidateCount', 'candidateCount')),
    selectedCount: toNumberOrNull(pickProp(obj, 'selectedCount', 'usedCount')),
    status: sanitizeString(pickProp(obj, 'status', 'outcome')) ?? 'Unknown',
    errorMessage: sanitizeString(pickProp(obj, 'errorMessage', 'failureReason')),
  };
}

export function getRetrievalLogErrorInfo(err: unknown): KnowledgeRetrievalLogFetchError {
  if (err instanceof ApiRequestError) {
    if (err.status === 404) {
      return {
        status: 404,
        isNotFound: true,
        message:
          'Endpoint nhật ký truy xuất kiến thức (/api/admin/knowledge-retrieval/logs) chưa được kích hoạt trên máy chủ Backend hiện tại.',
      };
    }
    if (err.status === 403) {
      return {
        status: 403,
        isNotFound: false,
        message: 'Chỉ System Admin mới có quyền xem nhật ký truy xuất kiến thức.',
      };
    }
    return {
      status: err.status,
      isNotFound: false,
      message: err.message || 'Không thể tải nhật ký truy xuất kiến thức.',
    };
  }
  return {
    isNotFound: false,
    message:
      err instanceof Error ? err.message : 'Không thể tải nhật ký truy xuất kiến thức.',
  };
}

export const aiKnowledgeRetrievalLogService = {
  async getLogs(
    params: KnowledgeRetrievalLogQueryParams = {},
    signal?: AbortSignal,
  ): Promise<KnowledgeRetrievalLogListResponseDto> {
    const page = params.page ?? 1;
    const pageSize = params.pageSize ?? 20;

    const { data } = await vaiHttpClient.get<Record<string, unknown>>(
      '/admin/knowledge-retrieval/logs',
      {
        signal,
        params: {
          page,
          pageSize,
          requestId: params.requestId?.trim() || undefined,
          agentCode: params.agentCode?.trim() || undefined,
          status: params.status?.trim() || undefined,
          questionCategory: params.questionCategory?.trim() || undefined,
        },
      },
    );

    const rawObj = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
    const rawItems = Array.isArray(rawObj.items)
      ? rawObj.items
      : Array.isArray(rawObj.data)
        ? rawObj.data
        : Array.isArray(data)
          ? data
          : [];

    const items = rawItems
      .map(normalizeLogItem)
      .filter((item): item is KnowledgeRetrievalLogItemDto => item !== null);

    const totalCount = toNumberOrNull(rawObj.totalCount) ?? items.length;
    const resolvedPageSize = toNumberOrNull(rawObj.pageSize) ?? pageSize;
    const totalPages =
      toNumberOrNull(rawObj.totalPages) ??
      Math.max(1, Math.ceil(totalCount / Math.max(1, resolvedPageSize)));
    const resolvedPage = toNumberOrNull(rawObj.page) ?? page;

    return {
      items,
      page: resolvedPage,
      pageSize: resolvedPageSize,
      totalCount,
      totalPages,
      hasNextPage:
        typeof rawObj.hasNextPage === 'boolean'
          ? rawObj.hasNextPage
          : resolvedPage < totalPages,
    };
  },
};
