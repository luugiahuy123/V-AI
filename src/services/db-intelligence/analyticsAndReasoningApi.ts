import { httpClient } from '@/lib/axios';
import type {
  AgentExecutionLimits,
  AgentReasoningRunSummary,
  AgentToolPolicy,
  AiDataToolManifest,
  AuthorizedCatalogDataset,
  AutonomousReasoningResponse,
  MetricRuntimeCapability,
  NaturalLanguagePlanResponse,
  QueryExecutionHistoryItem,
  QueryPlannerCostEstimate,
  SqlQueryExecutionResult,
  StructuredAnalyticsResult,
} from './types';

export const analyticsAndReasoningApi = {
  // ===== PHASE 11.4 — NATURAL LANGUAGE QUERY PLANNER PLAYGROUND (PLANNING_ONLY) =====

  async getAuthorizedCatalog(params?: { agentId?: string; dataSourceId?: string }): Promise<AuthorizedCatalogDataset[]> {
    const { data } = await httpClient.get<AuthorizedCatalogDataset[]>('/db-intelligence/planner/catalog', { params });
    return data;
  },

  async estimateCloudPlanningCost(params?: { agentId?: string; datasetId?: string }): Promise<QueryPlannerCostEstimate> {
    const { data } = await httpClient.post<QueryPlannerCostEstimate>('/db-intelligence/planner/estimate-cost', null, { params });
    return data;
  },

  async planNaturalLanguageQuery(payload: {
    question: string;
    agentId?: string;
    preferredDataSourceId?: string;
    preferredDatasetId?: string;
    plannerMode: 'LocalOnly' | 'AutoRouting';
    conversationKey?: string;
  }): Promise<NaturalLanguagePlanResponse> {
    const { data } = await httpClient.post<NaturalLanguagePlanResponse>('/db-intelligence/planner/plan', payload);
    return data;
  },

  async clarifyQueryPlan(payload: {
    clarificationId: string;
    answer: string;
    selectedOption?: string;
  }): Promise<NaturalLanguagePlanResponse> {
    const { data } = await httpClient.post<NaturalLanguagePlanResponse>('/db-intelligence/planner/clarify', payload);
    return data;
  },

  async clearPlanningContext(conversationKey: string): Promise<{ cleared: boolean }> {
    const { data } = await httpClient.delete<{ cleared: boolean }>(`/db-intelligence/planner/context/${conversationKey}`);
    return data;
  },

  // ===== PHASE 11.5 — SECURE SQL EXECUTION, RECONCILIATION & EXECUTION HISTORY =====

  async executeSqlQuery(payload: {
    question: string;
    agentId?: string;
    preferredDataSourceId?: string;
    preferredDatasetId?: string;
    plannerMode: 'LocalOnly' | 'AutoRouting';
    conversationKey?: string;
    executionMode: 'Normal' | 'ReconciliationOnly';
    maxRows?: number;
  }): Promise<SqlQueryExecutionResult> {
    const { data } = await httpClient.post<SqlQueryExecutionResult>('/db-intelligence/execution/execute', payload);
    return data;
  },

  async getExecutionHistory(datasetId?: string): Promise<QueryExecutionHistoryItem[]> {
    const { data } = await httpClient.get<QueryExecutionHistoryItem[]>('/db-intelligence/execution/history', {
      params: datasetId ? { datasetId, take: 50 } : { take: 50 },
    });
    return data;
  },

  // ===== PHASE 11.6 — BUSINESS ANALYTICS ENGINE & DATA VISUALIZATION =====

  async runBusinessAnalytics(payload: {
    question: string;
    analyticsType?: string;
    agentId?: string;
    preferredDataSourceId?: string;
    preferredDatasetId?: string;
    plannerMode?: 'LocalOnly' | 'AutoRouting';
    conversationKey?: string;
    executionMode?: 'Normal' | 'ReconciliationOnly';
    abcThresholdA?: number;
    abcThresholdB?: number;
    movingAverageWindow?: number;
  }): Promise<StructuredAnalyticsResult> {
    const { data } = await httpClient.post<StructuredAnalyticsResult>('/db-intelligence/analytics/run', payload);
    return data;
  },

  async getMetricCapabilities(datasetId: string): Promise<MetricRuntimeCapability[]> {
    const { data } = await httpClient.get<MetricRuntimeCapability[]>(`/db-intelligence/analytics/capabilities/${datasetId}`);
    return data;
  },

  // ===== PHASE 11.6.1 & 11.6.2 — AUTONOMOUS AI DATA REASONING, GENERIC TOOL REGISTRY & RUN MONITOR =====

  async runAutonomousReasoning(payload: {
    question: string;
    agentId?: string;
    preferredDatasetId?: string;
    executionMode?: 'Auto' | 'FastPathOnly' | 'IntelligentPath';
    conversationKey?: string;
  }): Promise<AutonomousReasoningResponse> {
    const { data } = await httpClient.post<AutonomousReasoningResponse>('/db-intelligence/reasoning/run', payload);
    return data;
  },

  async getReasoningTools(): Promise<AiDataToolManifest[]> {
    const { data } = await httpClient.get<AiDataToolManifest[]>('/db-intelligence/reasoning/tools');
    return data;
  },

  async toggleReasoningTool(toolCode: string, isEnabled: boolean): Promise<{ toolCode: string; isEnabled: boolean }> {
    const { data } = await httpClient.post<{ toolCode: string; isEnabled: boolean }>(
      `/db-intelligence/reasoning/tools/${encodeURIComponent(toolCode)}/toggle`,
      null,
      { params: { isEnabled } },
    );
    return data;
  },

  async getReasoningToolPolicy(agentId?: string): Promise<AgentToolPolicy> {
    const { data } = await httpClient.get<AgentToolPolicy>('/db-intelligence/reasoning/tools/policy', {
      params: agentId ? { agentId } : undefined,
    });
    return data;
  },

  async updateReasoningToolPolicy(payload: {
    agentId?: string;
    allowedToolCodes?: string[];
    limits?: AgentExecutionLimits;
  }): Promise<AgentToolPolicy> {
    const { data } = await httpClient.put<AgentToolPolicy>('/db-intelligence/reasoning/tools/policy', payload);
    return data;
  },

  async getRecentReasoningRuns(limit = 50): Promise<AgentReasoningRunSummary[]> {
    const { data } = await httpClient.get<AgentReasoningRunSummary[]>('/db-intelligence/reasoning/runs', { params: { limit } });
    return data;
  },

  /** Phase 11.6.3 (31C.2 Section 11) — End-User Chat Workspace integration (no DB_INTEL:PLAYGROUND required). */
  async runEndUserReasoningChat(
    payload: {
      question: string;
      agentId?: string;
      preferredDatasetId?: string;
      conversationId?: string;
      conversationKey?: string;
      executionMode?: 'Auto' | 'FastPathOnly' | 'IntelligentPath';
    },
    signal?: AbortSignal,
  ): Promise<AutonomousReasoningResponse> {
    const { data } = await httpClient.post<AutonomousReasoningResponse>(
      '/db-intelligence/reasoning/chat',
      payload,
      { timeout: 65_000, signal },
    );
    return data;
  },

  /** Phase 11.7 (Section 46) — Deterministic Backend What-If Scenario Recalculation (0 VNĐ OpenAI). */
  async recalculateWhatIfScenario(payload: {
    basePlan: {
      productCode: string;
      unitOfMeasure?: string;
      asOfDate: string;
      inventory: {
        productCode: string;
        unitOfMeasure?: string;
        accountingBasis?: string;
        availableStock?: number | null;
        isScenarioAssumption?: boolean;
      };
      periods: {
        periodLabel: string;
        forecastDemand: number;
        confirmedDemand?: number;
        scheduledReceipts?: number;
        eligibleIncomingProduction?: number;
      }[];
      safetyStockPolicy?: string;
      safetyStockParameter?: number;
      lotSizingPolicy?: string;
      moq?: number | null;
      expectedYield?: number;
      leadTimeMonths?: number;
    };
    scenarios: {
      scenarioName: string;
      demandGrowthMultiplier?: number;
      incomingSupplyDelayMonths?: number;
      overrideSafetyStockQuantity?: number | null;
      overrideMoq?: number | null;
      overrideYield?: number | null;
    }[];
  }): Promise<{
    productCode: string;
    unitOfMeasure: string;
    scenarios: {
      scenarioName: string;
      appliedAssumptions: string[];
      plan: {
        feasibilityStatus: string;
        totalEffectiveDemand: number;
        totalPlannedGoodOutput: number;
        totalProductionStart: number;
        totalShortage: number;
      };
    }[];
  }> {
    const { data } = await httpClient.post('/db-intelligence/forecasting/what-if', payload);
    return data;
  },
};
