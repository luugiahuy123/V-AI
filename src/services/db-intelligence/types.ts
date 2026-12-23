import type { PaginatedResult } from '@/types';

export interface DbNetworkPolicySpec {
  allowedHosts: string[];
  allowedPorts: number[];
  allowedIpCidrs: string[];
  allowLoopbackInDevTest: boolean;
  requireFixedTcpPort: boolean;
}

export interface DbAuthCapability {
  authenticationType: string;
  supportLevel: 'IMPLEMENTED_AND_VERIFIED' | 'IMPLEMENTED_NOT_VERIFIED' | 'ABSTRACTION_ONLY' | string;
  notes: string;
}

export interface DbDataSourceSummary {
  id: string;
  applicationId?: string | null;
  applicationName?: string | null;
  dataSourceCode: string;
  dataSourceName: string;
  description?: string | null;
  databaseProvider: string;
  serverHost: string;
  instanceName?: string | null;
  port: number;
  databaseName: string;
  authenticationType: string;
  hasDiscoveryCredential: boolean;
  hasRuntimeCredential: boolean;
  encryptionMode: string;
  connectionTimeoutSeconds: number;
  commandTimeoutSeconds: number;
  maxConcurrentQueries: number;
  defaultCloudPolicy: string;
  status: string;
  isEnabled: boolean;
  connectionHealth: string;
  readOnlyVerificationStatus: string;
  lastHealthCheckAt?: string | null;
  currentSchemaVersion: number;
  createdAt: string;
  updatedAt?: string | null;
  rowVersionBase64: string;
}

export interface DbCheckDimensionResult {
  status: 'Passed' | 'Warning' | 'Failed' | 'Skipped' | 'Pending' | string;
  message: string;
  details?: Record<string, string> | null;
}

export interface DbConnectionTestResult {
  dataSourceId: string;
  dataSourceCode: string;
  testedAt: string;
  latencyMs: number;
  overallHealth: string;
  readOnlyVerificationStatus: string;
  eligibleForActivation: boolean;
  connectionAvailability: DbCheckDimensionResult;
  networkAuthorization: DbCheckDimensionResult;
  authentication: DbCheckDimensionResult;
  databaseIdentity: DbCheckDimensionResult;
  tlsVerification: DbCheckDimensionResult;
  discoveryPermissions: DbCheckDimensionResult;
  runtimeReadOnlyPermissions: DbCheckDimensionResult;
  warnings: string[];
  errors: string[];
}

export interface DbDataSourceDetail {
  summary: DbDataSourceSummary;
  discoveryCredentialReference?: string | null;
  runtimeCredentialReference?: string | null;
  networkPolicy: DbNetworkPolicySpec;
  lastTestResult?: DbConnectionTestResult | null;
}

export interface DbDataSourceListResponse {
  page: PaginatedResult<DbDataSourceSummary>;
  totalCount: number;
  testedCount: number;
  untestedCount: number;
  disabledCount: number;
  errorCount: number;
  featureEnabled: boolean;
  authCapabilities: DbAuthCapability[];
}

export interface SaveDbDataSourcePayload {
  applicationId?: string | null;
  dataSourceCode: string;
  dataSourceName: string;
  description?: string | null;
  databaseProvider: string;
  serverHost: string;
  instanceName?: string | null;
  port: number;
  databaseName: string;
  authenticationType: string;
  discoveryCredentialReference?: string | null;
  runtimeCredentialReference?: string | null;
  runtimeUsername?: string | null;
  runtimePassword?: string | null;
  discoveryUsername?: string | null;
  discoveryPassword?: string | null;
  networkPolicy: DbNetworkPolicySpec;
  encryptionMode: string;
  connectionTimeoutSeconds: number;
  commandTimeoutSeconds: number;
  maxConcurrentQueries: number;
  defaultCloudPolicy: string;
  rowVersionBase64?: string | null;
}


export interface AiDataToolManifest {
  toolCode: string;
  toolName: string;
  description: string;
  category: string;
  requiredPermissions: string[];
  allowedDataClassification: string;
  cloudPolicy: string;
  executionTimeoutSeconds: number;
  sideEffectClassification: string;
  costClassification: string;
  capabilityStatus: 'Implemented' | 'ContractOnly' | string;
  toolVersion: string;
  isEnabled: boolean;
}

export interface AgentExecutionLimits {
  maxReasoningRounds: number;
  maxTotalToolCalls: number;
  maxSqlExecutions: number;
  maxParallelToolCalls: number;
  maxExpressionDepth: number;
  maxExpressionNodes: number;
  maxIntermediateRows: number;
  maxIntermediateBytes: number;
  maxProviderRequests: number;
  maxDurationSeconds: number;
  maxCostPerRunVnd: number;
  modelProfileCode?: string;
  workingMemoryTtlMinutes?: number;
  analyticalMemoryRetentionDays?: number;
}

export interface AgentToolPolicy {
  agentId?: string | null;
  allowedToolCodes: string[];
  limits: AgentExecutionLimits;
  updatedAtUtc: string;
}

