import { ApiRequestError, vaiHttpClient } from '@/lib/axios';

export type AiAdapterType =
  | 'OpenAiResponses'
  | 'OpenAiCompatible'
  | 'GoogleGemini'
  | 'AnthropicMessages'
  | 'Ollama'
  | 'Custom'
  | (string & {});

export type AiDeploymentType = 'Cloud' | 'Local' | (string & {});

export type AiCredentialType =
  | 'SecretReference'
  | 'ProtectedApiKey'
  | 'NoAuth'
  | (string & {});

export type AiModelType = 'Chat' | 'Embedding' | (string & {});

export interface SelectOptionItem {
  value: string;
  label: string;
}

export const ADAPTER_TYPE_OPTIONS: SelectOptionItem[] = [
  { value: 'OpenAiResponses', label: 'OpenAI Responses' },
  { value: 'OpenAiCompatible', label: 'OpenAI Compatible' },
  { value: 'GoogleGemini', label: 'Google Gemini' },
  { value: 'AnthropicMessages', label: 'Anthropic Messages' },
  { value: 'Ollama', label: 'Ollama' },
  { value: 'Custom', label: 'Tùy chỉnh (Custom)' },
];

export const DEPLOYMENT_TYPE_OPTIONS: SelectOptionItem[] = [
  { value: 'Cloud', label: 'Cloud (Đám mây)' },
  { value: 'Local', label: 'Nội bộ (On-Premise)' },
];

export const CREDENTIAL_TYPE_OPTIONS: SelectOptionItem[] = [
  { value: 'SecretReference', label: 'Khóa cấu hình trên máy chủ' },
  { value: 'ProtectedApiKey', label: 'Khóa lưu mã hóa' },
  { value: 'NoAuth', label: 'Không yêu cầu khóa' },
];

export const MODEL_TYPE_OPTIONS: SelectOptionItem[] = [
  { value: 'Chat', label: 'Mô hình hội thoại (Chat)' },
  { value: 'Embedding', label: 'Mô hình nhúng (Embedding)' },
];

export interface AiAdapterStatusDto {
  adapterType: AiAdapterType | null;
  isImplemented: boolean;
  allowsNoAuth: boolean;
  note: string | null;
}

export interface AiReadinessDto {
  hasEnabledProvider: boolean;
  hasImplementedAdapter: boolean;
  hasEnabledChatModel: boolean;
  hasValidCredential: boolean;
  isDefaultChatSettingsValid: boolean;
  isLiveConnectionVerified: boolean;
  isReadyForChat: boolean;
  missingComponents: string[] | null;
  adapterStatuses: AiAdapterStatusDto[] | null;
}

export interface AiProviderDto {
  publicId: string;
  code: string | null;
  name: string | null;
  adapterType: AiAdapterType | null;
  deploymentType: AiDeploymentType | null;
  baseUrl: string | null;
  description: string | null;
  isEnabled: boolean;
  isAdapterImplemented: boolean;
  allowsNoAuth: boolean;
  modelCount: number;
  credentialCount: number;
  createdAt: string;
  updatedAt: string;
  createdByEmployeeCode: string | null;
  updatedByEmployeeCode: string | null;
  updatedByEmployeeName?: string | null;
}

export interface AiProviderListResponseDto {
  items: AiProviderDto[] | null;
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasNextPage: boolean;
}

export interface CreateAiProviderRequestDto {
  code: string;
  name: string;
  adapterType: AiAdapterType;
  deploymentType: AiDeploymentType;
  baseUrl: string;
  description?: string | null;
}

export interface UpdateAiProviderRequestDto {
  name: string;
  adapterType: AiAdapterType;
  deploymentType: AiDeploymentType;
  baseUrl: string;
  description?: string | null;
}

export interface GetAiProvidersParams {
  page?: number;
  pageSize?: number;
  search?: string;
  isEnabled?: boolean;
}

