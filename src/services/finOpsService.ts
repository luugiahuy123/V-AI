import { httpClient } from '@/lib/axios';

export interface SpendingForecastDto {
  monthKey: string;
  daysElapsed: number;
  daysInMonth: number;
  remainingDays: number;
  dayCountBasis: string;
  monthlyBudgetVnd: number;
  totalMonthToDateCostVnd: number;
  recurringSpendVnd: number;
  oneTimeSpendVnd: number;
  averageDailyRecurringCostVnd: number;
  recent7DayAverageCostVnd: number;
  projectedEndOfMonthCostVnd: number;
  projectedUtilizationPercent: number;
  estimatedExhaustionDate?: string | null;
  confidenceNote: string;
}

export interface CostSavingsMetricsDto {
  totalChatTurns: number;
  zeroOpenAiDirectTurns: number;
  directResponseRatePercent: number;
  paidProviderRequests: number;
  businessToolCalls: number;
  businessCacheHits: number;
  totalInputTokens: number;
  totalCachedInputTokens: number;
  cachedInputHitRatioPercent: number;
  estimatedCachedInputSavingsVnd: number;
  averageCostPerTurnVnd: number;
  averageToolDefinitionsPerTurn: number;
  averageRagChunksPerTurn: number;
}

export interface FinOpsBreakdownDto {
  label: string;
  code?: string | null;
  requests: number;
  inputTokens: number;
  outputTokens: number;
  costVnd: number;
  percentage: number;
}

export interface AdvancedCostDashboardDto {
  dateRange: string;
  monthlyBudgetVnd: number;
  settledCostVnd: number;
  activeReservedVnd: number;
  pendingReconciliationVnd: number;
  availableBudgetVnd: number;
  periodCostVnd: number;
  totalChatTurns: number;
  totalPaidOpenAiRequests: number;
  totalBusinessToolCalls: number;
  totalInputTokens: number;
  totalCachedInputTokens: number;
  totalOutputTokens: number;
  zeroOpenAiTurns: number;
  zeroOpenAiRatePercent: number;
  averageCostPerTurnVnd: number;
  providerErrorRatePercent: number;
  forecast: SpendingForecastDto;
  savings: CostSavingsMetricsDto;
  dailySeries: Array<{
    date: string;
    paidRequests: number;
    directTurns: number;
    inputTokens: number;
    outputTokens: number;
    costVnd: number;
  }>;
  byDepartment: FinOpsBreakdownDto[];
  byAgent: FinOpsBreakdownDto[];
  byModel: FinOpsBreakdownDto[];
  byOperation: FinOpsBreakdownDto[];
  topUsers: FinOpsBreakdownDto[];
  topAgents: FinOpsBreakdownDto[];
}

export interface BudgetHierarchyItemDto {
  id: string;
  name: string;
  policyCode?: string | null;
  scope: string;
  periodType: string;
  policyMode: string;
  targetIdentifier: string;
  targetName: string;
  hardLimitVnd: number;
  softLimitVnd?: number | null;
  settledUsedVnd: number;
  activeReservedVnd: number;
  pendingReconciliationVnd: number;
  availableVnd: number;
  utilizationPercent: number;
  dailyRequestQuota?: number | null;
  dailyTokenQuota?: number | null;
  maxCostPerTurnVnd?: number | null;
  warningThresholdPercent: number;
  isEnabled: boolean;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  status: string;
}

export interface PersonalUsageSummaryDto {
  todayQuestionsCount: number;
  dailyQuestionQuota?: number | null;
  todayPaidOpenAiRequests: number;
  todayDirectResponseTurns: number;
  todayTokensUsed: number;
  dailyTokenQuota?: number | null;
  personalMonthlyLimitVnd?: number | null;
  personalMonthlyUsedVnd?: number | null;
  personalUtilizationPercent?: number | null;
  showFinancialAmounts: boolean;
  budgetStatusLabel: string;
  periodLabel: string;
}

export interface ExchangeRateVersionDto {
  id: string;
  baseCurrency: string;
  targetCurrency: string;
  rate: number;
  effectiveFrom: string;
  effectiveTo?: string | null;
  source: string;
  isActive: boolean;
  createdAt: string;
}