export interface AnalysisStepRecord {
  stepNumber: number;
  stepId: string;
  toolCode: string;
  purposeVi: string;
  status: string;
  inputSummary?: string | null;
  outputHandleId?: string | null;
  outputSummaryVi?: string | null;
  errorCategory?: string | null;
  durationMs: number;
  executedAtUtc: string;
}

export interface GroundedFormula {
  name: string;
  expressionText: string;
  unit?: string | null;
  currency?: string | null;
  isAdHocCalculation: boolean;
  sourceHandleIds: string[];
}

export interface AutonomousReasoningResponse {
  runId: string;
  status: string;
  route: string;
  executionPath: 'FastPath' | 'IntelligentPath' | 'Blocked' | string;
  objectiveSummaryVi: string;
  finalAnswerMarkdownVi: string;
  steps: AnalysisStepRecord[];
  summaryKpis: AnalyticsKpiCard[];
  tableColumns: string[];
  tableRows: Record<string, unknown>[];
  charts: ChartSpec[];
  formulas: GroundedFormula[];
  findings: { category: string; textVi: string }[];
  assumptions: string[];
  dataQualityWarnings: string[];
  citations: NonNullable<SqlQueryExecutionResult['citation']>[];
  producedHandleIds: string[];
  reasoningRounds: number;
  totalToolCalls: number;
  sqlExecutionCount: number;
  providerRequestCount: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  actualOpenAiCostVnd: number;
  totalDurationMs: number;
  completedAtUtc: string;
  errorCategory?: string | null;
  conversationId?: string | null;
  userMessageId?: string | null;
  assistantMessageId?: string | null;
  hasWhatIfCapability?: boolean;
}

export interface AgentReasoningRunSummary {
  runId: string;
  userId: string;
  agentId?: string | null;
  objectiveSummaryVi: string;
  route: string;
  executionPath: string;
  status: string;
  totalToolCalls: number;
  sqlExecutionCount: number;
  providerRequestCount: number;
  totalTokens: number;
  actualCostVnd: number;
  durationMs: number;
  errorCategory?: string | null;
  startedAtUtc: string;
  completedAtUtc?: string | null;
}

export interface DbSchemaSnapshotSummary {
  id: string;
  dataSourceId: string;
  schemaVersion: number;
  snapshotHash: string;
  discoveryStatus: string;
  discoveryScope: string;
  objectCount: number;
  tableCount: number;
  viewCount: number;
  columnCount: number;
  relationshipCount: number;
  hasBreakingDrift: boolean;
  isActive: boolean;
  errorSummary?: string | null;
  startedAt: string;
  completedAt?: string | null;
  reusedUnchangedSnapshot?: boolean;
}

export interface DbSchemaObjectSummary {
  id: string;
  dataSourceId: string;
  snapshotId: string;
  schemaName: string;
  objectName: string;
  objectType: 'Table' | 'View' | string;
  originType: string;
  metadataHash: string;
  isAvailable: boolean;
  businessName?: string | null;
  descriptionVi?: string | null;
  businessDomain?: string | null;
  aliases: string[];
  dataClassification: string;
  approvalStatus: string;
  columnCount: number;
  primaryKeyCount: number;
  foreignKeyCount: number;
}

export interface DbLocalSemanticSuggestion {
  targetType: 'Object' | 'Column' | string;
  targetId: string;
  targetKey: string;
  suggestedBusinessName?: string | null;
  suggestedDescription?: string | null;
  suggestedSemanticType?: string | null;
  suggestedDataClassification?: string | null;
  evidence: string;
  origin: string;
  reviewStatus: string;
}

export interface DbSchemaColumn {
  id: string;
  schemaObjectId: string;
  columnName: string;
  columnOrdinal: number;
  sqlDataType: string;
  maxLength?: number | null;
  precision?: number | null;
  scale?: number | null;
  isNullable: boolean;
  isIdentity: boolean;
  isComputed: boolean;
  isPrimaryKey: boolean;
  primaryKeyOrdinal?: number | null;
  isForeignKey: boolean;
  isUnique: boolean;
  defaultDefinition?: string | null;
  extendedProperties: Record<string, string>;
  businessName?: string | null;
  descriptionVi?: string | null;
  aliases: string[];
  unitOfMeasure?: string | null;
  semanticTypeCandidate?: string | null;
  sensitiveClassificationCandidate?: string | null;
  dataClassification: string;
  approvalStatus: string;
  localSuggestion?: DbLocalSemanticSuggestion | null;
}

export interface DbSchemaObjectDetail {
  summary: DbSchemaObjectSummary;
  extendedProperties: Record<string, string>;
  indexes: { indexName: string; isPrimaryKey: boolean; isUnique: boolean; indexType: string; columns: string[] }[];
  localSuggestion?: DbLocalSemanticSuggestion | null;
  schemaVersion: number;
  snapshotCompletedAt?: string | null;
}

