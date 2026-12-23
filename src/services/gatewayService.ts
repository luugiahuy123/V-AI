import { httpClient } from '@/lib/axios';
import { type BackendPagedResponse, mapBackendPagedResult, toBackendQueryParams } from './apiMappers';
import type { ListQueryParams, PaginatedResult } from '@/types';

export interface ApplicationConnectionDto {
  id: string;
  applicationId: string;
  connectionCode: string;
  connectionName: string;
  environment: string;
  baseUrl: string;
  authenticationProfileId?: string | null;
  allowedHost: string;
  allowedPort: number;
  allowedScheme: string;
  allowedPathPrefixes: string[];
  allowLoopbackForMock: boolean;
  allowInsecureHttpException: boolean;
  timeoutSeconds: number;
  maximumResponseBytes: number;
  maximumConcurrentRequests: number;
  rateLimitPerMinute: number;
  isEnabled: boolean;
  healthStatus: string;
  lastHealthCheckAt?: string | null;
}

export interface AuthProfileDto {
  id: string;
  applicationId: string;
  profileCode: string;
  profileName: string;
  authType: string;
  secretReferenceKey?: string | null;
  isSecretConfigured: boolean;
  headerName?: string | null;
  headerPrefix?: string | null;
  expiresAt?: string | null;
  isActive: boolean;
}

export interface IdentityMappingDto {
  id: string;
  applicationId: string;
  vaiUserId: string;
  employeeCode: string;
  externalUserId?: string | null;
  departmentScope?: string | null;
  organizationScope?: string | null;
  companyId?: string | null;
  businessPermissions: string[];
  allowedScopeMode: string;
  isActive: boolean;
}

export interface GatewayApiToolDto {
  id: string;
  applicationId: string;
  applicationCode: string;
  applicationName: string;
  connectionId?: string | null;
  toolCode: string;
  functionName: string;
  toolName: string;
  description: string;
  httpMethod: string;
  endpointPath: string;
  inputSchemaJson: string;
  outputSchemaJson: string;
  parameterMappingsJson: string;
  responseProjectionJson: string;
  permissionCode: string;
  requiredBusinessPermission?: string | null;
  dataScopeMode: string;
  dataClassification: string;
  isReadOnly: boolean;
  isEnabled: boolean;
  isPublished: boolean;
  requiresCloudApproval: boolean;
  responseMode: string;
  responseTemplate?: string | null;
  maximumResponseRows: number;
  maximumResponseBytes: number;
  maximumResponseTokens: number;
  timeoutMs: number;
  rateLimitPerMinute: number;
  cacheTtlSeconds: number;
  version: number;
  businessEntity?: string | null;
  updatedAt: string;
}

export interface ToolValidationReportDto {
  isValid: boolean;
  normalizedFunctionName: string;
  errors: string[];
  warnings: string[];
}

export interface ToolExecutionLogDto {
  executionId: string;
  toolId: string;
  toolCode: string;
  toolVersion: number;
  applicationId?: string | null;
  agentId?: string | null;
  actorUserId?: string | null;
  executionStatus: string;
  httpStatusCode?: number | null;
  durationMs: number;
  resultRowCount: number;
  responseBytes: number;
  projectedResponseTokens: number;
  cacheHit: boolean;
  authorizationResult: string;
  responseMode: string;
  errorCode?: string | null;
  errorSummary?: string | null;
  redactedParametersJson?: string | null;
  executedAt: string;
}

export interface ToolExecutionResultDto {
  isSuccess: boolean;
  executionId: string;
  status: string;
  errorCode?: string | null;
  userFriendlyMessage?: string | null;
  httpStatusCode?: number | null;
  durationMs: number;
  cacheHit: boolean;
  projectedResponse?: {
    isValid: boolean;
    projectedJson: string;
    rowCount: number;
    rawBytes: number;
    estimatedTokens: number;
  } | null;
  directRenderedText?: string | null;
  citation?: {
    applicationName: string;
    toolName: string;
    toolVersion: number;
    executionId: string;
    retrievedAt: string;
    dataPeriod: string;
    dataScopeLabel: string;
    dataFreshness: string;
    isMockData: boolean;
  } | null;
}

export interface AgentToolMappingDto {
  agentId: string;
  enableTools: boolean;
  tools: Array<{
    toolId: string;
    toolCode: string;
    functionName: string;
    toolName: string;
    applicationCode: string;
    applicationName: string;
    permissionCode: string;
    responseMode: string;
    toolEnabled: boolean;
    toolPublished: boolean;
    applicationEnabled: boolean;
    priority: number;
    maxCallsPerTurn: number;
  }>;
}

export interface OpenApiImportResultDto {
  parsedOperations: Array<{
    operationId: string;
    httpMethod: string;
    path: string;
    summary: string;
    description: string;
    suggestedToolCode: string;
    suggestedFunctionName: string;
    inputSchemaJson: string;
    isReadOnlyCandidate: boolean;
    securityWarnings: string[];
  }>;
  createdDraftToolsCount: number;
  createdToolIds: string[];
}

