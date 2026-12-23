import { httpClient } from '@/lib/axios';
import type {
  BulkReviewDictionarySuggestionsResult,
  BulkUpdateObjectAccessRequest,
  BulkUpdateObjectAccessResult,
  DataAccessVsSemanticCoverage,
  IncrementalKnowledgeScanResult,
  KnowledgeDiscoveryCandidate,
  KnowledgeDiscoveryCoverage,
  KnowledgeDiscoveryJob,
  PagedKnowledgeCandidates,
  RegisteredKnowledgeSource,
  SafeBulkApproveScopeResult,
} from './types';

export const knowledgeDiscoveryApi = {
  // === MASTER PROMPT 42A — Autonomous Business Knowledge Discovery ===
  async getRegisteredKnowledgeSources(dataSourceId: string): Promise<RegisteredKnowledgeSource[]> {
    const { data } = await httpClient.get<RegisteredKnowledgeSource[]>(
      `/db-intelligence/data-sources/${dataSourceId}/knowledge-discovery/sources`,
    );
    return data;
  },

  async upsertRegisteredKnowledgeSource(
    dataSourceId: string,
    payload: {
      id?: string;
      sourceCode: string;
      sourceName: string;
      sourceType: 'BackendCSharp' | 'FrontendTypeScript' | 'OpenApiSwagger' | 'DocumentationMarkdown' | string;
      rootDirectoryPath: string;
      businessModule?: string;
      expectedSchemaVersion?: number | null;
      autoApproveVerifiedLowRisk?: boolean;
      isEnabled?: boolean;
    },
  ): Promise<RegisteredKnowledgeSource> {
    const { data } = await httpClient.put<RegisteredKnowledgeSource>(
      `/db-intelligence/data-sources/${dataSourceId}/knowledge-discovery/sources`,
      payload,
    );
    return data;
  },

  async deleteRegisteredKnowledgeSource(dataSourceId: string, sourceId: string): Promise<{ deleted: boolean }> {
    const { data } = await httpClient.delete<{ deleted: boolean }>(
      `/db-intelligence/data-sources/${dataSourceId}/knowledge-discovery/sources/${sourceId}`,
    );
    return data;
  },

  async runIncrementalKnowledgeScan(
    dataSourceId: string,
    payload: {
      registeredSourceIds?: string[];
      businessModule?: string;
      scopeSchemaName?: string;
      scopeObjectName?: string;
      forceFullRescan?: boolean;
      includeSqlMetadata?: boolean;
    },
  ): Promise<IncrementalKnowledgeScanResult> {
    const { data } = await httpClient.post<IncrementalKnowledgeScanResult>(
      `/db-intelligence/data-sources/${dataSourceId}/knowledge-discovery/scan`,
      payload,
    );
    return data;
  },

  async getKnowledgeCandidates(
    dataSourceId: string,
    params?: {
      schemaName?: string;
      objectName?: string;
      columnName?: string;
      evidenceCategory?: string;
      reviewStatus?: string;
    },
  ): Promise<KnowledgeDiscoveryCandidate[]> {
    const { data } = await httpClient.get<KnowledgeDiscoveryCandidate[]>(
      `/db-intelligence/data-sources/${dataSourceId}/knowledge-discovery/candidates`,
      { params },
    );
    return data;
  },

  async reviewKnowledgeCandidate(
    dataSourceId: string,
    candidateId: string,
    payload: {
      decision: 'Approve' | 'Reject';
      overrideBusinessName?: string;
      overrideDescriptionVi?: string;
      allowOverwriteApprovedManual?: boolean;
    },
  ): Promise<KnowledgeDiscoveryCandidate> {
    const { data } = await httpClient.post<KnowledgeDiscoveryCandidate>(
      `/db-intelligence/data-sources/${dataSourceId}/knowledge-discovery/candidates/${candidateId}/review`,
      payload,
    );
    return data;
  },

  async bulkReviewKnowledgeCandidates(
    dataSourceId: string,
    payload: { candidateIds: string[]; decision: 'Approve' | 'Reject'; allowOverwriteApprovedManual?: boolean; note?: string },
  ): Promise<BulkReviewDictionarySuggestionsResult> {
    const { data } = await httpClient.post<BulkReviewDictionarySuggestionsResult>(
      `/db-intelligence/data-sources/${dataSourceId}/knowledge-discovery/candidates/bulk-review`,
      payload,
    );
    return data;
  },

  async getKnowledgeCoverage(dataSourceId: string): Promise<KnowledgeDiscoveryCoverage> {
    const { data } = await httpClient.get<KnowledgeDiscoveryCoverage>(
      `/db-intelligence/data-sources/${dataSourceId}/knowledge-discovery/coverage`,
    );
    return data;
  },

  // === MASTER PROMPT 42B — One-Click Bulk Discovery Jobs, Paginated Queue & Safe Bulk Approve ===
  async startKnowledgeDiscoveryJob(
    dataSourceId: string,
    payload: {
      discoveryScope?: string;
      registeredSourceIds?: string[];
      businessModule?: string;
      targetTables?: string[];
      forceFullRescan?: boolean;
      includeSqlMetadata?: boolean;
      batchSize?: number;
    },
  ): Promise<KnowledgeDiscoveryJob> {
    const { data } = await httpClient.post<KnowledgeDiscoveryJob>(
      `/db-intelligence/data-sources/${dataSourceId}/knowledge-discovery/jobs`,
      payload,
    );
    return data;
  },

  async getKnowledgeDiscoveryJobs(dataSourceId: string): Promise<KnowledgeDiscoveryJob[]> {
    const { data } = await httpClient.get<KnowledgeDiscoveryJob[]>(
      `/db-intelligence/data-sources/${dataSourceId}/knowledge-discovery/jobs`,
    );
    return data;
  },

  async retryKnowledgeDiscoveryJob(dataSourceId: string, jobId: string): Promise<KnowledgeDiscoveryJob> {
    const { data } = await httpClient.post<KnowledgeDiscoveryJob>(
      `/db-intelligence/data-sources/${dataSourceId}/knowledge-discovery/jobs/${jobId}/retry`,
    );
    return data;
  },

  async queryKnowledgeCandidatesPaged(
    dataSourceId: string,
    params: {
      businessModule?: string;
      schemaName?: string;
      objectName?: string;
      columnName?: string;
      semanticRole?: string;
      evidenceCategory?: string;
      businessPriority?: string;
      reviewStatus?: string;
      ambiguousOnly?: boolean;
      conflictOnly?: boolean;
      staleOnly?: boolean;
      search?: string;
      sortBy?: string;
      page?: number;
      pageSize?: number;
    },
  ): Promise<PagedKnowledgeCandidates> {
    const { data } = await httpClient.get<PagedKnowledgeCandidates>(
      `/db-intelligence/data-sources/${dataSourceId}/knowledge-discovery/candidates/paged`,
      { params },
    );
    return data;
  },

  async safeBulkApproveVerifiedInScope(
    dataSourceId: string,
    payload: { schemaName?: string; objectName?: string; semanticRole?: string; evidenceGroupKey?: string; note?: string },
  ): Promise<SafeBulkApproveScopeResult> {
    const { data } = await httpClient.post<SafeBulkApproveScopeResult>(
      `/db-intelligence/data-sources/${dataSourceId}/knowledge-discovery/candidates/safe-bulk-approve`,
      payload,
    );
    return data;
  },

  async bulkUpdateObjectAccess(
    dataSourceId: string,
    payload: BulkUpdateObjectAccessRequest,
  ): Promise<BulkUpdateObjectAccessResult> {
    const { data } = await httpClient.post<BulkUpdateObjectAccessResult>(
      `/db-intelligence/data-sources/${dataSourceId}/objects/bulk-access`,
      payload,
    );
    return data;
  },

  async getAccessVsSemanticCoverage(dataSourceId: string): Promise<DataAccessVsSemanticCoverage> {
    const { data } = await httpClient.get<DataAccessVsSemanticCoverage>(
      `/db-intelligence/data-sources/${dataSourceId}/access-semantic-coverage`,
    );
    return data;
  },
};