export interface DbRelationship {
  id: string;
  sourceObjectId: string;
  sourceSchemaName: string;
  sourceObjectName: string;
  targetObjectId: string;
  targetSchemaName: string;
  targetObjectName: string;
  foreignKeyName?: string | null;
  joinColumns: { sourceColumn: string; targetColumn: string; ordinal: number }[];
  relationshipType: string;
  cardinalityCandidate: string;
  isNullable: boolean;
  isDisabled: boolean;
  isNotTrusted: boolean;
  evidenceType: string;
  approvalStatus: string;
}

export interface DbDriftItem {
  changeType: string;
  severity: string;
  schemaName: string;
  objectName: string;
  columnOrConstraintName?: string | null;
  previousValue?: string | null;
  newValue?: string | null;
  message: string;
}

export interface DbSchemaDriftComparison {
  fromSchemaVersion: number;
  toSchemaVersion: number;
  hasChanges: boolean;
  hasBreakingDrift: boolean;
  hasPermissionVisibilityWarning: boolean;
  addedObjectsCount: number;
  removedOrHiddenObjectsCount: number;
  addedColumnsCount: number;
  removedColumnsCount: number;
  modifiedColumnsCount: number;
  relationshipChangesCount: number;
  items: DbDriftItem[];
}

export interface MetadataImportPreviewResult {
  previewId?: string | null;
  snapshotId?: string | null;
  snapshotVersion?: number | null;
  importContentHash?: string | null;
  expiresAtUtc?: string | null;
  isValid: boolean;
  totalEntries: number;
  matchedUpdatesCount: number;
  conflictCount: number;
  duplicateCount: number;
  draftAdditionsCount: number;
  errors: string[];
  warnings: string[];
  items: {
    targetType: string;
    schemaName: string;
    objectName: string;
    columnName?: string | null;
    action: string;
    existingBusinessName?: string | null;
    incomingBusinessName?: string | null;
    warning?: string | null;
  }[];
}

export interface SemanticDatasetSummary {
  id: string;
  dataSourceId: string;
  dataSourceCode: string;
  datasetCode: string;
  datasetName: string;
  descriptionVi?: string | null;
  businessDomain?: string | null;
  businessOwner?: string | null;
  dataGrain: string;
  primaryObjectId: string;
  primaryObjectName: string;
  dataClassification: string;
  cloudPolicy: string;
  activeVersionNumber: number;
  publishedVersionId?: string | null;
  approvalStatus: string;
  driftStatus: string;
  isEnabled: boolean;
  metricCount: number;
  dimensionCount: number;
  agentMappingCount: number;
  updatedAt: string;
  rowVersionBase64: string;
}

export interface MetricExpressionNode {
  nodeType: string;
  columnId?: string | null;
  columnName?: string | null;
  metricCode?: string | null;
  aggregation?: string | null;
  constantValue?: number | null;
  children?: MetricExpressionNode[] | null;
}

export interface BusinessMetricItem {
  id: string;
  datasetId: string;
  metricCode: string;
  businessName: string;
  descriptionVi?: string | null;
  aggregationType: string;
  additivityType: string;
  unitOfMeasure?: string | null;
  currencyCode?: string | null;
  nullHandling: string;
  approvalStatus: string;
  humanReadableFormula: string;
}

export interface DimensionItem {
  id: string;
  datasetId: string;
  schemaColumnId: string;
  schemaObjectName: string;
  columnName: string;
  dimensionCode: string;
  businessName: string;
  dimensionType: string;
  dataType: string;
  isFilterable: boolean;
  isGroupable: boolean;
  approvalStatus: string;
}

export interface DatasetVersionItem {
  id: string;
  datasetId: string;
  versionNumber: number;
  definitionHash: string;
  schemaVersion: number;
  validationStatus: string;
  reconciliationStatus: string;
  approvalStatus: string;
  publishedAt?: string | null;
  changeSummary?: string | null;
}

export interface SemanticDatasetDetail {
  summary: SemanticDatasetSummary;
  approvedObjectIds: string[];
  approvedRelationshipIds: string[];
  defaultDateColumn?: string | null;
  metrics: BusinessMetricItem[];
  dimensions: DimensionItem[];
  versions: DatasetVersionItem[];
}

export interface CreateSemanticDatasetPayload {
  dataSourceId: string;
  datasetCode: string;
  datasetName: string;
  descriptionVi?: string;
  businessDomain?: string;
  businessOwner?: string;
  dataGrain: string;
  primaryObjectId: string;
  approvedObjectIds?: string[];
  defaultDateColumn?: string;
  dataClassification?: string;
  cloudPolicy?: string;
}

export interface UpsertBusinessMetricPayload {
  metricCode: string;
  businessName: string;
  descriptionVi?: string;
  aggregationType: string;
  additivityType?: string;
  expression: MetricExpressionNode;
  unitOfMeasure?: string;
  currencyCode?: string;
  nullHandling?: string;
}

export interface UpsertDimensionPayload {
  schemaColumnId: string;
  dimensionCode: string;
  businessName: string;
  dimensionType: string;
  isFilterable: boolean;
  isGroupable: boolean;
}