export const gatewayService = {
  async setApplicationEnabled(applicationId: string, enabled: boolean): Promise<void> {
    await httpClient.post(`/applications/${applicationId}/${enabled ? 'enable' : 'disable'}`);
  },

  async getConnections(applicationId: string): Promise<ApplicationConnectionDto[]> {
    const { data } = await httpClient.get<ApplicationConnectionDto[]>(`/applications/${applicationId}/connections`);
    return data;
  },

  async saveConnection(applicationId: string, payload: Partial<ApplicationConnectionDto> & { id?: string }): Promise<ApplicationConnectionDto> {
    if (payload.id) {
      const { data } = await httpClient.put<ApplicationConnectionDto>(`/applications/${applicationId}/connections/${payload.id}`, payload);
      return data;
    }
    const { data } = await httpClient.post<ApplicationConnectionDto>(`/applications/${applicationId}/connections`, payload);
    return data;
  },

  async testConnection(applicationId: string, connectionId?: string): Promise<{ isSuccess: boolean; statusCode: number; latencyMs: number; message: string }> {
    const { data } = await httpClient.post(`/applications/${applicationId}/test-connection`, null, {
      params: connectionId ? { connectionId } : undefined,
    });
    return data;
  },

  async getAuthProfiles(applicationId: string): Promise<AuthProfileDto[]> {
    const { data } = await httpClient.get<AuthProfileDto[]>(`/applications/${applicationId}/auth-profiles`);
    return data;
  },

  async saveAuthProfile(applicationId: string, payload: Partial<AuthProfileDto>): Promise<AuthProfileDto> {
    const { data } = await httpClient.post<AuthProfileDto>(`/applications/${applicationId}/auth-profiles`, payload);
    return data;
  },

  async getIdentityMappings(applicationId: string): Promise<IdentityMappingDto[]> {
    const { data } = await httpClient.get<IdentityMappingDto[]>(`/applications/${applicationId}/identity-mappings`);
    return data;
  },

  async saveIdentityMapping(applicationId: string, payload: Partial<IdentityMappingDto>): Promise<IdentityMappingDto> {
    const { data } = await httpClient.post<IdentityMappingDto>(`/applications/${applicationId}/identity-mappings`, payload);
    return data;
  },

  async seedMockGateway(): Promise<{ applicationId: string; connectionId: string; testAgentId: string; testAgentCode: string; toolCount: number }> {
    const { data } = await httpClient.post('/applications/seed-mock-gateway');
    return data;
  },

  async getApiTools(params: ListQueryParams & { applicationCode?: string } = {}): Promise<PaginatedResult<GatewayApiToolDto>> {
    const { data } = await httpClient.get<BackendPagedResponse<GatewayApiToolDto>>('/api-tools', {
      params: toBackendQueryParams(params),
    });
    return mapBackendPagedResult(data);
  },

  async saveApiTool(payload: Partial<GatewayApiToolDto> & { id?: string }): Promise<GatewayApiToolDto> {
    if (payload.id) {
      const { data } = await httpClient.put<GatewayApiToolDto>(`/api-tools/${payload.id}`, payload);
      return data;
    }
    const { data } = await httpClient.post<GatewayApiToolDto>('/api-tools', payload);
    return data;
  },

  async validateTool(id: string): Promise<ToolValidationReportDto> {
    const { data } = await httpClient.post<ToolValidationReportDto>(`/api-tools/${id}/validate`);
    return data;
  },

  async publishTool(id: string, published: boolean, changeSummary?: string): Promise<GatewayApiToolDto> {
    const { data } = await httpClient.post<GatewayApiToolDto>(`/api-tools/${id}/${published ? 'publish' : 'unpublish'}`, null, {
      params: changeSummary ? { changeSummary } : undefined,
    });
    return data;
  },

  async setToolEnabled(id: string, enabled: boolean): Promise<GatewayApiToolDto> {
    const { data } = await httpClient.post<GatewayApiToolDto>(`/api-tools/${id}/${enabled ? 'enable' : 'disable'}`);
    return data;
  },

  async testExecuteTool(id: string, payload: { argumentsJson?: string; naturalQuestion?: string; agentId?: string; bypassCache?: boolean }): Promise<ToolExecutionResultDto> {
    const { data } = await httpClient.post<ToolExecutionResultDto>(`/api-tools/${id}/test`, payload);
    return data;
  },

  async importOpenApi(payload: { applicationId: string; connectionId?: string; openApiJson: string; createDraftTools: boolean; selectedOperationIds?: string[] }): Promise<OpenApiImportResultDto> {
    const { data } = await httpClient.post<OpenApiImportResultDto>('/api-tools/import-openapi', payload);
    return data;
  },

  async getToolExecutions(id: string, limit = 50): Promise<ToolExecutionLogDto[]> {
    const { data } = await httpClient.get<ToolExecutionLogDto[]>(`/api-tools/${id}/executions`, { params: { limit } });
    return data;
  },

  async getAgentTools(agentId: string): Promise<AgentToolMappingDto> {
    const { data } = await httpClient.get<AgentToolMappingDto>(`/agents/${agentId}/tools`);
    return data;
  },

  async updateAgentTools(agentId: string, payload: { enableTools: boolean; tools: Array<{ toolId: string; priority: number; maxCallsPerTurn: number }> }): Promise<AgentToolMappingDto> {
    const { data } = await httpClient.put<AgentToolMappingDto>(`/agents/${agentId}/tools`, payload);
    return data;
  },
};
