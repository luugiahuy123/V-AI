import { vaiHttpClient } from '@/lib/axios';
import type { KnowledgeSourceEvidenceDto } from './aiKnowledgeService';

// ============================================================
// PAGED RESPONSE & COMMON TYPES
// ============================================================

export interface KnowledgePagedListDto<T> {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  items: T[];
}

// ============================================================
// GROUP 1: BUSINESS DOMAINS (/api/settings/ai/business-domains)
// ============================================================

export interface BusinessDomainListItemDto {
  publicId: string;
  businessCode?: string | null;
  systemCode?: string | null;
  moduleCode?: string | null;
  name?: string | null;
  description?: string | null;
  keywords?: string[] | null;
  verificationLevel?: string | null;
  version?: string | null;
  status?: string | null;
  isActive: boolean;
  isDeleted: boolean;
  updatedAt: string;
}

export interface BusinessDomainDetailDto {
  publicId: string;
  businessCode?: string | null;
  systemCode?: string | null;
  moduleCode?: string | null;
  name?: string | null;
  description?: string | null;
  keywords?: string[] | null;
  synonyms?: string[] | null;
  exampleQuestions?: string[] | null;
  relatedBusinessCodes?: string[] | null;
  relatedDataSourceCodes?: string[] | null;
  verificationLevel?: string | null;
  version?: string | null;
  sourceEvidence?: KnowledgeSourceEvidenceDto[] | null;
  status?: string | null;
  isActive: boolean;
  isDeleted: boolean;
  createdAt: string;
  createdByEmployeeCode?: string | null;
  updatedAt: string;
  updatedByEmployeeCode?: string | null;
}

export interface UpsertBusinessDomainRequest {
  businessCode: string;
  systemCode: string;
  moduleCode: string;
  name: string;
  description: string;
  keywords?: string[] | null;
  synonyms?: string[] | null;
  exampleQuestions?: string[] | null;
  relatedBusinessCodes?: string[] | null;
  relatedDataSourceCodes?: string[] | null;
  verificationLevel?: string | null;
  version?: string | null;
  sourceEvidence?: KnowledgeSourceEvidenceDto[] | null;
  isActive: boolean;
}

export interface GetBusinessDomainsParams {
  keyword?: string;
  systemCode?: string;
  status?: string;
  isActive?: boolean;
  includeDeleted?: boolean;
  page?: number;
  pageSize?: number;
}

// ============================================================
// GROUP 2: DATA DICTIONARY (/api/settings/ai/data-dictionary)
// ============================================================

export interface DataDictionaryColumnDto {
  publicId: string;
  columnName?: string | null;
  dataType?: string | null;
  isNullable: boolean;
  businessMeaning?: string | null;
  isPrimaryKey: boolean;
  isForeignKey: boolean;
  foreignKeyTargetJson?: string | null;
  enumMappingsJson?: string | null;
  unit?: string | null;
  filterCondition?: string | null;
  sensitivityLevel?: string | null;
  maskingRule?: string | null;
  evidence?: string | null;
  needsVerification: boolean;
  displayOrder: number;
}

export interface DataDictionaryRelationshipDto {
  publicId: string;
  fromColumn?: string | null;
  toSchema?: string | null;
  toTable?: string | null;
  toColumn?: string | null;
  cardinality?: string | null;
  meaning?: string | null;
}

export interface DataDictionaryObjectListItemDto {
  publicId: string;
  systemCode?: string | null;
  dataSourceCode?: string | null;
  schemaName?: string | null;
  objectName?: string | null;
  objectType?: string | null;
  businessMeaning?: string | null;
  columnCount: number;
  status?: string | null;
  needsVerification: boolean;
  verificationLevel?: string | null;
  version?: string | null;
  isActive: boolean;
  isDeleted: boolean;
  businessCodes?: string[] | null;
  updatedAt: string;
}

