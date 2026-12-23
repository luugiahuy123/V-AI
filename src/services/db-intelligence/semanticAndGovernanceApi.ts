import { httpClient } from '@/lib/axios';
import type {
  AgentDatasetMappingItem,
  AiDiscoveryCostEstimate,
  AiSemanticDiscoveryRunResult,
  BusinessMetricItem,
  CreateSemanticDatasetPayload,
  DataAccessPolicyItem,
  DatasetVersionItem,
  DimensionItem,
  SemanticDatasetDetail,
  SemanticDatasetSummary,
  SemanticSuggestionItem,
  SemanticValidationResult,
  UpsertBusinessMetricPayload,
  UpsertDataAccessPolicyPayload,
  UpsertDimensionPayload,
} from './types';

export const semanticAndGovernanceApi = {
  // ===== PHASE 11.3 — BUSINESS SEMANTIC LAYER, AI DISCOVERY & DATA GOVERNANCE =====

  async getDatasets(dataSourceId?: string): Promise<SemanticDatasetSummary[]> {
    const { data } = await httpClient.get<SemanticDatasetSummary[]>('/db-intelligence/semantic/datasets', {
      params: dataSourceId ? { dataSourceId } : undefined,
    });
    return data;
  },

  async getDatasetDetail(datasetId: string): Promise<SemanticDatasetDetail> {
    const { data } = await httpClient.get<SemanticDatasetDetail>(`/db-intelligence/semantic/datasets/${datasetId}`);
    return data;
  },

  async createDataset(payload: CreateSemanticDatasetPayload): Promise<SemanticDatasetDetail> {
    const { data } = await httpClient.post<SemanticDatasetDetail>('/db-intelligence/semantic/datasets', payload);
    return data;
  },

  async duplicateDataset(datasetId: string, newDatasetCode: string): Promise<SemanticDatasetDetail> {
    const { data } = await httpClient.post<SemanticDatasetDetail>(
      `/db-intelligence/semantic/datasets/${datasetId}/duplicate`,
      {},
      { params: { newDatasetCode } },
    );
    return data;
  },

  async validateDataset(datasetId: string): Promise<SemanticValidationResult> {
    const { data } = await httpClient.post<SemanticValidationResult>(`/db-intelligence/semantic/datasets/${datasetId}/validate`, {});
    return data;
  },

  async publishDataset(datasetId: string, changeSummary?: string): Promise<DatasetVersionItem> {
    const { data } = await httpClient.post<DatasetVersionItem>(`/db-intelligence/semantic/datasets/${datasetId}/publish`, { changeSummary });
    return data;
  },

  async upsertMetric(datasetId: string, payload: UpsertBusinessMetricPayload): Promise<BusinessMetricItem> {
    const { data } = await httpClient.post<BusinessMetricItem>(`/db-intelligence/semantic/datasets/${datasetId}/metrics`, payload);
    return data;
  },

  async approveMetric(datasetId: string, metricId: string): Promise<BusinessMetricItem> {
    const { data } = await httpClient.post<BusinessMetricItem>(`/db-intelligence/semantic/datasets/${datasetId}/metrics/${metricId}/approve`, {});
    return data;
  },

  async upsertDimension(datasetId: string, payload: UpsertDimensionPayload): Promise<DimensionItem> {
    const { data } = await httpClient.post<DimensionItem>(`/db-intelligence/semantic/datasets/${datasetId}/dimensions`, payload);
    return data;
  },

  async approveDimension(datasetId: string, dimensionId: string): Promise<DimensionItem> {
    const { data } = await httpClient.post<DimensionItem>(`/db-intelligence/semantic/datasets/${datasetId}/dimensions/${dimensionId}/approve`, {});
    return data;
  },

  async getSemanticSuggestions(dataSourceId: string, params?: { status?: string; origin?: string }): Promise<SemanticSuggestionItem[]> {
    const { data } = await httpClient.get<SemanticSuggestionItem[]>(
      `/db-intelligence/semantic/data-sources/${dataSourceId}/suggestions`,
      { params },
    );
    return data;
  },

  async runLocalSemanticDiscovery(dataSourceId: string): Promise<AiSemanticDiscoveryRunResult> {
    const { data } = await httpClient.post<AiSemanticDiscoveryRunResult>(
      `/db-intelligence/semantic/data-sources/${dataSourceId}/discover-local`,
      {},
    );
    return data;
  },

  async estimateAiDiscoveryCost(dataSourceId: string): Promise<AiDiscoveryCostEstimate> {
    const { data } = await httpClient.post<AiDiscoveryCostEstimate>(
      `/db-intelligence/semantic/data-sources/${dataSourceId}/discover-ai/estimate`,
      null,
    );
    return data;
  },

  async runAiSemanticDiscovery(dataSourceId: string, confirmCloudUsage: boolean): Promise<AiSemanticDiscoveryRunResult> {
    const { data } = await httpClient.post<AiSemanticDiscoveryRunResult>(
      `/db-intelligence/semantic/data-sources/${dataSourceId}/discover-ai/run`,
      { confirmCloudUsage, maxBatchObjects: 10 },
    );
    return data;
  },

  async reviewSemanticSuggestion(
    dataSourceId: string,
    suggestionId: string,
    payload: { decision: 'Accepted' | 'Rejected' | 'Modified'; overrideValue?: string; overrideDescription?: string },
  ): Promise<SemanticSuggestionItem> {
    const { data } = await httpClient.post<SemanticSuggestionItem>(
      `/db-intelligence/semantic/data-sources/${dataSourceId}/suggestions/${suggestionId}/review`,
      payload,
    );
    return data;
  },

  async bulkReviewSuggestions(dataSourceId: string, suggestionIds: string[], decision: 'Accepted' | 'Rejected'): Promise<SemanticSuggestionItem[]> {
    const { data } = await httpClient.post<SemanticSuggestionItem[]>(
      `/db-intelligence/semantic/data-sources/${dataSourceId}/suggestions/bulk-review`,
      { suggestionIds, decision },
    );
    return data;
  },

  async getAccessPolicies(datasetId?: string): Promise<DataAccessPolicyItem[]> {
    const { data } = await httpClient.get<DataAccessPolicyItem[]>('/db-intelligence/semantic/policies', {
      params: datasetId ? { datasetId } : undefined,
    });
    return data;
  },

  async createAccessPolicy(payload: UpsertDataAccessPolicyPayload): Promise<DataAccessPolicyItem> {
    const { data } = await httpClient.post<DataAccessPolicyItem>('/db-intelligence/semantic/policies', payload);
    return data;
  },

  async deleteAccessPolicy(policyId: string): Promise<void> {
    await httpClient.delete(`/db-intelligence/semantic/policies/${policyId}`);
  },

  async getAgentMappings(datasetId?: string): Promise<AgentDatasetMappingItem[]> {
    const { data } = await httpClient.get<AgentDatasetMappingItem[]>('/db-intelligence/semantic/agent-mappings', {
      params: datasetId ? { datasetId } : undefined,
    });
    return data;
  },

  async upsertAgentMapping(payload: { agentId: string; datasetId: string; priority: number; isEnabled: boolean }): Promise<AgentDatasetMappingItem> {
    const { data } = await httpClient.post<AgentDatasetMappingItem>('/db-intelligence/semantic/agent-mappings', payload);
    return data;
  },

  async deleteAgentMapping(mappingId: string): Promise<void> {
    await httpClient.delete(`/db-intelligence/semantic/agent-mappings/${mappingId}`);
  },
};