export interface SemanticValidationResult {
  datasetId: string;
  isValid: boolean;
  errorCount: number;
  warningCount: number;
  infoCount: number;
  definitionHash: string;
  issues: { severity: string; code: string; target: string; message: string }[];
}

export interface SemanticSuggestionItem {
  suggestionId: string;
  dataSourceId: string;
  targetObjectId: string;
  targetColumnId?: string | null;
  targetDefinitionType: string;
  targetKey: string;
  existingValue?: string | null;
  suggestedValue: string;
  suggestedDescription?: string | null;
  suggestedDomain?: string | null;
  suggestedClassification?: string | null;
  evidence: string;
  origin: string;
  reasoningSummary: string;
  modelReference?: string | null;
  status: string;
}

export interface AiDiscoveryCostEstimate {
  dataSourceId: string;
  dataSourceCloudPolicy: string;
  isCloudAllowed: boolean;
  blockedReason?: string | null;
  totalObjects: number;
  cloudEligibleObjects: number;
  cloudEligibleColumns: number;
  estimatedInputTokens: number;
  estimatedOutputTokens: number;
  estimatedCostVnd: number;
  monthlyBudgetLimitVnd: number;
  remainingBudgetVnd: number;
  withinBudget: boolean;
}

export interface AiSemanticDiscoveryRunResult {
  dataSourceId: string;
  executionMode: string;
  modelReference?: string | null;
  analyzedObjectsCount: number;
  generatedSuggestionsCount: number;
  rejectedInvalidOutputCount: number;
  actualCostVnd: number;
  warnings: string[];
  suggestions: SemanticSuggestionItem[];
}

export interface DataAccessPolicyItem {
  id: string;
  dataSourceId: string;
  datasetId: string;
  datasetCode: string;
  principalType: string;
  principalId: string;
  allowedMetrics: string[];
  allowedDimensions: string[];
  approvedColumns: string[];
  deniedColumns: string[];
  rowScopeMode: string;
  cloudPolicy: string;
  allowCloudSynthesis: boolean;
  status: string;
  isEnabled: boolean;
  permissionVersion: string;
  policyWarnings: string[];
}

export interface UpsertDataAccessPolicyPayload {
  datasetId: string;
  principalType: string;
  principalId: string;
  allowedMetrics: string[];
  allowedDimensions: string[];
  approvedColumns: string[];
  deniedColumns: string[];
  rowScopeMode: string;
  cloudPolicy: string;
  allowCloudSynthesis: boolean;
  isEnabled: boolean;
}

export interface AgentDatasetMappingItem {
  id: string;
  agentId: string;
  agentCode: string;
  agentName: string;
  datasetId: string;
  datasetCode: string;
  datasetName: string;
  priority: number;
  isEnabled: boolean;
}

export interface AuthorizedCatalogDataset {
  dataSourceId: string;
  dataSourceCode: string;
  datasetId: string;
  datasetCode: string;
  datasetName: string;
  descriptionVi?: string | null;
  businessDomain?: string | null;
  publishedVersionId?: string | null;
  definitionHash?: string | null;
  approvalStatus: string;
  runtimeReadinessStatus: string;
  cloudPolicy: string;
  effectiveRowScopeMode: string;
  effectivePermissionVersion: string;
  metrics: { metricCode: string; businessName: string; aggregationType: string; unitOfMeasure?: string | null }[];
  dimensions: { dimensionCode: string; businessName: string; dimensionType: string; isFilterable: boolean; isGroupable: boolean }[];
}

export interface QueryPlannerCostEstimate {
  isCloudAllowed: boolean;
  cloudPolicy: string;
  blockedReason?: string | null;
  authorizedDatasetCount: number;
  estimatedInputTokens: number;
  estimatedOutputTokens: number;
  estimatedCostVnd: number;
  remainingBudgetVnd: number;
  withinBudget: boolean;
}

export interface NaturalLanguagePlanResponse {
  originalQuestion: string;
  intentRoute: string;
  capabilityLevel: string;
  planStatus: string;
  plannerOrigin: string;
  noticeVi: string;
  sqlExecuted: boolean;
  authorizationStatus: string;
  runtimeReadinessStatus: string;
  estimatedOrActualAiCostVnd: number;
  modelReference?: string | null;
  conversationKey?: string | null;
  warnings: string[];
  clarification?: {
    clarificationId: string;
    reason: string;
    missingInformation: string[];
    allowedOptions: string[];
    expiresAtUtc: string;
  } | null;
  validation?: {
    isValid: boolean;
    isRuntimeReady: boolean;
    runtimeReadinessStatus: string;
    issues: { severity: string; code: string; message: string }[];
  } | null;
  queryPlan?: {
    schemaVersion: string;
    dataSourceId: string;
    datasetId: string;
    datasetCode: string;
    datasetVersionId?: string | null;
    definitionHash?: string | null;
    metrics: string[];
    dimensions: string[];
    filters: { dimensionCode: string; operator: string; values: string[]; resolutionStatus?: string | null }[];
    dateRange?: {
      fromDate: string;
      toDateExclusive: string;
      periodLabel: string;
      granularity: string;
      timezone: string;
      compareFromDate?: string | null;
      compareToDateExclusive?: string | null;
      comparePeriodLabel?: string | null;
    } | null;
    sort: { fieldCode: string; direction: string }[];
    limit?: number | null;
    analysisType: string;
    entityReferences: { entityType: string; rawValue: string; targetDimensionCode?: string | null; lookupStatus: string }[];
    securityEnvelope: {
      effectivePermissionVersion: string;
      dataScopeFingerprint: string;
      cloudPolicyVersion: string;
      queryPlanHash: string;
      planningTimestamp: string;
      correlationId: string;
    };
  } | null;
}

