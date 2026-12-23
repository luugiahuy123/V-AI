import { ApiRequestError, vaiHttpClient } from '@/lib/axios';

export interface AiAgentDto {
  publicId: string;
  code: string;
  name: string;
  description: string | null;
  icon: string | null;
  instructions: string | null;
  supportedScope: string | null;
  unsupportedScope: string | null;
  useDefaultModel: boolean;
  modelPublicId: string | null;
  modelCode: string | null;
  modelDisplayName: string | null;
  providerCode: string | null;
  providerName: string | null;
  isSelectedModelAvailable: boolean;
  modelAvailabilityWarning: string | null;
  isEnabled: boolean;
  displayOrder: number;
  isDeleted: boolean;
  deletedAt: string | null;
  deletedByEmployeeCode: string | null;
  createdAt: string;
  updatedAt: string;
  createdByEmployeeCode: string | null;
  updatedByEmployeeCode: string | null;
  createdByEmployeeName?: string | null;
  updatedByEmployeeName?: string | null;
}

export interface AiAgentListResponseDto {
  items: AiAgentDto[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasNextPage: boolean;
}

export interface SelectableAiModelDto {
  publicId: string;
  code: string | null;
  displayName: string | null;
  externalModelId: string | null;
  providerPublicId: string;
  providerCode: string | null;
  providerName: string | null;
  supportsStreaming: boolean;
  supportsVision: boolean;
  supportsTools: boolean;
  isDefaultModel: boolean;
}

export interface SelectableAiModelListResponseDto {
  defaultModelPublicId: string | null;
  defaultModelCode: string | null;
  defaultModelDisplayName: string | null;
  defaultProviderName: string | null;
  items: SelectableAiModelDto[];
}

export interface CreateAiAgentRequestDto {
  code: string;
  name: string;
  description: string | null;
  icon: string | null;
  instructions: string | null;
  supportedScope: string | null;
  unsupportedScope: string | null;
  useDefaultModel: boolean;
  modelPublicId: string | null;
  isEnabled: boolean;
  displayOrder: number;
}

export interface UpdateAiAgentRequestDto {
  code: string;
  name: string;
  description: string | null;
  icon: string | null;
  instructions: string | null;
  supportedScope: string | null;
  unsupportedScope: string | null;
  useDefaultModel: boolean;
  modelPublicId: string | null;
  displayOrder: number;
}

export interface UpdateAiAgentStatusRequestDto {
  isEnabled: boolean;
}

export interface AiAgentOrderItemDto {
  publicId: string;
  displayOrder: number;
}

export interface ReorderAiAgentsRequestDto {
  items: AiAgentOrderItemDto[];
}

export interface GetAiAgentsParams {
  page?: number;
  pageSize?: number;
  search?: string;
  isEnabled?: boolean;
  includeDeleted?: boolean;
}

export type AiAgentErrorField =
  | 'code'
  | 'name'
  | 'description'
  | 'icon'
  | 'instructions'
  | 'supportedScope'
  | 'unsupportedScope'
  | 'displayOrder'
  | 'modelPublicId';

export const AGENT_CODE_REGEX = /^[A-Z0-9][A-Z0-9_-]{0,49}$/;

export const AGENT_FIELD_LIMITS = {
  code: 50,
  name: 150,
  description: 500,
  icon: 100,
  instructions: 4000,
  supportedScope: 1000,
  unsupportedScope: 1000,
} as const;

export const AGENT_ERROR_MESSAGES: Record<string, string> = {
  AGENT_CODE_REQUIRED: 'Vui lòng nhập mã trợ lý.',
  AGENT_CODE_INVALID:
    'Mã trợ lý chỉ gồm chữ in hoa (A–Z), số (0–9), dấu gạch ngang (-) hoặc gạch dưới (_), bắt đầu bằng chữ hoặc số và tối đa 50 ký tự.',
  AGENT_NAME_REQUIRED: 'Vui lòng nhập tên trợ lý.',
  AGENT_FIELD_TOO_LONG:
    'Một hoặc nhiều trường thông tin vượt quá độ dài cho phép. Vui lòng kiểm tra lại.',
  AGENT_DISPLAY_ORDER_INVALID: 'Thứ tự hiển thị phải là số nguyên lớn hơn hoặc bằng 0.',
  AGENT_MODEL_REQUIRED: 'Vui lòng chọn một mô hình AI hợp lệ khi sử dụng mô hình riêng.',
  AGENT_MODEL_INVALID_TYPE:
    'Mô hình đã chọn không phải là mô hình Hội thoại (Chat). Vui lòng chọn mô hình khác.',
  AGENT_REORDER_INVALID: 'Danh sách sắp xếp thứ tự không hợp lệ. Vui lòng tải lại và thử lại.',
  AGENT_NOT_FOUND: 'Không tìm thấy trợ lý AI được yêu cầu. Danh sách có thể đã thay đổi.',
  AGENT_MODEL_NOT_FOUND: 'Không tìm thấy mô hình AI đã chọn. Vui lòng chọn lại mô hình hợp lệ.',
  AGENT_CODE_DUPLICATE:
    'Mã trợ lý này đã tồn tại trên hệ thống (bao gồm cả trợ lý đã xóa). Vui lòng chọn mã khác hoặc bật “Hiển thị trợ lý đã xóa” để kiểm tra và khôi phục.',
  AGENT_MODEL_UNAVAILABLE:
    'Mô hình AI hiện không khả dụng. Vui lòng chọn mô hình khác hợp lệ trước khi thực hiện thao tác này.',
  AGENT_ALREADY_DELETED: 'Trợ lý này đã được xóa trước đó.',
  AGENT_NOT_DELETED: 'Trợ lý này hiện chưa bị xóa nên không cần khôi phục.',
  AGENT_CANNOT_ENABLE_DELETED:
    'Không thể bật trợ lý đã xóa. Vui lòng khôi phục trợ lý trước khi kích hoạt.',
  SYSTEM_ADMIN_REQUIRED:
    'Chỉ Quản trị viên hệ thống (System Admin) mới có quyền quản lý trợ lý AI.',
  CSRF_HEADER_REQUIRED: 'Thiếu xác thực bảo mật CSRF. Vui lòng tải lại trang và thử lại.',
  CSRF_ORIGIN_DENIED: 'Nguồn gửi yêu cầu không được phép thực hiện thao tác này.',
};

const AGENT_ERROR_FIELD_MAP: Partial<Record<string, AiAgentErrorField>> = {
  AGENT_CODE_REQUIRED: 'code',
  AGENT_CODE_INVALID: 'code',
  AGENT_CODE_DUPLICATE: 'code',
  AGENT_NAME_REQUIRED: 'name',
  AGENT_DISPLAY_ORDER_INVALID: 'displayOrder',
  AGENT_MODEL_REQUIRED: 'modelPublicId',
  AGENT_MODEL_INVALID_TYPE: 'modelPublicId',
  AGENT_MODEL_NOT_FOUND: 'modelPublicId',
  AGENT_MODEL_UNAVAILABLE: 'modelPublicId',
};

export function getAiAgentErrorCode(err: unknown): string | null {
  if (!(err instanceof ApiRequestError)) return null;
  if (err.code) {
    const normalized = err.code.trim().toUpperCase();
    if (normalized) return normalized;
  }
  if (err.message) {
    const upperMsg = err.message.toUpperCase();
    for (const code of Object.keys(AGENT_ERROR_MESSAGES)) {
      if (upperMsg.includes(code)) {
        return code;
      }
    }
  }
  return null;
}

export function getAiAgentErrorField(code: string | null): AiAgentErrorField | null {
  if (!code) return null;
  return AGENT_ERROR_FIELD_MAP[code.trim().toUpperCase()] ?? null;
}

export function getAiAgentErrorMessage(
  err: unknown,
  fallback = 'Không thể xử lý yêu cầu quản lý trợ lý AI. Vui lòng thử lại.',
): string {
  const code = getAiAgentErrorCode(err);
  if (code && AGENT_ERROR_MESSAGES[code]) {
    return AGENT_ERROR_MESSAGES[code];
  }

  if (err instanceof ApiRequestError) {
    if (err.status === 401) {
      return 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.';
    }
    if (err.status === 403) {
      return (
        err.message ||
        'Bạn không có quyền hoặc chưa đáp ứng điều kiện bảo mật để thực hiện thao tác này.'
      );
    }
    if (err.status === 404) {
      return 'Không tìm thấy dữ liệu trợ lý AI được yêu cầu.';
    }
    if (err.status === 409) {
      return 'Dữ liệu trợ lý đang bị xung đột hoặc đã thay đổi. Vui lòng làm mới và thử lại.';
    }
    if (err.status === 400) {
      return 'Thông tin trợ lý chưa hợp lệ. Vui lòng kiểm tra lại các trường nhập liệu.';
    }
    // Tránh để lộ mã lỗi kỹ thuật dạng UPPER_SNAKE_CASE nếu có
    if (err.message && !/^[A-Z0-9_]+$/.test(err.message.trim())) {
      return err.message;
    }
    return fallback;
  }

  if (err instanceof Error && err.message) {
    return err.message;
  }

  return fallback;
}

export const aiAgentsService = {
  async getAgents(params: GetAiAgentsParams = {}): Promise<AiAgentListResponseDto> {
    const pageSize = Math.min(Math.max(params.pageSize ?? 12, 1), 50);
    const query: Record<string, string | number | boolean> = {
      Page: Math.max(params.page ?? 1, 1),
      PageSize: pageSize,
      IncludeDeleted: Boolean(params.includeDeleted),
    };

    const trimmedSearch = params.search?.trim();
    if (trimmedSearch) {
      query.Search = trimmedSearch;
    }

    if (typeof params.isEnabled === 'boolean') {
      query.IsEnabled = params.isEnabled;
    }

    const res = await vaiHttpClient.get<AiAgentListResponseDto>('/settings/ai/agents', {
      params: query,
    });
    return {
      items: res.data?.items ?? [],
      page: res.data?.page ?? 1,
      pageSize: res.data?.pageSize ?? pageSize,
      totalCount: res.data?.totalCount ?? 0,
      totalPages: res.data?.totalPages ?? 1,
      hasNextPage: Boolean(res.data?.hasNextPage),
    };
  },

  async getAllActiveAgentsForReorder(): Promise<AiAgentDto[]> {
    const allItems: AiAgentDto[] = [];
    let page = 1;
    while (page <= 20) {
      const res = await this.getAgents({
        page,
        pageSize: 50,
        includeDeleted: false,
      });
      if (res.items.length > 0) {
        allItems.push(...res.items);
      }
      if (!res.hasNextPage) break;
      page += 1;
    }
    return allItems.sort((a, b) => {
      if (a.displayOrder !== b.displayOrder) {
        return a.displayOrder - b.displayOrder;
      }
      return a.name.localeCompare(b.name, 'vi');
    });
  },

  async getSelectableModels(): Promise<SelectableAiModelListResponseDto> {
    const res = await vaiHttpClient.get<SelectableAiModelListResponseDto>(
      '/settings/ai/agents/selectable-models',
    );
    return {
      defaultModelPublicId: res.data?.defaultModelPublicId ?? null,
      defaultModelCode: res.data?.defaultModelCode ?? null,
      defaultModelDisplayName: res.data?.defaultModelDisplayName ?? null,
      defaultProviderName: res.data?.defaultProviderName ?? null,
      items: res.data?.items ?? [],
    };
  },

  async getAgentById(publicId: string): Promise<AiAgentDto> {
    const res = await vaiHttpClient.get<AiAgentDto>(`/settings/ai/agents/${publicId}`);
    return res.data;
  },

  async createAgent(payload: CreateAiAgentRequestDto): Promise<AiAgentDto> {
    const res = await vaiHttpClient.post<AiAgentDto>('/settings/ai/agents', payload);
    return res.data;
  },

  async updateAgent(publicId: string, payload: UpdateAiAgentRequestDto): Promise<AiAgentDto> {
    const res = await vaiHttpClient.put<AiAgentDto>(`/settings/ai/agents/${publicId}`, payload);
    return res.data;
  },

  async updateAgentStatus(publicId: string, isEnabled: boolean): Promise<AiAgentDto> {
    const body: UpdateAiAgentStatusRequestDto = { isEnabled };
    const res = await vaiHttpClient.patch<AiAgentDto>(
      `/settings/ai/agents/${publicId}/status`,
      body,
    );
    return res.data;
  },

  async reorderAgents(items: AiAgentOrderItemDto[]): Promise<AiAgentDto[]> {
    const body: ReorderAiAgentsRequestDto = { items };
    const res = await vaiHttpClient.patch<AiAgentDto[]>('/settings/ai/agents/reorder', body);
    return res.data ?? [];
  },

  async deleteAgent(publicId: string): Promise<AiAgentDto> {
    const res = await vaiHttpClient.delete<AiAgentDto>(`/settings/ai/agents/${publicId}`);
    return res.data;
  },

  async restoreAgent(publicId: string): Promise<AiAgentDto> {
    const res = await vaiHttpClient.post<AiAgentDto>(`/settings/ai/agents/${publicId}/restore`);
    return res.data;
  },
};
