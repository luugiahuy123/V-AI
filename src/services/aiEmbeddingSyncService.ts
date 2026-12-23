import { ApiRequestError, vaiHttpClient } from '@/lib/axios';
import type { BadgeVariant } from '@/components/ui';
import type { KnowledgePagedListDto } from './aiKnowledgeCatalogService';

// ============================================================
// HELPERS & META
// ============================================================

const GUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidGuid(value?: string | null): value is string {
  return typeof value === 'string' && GUID_REGEX.test(value.trim());
}

export const EMBEDDING_SYNC_STATUS_META: Record<string, { label: string; variant: BadgeVariant }> = {
  NotIndexed: { label: 'Chưa lập chỉ mục', variant: 'default' },
  Pending: { label: 'Chờ xử lý', variant: 'warning' },
  Processing: { label: 'Đang xử lý', variant: 'primary' },
  Indexed: { label: 'Đã đồng bộ', variant: 'success' },
  Synced: { label: 'Đã đồng bộ', variant: 'success' },
  Failed: { label: 'Thất bại', variant: 'danger' },
  Outdated: { label: 'Lỗi thời', variant: 'warning' },
  Deleted: { label: 'Đã thu hồi', variant: 'default' },
};

export const OUTBOX_STATUS_META: Record<string, { label: string; variant: BadgeVariant }> = {
  Pending: { label: 'Chờ xử lý', variant: 'warning' },
  Processing: { label: 'Đang xử lý', variant: 'primary' },
  Completed: { label: 'Hoàn thành', variant: 'success' },
  Failed: { label: 'Thất bại', variant: 'danger' },
};

export const EMBEDDING_OBJECT_TYPE_LABELS: Record<string, string> = {
  BusinessKnowledge: 'Kiến thức nghiệp vụ',
  DataDictionary: 'Từ điển dữ liệu',
  QueryPattern: 'Mẫu truy vấn',
  BusinessDomain: 'Danh mục nghiệp vụ',
};

export type VectorStoreUiState =
  | 'uninitialized'
  | 'ready'
  | 'incompatible'
  | 'disconnected'
  | 'system_disabled'
  | 'sync_error';

export function isGlobalKnowledgeStore(col: SystemQdrantCollectionDto): boolean {
  return (
    col.collectionName === 'vai_global_knowledge' ||
    !isValidGuid(col.businessSystemPublicId)
  );
}

export function getVectorStoreDisplayName(col: SystemQdrantCollectionDto): string {
  if (col.collectionName === 'vai_global_knowledge') {
    return 'Kiến thức dùng chung';
  }
  return col.systemName || col.systemCode || col.collectionName || 'Kho vector';
}

export function resolveVectorStoreState(col: SystemQdrantCollectionDto): {
  state: VectorStoreUiState;
  label: string;
  variant: BadgeVariant;
} {
  const conn = (col.connectionStatus || '').toLowerCase();
  if (
    conn === 'unreachable' ||
    conn === 'disconnected' ||
    conn === 'offline' ||
    conn === 'error'
  ) {
    return { state: 'disconnected', label: 'Mất kết nối', variant: 'danger' };
  }
  if (col.collectionExists && !col.isCompatible) {
    return { state: 'incompatible', label: 'Không tương thích', variant: 'danger' };
  }
  if (!col.collectionExists) {
    return { state: 'uninitialized', label: 'Chưa khởi tạo', variant: 'warning' };
  }
  if (!isGlobalKnowledgeStore(col) && !col.systemIsEnabled) {
    return { state: 'system_disabled', label: 'Hệ thống đang tắt', variant: 'default' };
  }
  if (col.failedObjectsCount > 0) {
    return { state: 'sync_error', label: 'Có lỗi đồng bộ', variant: 'warning' };
  }
  return { state: 'ready', label: 'Sẵn sàng', variant: 'success' };
}

export function isIncompatibleCollectionError(err: unknown): boolean {
  if (err instanceof ApiRequestError) {
    if (err.status === 409) return true;
    if (err.code === 'QDRANT_COLLECTION_INCOMPATIBLE') return true;
    if (err.message.toUpperCase().includes('QDRANT_COLLECTION_INCOMPATIBLE')) return true;
  }
  return false;
}

// ============================================================
// DTOs
// ============================================================