export interface SqlQueryExecutionResult {
  queryExecutionId: string;
  queryStatus: string;
  datasetVersionId?: string | null;
  definitionHash?: string | null;
  columns: string[];
  rows: Record<string, unknown>[];
  metricSummary: Record<string, number | null>;
  comparisonSummary?: {
    metricCode: string;
    metricName: string;
    unitOfMeasure?: string | null;
    currentPeriodLabel: string;
    currentValue?: number | null;
    previousPeriodLabel: string;
    previousValue?: number | null;
    difference?: number | null;
    growthPercent?: number | null;
    growthNoteVi?: string | null;
  } | null;
  appliedFilters: string[];
  rowCount: number;
  isTruncated: boolean;
  retrievedAtUtc: string;
  durationMs: number;
  dataQualityWarnings: string[];
  citation?: {
    applicationName?: string | null;
    dataSourceName: string;
    datasetCode: string;
    datasetName: string;
    datasetVersionNumber: number;
    metricNames: string[];
    periodLabel?: string | null;
    appliedFilters: string[];
    queryExecutionId: string;
    retrievedAtUtc: string;
  } | null;
  sqlExecuted: boolean;
  directResponseTextVi: string;
  openAiProviderRequestCount: number;
  actualOpenAiCostVnd: number;
  compiledSqlRedacted?: string | null;
  planResponse?: NaturalLanguagePlanResponse | null;
}

export interface QueryExecutionHistoryItem {
  queryExecutionId: string;
  startedAt: string;
  actorUserId: string;
  agentId?: string | null;
  datasetCode: string;
  metricCodes: string[];
  executionMode: string;
  authorizationResult: string;
  executionStatus: string;
  durationMs: number;
  rowCount: number;
  errorCategory?: string | null;
  cloudProcessingStatus: string;
}

export interface AnalyticsKpiCard {
  metricCode: string;
  title: string;
  currentValue?: number | null;
  previousValue?: number | null;
  absoluteDifference?: number | null;
  growthPercent?: number | null;
  unit?: string | null;
  currency?: string | null;
  comparisonLabel?: string | null;
  trendPolarity: string;
  dataQualityStatus: string;
}

export interface ChartSeriesSpec {
  seriesKey: string;
  label: string;
  seriesType: string;
  colorHex: string;
  unit?: string | null;
  yAxisId?: string | null;
}

export interface ChartSpec {
  schemaVersion: string;
  chartId: string;
  chartType: string;
  title: string;
  subtitle?: string | null;
  xAxisKey: string;
  xAxisLabel: string;
  yAxisLabel: string;
  unit?: string | null;
  currency?: string | null;
  series: ChartSeriesSpec[];
  dataPoints: Record<string, unknown>[];
  citationQueryExecutionId: string;
  dataQualityWarnings: string[];
}

export interface StructuredAnalyticsResult {
  schemaVersion: string;
  analyticsResultId: string;
  analyticsType: string;
  queryStatus: string;
  reportTitle: string;
  analysisPeriodLabel?: string | null;
  summaryKpis: AnalyticsKpiCard[];
  tableColumns: string[];
  tableRows: Record<string, unknown>[];
  paretoAbcItems: {
    rank: number;
    entityLabel: string;
    metricValue: number;
    contributionPercent: number;
    cumulativePercent: number;
    abcClass: string;
  }[];
  trendSummary?: {
    classification: string;
    periodsAnalyzed: number;
    method: string;
    movingAverageWindow: number;
    summaryVi: string;
  } | null;
  seasonality?: {
    evidenceLevel: string;
    monthsObserved: number;
    peakPeriodLabel?: string | null;
    peakValue?: number | null;
    peakConcentrationPercent?: number | null;
    summaryVi: string;
  } | null;
  anomalies: {
    periodOrEntityLabel: string;
    observedValue: number;
    expectedBaseline: number;
    deviationPercent: number;
    detectionMethod: string;
    severity: string;
    reasonVi: string;
  }[];
  charts: ChartSpec[];
  findings: { category: string; textVi: string }[];
  dataQualityWarnings: string[];
  citation?: SqlQueryExecutionResult['citation'];
  directAnalyticsResponseVi: string;
  openAiProviderRequestCount: number;
  actualOpenAiCostVnd: number;
  sqlDurationMs: number;
  analyticsDurationMs: number;
  retrievedAtUtc: string;
  isTruncated: boolean;
}

