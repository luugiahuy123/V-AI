import { ApiRequestError, vaiHttpClient } from '@/lib/axios';
import type { BadgeVariant } from '@/components/ui';

// ============================================================
// ENUMS, CONSTANTS & META MAPS
// ============================================================

export type KnowledgeTypeValue =
  | 'Term'
  | 'BusinessRule'
  | 'Formula'
  | 'Condition'
  | 'Process'
  | 'Policy'
  | string;

export type KnowledgePriorityValue = 'Critical' | 'High' | 'Medium' | 'Low' | string;

export type KnowledgeStatusValue = 'Draft' | 'Published' | 'Archived' | string;

export type KnowledgeVerificationLevelValue =
  | 'VerifiedFromSource'
  | 'InferredNeedsReview'
  | 'BusinessConfirmed'
  | 'Verified'
  | 'Reviewed'
  | 'Unverified'
  | 'Draft'
  | string;

export type KnowledgeScopeTypeValue =
  | 'Global'
  | 'BusinessSystem'
  | 'DataSource'
  | 'Agent'
  | string;

export type ImportDiffClassificationValue =
  | 'New'
  | 'Modified'
  | 'Unchanged'
  | 'PotentiallyObsolete'
  | 'Invalid'
  | 'Conflict'
  | string;

export const KNOWLEDGE_TYPE_META: Record<string, { label: string; variant: BadgeVariant }> = {
  Term: { label: 'Thuật ngữ', variant: 'primary' },
  BusinessRule: { label: 'Quy tắc nghiệp vụ', variant: 'warning' },
  Formula: { label: 'Công thức', variant: 'success' },
  Condition: { label: 'Điều kiện', variant: 'outline' },
  Process: { label: 'Quy trình', variant: 'default' },
  Policy: { label: 'Chính sách', variant: 'danger' },
};

export const KNOWLEDGE_PRIORITY_META: Record<string, { label: string; variant: BadgeVariant }> = {
  Critical: { label: 'Rất cao', variant: 'danger' },
  High: { label: 'Cao', variant: 'warning' },
  Medium: { label: 'Trung bình', variant: 'primary' },
  Low: { label: 'Thấp', variant: 'default' },
};

export const KNOWLEDGE_STATUS_META: Record<string, { label: string; variant: BadgeVariant }> = {
  Draft: { label: 'Bản nháp', variant: 'warning' },
  Published: { label: 'Đã xuất bản', variant: 'success' },
  Archived: { label: 'Đã lưu trữ', variant: 'default' },
};

export const VERIFICATION_LEVEL_META: Record<string, { label: string; variant: BadgeVariant }> = {
  VerifiedFromSource: { label: 'Đã xác minh từ mã nguồn', variant: 'success' },
  InferredNeedsReview: { label: 'Cần xác minh nghiệp vụ', variant: 'warning' },
  BusinessConfirmed: { label: 'Đã xác nhận nghiệp vụ', variant: 'primary' },
  Verified: { label: 'Đã xác minh', variant: 'success' },
  Reviewed: { label: 'Đã rà soát', variant: 'primary' },
  Unverified: { label: 'Chưa xác minh', variant: 'warning' },
  Draft: { label: 'Chưa xác minh', variant: 'default' },
};

export const KNOWLEDGE_SCOPE_TYPE_LABELS: Record<string, string> = {
  Global: 'Toàn hệ thống',
  BusinessSystem: 'Hệ thống nghiệp vụ',
  DataSource: 'Nguồn dữ liệu',
  Agent: 'Trợ lý AI',
};

export const DIFF_CLASSIFICATION_META: Record<string, { label: string; variant: BadgeVariant }> = {
  New: { label: 'Mới', variant: 'success' },
  Modified: { label: 'Thay đổi', variant: 'primary' },
  Unchanged: { label: 'Không thay đổi', variant: 'default' },
  PotentiallyObsolete: { label: 'Có khả năng lỗi thời', variant: 'warning' },
  Invalid: { label: 'Không hợp lệ', variant: 'danger' },
  Conflict: { label: 'Xung đột', variant: 'danger' },
};