export interface AiCredentialDto {
  publicId: string;
  providerPublicId: string;
  providerCode: string | null;
  providerName: string | null;
  name: string | null;
  credentialType: AiCredentialType | null;
  keyAlias: string | null;
  maskedHint: string | null;
  hasSecret: boolean;
  hasConfiguredValue: boolean;
  isEnabled: boolean;
  isExpired: boolean;
  isUsable: boolean;
  isLiveConnectionVerified: boolean;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
  createdByEmployeeCode: string | null;
  updatedByEmployeeCode: string | null;
  updatedByEmployeeName?: string | null;
}

export interface AiCredentialListResponseDto {
  items: AiCredentialDto[] | null;
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasNextPage: boolean;
}

export interface CreateAiCredentialRequestDto {
  providerPublicId: string;
  name: string;
  credentialType: AiCredentialType;
  keyAlias?: string | null;
  secretReference?: string | null;
  isEnabled: boolean;
  expiresAt?: string | null;
}

export interface UpdateAiCredentialRequestDto {
  name: string;
  credentialType: AiCredentialType;
  keyAlias?: string | null;
  secretReference?: string | null;
  expiresAt?: string | null;
}

export interface UpdateAiCredentialSecretRequestDto {
  apiKey: string;
  convertFromSecretReference?: boolean;
}

export interface GetAiCredentialsParams {
  page?: number;
  pageSize?: number;
  providerPublicId?: string;
  isEnabled?: boolean;
}

export interface AiModelDto {
  publicId: string;
  providerPublicId: string;
  providerCode: string | null;
  providerName: string | null;
  providerIsEnabled: boolean;
  code: string | null;
  displayName: string | null;
  externalModelId: string | null;
  modelType: AiModelType | null;
  description: string | null;
  contextWindow: number | null;
  maxOutputTokens: number | null;
  supportsStreaming: boolean;
  supportsVision: boolean;
  supportsTools: boolean;
  isEnabled: boolean;
  createdAt: string;
  updatedAt: string;
  createdByEmployeeCode: string | null;
  updatedByEmployeeCode: string | null;
  updatedByEmployeeName?: string | null;
}

export interface AiModelListResponseDto {
  items: AiModelDto[] | null;
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasNextPage: boolean;
}

export interface CreateAiModelRequestDto {
  providerPublicId: string;
  code?: string | null;
  displayName: string;
  externalModelId: string;
  modelType: AiModelType;
  description?: string | null;
  contextWindow?: number | null;
  maxOutputTokens?: number | null;
  supportsStreaming: boolean;
  supportsVision: boolean;
  supportsTools: boolean;
  isEnabled: boolean;
}

export interface UpdateAiModelRequestDto {
  displayName: string;
  externalModelId: string;
  modelType: AiModelType;
  description?: string | null;
  contextWindow?: number | null;
  maxOutputTokens?: number | null;
  supportsStreaming: boolean;
  supportsVision: boolean;
  supportsTools: boolean;
}

export interface GetAiModelsParams {
  page?: number;
  pageSize?: number;
  search?: string;
  providerPublicId?: string;
  modelType?: string;
  isEnabled?: boolean;
}

export interface AiChatSettingsDto {
  defaultModelPublicId: string | null;
  defaultModelDisplayName: string | null;
  defaultCredentialPublicId: string | null;
  defaultCredentialName: string | null;
  fallbackModelPublicId: string | null;
  fallbackModelDisplayName: string | null;
  fallbackCredentialPublicId: string | null;
  fallbackCredentialName: string | null;
  contextMessageLimit: number;
  maxOutputTokens: number;
  timeoutSeconds: number;
  enableStreaming: boolean;
  allowUserModelSelection: boolean;
  updatedAt: string;
  updatedByEmployeeCode: string | null;
  updatedByEmployeeName?: string | null;
}

export interface UpdateAiChatSettingsRequestDto {
  defaultModelPublicId: string | null;
  defaultCredentialPublicId: string | null;
  fallbackModelPublicId: string | null;
  fallbackCredentialPublicId: string | null;
  contextMessageLimit: number;
  maxOutputTokens: number;
  timeoutSeconds: number;
  enableStreaming: boolean;
  allowUserModelSelection: boolean;
}