export interface MetricRuntimeCapability {
  metricCode: string;
  businessName: string;
  aggregationType: string;
  capabilityStatus: string;
  unitOfMeasure?: string | null;
  currencyCode?: string | null;
  lastReconciledAt?: string | null;
}

export interface CanonicalEntityItem {
  id: string;
  entityType: string;
  canonicalCode: string;
  canonicalName: string;
  companyCode?: string | null;
  standardUnitOfMeasure?: string | null;
  status: string;
  description?: string | null;
  createdAt: string;
}

export interface SourceEntityMappingItem {
  id: string;
  canonicalEntityId: string;
  canonicalCode: string;
  canonicalName: string;
  dataSourceId: string;
  dataSourceCode: string;
  entityType: string;
  companyCode?: string | null;
  sourceEntityCode: string;
  sourceLocalId?: string | null;
  sourceDisplayName?: string | null;
  approvalStatus: 'Draft' | 'Candidate' | 'Approved' | 'Revoked' | string;
  mappingMethod: string;
  cardinality: string;
  version: number;
  definitionHash: string;
  reviewedAt?: string | null;
  reviewNotes?: string | null;
}

export interface CrossSourceRelationshipItem {
  id: string;
  relationshipCode: string;
  relationshipName: string;
  sourceDatasetId: string;
  sourceDatasetCode: string;
  sourceDataSourceCode: string;
  targetDatasetId: string;
  targetDatasetCode: string;
  targetDataSourceCode: string;
  canonicalEntityType: string;
  sourceKeyColumn: string;
  targetKeyColumn: string;
  compositeScopeColumns: string[];
  cardinality: string;
  grainCompatibilityRule: string;
  unitConversionPolicy: string;
  missingMatchPolicy: string;
  maxAllowedFreshnessLagHours: number;
  approvalStatus: 'Draft' | 'Approved' | 'Revoked' | string;
  isEnabled: boolean;
}

export interface UnitConversionItem {
  id: string;
  canonicalEntityId?: string | null;
  canonicalCode?: string | null;
  fromUnit: string;
  toUnit: string;
  conversionFactor: number;
  precisionDecimals: number;
  approvalStatus: 'Draft' | 'Approved' | 'Revoked' | string;
  isEnabled: boolean;
}

export interface UpsertDataSourceDictionaryPayload {
  businessName?: string | null;
  businessDomain?: string | null;
  descriptionVi?: string | null;
  aliases?: string[];
  businessRulesVi?: string | null;
  authorizedSourceCodePath?: string | null;
  approvalStatus?: string;
  businessPurpose?: string | null;
  businessDomains?: string[];
  authoritativeBusinessConcepts?: string[];
  relatedBusinessConcepts?: string[];
  excludedInterpretations?: string[];
  businessTerminology?: string[];
  entityIdentityNotes?: string | null;
  upstreamApplications?: string[];
  downstreamApplications?: string[];
  crossSourceRelationshipNotes?: string | null;
  evidenceReferences?: string[];
  verificationStatus?: string;
}

export interface DataSourceBusinessDictionary {
  dataSourceId: string;
  dataSourceCode: string;
  businessName?: string | null;
  businessDomain?: string | null;
  descriptionVi?: string | null;
  aliases: string[];
  businessRulesVi?: string | null;
  authorizedSourceCodePath?: string | null;
  approvalStatus: 'Draft' | 'Approved' | 'Rejected' | string;
  version: number;
  updatedBy?: string | null;
  updatedAt?: string | null;
  applicationId?: string | null;
  businessPurpose?: string | null;
  businessDomains?: string[];
  authoritativeBusinessConcepts?: string[];
  relatedBusinessConcepts?: string[];
  excludedInterpretations?: string[];
  businessTerminology?: string[];
  entityIdentityNotes?: string | null;
  upstreamApplications?: string[];
  downstreamApplications?: string[];
  crossSourceRelationshipNotes?: string | null;
  evidenceReferences?: string[];
  verificationStatus?: string;
}

export interface CrossApplicationFlowEntry {
  fromApplication: string;
  toApplication: string;
  flowDescriptionVi: string;
  sharedEntities: string[];
  sourceAuthorityNotes?: string | null;
}

export interface SourceOfTruthEntry {
  businessConcept: string;
  preferredDataSourceCode: string;
  authorityLevel: 'OwnerProvidedPreference' | 'EvidenceVerifiedAuthority' | 'OfficialBusinessMetric' | string;
  notesVi?: string | null;
}

export interface SemanticDistinctionRule {
  topic: string;
  distinctionVi: string;
}

