export type PermissionCode =
  | 'CHAT:USE'
  | 'AGENT:VIEW'
  | 'AGENT:CREATE'
  | 'AGENT:UPDATE'
  | 'AGENT:DELETE'
  | 'KNOWLEDGE:VIEW'
  | 'KNOWLEDGE:MANAGE'
  | 'KNOWLEDGE:UPLOAD'
  | 'KNOWLEDGE:INDEX'
  | 'KNOWLEDGE:APPROVE_CLOUD'
  | 'KNOWLEDGE:DOWNLOAD'
  | 'KNOWLEDGE:DELETE'
  | 'PROVIDER:MANAGE'
  | 'MODEL:MANAGE'
  | 'PROMPT:MANAGE'
  | 'APPLICATION:MANAGE'
  | 'TOOL:MANAGE'
  | 'USAGE:VIEW'
  | 'BUDGET:MANAGE'
  | 'USER:MANAGE'
  | 'ROLE:MANAGE'
  | 'AUDIT:VIEW'
  | 'SETTINGS:MANAGE'
  | 'ADMIN:ACCESS';

export interface PermissionDefinition {
  code: PermissionCode;
  module: string;
  name: string;
  description: string;
}

export type RoleCode =
  | 'SYSTEM_ADMIN'
  | 'AI_ADMIN'
  | 'KNOWLEDGE_MANAGER'
  | 'DEPARTMENT_MANAGER'
  | 'EMPLOYEE'
  | 'EXECUTIVE';

export interface RoleItem {
  id: string;
  code: RoleCode | string;
  name: string;
  description: string;
  permissions: PermissionCode[];
  allowedAgentIds: string[];
  allowedKnowledgeBaseIds: string[];
  canAccessAdminPortal: boolean;
  userCount: number;
  isSystem: boolean;
  updatedAt: string;
}

export type UserStatus = 'active' | 'inactive' | 'locked';

export interface UserCompanyItem {
  id?: string | number;
  companyId?: string | number;
  code?: string;
  companyCode?: string;
  name?: string;
  isDefault?: boolean;
  isActive?: boolean;
}

export interface UserItem {
  id: string;
  username: string;
  fullName: string;
  email: string;
  department: string;
  position: string;
  avatar?: string;
  employeeCode?: string;
  employeeRef?: string | number | null;
  msnv?: string;
  isSystemAdmin?: boolean;
  activeCompanyId?: string | number | null;
  activeCompanyCode?: string | null;
  activeCompanyName?: string | null;
  applicationCode?: string | null;
  deviceType?: string | null;
  mfaMethod?: string | null;
  companies?: UserCompanyItem[];
  roleId: string;
  roleCode: string;
  roleName: string;
  permissions: PermissionCode[];
  allowedAgentIds: string[];
  allowedKnowledgeBaseIds: string[];
  canAccessAdminPortal: boolean;
  status: UserStatus;
  mfaEnabled: boolean;
  lastLoginAt: string;
  createdAt: string;
}

export type AgentStatus = 'active' | 'inactive' | 'draft';

export interface AIAgent {
  id: string;
  code: string;
  name: string;
  description: string;
  department: string;
  icon: string;
  avatar: string;
  systemPrompt: string;
  defaultModel: string;
  knowledgeBases: string[];
  allowedTools: string[];
  allowedRoles: string[];
  status: AgentStatus;
  suggestedPrompts: string[];
  createdAt: string;
  updatedAt: string;
}

export type ApiKeyStatus = 'configured' | 'missing' | 'expired';
export type ProviderConnectionStatus = 'connected' | 'degraded' | 'disconnected';