export interface AiSystemPromptDto {
  systemPrompt: string | null;
  updatedAt: string | null;
  updatedByEmployeeCode: string | null;
  updatedByEmployeeName?: string | null;
}

export interface UpdateAiSystemPromptRequestDto {
  systemPrompt: string | null;
}

export interface AiMemorySettingsDto {
  memoryEnabled: boolean;
  summaryTriggerMessageCount: number;
  summaryBatchSize: number;
  recentMessageCount: number;
  summaryMaxOutputTokens: number;
  updatedAt: string;
  updatedByEmployeeCode: string | null;
  updatedByEmployeeName?: string | null;
}

export interface UpdateAiMemorySettingsRequestDto {
  memoryEnabled: boolean;
  summaryTriggerMessageCount: number;
  summaryBatchSize: number;
  recentMessageCount: number;
  summaryMaxOutputTokens: number;
}

export interface AiConversationLimitSettingsDto {
  conversationLimitEnabled: boolean;
  maxConversationTurns: number;
  conversationWarningRemainingTurns: number;
  updatedAt: string | null;
  updatedByEmployeeCode: string | null;
  updatedByEmployeeName?: string | null;
}

export interface UpdateAiConversationLimitSettingsRequestDto {
  conversationLimitEnabled: boolean;
  maxConversationTurns: number;
  conversationWarningRemainingTurns: number;
}

export interface UpdateAiStatusRequestDto {
  isEnabled: boolean;
}

export interface TestAiConnectionRequestDto {
  providerPublicId: string;
  credentialPublicId: string;
}

export interface TestAiConnectionResponseDto {
  success: boolean;
  connectionStatus: string | null;
  authenticationStatus: string | null;
  supportsModelDiscovery: boolean;
  latencyMs: number;
  errorCode: string | null;
  message: string | null;
  checkedAt: string;
}

export interface DiscoverAiModelsRequestDto {
  providerPublicId: string;
  credentialPublicId: string;
}

export interface DiscoveredAiModelDto {
  externalModelId: string | null;
  displayName: string | null;
  isImported: boolean;
  importedModelPublicId: string | null;
  isVerified: boolean;
}

export interface DiscoverAiModelsResponseDto {
  supportsModelDiscovery: boolean;
  models: DiscoveredAiModelDto[] | null;
  errorCode: string | null;
  message: string | null;
  checkedAt: string;
}

export interface TestAiModelRequestDto {
  providerPublicId: string;
  credentialPublicId: string;
  externalModelId: string;
}

export interface TestAiModelResponseDto {
  success: boolean;
  externalModelId: string | null;
  latencyMs: number;
  inputTokens: number | null;
  outputTokens: number | null;
  responsePreview: string | null;
  errorCode: string | null;
  message: string | null;
  checkedAt: string;
}

export interface ChatReadinessDto {
  isReady: boolean;
  status: string | null;
  message: string | null;
}

export const SUPPORTED_PROTOCOL_OPTIONS: SelectOptionItem[] = [
  { value: 'AnthropicMessages', label: 'Tương thích Claude' },
  { value: 'OpenAiCompatible', label: 'Tương thích OpenAI' },
];

export const CONNECTION_DEPLOYMENT_OPTIONS: SelectOptionItem[] = [
  { value: 'Cloud', label: 'API bên thứ ba' },
  { value: 'Local', label: 'Máy chủ nội bộ' },
];

export function getProtocolFriendlyLabel(adapterType?: string | null): string {
  if (!adapterType) return '—';
  if (adapterType === 'AnthropicMessages') return 'Tương thích Claude';
  if (adapterType === 'OpenAiCompatible') return 'Tương thích OpenAI';
  return getAdapterLabel(adapterType);
}

export function generateProviderCode(name: string): string {
  const normalized = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'D')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

  const base = normalized.replace(/^[^A-Z0-9]+/, '');
  const trimmed = base.slice(0, 32).replace(/_+$/g, '');
  if (!trimmed) {
    return `AI_CONN_${Date.now().toString(36).toUpperCase()}`;
  }
  return trimmed;
}