export interface EmbeddingServiceStatusDto {
  isReachable: boolean;
  isReady: boolean;
  status?: string | null;
  model?: string | null;
  revision?: string | null;
  dimension?: number | null;
  maxTokens?: number | null;
  maxBatch?: number | null;
  latencyMs: number;
  errorMessage?: string | null;
}

export interface QdrantServiceStatusDto {
  isReachable: boolean;
  isReady: boolean;
  status?: string | null;
  version?: string | null;
  latencyMs: number;
  errorMessage?: string | null;
}

export interface EmbeddingInfrastructureStatusDto {
  embedding: EmbeddingServiceStatusDto;
  qdrant: QdrantServiceStatusDto;
  checkedAtUtc: string;
}

export interface SystemQdrantCollectionDto {
  businessSystemPublicId: string | null;
  systemCode: string | null;
  systemName: string | null;
  collectionName: string;
  systemIsEnabled: boolean;
  collectionExists: boolean;
  isCompatible: boolean;
  vectorDimension: number | null;
  distance: string | null;
  pointsCount: number;
  businessDomainPointsCount: number;
  businessKnowledgePointsCount: number;
  dataDictionaryPointsCount: number;
  queryPatternPointsCount: number;
  totalKnowledgeObjects: number;
  indexedObjectsCount: number;
  pendingObjectsCount: number;
  failedObjectsCount: number;
  lastSyncedAt: string | null;
  connectionStatus: string | null;
  errorMessage: string | null;
}

export interface EnsureCollectionsResponseDto {
  collections?: SystemQdrantCollectionDto[] | null;
  createdCount: number;
  message?: string | null;
}

export interface EmbeddingSyncStatusSummaryDto {
  totalKnowledgeObjects: number;
  indexableObjects: number;
  totalVectorsInQdrant: number;
  totalTracked: number;
  notIndexedCount: number;
  pendingCount: number;
  processingCount: number;
  indexedCount: number;
  failedCount: number;
  outdatedCount: number;
  deletedCount: number;
  outboxPendingCount: number;
  outboxProcessingCount: number;
  outboxFailedCount: number;
  completionRatePercent: number;
  lastSyncedAt?: string | null;
}

export interface EmbeddingSyncStateDto {
  publicId: string;
  objectType?: string | null;
  objectCode?: string | null;
  systemCode?: string | null;
  entityPublicId?: string | null;
  qdrantCollectionName?: string | null;
  chunkCount: number;
  vectorDimension?: number | null;
  contentHash?: string | null;
  syncStatus?: string | null;
  retryCount: number;
  lastError?: string | null;
  embeddingModelName?: string | null;
  embeddingModelVersion?: string | null;
  contentBuilderVersion?: string | null;
  lastSyncedAt?: string | null;
  updatedAt: string;
}

export interface EmbeddingOutboxItemDto {
  publicId: string;
  objectType?: string | null;
  objectCode?: string | null;
  systemCode?: string | null;
  entityPublicId?: string | null;
  operation?: string | null;
  qdrantCollectionName?: string | null;
  pointId?: string | null;
  contentHash?: string | null;
  status?: string | null;
  retryCount: number;
  lastError?: string | null;
  createdAt: string;
  nextRetryAt?: string | null;
  processedAt?: string | null;
}

export interface TriggerReindexRequest {
  businessSystemPublicId?: string | null;
  systemCode?: string | null;
  objectType?: string | null;
  entityPublicId?: string | null;
  confirmFullReindex: boolean;
}

export interface TriggerReindexResponse {
  enqueuedCount: number;
  message?: string | null;
}

export interface ConsistencyAuditResultDto {
  checkedAtUtc: string;
  indexableSqlCount: number;
  trackedSyncCount: number;
  missingInQdrantCount: number;
  outdatedCount: number;
  orphanInQdrantCount: number;
  missingObjectCodes?: string[] | null;
  outdatedObjectCodes?: string[] | null;
  orphanPointIds?: string[] | null;
}

export interface TestEmbeddingResponseDto {
  model?: string | null;
  modelVersion?: string | null;
  dimension: number;
  latencyMs: number;
  status?: string | null;
  sampleVectorPreview?: number[] | null;
}

// ============================================================
// NORMALIZER
// ============================================================

function asRec(val: unknown): Record<string, unknown> {
  return val && typeof val === 'object' ? (val as Record<string, unknown>) : {};
}