export interface CostReconciliationDto {
  id: string;
  periodStart: string;
  periodEnd: string;
  projectScope: string;
  currency: string;
  providerRecordedCostUsd?: number | null;
  vaiCalculatedCostUsd: number;
  vaiCalculatedCostVnd: number;
  differenceUsd?: number | null;
  manualCreditReferenceUsd?: number | null;
  manualCreditReferenceUpdatedAt?: string | null;
  isManualReference: boolean;
  notes?: string | null;
  reconciledAt: string;
}

export interface UsageAnomalyDto {
  id: string;
  eventType: string;
  severity: string;
  detectedAt: string;
  userId?: string | null;
  agentId?: string | null;
  aiRequestId?: string | null;
  actualValue: number;
  expectedThreshold: number;
  summary: string;
  status: string;
  resolutionNote?: string | null;
  resolvedAt?: string | null;
}

export interface BudgetAlertItemDto {
  id: string;
  budgetId: string;
  budgetName: string;
  scope: string;
  severity: string;
  periodKey?: string | null;
  thresholdPercentReached: number;
  usedAmountSnapshot: number;
  limitAmountSnapshot: number;
  message: string;
  isAcknowledged: boolean;
  createdAt: string;
}

export const finOpsService = {
  async getAdvancedDashboard(dateRange = 'this_month'): Promise<AdvancedCostDashboardDto> {
    const { data } = await httpClient.get<AdvancedCostDashboardDto>('/finops/dashboard', { params: { dateRange } });
    return data;
  },

  async getBudgetHierarchy(scope = 'all'): Promise<BudgetHierarchyItemDto[]> {
    const { data } = await httpClient.get<BudgetHierarchyItemDto[]>('/finops/budgets/hierarchy', { params: { scope } });
    return data;
  },

  async getPersonalUsage(): Promise<PersonalUsageSummaryDto> {
    const { data } = await httpClient.get<PersonalUsageSummaryDto>('/finops/personal-usage');
    return data;
  },

  async getAlerts(limit = 50): Promise<BudgetAlertItemDto[]> {
    const { data } = await httpClient.get<BudgetAlertItemDto[]>('/finops/alerts', { params: { limit } });
    return data;
  },

  async acknowledgeAlert(id: string): Promise<void> {
    await httpClient.post(`/finops/alerts/${id}/acknowledge`);
  },

  async getAnomalies(): Promise<UsageAnomalyDto[]> {
    const { data } = await httpClient.get<UsageAnomalyDto[]>('/finops/anomalies');
    return data;
  },

  async acknowledgeAnomaly(id: string, resolutionNote?: string): Promise<void> {
    await httpClient.post(`/finops/anomalies/${id}/acknowledge`, { resolutionNote });
  },

  async getExchangeRates(): Promise<ExchangeRateVersionDto[]> {
    const { data } = await httpClient.get<ExchangeRateVersionDto[]>('/finops/exchange-rates');
    return data;
  },

  async createExchangeRate(rateVndPerUsd: number, source: string): Promise<ExchangeRateVersionDto> {
    const { data } = await httpClient.post<ExchangeRateVersionDto>('/finops/exchange-rates', { rateVndPerUsd, source });
    return data;
  },

  async getReconciliations(): Promise<CostReconciliationDto[]> {
    const { data } = await httpClient.get<CostReconciliationDto[]>('/finops/reconciliations');
    return data;
  },

  async recordReconciliation(payload: {
    periodStart: string;
    periodEnd: string;
    projectScope?: string;
    providerRecordedCostUsd?: number;
    manualCreditReferenceUsd?: number;
    notes?: string;
  }): Promise<CostReconciliationDto> {
    const { data } = await httpClient.post<CostReconciliationDto>('/finops/reconciliations', payload);
    return data;
  },

  async downloadCsvReport(reportType: string, dateRange = 'this_month'): Promise<void> {
    const response = await httpClient.get('/finops/export', {
      params: { reportType, dateRange },
      responseType: 'blob',
    });
    const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `vai-cost-report-${reportType}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};