export const INSECURE_SECRET_TRANSPORT_MESSAGE =
  'Cần kết nối bảo mật HTTPS để thiết lập khóa API.';

export const SERVER_SECRET_REFERENCE_NOTE =
  'Giá trị khóa API được thiết lập trực tiếp trên máy chủ V-AI.';

export function normalizeKeyAlias(value: string): string {
  return value.toUpperCase();
}

export function validateKeyAlias(value: string): string | null {
  const trimmed = value.trim().toUpperCase();
  if (!trimmed) {
    return 'Vui lòng nhập Tên tham chiếu (KeyAlias).';
  }
  if (trimmed.length > 50) {
    return 'Tên tham chiếu (KeyAlias) tối đa 50 ký tự.';
  }
  if (!/^[A-Z0-9]/.test(trimmed)) {
    return 'Ký tự đầu tiên của Tên tham chiếu phải là chữ cái (A-Z) hoặc chữ số (0-9).';
  }
  if (!/^[A-Z0-9][A-Z0-9_-]*$/.test(trimmed)) {
    return 'Tên tham chiếu chỉ cho phép chữ hoa (A-Z), số (0-9), dấu gạch ngang (-) và dấu gạch dưới (_).';
  }
  return null;
}

/**
 * Production bắt buộc HTTPS (hoặc localhost).
 * Trong Development (`import.meta.env.DEV`), cho phép quản trị viên nhập API Key trực tiếp qua HTTP LAN.
 */
export function isSecureTransportForSecret(): boolean {
  if (import.meta.env.DEV) return true;
  if (typeof window === 'undefined') return false;
  const { protocol, hostname } = window.location;
  if (protocol === 'https:') return true;
  const normalizedHost = hostname.toLowerCase();
  return (
    normalizedHost === 'localhost' ||
    normalizedHost === '127.0.0.1' ||
    normalizedHost === '::1' ||
    normalizedHost === '[::1]'
  );
}