function readStr(r: Record<string, unknown>, ...keys: string[]): string | null {
  for (const k of keys) {
    const v = r[k];
    if (typeof v === 'string' && v.trim() !== '') return v;
  }
  return null;
}

function readBool(r: Record<string, unknown>, fallback: boolean, ...keys: string[]): boolean {
  for (const k of keys) {
    if (typeof r[k] === 'boolean') return r[k] as boolean;
  }
  return fallback;
}

function readNum(r: Record<string, unknown>, fallback: number, ...keys: string[]): number {
  for (const k of keys) {
    const v = r[k];
    if (typeof v === 'number' && Number.isFinite(v)) return v;
  }
  return fallback;
}

function readNullableNum(r: Record<string, unknown>, ...keys: string[]): number | null {
  for (const k of keys) {
    const v = r[k];
    if (typeof v === 'number' && Number.isFinite(v)) return v;
  }
  return null;
}

export function normalizeSystemCollection(raw: unknown): SystemQdrantCollectionDto {
  const r = asRec(raw);
  return {
    businessSystemPublicId: readStr(r, 'businessSystemPublicId', 'systemPublicId'),
    systemCode: readStr(r, 'systemCode'),
    systemName: readStr(r, 'systemName'),
    collectionName: readStr(r, 'collectionName') || '—',
    systemIsEnabled: readBool(r, true, 'systemIsEnabled'),
    collectionExists: readBool(r, false, 'collectionExists', 'exists'),
    isCompatible: readBool(r, true, 'isCompatible'),
    vectorDimension: readNullableNum(r, 'vectorDimension'),
    distance: readStr(r, 'distance'),
    pointsCount: readNum(r, 0, 'pointsCount'),
    businessDomainPointsCount: readNum(r, 0, 'businessDomainPointsCount'),
    businessKnowledgePointsCount: readNum(r, 0, 'businessKnowledgePointsCount'),
    dataDictionaryPointsCount: readNum(r, 0, 'dataDictionaryPointsCount'),
    queryPatternPointsCount: readNum(r, 0, 'queryPatternPointsCount'),
    totalKnowledgeObjects: readNum(r, 0, 'totalKnowledgeObjects'),
    indexedObjectsCount: readNum(r, 0, 'indexedObjectsCount'),
    pendingObjectsCount: readNum(r, 0, 'pendingObjectsCount'),
    failedObjectsCount: readNum(r, 0, 'failedObjectsCount'),
    lastSyncedAt: readStr(r, 'lastSyncedAt'),
    connectionStatus: readStr(r, 'connectionStatus', 'status'),
    errorMessage: readStr(r, 'errorMessage', 'compatibilityMessage'),
  };
}

// ============================================================
// SERVICE METHODS
// ============================================================