export interface AIProvider {
  id: string;
  providerName: string;
  providerCode: string;
  baseUrl: string;
  apiKeyStatus: ApiKeyStatus;
  connectionStatus: ProviderConnectionStatus;
  defaultModel: string;
  timeout: number;
  enabled: boolean;
  lastCheckedAt?: string | null;
  lastCheckMessage?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AIModel {
  id: string;
  modelName: string;
  modelCode: string;
  externalModelId?: string;
  selectorAlias?: string;
  provider: string;
  providerCode: string;
  contextWindow: number;
  maxOutputTokens: number;
  inputPrice: number;
  cachedInputPrice?: number;
  outputPrice: number;
  priceUnit?: string;
  currency: 'VND' | 'USD';
  temperature: number;
  supportsStreaming: boolean;
  supportsTools: boolean;
  supportsVision: boolean;
  supportsEmbedding: boolean;
  enabled: boolean;
  configurationStatus?: string;
  description?: string;
  updatedAt: string;
}

export interface ModelSelectorOption {
  code: string;
  label: string;
  badge: string;
  description: string;
  mappedModelCode: string;
  enabled: boolean;
}

export interface PromptTemplate {
  id: string;
  code: string;
  name: string;
  category: string;
  description: string;
  templateContent: string;
  variables: string[];
  version: string;
  status: 'active' | 'draft' | 'archived';
  updatedBy: string;
  updatedAt: string;
}

export type KnowledgeAccessScope = 'company' | 'department' | 'restricted';
export type KnowledgeStatus = 'active' | 'indexing' | 'inactive';

export interface KnowledgeBase {
  id: string;
  name: string;
  code: string;
  description: string;
  department: string;
  owner: string;
  accessScope: KnowledgeAccessScope;
  dataClassification?: 'PUBLIC' | 'INTERNAL' | 'CONFIDENTIAL' | 'RESTRICTED' | string;
  cloudProcessingAllowed?: boolean;
  documentCount: number;
  indexedDocumentCount?: number;
  chunkCount: number;
  totalIndexingCostVnd?: number;
  status: KnowledgeStatus;
  lastIndexedAt: string;
  createdAt: string;
  updatedAt: string;
}

export type DocumentIndexingStatus =
  | 'Pending'
  | 'Processing'
  | 'Indexed'
  | 'Failed'
  | 'Archived'
  | 'NeedsOcr'
  | 'AwaitingApproval';

export interface KnowledgeDocument {
  id: string;
  knowledgeBaseId: string;
  knowledgeBaseName: string;
  title: string;
  fileName: string;
  fileType: 'PDF' | 'DOCX' | 'XLSX' | 'TXT';
  fileSize: number;
  chunkCount: number;
  uploadedBy: string;
  status: DocumentIndexingStatus;
  dataClassification?: string;
  cloudApprovalStatus?: string;
  activeVersionNumber?: number;
  totalIndexingCostVnd?: number;
  lastErrorMessage?: string | null;
  knowledgeBaseCloudAllowed?: boolean;
  knowledgeBaseStatus?: string;
  actualEmbeddingTokens?: number;
  uploadedAt: string;
  indexedAt?: string;
}

export interface DocumentVersionItem {
  id: string;
  documentId: string;
  versionNumber: number;
  fileName: string;
  fileSize: number;
  contentHash?: string | null;
  changeDescription?: string | null;
  isActive: boolean;
  status: string;
  chunkCount: number;
  effectiveAt?: string | null;
  createdAt: string;
}

export interface IndexingEstimateResult {
  documentId: string;
  versionNumber: number;
  needsOcr: boolean;
  estimatedChunks: number;
  estimatedInputTokens: number;
  embeddingModelId: string;
  estimatedCostUsd: number;
  estimatedCostVnd: number;
  remainingBudgetVnd: number;
  budgetSufficient: boolean;
  cloudApproved: boolean;
  warningMessage?: string | null;
  documentCloudApproved?: boolean;
  documentCloudApprovalStatus?: string;
  documentDataClassification?: string;
  knowledgeBaseName?: string;
  knowledgeBaseCloudAllowed?: boolean;
  knowledgeBaseDataClassification?: string;
  knowledgeBaseActive?: boolean;
}

export interface IndexingJobItem {
  id: string;
  knowledgeBaseId: string;
  knowledgeBaseName: string;
  documentId?: string | null;
  documentTitle?: string | null;
  documentVersionId?: string | null;
  status: string;
  progressPercent: number;
  totalChunks: number;
  processedChunks: number;
  failedChunks: number;
  estimatedCostVnd: number;
  actualCostVnd: number;
  retryCount: number;
  errorCode?: string | null;
  errorMessage?: string | null;
  reconciliationStatus: string;
  startedAt: string;
  completedAt?: string | null;
}

export interface AuthorizedKnowledgeBaseItem {
  id: string;
  code: string;
  name: string;
  department: string;
  classification: string;
  cloudProcessingAllowed: boolean;
  documentCount?: number;
  chunkCount?: number;
  isDefaultForAgent?: boolean;
}

export interface KnowledgeDataSource {
  id: string;
  name: string;
  code: string;
  sourceType: 'InternalPortal' | 'SharePoint' | 'FileServer' | 'ManualUpload' | 'AppConnector';
  knowledgeBaseId: string;
  knowledgeBaseName: string;
  syncFrequency: string;
  documentCount: number;
  status: 'connected' | 'syncing' | 'paused' | 'error';
  lastSyncedAt: string;
}

export type AppAuthType = 'OAuth2' | 'ServiceToken' | 'HMAC' | 'InternalGateway';
export type CredentialStatus = 'configured' | 'expiring_soon' | 'missing';
export type AppConnectionStatus = 'connected' | 'degraded' | 'disconnected';

export interface ConnectedApplication {
  id: string;
  applicationName: string;
  applicationCode: string;
  description: string;
  department: string;
  baseUrl: string;
  authenticationType: AppAuthType;
  credentialStatus: CredentialStatus;
  connectionStatus: AppConnectionStatus;
  allowedAgents: string[];
  allowedTools: string[];
  enabled: boolean;
  lastConnectedAt: string;
  updatedAt: string;
}

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

export interface ApiTool {
  id: string;
  toolName: string;
  toolCode: string;
  description: string;
  application: string;
  applicationName: string;
  httpMethod: HttpMethod;
  endpoint: string;
  inputSchema: string;
  outputSchema: string;
  mockSampleResponse: string;
  permissionCode: PermissionCode;
  timeout: number;
  readOnly: boolean;
  requiresConfirmation: boolean;
  enabled: boolean;
  updatedAt: string;
}

export interface IntegrationLogItem {
  id: string;
  timestamp: string;
  applicationCode: string;
  applicationName: string;
  toolCode: string;
  httpMethod: HttpMethod;
  statusCode: number;
  durationMs: number;
  status: 'success' | 'warning' | 'error';
  actor: string;
  message: string;
}

export type BudgetScope = 'system' | 'department' | 'role' | 'user' | 'agent' | 'application';
export type BudgetOverrunAction = 'notify_only' | 'fallback_lite_model' | 'require_approval' | 'block_requests';
export type BudgetPolicyMode = 'FixedBudget' | 'NoAdditionalLimit';
export type BudgetPeriodType = 'Monthly' | 'Daily';

export interface BudgetPolicy {
  id: string;
  name: string;
  scope: BudgetScope;
  targetIdentifier?: string;
  targetName: string;
  monthlyLimitVnd: number;
  usedAmountVnd: number;
  warningThresholdPercent: number;
  hardLimitPercent: number;
  overrunAction: BudgetOverrunAction;
  status: 'healthy' | 'warning' | 'exceeded';
  enabled: boolean;
  updatedAt: string;
  policyCode?: string | null;
  periodType?: BudgetPeriodType;
  policyMode?: BudgetPolicyMode;
  softLimitVnd?: number | null;
  dailyRequestQuota?: number | null;
  dailyTokenQuota?: number | null;
  maxCostPerTurnVnd?: number | null;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  allowUserCostVisibility?: boolean;
}

export interface DailyMetricPoint {
  date: string;
  requests: number;
  costVnd: number;
  inputTokens: number;
  outputTokens: number;
}

export interface BreakdownMetricItem {
  name: string;
  code?: string;
  requests: number;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  costVnd: number;
  percentage: number;
}

export interface SystemAlertItem {
  id: string;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  source: string;
  createdAt: string;
  resolved: boolean;
}

export interface AIRequestLogItem {
  id: string;
  timestamp: string;
  userFullName: string;
  department: string;
  agentName: string;
  providerName: string;
  modelName: string;
  applicationName: string;
  inputTokens: number;
  cachedInputTokens?: number;
  outputTokens: number;
  reasoningTokens?: number;
  latencyMs: number;
  estimatedCostVnd: number;
  status: 'success' | 'blocked' | 'error';
  errorCode?: string | null;
  externalModelId?: string | null;
}

export interface AuditLogItem {
  id: string;
  timestamp: string;
  actorName: string;
  actorUsername: string;
  actorRole: string;
  module: string;
  action: string;
  targetName: string;
  ipAddress: string;
  status: 'success' | 'denied' | 'warning';
  details: string;
}

export interface DashboardOverviewData {
  isSimulatedData: boolean;
  kpis: {
    totalUsers: number;
    activeUsers: number;
    totalConversations: number;
    totalAiRequests: number;
    totalInputTokens: number;
    totalOutputTokens: number;
    monthlyCostVnd: number;
    remainingBudgetVnd: number;
    activeReservedVnd?: number;
    pendingReconciliationVnd?: number;
    chatCostVnd?: number;
    documentIndexingCostVnd?: number;
    queryEmbeddingCostVnd?: number;
    totalAgents: number;
    connectedAppsCount: number;
  };
  dailyMetrics: DailyMetricPoint[];
  tokenByProvider: BreakdownMetricItem[];
  costByApplication: BreakdownMetricItem[];
  topAgents: BreakdownMetricItem[];
  topDepartments: BreakdownMetricItem[];
  recentActivities: AIRequestLogItem[];
  systemAlerts: SystemAlertItem[];
  providerStatuses: AIProvider[];
  applicationStatuses: ConnectedApplication[];
}

export interface UsageAnalyticsData {
  isSimulatedData: boolean;
  summary: {
    totalRequests: number;
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    estimatedCostVnd: number;
    chatCostVnd?: number;
    documentIndexingCostVnd?: number;
    queryEmbeddingCostVnd?: number;
  };
  dailyCost: DailyMetricPoint[];
  byUser: BreakdownMetricItem[];
  byAgent: BreakdownMetricItem[];
  byProvider: BreakdownMetricItem[];
  byApplication: BreakdownMetricItem[];
}

export interface SystemSettingsConfig {
  organizationName: string;
  platformName: string;
  shortName: string;
  defaultLanguage: string;
  timezone: string;
  defaultModelSelector: string;
  defaultAgentCode: string;
  sessionTimeoutMinutes: number;
  requireOtpOnLogin: boolean;
  enableRagCitations: boolean;
  enableFileAttachments: boolean;
  maxAttachmentSizeMb: number;
  retentionDays: number;
  allowFeedbackCollection: boolean;
  maintenanceMode: boolean;
  updatedAt: string;
}
