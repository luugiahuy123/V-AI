import { httpClient } from '@/lib/axios';
import {
  type BackendPagedResponse,
  mapBackendPagedResult,
  toBackendQueryParams,
} from '../apiMappers';
import type { ListQueryParams, PaginatedResult } from '@/types';
import type {
  BulkReviewDictionarySuggestionsResult,
  BusinessContextAiPreview,
  BusinessDictionarySuggestion,
  ColumnValueMapping,
  DataSourceBusinessDictionary,
  DbLocalSemanticSuggestion,
  DbRelationship,
  DbSchemaColumn,
  DbSchemaDriftComparison,
  DbSchemaObjectDetail,
  DbSchemaObjectSummary,
  DbSchemaSnapshotSummary,
  EnterpriseBusinessContext,
  MetadataImportPreviewResult,
  ScanDictionarySuggestionsResult,
  ScopedBusinessDictionary,
  UpsertDataSourceDictionaryPayload,
  UpsertEnterpriseBusinessContextPayload,
} from './types';

export const schemaAndDictionaryApi = {
  // ===== PHASE 11.2 — SCHEMA DISCOVERY, DRIFT, EXPLORER & IMPORT =====
  async discoverSchema(dataSourceId: string): Promise<DbSchemaSnapshotSummary> {
    const { data } = await httpClient.post<DbSchemaSnapshotSummary>(
      `/db-intelligence/data-sources/${dataSourceId}/discover`,
      {},
      { timeout: 60_000 },
    );
    return data;
  },

  async cancelDiscovery(dataSourceId: string): Promise<{ cancelled: boolean }> {
    const { data } = await httpClient.post<{ cancelled: boolean }>(
      `/db-intelligence/data-sources/${dataSourceId}/discover/cancel`,
      {},
    );
    return data;
  },

  async getSnapshots(dataSourceId: string): Promise<DbSchemaSnapshotSummary[]> {
    const { data } = await httpClient.get<DbSchemaSnapshotSummary[]>(
      `/db-intelligence/data-sources/${dataSourceId}/snapshots`,
    );
    return data;
  },

  async compareSnapshots(
    dataSourceId: string,
    fromSnapshotId: string,
    toSnapshotId: string,
  ): Promise<DbSchemaDriftComparison> {
    const { data } = await httpClient.get<DbSchemaDriftComparison>(
      `/db-intelligence/data-sources/${dataSourceId}/snapshots/compare`,
      { params: { fromSnapshotId, toSnapshotId } },
    );
    return data;
  },

  async getSchemaObjects(
    dataSourceId: string,
    params: ListQueryParams & { snapshotId?: string; schemaName?: string; objectType?: string } = {},
  ): Promise<PaginatedResult<DbSchemaObjectSummary>> {
    const query: Record<string, unknown> = toBackendQueryParams(params);
    if (params.snapshotId) query.snapshotId = params.snapshotId;
    if (params.schemaName && params.schemaName !== 'all') query.schemaName = params.schemaName;
    if (params.objectType && params.objectType !== 'all') query.objectType = params.objectType;
    const { data } = await httpClient.get<BackendPagedResponse<DbSchemaObjectSummary>>(
      `/db-intelligence/data-sources/${dataSourceId}/objects`,
      { params: query },
    );
    return mapBackendPagedResult(data);
  },

  async getObjectDetail(dataSourceId: string, objectId: string): Promise<DbSchemaObjectDetail> {
    const { data } = await httpClient.get<DbSchemaObjectDetail>(
      `/db-intelligence/data-sources/${dataSourceId}/objects/${objectId}`,
    );
    return data;
  },

  async getObjectColumns(
    dataSourceId: string,
    objectId: string,
    params: ListQueryParams = {},
  ): Promise<PaginatedResult<DbSchemaColumn>> {
    const { data } = await httpClient.get<BackendPagedResponse<DbSchemaColumn>>(
      `/db-intelligence/data-sources/${dataSourceId}/objects/${objectId}/columns`,
      { params: toBackendQueryParams(params) },
    );
    return mapBackendPagedResult(data);
  },

  async getRelationships(
    dataSourceId: string,
    params?: { snapshotId?: string; objectId?: string },
  ): Promise<DbRelationship[]> {
    const { data } = await httpClient.get<DbRelationship[]>(
      `/db-intelligence/data-sources/${dataSourceId}/relationships`,
      { params },
    );
    return data;
  },

  async updateObjectDictionary(
    dataSourceId: string,
    objectId: string,
    payload: {
      businessName?: string;
      descriptionVi?: string;
      businessDomain?: string;
      aliases?: string[];
      dataClassification?: string;
      approvalStatus?: string;
    },
  ): Promise<DbSchemaObjectDetail> {
    const { data } = await httpClient.put<DbSchemaObjectDetail>(
      `/db-intelligence/data-sources/${dataSourceId}/objects/${objectId}/dictionary`,
      payload,
    );
    return data;
  },

  async clearObjectDictionary(dataSourceId: string, objectId: string): Promise<{ cleared: boolean }> {
    const { data } = await httpClient.delete<{ cleared: boolean }>(
      `/db-intelligence/data-sources/${dataSourceId}/objects/${objectId}/dictionary`,
    );
    return data;
  },

  async updateColumnDictionary(
    dataSourceId: string,
    columnId: string,
    payload: {
      businessName?: string;
      descriptionVi?: string;
      aliases?: string[];
      unitOfMeasure?: string;
      dataClassification?: string;
      approvalStatus?: string;
    },
  ): Promise<DbSchemaColumn> {
    const { data } = await httpClient.put<DbSchemaColumn>(
      `/db-intelligence/data-sources/${dataSourceId}/columns/${columnId}/dictionary`,
      payload,
    );
    return data;
  },

  async clearColumnDictionary(dataSourceId: string, columnId: string): Promise<{ cleared: boolean }> {
    const { data } = await httpClient.delete<{ cleared: boolean }>(
      `/db-intelligence/data-sources/${dataSourceId}/columns/${columnId}/dictionary`,
    );
    return data;
  },

  async getScopedBusinessDictionary(
    dataSourceId: string,
    params?: { schemaName?: string; objectName?: string; columnName?: string },
  ): Promise<ScopedBusinessDictionary> {
    const { data } = await httpClient.get<ScopedBusinessDictionary>(
      `/db-intelligence/data-sources/${dataSourceId}/business-dictionary`,
      { params },
    );
    return data;
  },

  async upsertDataSourceDictionary(
    dataSourceId: string,
    payload: UpsertDataSourceDictionaryPayload,
  ): Promise<DataSourceBusinessDictionary> {
    const { data } = await httpClient.put<DataSourceBusinessDictionary>(
      `/db-intelligence/data-sources/${dataSourceId}/business-dictionary/data-source`,
      payload,
    );
    return data;
  },

  async upsertDataSourceBusinessDictionary(
    dataSourceId: string,
    payload: UpsertDataSourceDictionaryPayload,
  ): Promise<DataSourceBusinessDictionary> {
    return this.upsertDataSourceDictionary(dataSourceId, payload);
  },

  async getDataSourceBusinessDictionary(dataSourceId: string): Promise<DataSourceBusinessDictionary> {
    const { data } = await httpClient.get<DataSourceBusinessDictionary>(
      `/db-intelligence/data-sources/${dataSourceId}/business-dictionary/data-source`,
    );
    return data;
  },

  async getEnterpriseBusinessContext(): Promise<EnterpriseBusinessContext> {
    const { data } = await httpClient.get<EnterpriseBusinessContext>(
      '/db-intelligence/enterprise-business-context',
    );
    return data;
  },

  async upsertEnterpriseBusinessContext(
    payload: UpsertEnterpriseBusinessContextPayload,
  ): Promise<EnterpriseBusinessContext> {
    const { data } = await httpClient.put<EnterpriseBusinessContext>(
      '/db-intelligence/enterprise-business-context',
      payload,
    );
    return data;
  },

  async getBusinessContextAiPreview(dataSourceId?: string): Promise<BusinessContextAiPreview> {
    const { data } = await httpClient.get<BusinessContextAiPreview>(
      '/db-intelligence/business-context/ai-preview',
      { params: dataSourceId ? { dataSourceId } : undefined },
    );
    return data;
  },

  async upsertColumnValueMapping(
    dataSourceId: string,
    payload: {
      id?: string;
      schemaName: string;
      objectName: string;
      columnName: string;
      rawValue?: string | null;
      isNullValue: boolean;
      valueKind: string;
      businessLabelVi: string;
      descriptionVi?: string;
      synonyms?: string[];
      isDefaultFilter?: boolean;
      sourceEvidence?: string;
      approvalStatus?: string;
    },
  ): Promise<ColumnValueMapping> {
    const { data } = await httpClient.put<ColumnValueMapping>(
      `/db-intelligence/data-sources/${dataSourceId}/business-dictionary/value-mappings`,
      payload,
    );
    return data;
  },

  async deleteColumnValueMapping(dataSourceId: string, mappingId: string): Promise<{ deleted: boolean }> {
    const { data } = await httpClient.delete<{ deleted: boolean }>(
      `/db-intelligence/data-sources/${dataSourceId}/business-dictionary/value-mappings/${mappingId}`,
    );
    return data;
  },

  async createDictionarySuggestion(
    dataSourceId: string,
    payload: {
      scopeType: 'DataSource' | 'Table' | 'Column' | 'ColumnValue';
      schemaName?: string;
      objectName?: string;
      columnName?: string;
      rawValue?: string | null;
      isNullValue?: boolean;
      valueKind?: string;
      suggestedBusinessName?: string;
      suggestedDescriptionVi?: string;
      suggestedSynonyms?: string[];
      suggestedUnitOfMeasure?: string;
      evidence?: string;
    },
  ): Promise<BusinessDictionarySuggestion> {
    const { data } = await httpClient.post<BusinessDictionarySuggestion>(
      `/db-intelligence/data-sources/${dataSourceId}/business-dictionary/suggestions`,
      payload,
    );
    return data;
  },

  async reviewDictionarySuggestion(
    dataSourceId: string,
    suggestionId: string,
    payload: {
      decision: 'Approve' | 'Reject';
      overrideBusinessName?: string;
      overrideDescriptionVi?: string;
      overrideSynonyms?: string[];
      overrideUnitOfMeasure?: string;
    },
  ): Promise<BusinessDictionarySuggestion> {
    const { data } = await httpClient.post<BusinessDictionarySuggestion>(
      `/db-intelligence/data-sources/${dataSourceId}/business-dictionary/suggestions/${suggestionId}/review`,
      payload,
    );
    return data;
  },

  async deleteDictionarySuggestion(dataSourceId: string, suggestionId: string): Promise<{ deleted: boolean }> {
    const { data } = await httpClient.delete<{ deleted: boolean }>(
      `/db-intelligence/data-sources/${dataSourceId}/business-dictionary/suggestions/${suggestionId}`,
    );
    return data;
  },

  async bulkReviewDictionarySuggestions(
    dataSourceId: string,
    payload: { suggestionIds: string[]; decision: 'Approve' | 'Reject'; note?: string },
  ): Promise<BulkReviewDictionarySuggestionsResult> {
    const { data } = await httpClient.post<BulkReviewDictionarySuggestionsResult>(
      `/db-intelligence/data-sources/${dataSourceId}/business-dictionary/suggestions/bulk-review`,
      payload,
    );
    return data;
  },

  async scanDictionarySuggestions(
    dataSourceId: string,
    payload: {
      includeExtendedProperties?: boolean;
      includeCheckConstraints?: boolean;
      includeForeignKeysAndLookups?: boolean;
      includeLocalHeuristics?: boolean;
      includeSourceCode?: boolean;
      sourceCodePath?: string;
      scopeSchemaName?: string;
      scopeObjectName?: string;
    },
  ): Promise<ScanDictionarySuggestionsResult> {
    const { data } = await httpClient.post<ScanDictionarySuggestionsResult>(
      `/db-intelligence/data-sources/${dataSourceId}/business-dictionary/scan`,
      payload,
    );
    return data;
  },

  async getLocalSuggestions(dataSourceId: string): Promise<DbLocalSemanticSuggestion[]> {
    const { data } = await httpClient.get<DbLocalSemanticSuggestion[]>(
      `/db-intelligence/data-sources/${dataSourceId}/suggestions`,
    );
    return data;
  },

  async reviewLocalSuggestion(
    dataSourceId: string,
    targetType: string,
    targetId: string,
    decision: 'Accept' | 'Reject',
  ): Promise<DbLocalSemanticSuggestion> {
    const { data } = await httpClient.post<DbLocalSemanticSuggestion>(
      `/db-intelligence/data-sources/${dataSourceId}/suggestions/${targetType}/${targetId}/review`,
      { decision },
    );
    return data;
  },

  async previewMetadataImport(
    dataSourceId: string,
    payload: { format: 'Json' | 'CsvExcel' | 'OfflineDdl'; content: string; fileName?: string },
  ): Promise<MetadataImportPreviewResult> {
    const { data } = await httpClient.post<MetadataImportPreviewResult>(
      `/db-intelligence/data-sources/${dataSourceId}/import/preview`,
      payload,
    );
    return data;
  },

  async confirmMetadataImport(
    dataSourceId: string,
    payload: { format: 'Json' | 'CsvExcel' | 'OfflineDdl'; content: string; fileName?: string; previewId?: string },
  ): Promise<{ appliedObjectsCount: number; appliedColumnsCount: number; skippedCount: number }> {
    const { data } = await httpClient.post<{ appliedObjectsCount: number; appliedColumnsCount: number; skippedCount: number }>(
      `/db-intelligence/data-sources/${dataSourceId}/import/confirm`,
      payload,
    );
    return data;
  },
};