export interface EnterpriseBusinessContext {
  companyName: string;
  overviewVi?: string | null;
  endToEndBusinessFlowVi?: string | null;
  crossApplicationRelationships: CrossApplicationFlowEntry[];
  sourceOfTruthMatrix: SourceOfTruthEntry[];
  semanticDistinctionRules: SemanticDistinctionRule[];
  evidenceReferences: string[];
  verificationStatus: string;
  approvalStatus: 'Draft' | 'Approved' | 'Rejected' | string;
  version: number;
  updatedBy?: string | null;
  updatedAt?: string | null;
}

export interface UpsertEnterpriseBusinessContextPayload {
  companyName?: string | null;
  overviewVi?: string | null;
  endToEndBusinessFlowVi?: string | null;
  crossApplicationRelationships?: CrossApplicationFlowEntry[];
  sourceOfTruthMatrix?: SourceOfTruthEntry[];
  semanticDistinctionRules?: SemanticDistinctionRule[];
  evidenceReferences?: string[];
  verificationStatus?: string;
  approvalStatus?: string;
}

export interface BusinessContextAiPreview {
  dataSourceId?: string | null;
  dataSourceCode?: string | null;
  enterpriseContextApproved: boolean;
  enterpriseContextVersion: number;
  dataSourceContextApproved: boolean;
  dataSourceContextVersion: number;
  compactPromptPreview: string;
  payloadUtf8Bytes: number;
  estimatedTokens: number;
}

export interface ColumnValueMapping {
  id: string;
  dataSourceId: string;
  schemaName: string;
  objectName: string;
  columnName: string;
  rawValue?: string | null;
  isNullValue: boolean;
  valueKind: 'Status' | 'Enum' | 'Boolean' | 'Classification' | 'SpecialCode' | 'NullSemantic' | string;
  businessLabelVi: string;
  descriptionVi?: string | null;
  synonyms: string[];
  isDefaultFilter: boolean;
  sourceEvidence: string;
  approvalStatus: 'Pending' | 'Approved' | 'Rejected' | string;
  version: number;
  updatedBy?: string | null;
  updatedAt: string;
}

export interface BusinessDictionarySuggestion {
  id: string;
  dataSourceId: string;
  scopeType: 'DataSource' | 'Table' | 'Column' | 'ColumnValue' | string;
  schemaName?: string | null;
  objectName?: string | null;
  columnName?: string | null;
  rawValue?: string | null;
  isNullValue: boolean;
  valueKind?: string | null;
  targetId?: string | null;
  targetKey: string;
  suggestedBusinessName?: string | null;
  suggestedDescriptionVi?: string | null;
  suggestedSynonyms: string[];
  suggestedUnitOfMeasure?: string | null;
  suggestedDataClassification?: string | null;
  origin: string;
  evidence: string;
  confidenceLevel: 'High' | 'Medium' | 'Low' | string;
  reviewStatus: 'Pending' | 'Approved' | 'Rejected' | string;
  createdAt: string;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
}

export interface BusinessDictionaryVersionEntry {
  version: number;
  scopeType: string;
  targetKey: string;
  action: string;
  summaryVi: string;
  changedBy: string;
  changedAt: string;
}

export interface ScopedBusinessDictionary {
  dataSourceId: string;
  dataSourceDictionary: DataSourceBusinessDictionary;
  valueMappings: ColumnValueMapping[];
  suggestions: BusinessDictionarySuggestion[];
  recentVersions: BusinessDictionaryVersionEntry[];
}

export interface BulkReviewDictionarySuggestionsResult {
  approvedCount: number;
  rejectedCount: number;
  skippedCount: number;
  errors: string[];
}

export interface ScanDictionarySuggestionsResult {
  dataSourceId: string;
  extendedPropertyCount: number;
  checkConstraintCount: number;
  foreignKeyLookupCount: number;
  sourceCodeCount: number;
  heuristicCount: number;
  totalCreatedOrUpdated: number;
  warnings: string[];
}

export interface RegisteredKnowledgeSource {
  id: string;
  dataSourceId: string;
  sourceCode: string;
  sourceName: string;
  sourceType: 'BackendCSharp' | 'FrontendTypeScript' | 'OpenApiSwagger' | 'DocumentationMarkdown' | string;
  rootDirectoryPath: string;
  businessModule?: string | null;
  expectedSchemaVersion?: number | null;
  autoApproveVerifiedLowRisk: boolean;
  isEnabled: boolean;
  lastScannedRevision?: string | null;
  lastScannedAt?: string | null;
  lastFileCount: number;
  updatedBy?: string | null;
  updatedAt: string;
}

export interface KnowledgeEvidenceItem {
  sourceType: string;
  sourceProject: string;
  filePath: string;
  symbolName: string;
  lineStart?: number | null;
  lineEnd?: number | null;
  sourceRevision?: string | null;
  schemaSnapshotVersion?: number | null;
  discoveredAt: string;
  summaryVi: string;
}