const BACKEND_ERROR_CODE_MESSAGES: Record<string, string> = {
  SYSTEM_ADMIN_REQUIRED: 'Chỉ Quản trị viên hệ thống (System Admin) mới có quyền thực hiện thao tác này.',
  CSRF_HEADER_REQUIRED: 'Thiếu header bảo mật CSRF. Vui lòng tải lại trang và thử lại.',
  CSRF_ORIGIN_DENIED: 'Nguồn gửi yêu cầu không được phép thực hiện thao tác thay đổi dữ liệu.',
  INSECURE_TRANSPORT_FOR_SECRET: INSECURE_SECRET_TRANSPORT_MESSAGE,
  ADAPTER_NOT_IMPLEMENTED: 'Bộ kết nối (Adapter) của nhà cung cấp này chưa được hỗ trợ triển khai trên hệ thống.',
  PROVIDER_DISABLED: 'Nhà cung cấp AI đang bị tắt. Vui lòng bật nhà cung cấp trước khi sử dụng.',
  PROVIDER_MISMATCH: 'Mô hình AI và khóa kết nối không thuộc cùng một nhà cung cấp.',
  MAX_OUTPUT_TOKENS_EXCEEDED: 'Số token trả lời vượt quá giới hạn cho phép của mô hình đã chọn.',
  STREAMING_NOT_SUPPORTED: 'Mô hình AI đã chọn không hỗ trợ chế độ trả lời từng phần (Streaming).',
  SECRET_REFERENCE_PROVIDER_MISMATCH: 'Tên tham chiếu khóa không khớp với nhà cung cấp AI đã chọn.',
  FORBIDDEN_SECRET_NAMESPACE: 'Tên tham chiếu khóa thuộc vùng cấu hình bị hạn chế trên máy chủ.',
  MISSING_SECRET_VALUE: 'Chưa tìm thấy giá trị khóa API tương ứng trên máy chủ V-AI.',
  PROVIDER_AUTHENTICATION_FAILED:
    'Xác thực khóa API với nhà cung cấp thất bại. Vui lòng kiểm tra lại khóa kết nối trên máy chủ.',
  MODEL_DISCOVERY_NOT_SUPPORTED:
    'Nhà cung cấp này không hỗ trợ tự động lấy danh sách mô hình. Vui lòng nhập mã mô hình thủ công.',
  REQUIRES_MODEL_TEST: 'Nhà cung cấp cần kiểm tra trực tiếp bằng một mô hình AI.',
  PROVIDER_UNREACHABLE: 'Không thể kết nối tới địa chỉ API của nhà cung cấp.',
  PROVIDER_TIMEOUT: 'Quá thời gian chờ phản hồi từ nhà cung cấp AI.',
  CREDENTIAL_DISABLED: 'Khóa kết nối đang bị vô hiệu hóa.',
  CREDENTIAL_EXPIRED: 'Khóa kết nối đã hết hạn sử dụng.',
  MODEL_DISABLED: 'Mô hình AI đang bị vô hiệu hóa.',
  INVALID_BASE_URL: 'Địa chỉ API không hợp lệ.',
  INVALID_SYSTEM_PROMPT:
    'Nội dung chỉ dẫn hệ thống không hợp lệ hoặc vượt quá giới hạn 10.000 ký tự. Vui lòng kiểm tra lại.',
  INVALID_MEMORY_TRIGGER:
    'Ngưỡng kích hoạt tóm tắt không hợp lệ theo quy định hệ thống.',
  INVALID_MEMORY_BATCH_SIZE:
    'Số tin nhắn mỗi lần tóm tắt không hợp lệ theo quy định hệ thống.',
  INVALID_MEMORY_RECENT_COUNT:
    'Số tin nhắn gần nhất được giữ nguyên không hợp lệ theo quy định hệ thống.',
  INVALID_MEMORY_RELATION:
    'Ngưỡng kích hoạt tóm tắt phải lớn hơn hoặc bằng tổng số tin nhắn gần nhất và số tin nhắn mỗi lần tóm tắt.',
  INVALID_MEMORY_MAX_TOKENS:
    'Giới hạn Token bản tóm tắt không hợp lệ hoặc vượt quá giới hạn của mô hình mặc định.',
  INVALID_MAX_CONVERSATION_TURNS:
    'Số lượt trao đổi tối đa không hợp lệ. Vui lòng nhập số nguyên từ 1 đến 1.000.',
  INVALID_CONVERSATION_WARNING_TURNS:
    'Số lượt cảnh báo trước không hợp lệ. Giá trị phải từ 0 trở lên và nhỏ hơn số lượt trao đổi tối đa.',
};

export function getAiSettingsErrorCode(err: unknown): string | null {
  if (!(err instanceof ApiRequestError)) return null;
  if (err.code) {
    const normalized = err.code.trim().toUpperCase();
    if (normalized) return normalized;
  }
  if (err.message) {
    const upperMsg = err.message.toUpperCase();
    for (const code of Object.keys(BACKEND_ERROR_CODE_MESSAGES)) {
      if (upperMsg.includes(code)) {
        return code;
      }
    }
  }
  return null;
}

export function getConnectionErrorMessage(
  errorCode?: string | null,
  fallbackMessage?: string | null,
): string {
  if (errorCode) {
    const normalized = errorCode.trim().toUpperCase();
    if (BACKEND_ERROR_CODE_MESSAGES[normalized]) {
      return BACKEND_ERROR_CODE_MESSAGES[normalized];
    }
  }
  return fallbackMessage?.trim() || 'Không thể kiểm tra kết nối tới nhà cung cấp AI.';
}