export const IMPORT_STATUS_META: Record<string, { label: string; variant: BadgeVariant }> = {
  PendingReview: { label: 'Chờ xác nhận', variant: 'warning' },
  Previewed: { label: 'Đã kiểm tra', variant: 'warning' },
  PartiallyApplied: { label: 'Đã xử lý một phần', variant: 'primary' },
  Applied: { label: 'Đã áp dụng', variant: 'success' },
  Approved: { label: 'Đã phê duyệt', variant: 'success' },
  Confirmed: { label: 'Đã nhập nháp', variant: 'primary' },
  Rejected: { label: 'Đã từ chối', variant: 'danger' },
  Failed: { label: 'Thất bại', variant: 'danger' },
};

export function getKnowledgeErrorMessage(err: unknown, fallback = 'Đã xảy ra lỗi khi xử lý kiến thức.'): string {
  if (err instanceof ApiRequestError) {
    return err.message || fallback;
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

// ============================================================
// DTOs — MATCHING SWAGGER CONTRACT
// ============================================================

export interface KnowledgeSourceEvidenceDto {
  filePath?: string | null;
  symbol?: string | null;
  lineRange?: string | null;
  excerptSummary?: string | null;
}

export interface BusinessKnowledgeContentSnapshotDto {
  knowledgeCode?: string | null;
  module?: string | null;
  title?: string | null;
  knowledgeType?: KnowledgeTypeValue | null;
  term?: string | null;
  description?: string | null;
  businessRule?: string | null;
  formula?: string | null;
  applicableConditions?: string[] | null;
  exceptions?: string[] | null;
  keywords?: string[] | null;
  aliases?: string[] | null;
  businessCodes?: string[] | null;
  relatedDataSourceCodes?: string[] | null;
  priority?: KnowledgePriorityValue | null;
  verificationLevel?: KnowledgeVerificationLevelValue | null;
  sourceEvidence?: KnowledgeSourceEvidenceDto[] | null;
  versionLabel?: string | null;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
}

export interface BusinessKnowledgeScopeDto {
  scopeType?: KnowledgeScopeTypeValue | null;
  targetPublicId?: string | null;
  targetCode?: string | null;
  targetName?: string | null;
}

export interface BusinessKnowledgeScopeInputDto {
  scopeType?: KnowledgeScopeTypeValue | null;
  targetPublicId?: string | null;
}

export interface BusinessKnowledgeSummaryDto {
  publicId: string;
  knowledgeCode?: string | null;
  module?: string | null;
  title?: string | null;
  knowledgeType?: KnowledgeTypeValue | null;
  term?: string | null;
  priority?: KnowledgePriorityValue | null;
  verificationLevel?: KnowledgeVerificationLevelValue | null;
  status?: KnowledgeStatusValue | null;
  isManuallyEdited: boolean;
  currentDraftVersionNumber: number;
  publishedVersionNumber?: number | null;
  hasUnpublishedDraftChanges: boolean;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  scopes?: BusinessKnowledgeScopeDto[] | null;
  isDeleted: boolean;
  updatedAt: string;
  updatedByEmployeeCode?: string | null;
}

export interface BusinessKnowledgeListResponseDto {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  items: BusinessKnowledgeSummaryDto[];
}

export interface BusinessKnowledgeDetailDto {
  publicId: string;
  knowledgeCode?: string | null;
  status?: KnowledgeStatusValue | null;
  isManuallyEdited: boolean;
  currentDraftVersionNumber: number;
  publishedVersionNumber?: number | null;
  hasUnpublishedDraftChanges: boolean;
  draftContent: BusinessKnowledgeContentSnapshotDto;
  publishedContent?: BusinessKnowledgeContentSnapshotDto | null;
  scopes?: BusinessKnowledgeScopeDto[] | null;
  isDeleted: boolean;
  deletedAt?: string | null;
  deletedByEmployeeCode?: string | null;
  createdAt: string;
  updatedAt: string;
  createdByEmployeeCode?: string | null;
  updatedByEmployeeCode?: string | null;
}

export interface CreateBusinessKnowledgeRequestDto {
  knowledgeCode?: string | null;
  module?: string | null;
  title?: string | null;
  knowledgeType?: string | null;
  term?: string | null;
  description?: string | null;
  businessRule?: string | null;
  formula?: string | null;
  applicableConditions?: string[] | null;
  exceptions?: string[] | null;
  keywords?: string[] | null;
  aliases?: string[] | null;
  priority?: string | null;
  verificationLevel?: string | null;
  sourceEvidence?: KnowledgeSourceEvidenceDto[] | null;
  versionLabel?: string | null;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  scopes?: BusinessKnowledgeScopeInputDto[] | null;
  changeSummary?: string | null;
}

export type UpdateBusinessKnowledgeRequestDto = Omit<CreateBusinessKnowledgeRequestDto, 'knowledgeCode'>;

export interface BusinessKnowledgeVersionDto {
  versionNumber: number;
  lifecycleState?: string | null;
  sourceType?: string | null;
  importPublicId?: string | null;
  changeSummary?: string | null;
  snapshot: BusinessKnowledgeContentSnapshotDto;
  createdAt: string;
  createdByEmployeeCode?: string | null;
  approvedAt?: string | null;
  approvedByEmployeeCode?: string | null;
}

export interface BusinessKnowledgeFieldDiffDto {
  fieldName?: string | null;
  beforeValue?: string | null;
  afterValue?: string | null;
}

export interface BusinessKnowledgeVersionCompareDto {
  knowledgePublicId: string;
  knowledgeCode?: string | null;
  fromVersionNumber: number;
  toVersionNumber: number;
  changes?: BusinessKnowledgeFieldDiffDto[] | null;
}

export interface KnowledgeImportValidationErrorDto {
  jsonPath?: string | null;
  errorCode?: string | null;
  message?: string | null;
  severity?: 'Error' | 'Warning' | string | null;
}

export interface UnsupportedPackageComponentDto {
  type?: string | null;
  filePath?: string | null;
  dataSourceCode?: string | null;
  targetStage?: string | null;
  message?: string | null;
}

export interface KnowledgeImportItemPreviewDto {
  itemId: number;
  itemIndex: number;
  componentType?: string | null;
  knowledgeCode?: string | null;
  diffClassification?: ImportDiffClassificationValue | null;
  existingKnowledgePublicId?: string | null;
  hasManualEditWarning: boolean;
  reviewStatus?: string | null;
  beforeSnapshot?: BusinessKnowledgeContentSnapshotDto | Record<string, unknown> | null;
  afterSnapshot?: BusinessKnowledgeContentSnapshotDto | Record<string, unknown> | null;
  componentBeforeSnapshot?: Record<string, unknown> | null;
  componentAfterSnapshot?: Record<string, unknown> | null;
  beforeSnapshotJson?: string | null;
  afterSnapshotJson?: string | null;
  diffFields?: BusinessKnowledgeFieldDiffDto[] | null;
  validationErrors?: KnowledgeImportValidationErrorDto[] | null;
  warnings?: KnowledgeImportValidationErrorDto[] | null;
  sourceEvidence?: KnowledgeSourceEvidenceDto[] | null;
  appliedVersionNumber?: number | null;
}

export function getImportItemErrors(
  item: KnowledgeImportItemPreviewDto,
): KnowledgeImportValidationErrorDto[] {
  return (item.validationErrors ?? []).filter(
    (err) => (err.severity || '').toLowerCase() !== 'warning',
  );
}

export function getImportItemWarnings(
  item: KnowledgeImportItemPreviewDto,
): KnowledgeImportValidationErrorDto[] {
  const fromValidation = (item.validationErrors ?? []).filter(
    (err) => (err.severity || '').toLowerCase() === 'warning',
  );
  const combined = [...(item.warnings ?? []), ...fromValidation];
  const seen = new Set<string>();
  return combined.filter((w) => {
    const key = `${w.jsonPath ?? ''}|${w.errorCode ?? ''}|${w.message ?? ''}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function isInferredNeedsReview(level?: string | null): boolean {
  return (level || '').trim().toLowerCase() === 'inferredneedsreview';
}

export function extractItemVerificationLevel(item: KnowledgeImportItemPreviewDto): string | null {
  const candidates = [
    item.componentAfterSnapshot,
    item.afterSnapshot,
    item.componentBeforeSnapshot,
    item.beforeSnapshot,
  ];
  for (const cand of candidates) {
    if (cand && typeof cand === 'object') {
      const rec = cand as Record<string, unknown>;
      const val = rec.verificationLevel ?? rec.VerificationLevel;
      if (typeof val === 'string' && val.trim() !== '') {
        return val.trim();
      }
    }
  }
  return null;
}

export interface KnowledgePackageImportDetailDto {
  importPublicId: string;
  systemPublicId?: string | null;
  systemCode?: string | null;
  systemName?: string | null;
  fileName?: string | null;
  packageFormat?: string | null;
  schemaVersion?: string | null;
  sourceVersion?: string | null;
  gitCommit?: string | null;
  isFullScopeSnapshot: boolean;
  status?: string | null;
  totalItemCount: number;
  validItemCount: number;
  invalidItemCount: number;
  warningCount?: number;
  newCount: number;
  modifiedCount: number;
  unchangedCount: number;
  potentiallyObsoleteCount: number;
  conflictCount: number;
  unsupportedComponents?: UnsupportedPackageComponentDto[] | null;
  items?: KnowledgeImportItemPreviewDto[] | null;
  createdAt: string;
  createdByEmployeeCode?: string | null;
  appliedAt?: string | null;
  appliedByEmployeeCode?: string | null;
}

export interface KnowledgePackageImportHistoryItemDto {
  importPublicId: string;
  systemCode?: string | null;
  systemName?: string | null;
  fileName?: string | null;
  packageFormat?: string | null;
  sourceVersion?: string | null;
  isFullScopeSnapshot: boolean;
  status?: string | null;
  totalItemCount: number;
  validItemCount: number;
  invalidItemCount: number;
  warningCount?: number;
  newCount: number;
  modifiedCount: number;
  createdAt: string;
  createdByEmployeeCode?: string | null;
  appliedAt?: string | null;
}

export interface KnowledgePackageImportListResponseDto {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  items: KnowledgePackageImportHistoryItemDto[];
}

export interface ConfirmKnowledgeImportRequestDto {
  itemIds?: number[];
  confirmManualOverride: boolean;
  publishImmediately: boolean;
}

export interface RejectKnowledgeImportRequestDto {
  itemIds?: number[];
  reason?: string;
}

export interface KnowledgeImportActionItemFailureDto {
  itemId: number;
  knowledgeCode?: string | null;
  reasonCode?: string | null;
  reason?: string | null;
}

export interface KnowledgeImportActionResultDto {
  importPublicId: string;
  importStatus?: string | null;
  requestedCount: number;
  succeededCount: number;
  skippedCount: number;
  failedCount: number;
  failures?: KnowledgeImportActionItemFailureDto[] | null;
}

export interface MatchedKnowledgeItemDto {
  knowledgePublicId: string;
  knowledgeCode?: string | null;
  module?: string | null;
  title?: string | null;
  knowledgeType?: string | null;
  priority?: string | null;
  publishedVersionNumber: number;
  versionLabel?: string | null;
  selectionReason?: string | null;
  relevanceScore: number;
  estimatedChars: number;
  estimatedTokens: number;
  formattedPromptBlock?: string | null;
  sourceEvidence?: KnowledgeSourceEvidenceDto[] | null;
}

export interface KnowledgeTestRequestDto {
  agentPublicId: string;
  systemPublicId?: string | null;
  question: string;
}

export interface KnowledgeDryRunResponseDto {
  agentPublicId: string;
  agentCode?: string | null;
  agentName?: string | null;
  question?: string | null;
  totalCandidateCount: number;
  selectedCount: number;
  totalEstimatedChars: number;
  totalEstimatedTokens: number;
  budgetTruncated: boolean;
  conflictNotes?: string[] | null;
  selectedItems?: MatchedKnowledgeItemDto[] | null;
}

export interface KnowledgeSandboxTestResponseDto {
  agentPublicId: string;
  agentCode?: string | null;
  agentName?: string | null;
  question?: string | null;
  answer?: string | null;
  providerCode?: string | null;
  modelCode?: string | null;
  modelDisplayName?: string | null;
  inputTokens?: number | null;
  outputTokens?: number | null;
  totalTokens?: number | null;
  durationMs: number;
  conflictNotes?: string[] | null;
  usedKnowledgeItems?: MatchedKnowledgeItemDto[] | null;
}

export interface GetKnowledgeParams {
  page?: number;
  pageSize?: number;
  search?: string;
  knowledgeType?: string;
  priority?: string;
  status?: string;
  module?: string;
  systemPublicId?: string;
  dataSourcePublicId?: string;
  agentPublicId?: string;
  includeDeleted?: boolean;
}

// ============================================================
// SERVICE METHODS
// ============================================================

export const aiKnowledgeService = {
  async getKnowledgeList(
    params: GetKnowledgeParams = {},
    signal?: AbortSignal,
  ): Promise<BusinessKnowledgeListResponseDto> {
    const query: Record<string, unknown> = {
      Page: params.page ?? 1,
      PageSize: params.pageSize ?? 20,
      IncludeDeleted: params.includeDeleted ?? false,
    };
    if (params.search?.trim()) query.Search = params.search.trim();
    if (params.knowledgeType && params.knowledgeType !== 'all') {
      query.KnowledgeType = params.knowledgeType;
    }
    if (params.priority && params.priority !== 'all') query.Priority = params.priority;
    if (params.status && params.status !== 'all') query.Status = params.status;
    if (params.module?.trim()) query.Module = params.module.trim();
    if (params.systemPublicId && params.systemPublicId !== 'all') {
      query.SystemPublicId = params.systemPublicId;
    }
    if (params.dataSourcePublicId && params.dataSourcePublicId !== 'all') {
      query.DataSourcePublicId = params.dataSourcePublicId;
    }
    if (params.agentPublicId && params.agentPublicId !== 'all') {
      query.AgentPublicId = params.agentPublicId;
    }

    const { data } = await vaiHttpClient.get<BusinessKnowledgeListResponseDto>(
      '/settings/ai/knowledge',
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

  async getKnowledgeDetail(publicId: string, signal?: AbortSignal): Promise<BusinessKnowledgeDetailDto> {
    const { data } = await vaiHttpClient.get<BusinessKnowledgeDetailDto>(
      `/settings/ai/knowledge/${publicId}`,
      { signal },
    );
    return data;
  },

  async createKnowledge(payload: CreateBusinessKnowledgeRequestDto): Promise<BusinessKnowledgeDetailDto> {
    const { data } = await vaiHttpClient.post<BusinessKnowledgeDetailDto>(
      '/settings/ai/knowledge',
      payload,
    );
    return data;
  },

  async updateKnowledge(
    publicId: string,
    payload: UpdateBusinessKnowledgeRequestDto,
  ): Promise<BusinessKnowledgeDetailDto> {
    const { data } = await vaiHttpClient.put<BusinessKnowledgeDetailDto>(
      `/settings/ai/knowledge/${publicId}`,
      payload,
    );
    return data;
  },

  async deleteKnowledge(publicId: string): Promise<void> {
    await vaiHttpClient.delete(`/settings/ai/knowledge/${publicId}`);
  },

  async publishKnowledge(publicId: string): Promise<BusinessKnowledgeDetailDto> {
    const { data } = await vaiHttpClient.post<BusinessKnowledgeDetailDto>(
      `/settings/ai/knowledge/${publicId}/publish`,
    );
    return data;
  },

  async archiveKnowledge(publicId: string): Promise<BusinessKnowledgeDetailDto> {
    const { data } = await vaiHttpClient.post<BusinessKnowledgeDetailDto>(
      `/settings/ai/knowledge/${publicId}/archive`,
    );
    return data;
  },

  async restoreKnowledge(publicId: string): Promise<BusinessKnowledgeDetailDto> {
    const { data } = await vaiHttpClient.post<BusinessKnowledgeDetailDto>(
      `/settings/ai/knowledge/${publicId}/restore`,
    );
    return data;
  },

  async getKnowledgeVersions(
    publicId: string,
    signal?: AbortSignal,
  ): Promise<BusinessKnowledgeVersionDto[]> {
    const { data } = await vaiHttpClient.get<BusinessKnowledgeVersionDto[]>(
      `/settings/ai/knowledge/${publicId}/versions`,
      { signal },
    );
    return Array.isArray(data) ? data : [];
  },

  async compareKnowledgeVersions(
    publicId: string,
    fromVersion: number,
    toVersion: number,
    signal?: AbortSignal,
  ): Promise<BusinessKnowledgeVersionCompareDto> {
    const { data } = await vaiHttpClient.get<BusinessKnowledgeVersionCompareDto>(
      `/settings/ai/knowledge/${publicId}/versions/compare`,
      { params: { fromVersion, toVersion }, signal },
    );
    return data;
  },

  async rollbackKnowledgeVersion(
    publicId: string,
    versionNumber: number,
    changeSummary?: string,
  ): Promise<BusinessKnowledgeDetailDto> {
    const { data } = await vaiHttpClient.post<BusinessKnowledgeDetailDto>(
      `/settings/ai/knowledge/${publicId}/versions/${versionNumber}/rollback`,
      { changeSummary: changeSummary?.trim() || null },
    );
    return data;
  },

  // ---------------- IMPORTS ----------------

  async previewImportPackage(params: {
    systemPublicId: string;
    isFullScopeSnapshot: boolean;
    file: File;
  }): Promise<KnowledgePackageImportDetailDto> {
    const formData = new FormData();
    formData.append('systemPublicId', params.systemPublicId);
    formData.append('isFullScopeSnapshot', String(params.isFullScopeSnapshot));
    formData.append('file', params.file);

    const { data } = await vaiHttpClient.post<KnowledgePackageImportDetailDto>(
      '/settings/ai/knowledge/imports/preview',
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
    return data;
  },

  async getImportsHistory(
    params: { page?: number; pageSize?: number; systemPublicId?: string } = {},
    signal?: AbortSignal,
  ): Promise<KnowledgePackageImportListResponseDto> {
    const query: Record<string, unknown> = {
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 20,
    };
    if (params.systemPublicId && params.systemPublicId !== 'all') {
      query.systemPublicId = params.systemPublicId;
    }

    const { data } = await vaiHttpClient.get<KnowledgePackageImportListResponseDto>(
      '/settings/ai/knowledge/imports',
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

  async getImportDetail(
    importPublicId: string,
    signal?: AbortSignal,
  ): Promise<KnowledgePackageImportDetailDto> {
    const { data } = await vaiHttpClient.get<KnowledgePackageImportDetailDto>(
      `/settings/ai/knowledge/imports/${importPublicId}`,
      { signal },
    );
    return data;
  },

  async confirmImport(
    importPublicId: string,
    payload: ConfirmKnowledgeImportRequestDto,
  ): Promise<KnowledgeImportActionResultDto> {
    const { data } = await vaiHttpClient.post<KnowledgeImportActionResultDto>(
      `/settings/ai/knowledge/imports/${importPublicId}/confirm`,
      payload,
    );
    return data;
  },

  async approveImport(
    importPublicId: string,
    payload: ConfirmKnowledgeImportRequestDto,
  ): Promise<KnowledgeImportActionResultDto> {
    const { data } = await vaiHttpClient.post<KnowledgeImportActionResultDto>(
      `/settings/ai/knowledge/imports/${importPublicId}/approve`,
      payload,
    );
    return data;
  },

  async rejectImport(
    importPublicId: string,
    payload: RejectKnowledgeImportRequestDto,
  ): Promise<KnowledgeImportActionResultDto> {
    const { data } = await vaiHttpClient.post<KnowledgeImportActionResultDto>(
      `/settings/ai/knowledge/imports/${importPublicId}/reject`,
      payload,
    );
    return data;
  },

  async downloadImportTemplate(format: 'json' | 'zip'): Promise<void> {
    const endpoint =
      format === 'zip'
        ? '/settings/ai/knowledge/imports/templates/zip'
        : '/settings/ai/knowledge/imports/templates/json';
    const response = await vaiHttpClient.get<Blob>(endpoint, { responseType: 'blob' });
    const blob = response.data instanceof Blob ? response.data : new Blob([response.data]);
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download =
      format === 'zip' ? 'vai-knowledge-package-template.zip' : 'vai-knowledge-package-template.json';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.URL.revokeObjectURL(url);
  },

  // ---------------- DRY-RUN & SANDBOX ----------------

  async runDryRunTest(payload: KnowledgeTestRequestDto): Promise<KnowledgeDryRunResponseDto> {
    const { data } = await vaiHttpClient.post<KnowledgeDryRunResponseDto>(
      '/settings/ai/knowledge/test/dry-run',
      payload,
    );
    return data;
  },

  async runSandboxTest(payload: KnowledgeTestRequestDto): Promise<KnowledgeSandboxTestResponseDto> {
    const { data } = await vaiHttpClient.post<KnowledgeSandboxTestResponseDto>(
      '/settings/ai/knowledge/test/sandbox',
      payload,
    );
    return data;
  },
};