export interface KnowledgeDiscoveryCandidate {
  id: string;
  dataSourceId: string;
  scopeType: string;
  candidateCategory: string;
  schemaName?: string | null;
  objectName?: string | null;
  columnName?: string | null;
  rawValue?: string | null;
  isNullValue: boolean;
  valueKind?: string | null;
  targetKey: string;
  proposedBusinessName?: string | null;
  proposedDescriptionVi?: string | null;
  proposedSynonyms: string[];
  proposedUnitOfMeasure?: string | null;
  evidenceCategory: 'Verified' | 'Partial' | 'Conflict' | 'Unknown' | 'GenericNameOnly' | string;
  conflictDetails?: string | null;
  isStaleSourceWarning: boolean;
  overwritesApprovedManual: boolean;
  evidences: KnowledgeEvidenceItem[];
  reviewStatus: 'Draft' | 'Approved' | 'Rejected' | string;
  conversationId?: string | null;
  version: number;
  createdAt: string;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  semanticRole?: string | null;
  businessPriority?: 'High' | 'Medium' | 'Low' | string | null;
  businessUsageNotes?: string | null;
  currencySemantics?: string | null;
  temporalSemantics?: string | null;
  statusDependency?: string | null;
  hasSemanticAmbiguity?: boolean;
  ambiguityWarning?: string | null;
  evidenceGroupKey?: string | null;
}

export interface IncrementalKnowledgeScanResult {
  dataSourceId: string;
  schemaSnapshotVersion: number;
  tablesScanned: number;
  columnsScanned: number;
  filesScanned: number;
  filesChanged: number;
  filesSkippedUnchanged: number;
  verifiedCandidatesCount: number;
  partialCandidatesCount: number;
  conflictCandidatesCount: number;
  unknownCandidatesCount: number;
  autoApprovedCount: number;
  staleSourceWarningsCount: number;
  storageBytesInVaiDb: number;
  warnings: string[];
}

export interface KnowledgeDiscoveryCoverage {
  dataSourceId: string;
  activeSchemaVersion: number;
  registeredSourcesCount: number;
  totalTables: number;
  tablesWithApprovedDictionary: number;
  totalColumns: number;
  columnsWithApprovedDictionary: number;
  unmappedColumnsCount: number;
  approvedValueMappingsCount: number;
  draftCandidatesCount: number;
  verifiedCandidatesCount: number;
  partialCandidatesCount: number;
  conflictCandidatesCount: number;
  unknownCandidatesCount: number;
  staleSourceWarningsCount: number;
  storageBytesInVaiDb: number;
  genericNameOnlyCandidatesCount?: number;
  ambiguousLabelsCount?: number;
  missingValueMappingsCount?: number;
  highPriorityColumnsCount?: number;
  verifiedSemanticColumnsCount?: number;
}

export interface KnowledgeDiscoveryJob {
  jobId: string;
  dataSourceId: string;
  dataSourceCode: string;
  discoveryScope: string;
  status: string;
  totalObjects: number;
  processedObjects: number;
  totalColumns: number;
  processedColumns: number;
  candidateCount: number;
  verifiedCount: number;
  partialCount: number;
  conflictCount: number;
  unknownCount: number;
  genericNameOnlyCount: number;
  ambiguousCount: number;
  errorCount: number;
  filesScanned: number;
  filesChanged: number;
  filesSkippedUnchanged: number;
  storageBytesInVaiDb: number;
  startedAt: string;
  completedAt?: string | null;
  warnings: string[];
  failedObjectKeys: string[];
}

export interface PagedKnowledgeCandidates {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  items: KnowledgeDiscoveryCandidate[];
}

export interface SafeBulkApproveScopeResult {
  approvedCount: number;
  excludedConflictCount: number;
  excludedGenericNameOnlyCount: number;
  excludedPartialOrUnknownCount: number;
  excludedStaleCount: number;
  excludedManualOverwriteCount: number;
  scopeSummaryVi: string;
}

export interface BulkUpdateObjectAccessRequest {
  objectIds: string[];
  selectAllMatchingFilter?: boolean;
  filterSearch?: string;
  filterApprovalStatus?: string;
  targetApprovalStatus: 'Approved' | 'Draft';
  targetDataClassification?: 'PUBLIC' | 'INTERNAL' | 'RESTRICTED';
  previewOnly: boolean;
}

export interface BulkUpdateObjectAccessResult {
  dataSourceId: string;
  previewOnly: boolean;
  targetApprovalStatus: string;
  requestedCount: number;
  eligibleCount: number;
  appliedCount: number;
  excludedSystemOrSensitiveCount: number;
  excludedObjectNames: string[];
  warnings: string[];
}

export interface DataAccessVsSemanticCoverage {
  dataSourceId: string;
  dataSourceCode: string;
  activeSchemaVersion: number;
  totalDiscoveredObjects: number;
  systemOrSensitiveExcludedObjects: number;
  accessApprovedObjects: number;
  accessDraftOrPendingObjects: number;
  totalAuthorizedColumns: number;
  columnsWithApprovedDictionary: number;
  columnsWithVerifiedSemantics: number;
  columnsGenericNameOnly: number;
  columnsMissingValueMappings: number;
  columnsWithConflicts: number;
  columnsUnknown: number;
}