export function getAiSettingsErrorMessage(
  err: unknown,
  fallback = 'Không thể xử lý yêu cầu cấu hình AI. Vui lòng thử lại.',
): string {
  if (err instanceof ApiRequestError) {
    if (err.code && BACKEND_ERROR_CODE_MESSAGES[err.code]) {
      return BACKEND_ERROR_CODE_MESSAGES[err.code];
    }

    if (err.message) {
      const upperMsg = err.message.toUpperCase();
      for (const [code, vnMessage] of Object.entries(BACKEND_ERROR_CODE_MESSAGES)) {
        if (upperMsg.includes(code)) {
          return vnMessage;
        }
      }
    }

    if (err.status === 400) {
      return err.message || 'Dữ liệu cấu hình không hợp lệ. Vui lòng kiểm tra lại.';
    }
    if (err.status === 401) {
      return 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.';
    }
    if (err.status === 403) {
      return err.message || 'Bạn không đủ quyền hoặc chưa đáp ứng điều kiện bảo mật để thực hiện thao tác này.';
    }
    if (err.status === 404) {
      return 'Không tìm thấy dữ liệu cấu hình được yêu cầu.';
    }
    if (err.status === 409) {
      return err.message || 'Dữ liệu bị xung đột hoặc mã định danh đã tồn tại.';
    }

    return err.message || fallback;
  }

  if (err instanceof Error && err.message) {
    return err.message;
  }

  return fallback;
}

export function getAdapterLabel(adapterType?: string | null): string {
  if (!adapterType) return '—';
  return ADAPTER_TYPE_OPTIONS.find((opt) => opt.value === adapterType)?.label ?? adapterType;
}

export function getDeploymentLabel(deploymentType?: string | null): string {
  if (!deploymentType) return '—';
  if (deploymentType === 'Cloud') return 'Cloud';
  if (deploymentType === 'Local') return 'Nội bộ';
  return deploymentType;
}

export function getCredentialTypeLabel(credentialType?: string | null): string {
  if (!credentialType) return '—';
  return CREDENTIAL_TYPE_OPTIONS.find((opt) => opt.value === credentialType)?.label ?? credentialType;
}

export function getModelTypeLabel(modelType?: string | null): string {
  if (!modelType) return '—';
  if (modelType === 'Chat') return 'Hội thoại (Chat)';
  if (modelType === 'Embedding') return 'Nhúng (Embedding)';
  return modelType;
}