export interface DataDictionaryObjectDetailDto {
  publicId: string;
  systemCode?: string | null;
  dataSourceCode?: string | null;
  databaseEngine?: string | null;
  schemaName?: string | null;
  objectName?: string | null;
  objectType?: string | null;
  businessMeaning?: string | null;
  primaryKeys?: string[] | null;
  defaultFilterConditions?: string[] | null;
  softDeleteRule?: string | null;
  statusMappingsJson?: string | null;
  evidence?: string | null;
  needsVerification: boolean;
  verificationLevel?: string | null;
  version?: string | null;
  status?: string | null;
  isActive: boolean;
  isManuallyEdited: boolean;
  isDeleted: boolean;
  businessCodes?: string[] | null;
  columns?: DataDictionaryColumnDto[] | null;
  relationships?: DataDictionaryRelationshipDto[] | null;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string | null;
}

export interface UpsertDataDictionaryColumnRequest {
  columnName: string;
  dataType: string;
  isNullable: boolean;
  businessMeaning: string;
  isPrimaryKey: boolean;
  isForeignKey: boolean;
  foreignKeyTargetJson?: string | null;
  enumMappingsJson?: string | null;
  unit?: string | null;
  filterCondition?: string | null;
  sensitivityLevel?: string | null;
  maskingRule?: string | null;
  evidence: string;
  needsVerification: boolean;
}

export interface UpsertDataDictionaryRelationshipRequest {
  fromColumn: string;
  toSchema: string;
  toTable: string;
  toColumn: string;
  cardinality: string;
  meaning: string;
}

export interface UpsertDataDictionaryObjectRequest {
  dataSourcePublicId: string;
  schemaName: string;
  objectName: string;
  objectType: string;
  businessMeaning: string;
  primaryKeys?: string[] | null;
  defaultFilterConditions?: string[] | null;
  softDeleteRule?: string | null;
  statusMappingsJson?: string | null;
  evidence: string;
  needsVerification: boolean;
  verificationLevel?: string | null;
  version?: string | null;
  businessCodes?: string[] | null;
  columns?: UpsertDataDictionaryColumnRequest[] | null;
  relationships?: UpsertDataDictionaryRelationshipRequest[] | null;
}

export interface GetDataDictionaryParams {
  keyword?: string;
  systemCode?: string;
  dataSourceCode?: string;
  objectType?: string;
  status?: string;
  needsVerification?: boolean;
  includeDeleted?: boolean;
  page?: number;
  pageSize?: number;
}

// ============================================================
// GROUP 3: QUERY PATTERNS (/api/settings/ai/query-patterns)
// ============================================================

export interface QueryPatternListItemDto {
  publicId: string;
  patternCode?: string | null;
  systemCode?: string | null;
  title?: string | null;
  sqlReferenceType?: string | null;
  cannotReproduceFullyInSql: boolean;
  verificationLevel?: string | null;
  status?: string | null;
  currentVersion: number;
  publishedVersion?: number | null;
  isActive: boolean;
  isDeleted: boolean;
  businessCodes?: string[] | null;
  updatedAt: string;
}

export interface QueryPatternDetailDto {
  publicId: string;
  patternCode?: string | null;
  systemCode?: string | null;
  title?: string | null;
  description?: string | null;
  businessCodes?: string[] | null;
  dataSourceCodes?: string[] | null;
  tablesAndViews?: string[] | null;
  requiredColumns?: string[] | null;
  joins?: string[] | null;
  filterConditions?: string[] | null;
  groupBy?: string[] | null;
  aggregates?: string[] | null;
  orderBy?: string[] | null;
  inputParametersJson?: string | null;
  outputFieldsJson?: string | null;
  calculationFormula?: string | null;
  roundingRule?: string | null;
  unit?: string | null;
  exclusionConditions?: string[] | null;
  timeConditions?: string[] | null;
  approvalStatusConditions?: string[] | null;
  sourceAuthorizationLogic?: string | null;
  nullHandlingRules?: string[] | null;
  joinDeduplicationLogic?: string | null;
  postQueryProcessingLogic?: string | null;
  cannotReproduceFullyInSql: boolean;
  sqlReferenceType?: string | null;
  sqlTemplate?: string | null;
  sourceEvidence?: KnowledgeSourceEvidenceDto[] | null;
  verificationLevel?: string | null;
  currentVersion: number;
  publishedVersion?: number | null;
  status?: string | null;
  isActive: boolean;
  isManuallyEdited: boolean;
  isDeleted: boolean;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string | null;
}