export const aiEmbeddingSyncService = {
  async getInfrastructure(signal?: AbortSignal): Promise<EmbeddingInfrastructureStatusDto> {
    const { data } = await vaiHttpClient.get<EmbeddingInfrastructureStatusDto>(
      '/settings/ai/knowledge-embedding-sync/infrastructure',
      { signal },
    );
    return data;
  },

  async getStatus(signal?: AbortSignal): Promise<EmbeddingSyncStatusSummaryDto> {
    const { data } = await vaiHttpClient.get<EmbeddingSyncStatusSummaryDto>(
      '/settings/ai/knowledge-embedding-sync/status',
      { signal },
    );
    return data;
  },

  async getCollections(signal?: AbortSignal): Promise<SystemQdrantCollectionDto[]> {
    const { data } = await vaiHttpClient.get<unknown[]>(
      '/settings/ai/knowledge-embedding-sync/collections',
      { signal },
    );
    return Array.isArray(data) ? data.map(normalizeSystemCollection) : [];
  },

  async getCollectionDetail(
    systemPublicId: string,
    signal?: AbortSignal,
  ): Promise<SystemQdrantCollectionDto> {
    if (!isValidGuid(systemPublicId)) {
      throw new ApiRequestError('Mã định danh hệ thống không hợp lệ.');
    }
    const { data } = await vaiHttpClient.get<unknown>(
      `/settings/ai/knowledge-embedding-sync/collections/${systemPublicId}`,
      { signal },
    );
    return normalizeSystemCollection(data);
  },

  async ensureSystemCollection(systemPublicId: string): Promise<SystemQdrantCollectionDto> {
    if (!isValidGuid(systemPublicId)) {
      throw new ApiRequestError('Không thể khởi tạo kho vector vì thiếu mã hệ thống hợp lệ.');
    }
    const { data } = await vaiHttpClient.post<unknown>(
      `/settings/ai/knowledge-embedding-sync/collections/${systemPublicId}/ensure`,
    );
    return normalizeSystemCollection(data);
  },

  async ensureAllMissingCollections(): Promise<EnsureCollectionsResponseDto> {
    const { data } = await vaiHttpClient.post<{
      collections?: unknown[];
      createdCount?: number;
      message?: string | null;
    }>('/settings/ai/knowledge-embedding-sync/collections/ensure');
    return {
      createdCount: data?.createdCount ?? 0,
      message: data?.message ?? null,
      collections: Array.isArray(data?.collections)
        ? data.collections.map(normalizeSystemCollection)
        : null,
    };
  },

  async getJobs(
    params: {
      keyword?: string;
      systemCode?: string;
      objectType?: string;
      status?: string;
      page?: number;
      pageSize?: number;
    } = {},
    signal?: AbortSignal,
  ): Promise<KnowledgePagedListDto<EmbeddingSyncStateDto>> {
    const query: Record<string, unknown> = {
      Page: params.page ?? 1,
      PageSize: params.pageSize ?? 20,
    };
    if (params.keyword?.trim()) query.Keyword = params.keyword.trim();
    if (params.systemCode && params.systemCode !== 'all') query.SystemCode = params.systemCode;
    if (params.objectType && params.objectType !== 'all') query.ObjectType = params.objectType;
    if (params.status && params.status !== 'all') query.Status = params.status;

    const { data } = await vaiHttpClient.get<KnowledgePagedListDto<EmbeddingSyncStateDto>>(
      '/settings/ai/knowledge-embedding-sync/jobs',
      { params: query, signal },
    );
    return {
      page: data?.page ?? 1,
      pageSize: data?.pageSize ?? (params.pageSize ?? 20),
      totalCount: data?.totalCount ?? 0,
      totalPages: data?.totalPages ?? 1,
      items: data?.items ?? [],
    };
  },

  async triggerReindex(payload: TriggerReindexRequest): Promise<TriggerReindexResponse> {
    const { data } = await vaiHttpClient.post<TriggerReindexResponse>(
      '/settings/ai/knowledge-embedding-sync/reindex',
      payload,
    );
    return data;
  },

  async getOutbox(
    params: { status?: string; systemCode?: string; page?: number; pageSize?: number } = {},
    signal?: AbortSignal,
  ): Promise<KnowledgePagedListDto<EmbeddingOutboxItemDto>> {
    const query: Record<string, unknown> = {
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 20,
    };
    if (params.status && params.status !== 'all') query.status = params.status;
    if (params.systemCode && params.systemCode !== 'all') query.systemCode = params.systemCode;

    const { data } = await vaiHttpClient.get<KnowledgePagedListDto<EmbeddingOutboxItemDto>>(
      '/settings/ai/knowledge-embedding-sync/outbox',
      { params: query, signal },
    );
    return {
      page: data?.page ?? 1,
      pageSize: data?.pageSize ?? (params.pageSize ?? 20),
      totalCount: data?.totalCount ?? 0,
      totalPages: data?.totalPages ?? 1,
      items: data?.items ?? [],
    };
  },

  async retryOutboxItem(publicId: string): Promise<boolean> {
    const { data } = await vaiHttpClient.post<boolean>(
      `/settings/ai/knowledge-embedding-sync/outbox/${publicId}/retry`,
    );
    return Boolean(data);
  },

  async runConsistencyAudit(
    businessSystemPublicId?: string,
    signal?: AbortSignal,
  ): Promise<ConsistencyAuditResultDto> {
    const params = isValidGuid(businessSystemPublicId)
      ? { businessSystemPublicId }
      : undefined;
    const { data } = await vaiHttpClient.get<ConsistencyAuditResultDto>(
      '/settings/ai/knowledge-embedding-sync/audit',
      { params, signal },
    );
    return data;
  },

  async testEmbedding(text: string): Promise<TestEmbeddingResponseDto> {
    const { data } = await vaiHttpClient.post<TestEmbeddingResponseDto>(
      '/settings/ai/knowledge-embedding-sync/test-embedding',
      { text },
    );
    return data;
  },
};