export const aiSettingsService = {
  async getReadiness(): Promise<AiReadinessDto> {
    const res = await vaiHttpClient.get<AiReadinessDto>('/settings/ai/readiness');
    return res.data;
  },

  async getProviders(params: GetAiProvidersParams = {}): Promise<AiProviderListResponseDto> {
    const pageSize = Math.min(Math.max(params.pageSize ?? 20, 1), 50);
    const res = await vaiHttpClient.get<AiProviderListResponseDto>('/settings/ai/providers', {
      params: {
        Page: params.page ?? 1,
        PageSize: pageSize,
        Search: params.search?.trim() || undefined,
        IsEnabled: params.isEnabled,
      },
    });
    return res.data;
  },

  async getAllProviders(): Promise<AiProviderListResponseDto> {
    const items: AiProviderDto[] = [];
    let page = 1;
    let lastRes: AiProviderListResponseDto | null = null;
    while (page <= 20) {
      const res = await this.getProviders({ page, pageSize: 50 });
      lastRes = res;
      if (res.items?.length) items.push(...res.items);
      if (!res.hasNextPage) break;
      page += 1;
    }
    return {
      items,
      page: 1,
      pageSize: 50,
      totalCount: lastRes?.totalCount ?? items.length,
      totalPages: lastRes?.totalPages ?? 1,
      hasNextPage: false,
    };
  },

  async getProviderById(publicId: string): Promise<AiProviderDto> {
    const res = await vaiHttpClient.get<AiProviderDto>(`/settings/ai/providers/${publicId}`);
    return res.data;
  },

  async createProvider(payload: CreateAiProviderRequestDto): Promise<AiProviderDto> {
    const res = await vaiHttpClient.post<AiProviderDto>('/settings/ai/providers', payload);
    return res.data;
  },

  async updateProvider(
    publicId: string,
    payload: UpdateAiProviderRequestDto,
  ): Promise<AiProviderDto> {
    const res = await vaiHttpClient.put<AiProviderDto>(
      `/settings/ai/providers/${publicId}`,
      payload,
    );
    return res.data;
  },

  async updateProviderStatus(publicId: string, isEnabled: boolean): Promise<AiProviderDto> {
    const body: UpdateAiStatusRequestDto = { isEnabled };
    const res = await vaiHttpClient.patch<AiProviderDto>(
      `/settings/ai/providers/${publicId}/status`,
      body,
    );
    return res.data;
  },

  async getCredentials(params: GetAiCredentialsParams = {}): Promise<AiCredentialListResponseDto> {
    const pageSize = Math.min(Math.max(params.pageSize ?? 20, 1), 50);
    const res = await vaiHttpClient.get<AiCredentialListResponseDto>('/settings/ai/credentials', {
      params: {
        Page: params.page ?? 1,
        PageSize: pageSize,
        ProviderPublicId: params.providerPublicId || undefined,
        IsEnabled: params.isEnabled,
      },
    });
    return res.data;
  },

  async getAllCredentials(providerPublicId?: string): Promise<AiCredentialListResponseDto> {
    const items: AiCredentialDto[] = [];
    let page = 1;
    let lastRes: AiCredentialListResponseDto | null = null;
    while (page <= 20) {
      const res = await this.getCredentials({ page, pageSize: 50, providerPublicId });
      lastRes = res;
      if (res.items?.length) items.push(...res.items);
      if (!res.hasNextPage) break;
      page += 1;
    }
    return {
      items,
      page: 1,
      pageSize: 50,
      totalCount: lastRes?.totalCount ?? items.length,
      totalPages: lastRes?.totalPages ?? 1,
      hasNextPage: false,
    };
  },

  async getCredentialById(publicId: string): Promise<AiCredentialDto> {
    const res = await vaiHttpClient.get<AiCredentialDto>(`/settings/ai/credentials/${publicId}`);
    return res.data;
  },

  async createCredential(payload: CreateAiCredentialRequestDto): Promise<AiCredentialDto> {
    const res = await vaiHttpClient.post<AiCredentialDto>('/settings/ai/credentials', payload);
    return res.data;
  },

  async updateCredential(
    publicId: string,
    payload: UpdateAiCredentialRequestDto,
  ): Promise<AiCredentialDto> {
    const res = await vaiHttpClient.put<AiCredentialDto>(
      `/settings/ai/credentials/${publicId}`,
      payload,
    );
    return res.data;
  },

  async updateCredentialStatus(publicId: string, isEnabled: boolean): Promise<AiCredentialDto> {
    const body: UpdateAiStatusRequestDto = { isEnabled };
    const res = await vaiHttpClient.patch<AiCredentialDto>(
      `/settings/ai/credentials/${publicId}/status`,
      body,
    );
    return res.data;
  },

  async updateCredentialSecret(
    publicId: string,
    apiKey: string,
    convertFromSecretReference = false,
  ): Promise<AiCredentialDto> {
    const body: UpdateAiCredentialSecretRequestDto = {
      apiKey,
      convertFromSecretReference,
    };
    const res = await vaiHttpClient.put<AiCredentialDto>(
      `/settings/ai/credentials/${publicId}/secret`,
      body,
    );
    return res.data;
  },

  async getModels(params: GetAiModelsParams = {}): Promise<AiModelListResponseDto> {
    const pageSize = Math.min(Math.max(params.pageSize ?? 20, 1), 50);
    const res = await vaiHttpClient.get<AiModelListResponseDto>('/settings/ai/models', {
      params: {
        Page: params.page ?? 1,
        PageSize: pageSize,
        Search: params.search?.trim() || undefined,
        ProviderPublicId: params.providerPublicId || undefined,
        ModelType: params.modelType || undefined,
        IsEnabled: params.isEnabled,
      },
    });
    return res.data;
  },

  async getAllModels(): Promise<AiModelListResponseDto> {
    const items: AiModelDto[] = [];
    let page = 1;
    let lastRes: AiModelListResponseDto | null = null;
    while (page <= 20) {
      const res = await this.getModels({ page, pageSize: 50 });
      lastRes = res;
      if (res.items?.length) items.push(...res.items);
      if (!res.hasNextPage) break;
      page += 1;
    }
    return {
      items,
      page: 1,
      pageSize: 50,
      totalCount: lastRes?.totalCount ?? items.length,
      totalPages: lastRes?.totalPages ?? 1,
      hasNextPage: false,
    };
  },

  async getModelById(publicId: string): Promise<AiModelDto> {
    const res = await vaiHttpClient.get<AiModelDto>(`/settings/ai/models/${publicId}`);
    return res.data;
  },

  async createModel(payload: CreateAiModelRequestDto): Promise<AiModelDto> {
    const res = await vaiHttpClient.post<AiModelDto>('/settings/ai/models', payload);
    return res.data;
  },

  async updateModel(publicId: string, payload: UpdateAiModelRequestDto): Promise<AiModelDto> {
    const res = await vaiHttpClient.put<AiModelDto>(`/settings/ai/models/${publicId}`, payload);
    return res.data;
  },

  async updateModelStatus(publicId: string, isEnabled: boolean): Promise<AiModelDto> {
    const body: UpdateAiStatusRequestDto = { isEnabled };
    const res = await vaiHttpClient.patch<AiModelDto>(
      `/settings/ai/models/${publicId}/status`,
      body,
    );
    return res.data;
  },

  async getChatSettings(): Promise<AiChatSettingsDto> {
    const res = await vaiHttpClient.get<AiChatSettingsDto>('/settings/ai/chat');
    return res.data;
  },

  async updateChatSettings(payload: UpdateAiChatSettingsRequestDto): Promise<AiChatSettingsDto> {
    const res = await vaiHttpClient.put<AiChatSettingsDto>('/settings/ai/chat', payload);
    return res.data;
  },

  async getSystemPrompt(): Promise<AiSystemPromptDto> {
    const res = await vaiHttpClient.get<AiSystemPromptDto>('/settings/ai/system-prompt');
    return res.data;
  },

  async updateSystemPrompt(
    payload: UpdateAiSystemPromptRequestDto,
  ): Promise<AiSystemPromptDto> {
    const res = await vaiHttpClient.put<AiSystemPromptDto>(
      '/settings/ai/system-prompt',
      payload,
    );
    return res.data;
  },

  async getMemorySettings(): Promise<AiMemorySettingsDto> {
    const res = await vaiHttpClient.get<AiMemorySettingsDto>('/settings/ai/memory');
    return res.data;
  },

  async updateMemorySettings(
    payload: UpdateAiMemorySettingsRequestDto,
  ): Promise<AiMemorySettingsDto> {
    const res = await vaiHttpClient.put<AiMemorySettingsDto>(
      '/settings/ai/memory',
      payload,
    );
    return res.data;
  },

  async getConversationLimitSettings(): Promise<AiConversationLimitSettingsDto> {
    const res = await vaiHttpClient.get<AiConversationLimitSettingsDto>(
      '/settings/ai/conversation-limit',
    );
    return res.data;
  },

  async updateConversationLimitSettings(
    payload: UpdateAiConversationLimitSettingsRequestDto,
  ): Promise<AiConversationLimitSettingsDto> {
    const res = await vaiHttpClient.put<AiConversationLimitSettingsDto>(
      '/settings/ai/conversation-limit',
      payload,
    );
    return res.data;
  },

  async testConnection(payload: TestAiConnectionRequestDto): Promise<TestAiConnectionResponseDto> {
    const res = await vaiHttpClient.post<TestAiConnectionResponseDto>(
      '/settings/ai/connections/test',
      payload,
    );
    return res.data;
  },

  async discoverModels(payload: DiscoverAiModelsRequestDto): Promise<DiscoverAiModelsResponseDto> {
    const res = await vaiHttpClient.post<DiscoverAiModelsResponseDto>(
      '/settings/ai/connections/models',
      payload,
    );
    return res.data;
  },

  async testModel(payload: TestAiModelRequestDto): Promise<TestAiModelResponseDto> {
    const res = await vaiHttpClient.post<TestAiModelResponseDto>(
      '/settings/ai/connections/test-model',
      payload,
    );
    return res.data;
  },

  async getChatReadiness(): Promise<ChatReadinessDto> {
    const res = await vaiHttpClient.get<ChatReadinessDto>('/chat/readiness');
    return res.data;
  },
};