export interface QueryPatternVersionDto {
  versionNumber: number;
  semanticVersion?: string | null;
  status?: string | null;
  changeSummary?: string | null;
  verificationLevel?: string | null;
  snapshotJson?: string | null;
  createdAt: string;
  createdByEmployeeCode?: string | null;
  approvedAt?: string | null;
  approvedByEmployeeCode?: string | null;
}

export interface UpsertQueryPatternRequest {
  patternCode: string;
  systemCode: string;
  title: string;
  description: string;
  businessCodes?: string[] | null;
  dataSourceCodes?: string[] | null;
  tablesAndViews?: string[] | null;
  requiredColumns?: string[] | null;
  joins?: string[] | null;
  filterConditions?: string[] | null;
  groupBy?: string[] | null;
  aggregates?: string[] | null;
  orderBy?: string[] | null;
  inputParametersJson?: string | null;
  outputFieldsJson?: string | null;
  calculationFormula?: string | null;
  roundingRule?: string | null;
  unit?: string | null;
  exclusionConditions?: string[] | null;
  timeConditions?: string[] | null;
  approvalStatusConditions?: string[] | null;
  sourceAuthorizationLogic?: string | null;
  nullHandlingRules?: string[] | null;
  joinDeduplicationLogic?: string | null;
  postQueryProcessingLogic?: string | null;
  cannotReproduceFullyInSql: boolean;
  sqlReferenceType?: string | null;
  sqlTemplate?: string | null;
  sourceEvidence?: KnowledgeSourceEvidenceDto[] | null;
  verificationLevel?: string | null;
  changeSummary?: string | null;
}

export interface GetQueryPatternsParams {
  keyword?: string;
  systemCode?: string;
  businessCode?: string;
  sqlReferenceType?: string;
  status?: string;
  includeDeleted?: boolean;
  page?: number;
  pageSize?: number;
}

// ============================================================
// SERVICE METHODS
// ============================================================

export const aiKnowledgeCatalogService = {
  // ---------------- BUSINESS DOMAINS ----------------

  async getBusinessDomains(
    params: GetBusinessDomainsParams = {},
    signal?: AbortSignal,
  ): Promise<KnowledgePagedListDto<BusinessDomainListItemDto>> {
    const query: Record<string, unknown> = {
      Page: params.page ?? 1,
      PageSize: params.pageSize ?? 20,
      IncludeDeleted: params.includeDeleted ?? false,
    };
    if (params.keyword?.trim()) query.Keyword = params.keyword.trim();
    if (params.systemCode && params.systemCode !== 'all') query.SystemCode = params.systemCode;
    if (params.status && params.status !== 'all') query.Status = params.status;
    if (typeof params.isActive === 'boolean') query.IsActive = params.isActive;

    const { data } = await vaiHttpClient.get<KnowledgePagedListDto<BusinessDomainListItemDto>>(
      '/settings/ai/business-domains',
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

  async getBusinessDomainDetail(
    publicId: string,
    signal?: AbortSignal,
  ): Promise<BusinessDomainDetailDto> {
    const { data } = await vaiHttpClient.get<BusinessDomainDetailDto>(
      `/settings/ai/business-domains/${publicId}`,
      { signal },
    );
    return data;
  },

  async createBusinessDomain(
    payload: UpsertBusinessDomainRequest,
  ): Promise<BusinessDomainDetailDto> {
    const { data } = await vaiHttpClient.post<BusinessDomainDetailDto>(
      '/settings/ai/business-domains',
      payload,
    );
    return data;
  },

  async updateBusinessDomain(
    publicId: string,
    payload: UpsertBusinessDomainRequest,
  ): Promise<BusinessDomainDetailDto> {
    const { data } = await vaiHttpClient.put<BusinessDomainDetailDto>(
      `/settings/ai/business-domains/${publicId}`,
      payload,
    );
    return data;
  },

  async deleteBusinessDomain(publicId: string): Promise<boolean> {
    const { data } = await vaiHttpClient.delete<boolean>(
      `/settings/ai/business-domains/${publicId}`,
    );
    return Boolean(data);
  },

  async restoreBusinessDomain(publicId: string): Promise<BusinessDomainDetailDto> {
    const { data } = await vaiHttpClient.post<BusinessDomainDetailDto>(
      `/settings/ai/business-domains/${publicId}/restore`,
    );
    return data;
  },

  async updateBusinessDomainStatus(
    publicId: string,
    isActive: boolean,
  ): Promise<BusinessDomainDetailDto> {
    const { data } = await vaiHttpClient.patch<BusinessDomainDetailDto>(
      `/settings/ai/business-domains/${publicId}/status`,
      undefined,
      { params: { isActive } },
    );
    return data;
  },

  // ---------------- DATA DICTIONARY ----------------

  async getDataDictionary(
    params: GetDataDictionaryParams = {},
    signal?: AbortSignal,
  ): Promise<KnowledgePagedListDto<DataDictionaryObjectListItemDto>> {
    const query: Record<string, unknown> = {
      Page: params.page ?? 1,
      PageSize: params.pageSize ?? 20,
      IncludeDeleted: params.includeDeleted ?? false,
    };
    if (params.keyword?.trim()) query.Keyword = params.keyword.trim();
    if (params.systemCode && params.systemCode !== 'all') query.SystemCode = params.systemCode;
    if (params.dataSourceCode && params.dataSourceCode !== 'all') {
      query.DataSourceCode = params.dataSourceCode;
    }
    if (params.objectType && params.objectType !== 'all') query.ObjectType = params.objectType;
    if (params.status && params.status !== 'all') query.Status = params.status;
    if (typeof params.needsVerification === 'boolean') {
      query.NeedsVerification = params.needsVerification;
    }

    const { data } = await vaiHttpClient.get<
      KnowledgePagedListDto<DataDictionaryObjectListItemDto>
    >('/settings/ai/data-dictionary', { params: query, signal });
    return {
      page: data?.page ?? 1,
      pageSize: data?.pageSize ?? (params.pageSize ?? 20),
      totalCount: data?.totalCount ?? 0,
      totalPages: data?.totalPages ?? 1,
      items: data?.items ?? [],
    };
  },

  async getDataDictionaryDetail(
    publicId: string,
    signal?: AbortSignal,
  ): Promise<DataDictionaryObjectDetailDto> {
    const { data } = await vaiHttpClient.get<DataDictionaryObjectDetailDto>(
      `/settings/ai/data-dictionary/${publicId}`,
      { signal },
    );
    return data;
  },

  async createDataDictionaryObject(
    payload: UpsertDataDictionaryObjectRequest,
  ): Promise<DataDictionaryObjectDetailDto> {
    const { data } = await vaiHttpClient.post<DataDictionaryObjectDetailDto>(
      '/settings/ai/data-dictionary',
      payload,
    );
    return data;
  },

  async updateDataDictionaryObject(
    publicId: string,
    payload: UpsertDataDictionaryObjectRequest,
  ): Promise<DataDictionaryObjectDetailDto> {
    const { data } = await vaiHttpClient.put<DataDictionaryObjectDetailDto>(
      `/settings/ai/data-dictionary/${publicId}`,
      payload,
    );
    return data;
  },

  async deleteDataDictionaryObject(publicId: string): Promise<boolean> {
    const { data } = await vaiHttpClient.delete<boolean>(
      `/settings/ai/data-dictionary/${publicId}`,
    );
    return Boolean(data);
  },

  async publishDataDictionaryObject(publicId: string): Promise<DataDictionaryObjectDetailDto> {
    const { data } = await vaiHttpClient.post<DataDictionaryObjectDetailDto>(
      `/settings/ai/data-dictionary/${publicId}/publish`,
    );
    return data;
  },

  async archiveDataDictionaryObject(publicId: string): Promise<DataDictionaryObjectDetailDto> {
    const { data } = await vaiHttpClient.post<DataDictionaryObjectDetailDto>(
      `/settings/ai/data-dictionary/${publicId}/archive`,
    );
    return data;
  },

  async restoreDataDictionaryObject(publicId: string): Promise<DataDictionaryObjectDetailDto> {
    const { data } = await vaiHttpClient.post<DataDictionaryObjectDetailDto>(
      `/settings/ai/data-dictionary/${publicId}/restore`,
    );
    return data;
  },

  // ---------------- QUERY PATTERNS ----------------

  async getQueryPatterns(
    params: GetQueryPatternsParams = {},
    signal?: AbortSignal,
  ): Promise<KnowledgePagedListDto<QueryPatternListItemDto>> {
    const query: Record<string, unknown> = {
      Page: params.page ?? 1,
      PageSize: params.pageSize ?? 20,
      IncludeDeleted: params.includeDeleted ?? false,
    };
    if (params.keyword?.trim()) query.Keyword = params.keyword.trim();
    if (params.systemCode && params.systemCode !== 'all') query.SystemCode = params.systemCode;
    if (params.businessCode?.trim()) query.BusinessCode = params.businessCode.trim();
    if (params.sqlReferenceType && params.sqlReferenceType !== 'all') {
      query.SqlReferenceType = params.sqlReferenceType;
    }
    if (params.status && params.status !== 'all') query.Status = params.status;

    const { data } = await vaiHttpClient.get<KnowledgePagedListDto<QueryPatternListItemDto>>(
      '/settings/ai/query-patterns',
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

  async getQueryPatternDetail(
    publicId: string,
    signal?: AbortSignal,
  ): Promise<QueryPatternDetailDto> {
    const { data } = await vaiHttpClient.get<QueryPatternDetailDto>(
      `/settings/ai/query-patterns/${publicId}`,
      { signal },
    );
    return data;
  },

  async createQueryPattern(payload: UpsertQueryPatternRequest): Promise<QueryPatternDetailDto> {
    const { data } = await vaiHttpClient.post<QueryPatternDetailDto>(
      '/settings/ai/query-patterns',
      payload,
    );
    return data;
  },

  async updateQueryPattern(
    publicId: string,
    payload: UpsertQueryPatternRequest,
  ): Promise<QueryPatternDetailDto> {
    const { data } = await vaiHttpClient.put<QueryPatternDetailDto>(
      `/settings/ai/query-patterns/${publicId}`,
      payload,
    );
    return data;
  },

  async deleteQueryPattern(publicId: string): Promise<boolean> {
    const { data } = await vaiHttpClient.delete<boolean>(
      `/settings/ai/query-patterns/${publicId}`,
    );
    return Boolean(data);
  },

  async publishQueryPattern(publicId: string): Promise<QueryPatternDetailDto> {
    const { data } = await vaiHttpClient.post<QueryPatternDetailDto>(
      `/settings/ai/query-patterns/${publicId}/publish`,
    );
    return data;
  },

  async archiveQueryPattern(publicId: string): Promise<QueryPatternDetailDto> {
    const { data } = await vaiHttpClient.post<QueryPatternDetailDto>(
      `/settings/ai/query-patterns/${publicId}/archive`,
    );
    return data;
  },

  async restoreQueryPattern(publicId: string): Promise<QueryPatternDetailDto> {
    const { data } = await vaiHttpClient.post<QueryPatternDetailDto>(
      `/settings/ai/query-patterns/${publicId}/restore`,
    );
    return data;
  },

  async getQueryPatternVersions(
    publicId: string,
    signal?: AbortSignal,
  ): Promise<QueryPatternVersionDto[]> {
    const { data } = await vaiHttpClient.get<QueryPatternVersionDto[]>(
      `/settings/ai/query-patterns/${publicId}/versions`,
      { signal },
    );
    return Array.isArray(data) ? data : [];
  },
};
