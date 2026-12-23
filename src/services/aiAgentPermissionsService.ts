import { ApiRequestError, vaiHttpClient } from '@/lib/axios';

export interface EligibleAiUserDto {
  userId: number;
  employeeCode: string | null;
  displayName: string;
  username: string | null;
  isEligibleForAi: boolean;
  grantedAt: string | null;
  grantedByEmployeeCode: string | null;
  canRevoke: boolean;
}

export interface EligibleUsersListResponseDto {
  items: EligibleAiUserDto[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasNextPage: boolean;
  isUserServiceAvailable: boolean;
  userServiceWarning: string | null;
}

export interface AgentPermissionUsersResponseDto extends EligibleUsersListResponseDto {
  totalAssignedCount: number | null;
  totalUnassignedCount: number | null;
}

export interface AgentPermissionBatchItemDto {
  userId: number;
  agentPublicId: string;
  status: 'Succeeded' | 'Skipped' | 'Invalid' | string;
  reason: string | null;
}

export interface AgentPermissionBatchResultDto {
  succeededCount: number;
  skippedCount: number;
  invalidCount: number;
  items: AgentPermissionBatchItemDto[];
}

export interface UserAgentPermissionItemDto {
  agentPublicId: string;
  code: string;
  name: string;
  description: string | null;
  icon: string | null;
  isEnabled: boolean;
  isDeleted: boolean;
  displayOrder: number;
  hasPermission: boolean;
  grantedAt: string | null;
}

export interface UserAgentPermissionsResponseDto {
  userId: number;
  employeeCode: string | null;
  displayName: string;
  username: string | null;
  isEligibleForAi: boolean;
  isUserServiceAvailable: boolean;
  userServiceWarning: string | null;
  agents: UserAgentPermissionItemDto[];
}

export interface UpdateUserAgentPermissionsRequestDto {
  grantAgentPublicIds: string[];
  revokeAgentPublicIds: string[];
}

export interface GetPermissionUsersParams {
  page?: number;
  pageSize?: number;
  search?: string;
}

export const AGENT_PERMISSION_ERROR_MESSAGES: Record<string, string> = {
  AGENT_NOT_FOUND: 'Không tìm thấy trợ lý AI được yêu cầu. Danh sách có thể đã thay đổi.',
  AGENT_DELETED_CANNOT_GRANT:
    'Không thể cấp quyền cho trợ lý đã xóa. Vui lòng khôi phục trợ lý trước khi thiết lập quyền.',
  USER_IDS_REQUIRED: 'Vui lòng chọn ít nhất một tài khoản để thực hiện thao tác.',
  USER_ID_INVALID: 'Thông tin tài khoản được chọn không hợp lệ. Vui lòng làm mới danh sách.',
  USER_NOT_ELIGIBLE_FOR_AI:
    'Tài khoản này không tồn tại, đã ngừng hoạt động hoặc chưa được cấp quyền truy cập V-AI.',
  PERMISSION_CONFLICT_GRANT_REVOKE:
    'Danh sách thay đổi có xung đột giữa cấp quyền và thu hồi. Vui lòng kiểm tra lại.',
  EMPTY_PERMISSION_CHANGES: 'Chưa có thay đổi quyền sử dụng nào để lưu.',
  FIELD_TOO_LONG: 'Từ khóa tìm kiếm hoặc dữ liệu gửi lên vượt quá độ dài cho phép.',
  USER_SERVICE_UNAVAILABLE:
    'Dịch vụ tài khoản tạm thời không khả dụng nên chưa thể xác minh quyền truy cập V-AI. Vui lòng thử lại sau.',
  SYSTEM_ADMIN_REQUIRED:
    'Chỉ Quản trị viên hệ thống (System Admin) mới có quyền quản lý phân quyền trợ lý AI.',
  CSRF_HEADER_REQUIRED: 'Thiếu xác thực bảo mật CSRF. Vui lòng tải lại trang và thử lại.',
  CSRF_ORIGIN_DENIED: 'Nguồn gửi yêu cầu không được phép thực hiện thao tác này.',
};

export function getAgentPermissionErrorCode(err: unknown): string | null {
  if (!(err instanceof ApiRequestError)) return null;
  if (err.code) {
    const normalized = err.code.trim().toUpperCase();
    if (normalized) return normalized;
  }
  if (err.message) {
    const upperMsg = err.message.toUpperCase();
    for (const code of Object.keys(AGENT_PERMISSION_ERROR_MESSAGES)) {
      if (upperMsg.includes(code)) return code;
    }
  }
  return null;
}

export function getAgentPermissionErrorMessage(
  err: unknown,
  fallback = 'Không thể xử lý yêu cầu phân quyền trợ lý AI. Vui lòng thử lại.',
): string {
  const code = getAgentPermissionErrorCode(err);
  if (code && AGENT_PERMISSION_ERROR_MESSAGES[code]) {
    return AGENT_PERMISSION_ERROR_MESSAGES[code];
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
      return 'Không tìm thấy dữ liệu phân quyền hoặc tài khoản được yêu cầu.';
    }
    if (err.status === 409) {
      return 'Dữ liệu phân quyền bị xung đột hoặc đã thay đổi. Vui lòng làm mới và thử lại.';
    }
    if (err.status === 503) {
      return AGENT_PERMISSION_ERROR_MESSAGES.USER_SERVICE_UNAVAILABLE;
    }
    if (err.status === 400) {
      return 'Thông tin yêu cầu phân quyền chưa hợp lệ. Vui lòng kiểm tra lại.';
    }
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

type UnknownRecord = Record<string, unknown>;

function readString(obj: UnknownRecord, ...keys: string[]): string | null {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string' && val.trim()) {
      return val.trim();
    }
  }
  return null;
}

function readNumber(obj: UnknownRecord, ...keys: string[]): number | null {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'number' && Number.isFinite(val)) {
      return val;
    }
  }
  return null;
}

function readBoolean(obj: UnknownRecord, fallback: boolean, ...keys: string[]): boolean {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'boolean') return val;
  }
  return fallback;
}

function normalizeUserItem(raw: unknown): EligibleAiUserDto {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as UnknownRecord;
  const userId = readNumber(obj, 'userId', 'id') ?? 0;
  const username = readString(obj, 'username', 'userName', 'accountName');
  const displayName =
    readString(obj, 'displayName', 'fullName', 'employeeFullName', 'name') ??
    username ??
    `Tài khoản #${userId}`;

  return {
    userId,
    employeeCode: readString(obj, 'employeeCode'),
    displayName,
    username,
    isEligibleForAi: readBoolean(obj, true, 'isEligibleForAi', 'isEligible', 'hasAiAccess'),
    grantedAt: readString(obj, 'grantedAt', 'assignedAt', 'createdAt'),
    grantedByEmployeeCode: readString(
      obj,
      'grantedByEmployeeCode',
      'assignedByEmployeeCode',
      'createdByEmployeeCode',
    ),
    canRevoke: readBoolean(obj, true, 'canRevoke'),
  };
}

function normalizeUsersListResponse(
  raw: unknown,
  fallbackPage: number,
  fallbackPageSize: number,
): AgentPermissionUsersResponseDto {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as UnknownRecord;
  const rawItems = Array.isArray(obj.items) ? obj.items : [];
  const items = rawItems.map(normalizeUserItem);
  const page = readNumber(obj, 'page') ?? fallbackPage;
  const pageSize = readNumber(obj, 'pageSize') ?? fallbackPageSize;
  const totalCount = readNumber(obj, 'totalCount') ?? items.length;
  const totalPages = readNumber(obj, 'totalPages') ?? Math.max(1, Math.ceil(totalCount / pageSize));

  return {
    items,
    page,
    pageSize,
    totalCount,
    totalPages,
    hasNextPage: readBoolean(obj, page < totalPages, 'hasNextPage'),
    isUserServiceAvailable: readBoolean(obj, true, 'isUserServiceAvailable'),
    userServiceWarning: readString(obj, 'userServiceWarning'),
    totalAssignedCount: readNumber(obj, 'totalAssignedCount'),
    totalUnassignedCount: readNumber(obj, 'totalUnassignedCount'),
  };
}

function normalizeBatchResult(raw: unknown): AgentPermissionBatchResultDto {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as UnknownRecord;
  const rawItems = Array.isArray(obj.items) ? obj.items : [];
  const items: AgentPermissionBatchItemDto[] = rawItems.map((item) => {
    const it = (item && typeof item === 'object' ? item : {}) as UnknownRecord;
    return {
      userId: readNumber(it, 'userId') ?? 0,
      agentPublicId: readString(it, 'agentPublicId') ?? '',
      status: readString(it, 'status') ?? 'Unknown',
      reason: readString(it, 'reason', 'message'),
    };
  });

  const succeededCount =
    readNumber(obj, 'succeededCount') ??
    items.filter((i) => i.status.toLowerCase() === 'succeeded').length;
  const skippedCount =
    readNumber(obj, 'skippedCount') ??
    items.filter((i) => i.status.toLowerCase() === 'skipped').length;
  const invalidCount =
    readNumber(obj, 'invalidCount') ??
    items.filter((i) => i.status.toLowerCase() === 'invalid').length;

  return {
    succeededCount,
    skippedCount,
    invalidCount,
    items,
  };
}

function normalizeUserPermissionsResponse(
  raw: unknown,
  fallbackUserId: number,
): UserAgentPermissionsResponseDto {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as UnknownRecord;
  const rawAgents = Array.isArray(obj.agents)
    ? obj.agents
    : Array.isArray(obj.items)
      ? obj.items
      : [];

  const agents: UserAgentPermissionItemDto[] = rawAgents.map((item) => {
    const it = (item && typeof item === 'object' ? item : {}) as UnknownRecord;
    return {
      agentPublicId: readString(it, 'agentPublicId', 'publicId') ?? '',
      code: readString(it, 'code', 'agentCode') ?? '',
      name: readString(it, 'name', 'agentName') ?? 'Trợ lý AI',
      description: readString(it, 'description'),
      icon: readString(it, 'icon'),
      isEnabled: readBoolean(it, false, 'isEnabled'),
      isDeleted: readBoolean(it, false, 'isDeleted'),
      displayOrder: readNumber(it, 'displayOrder') ?? 0,
      hasPermission: readBoolean(it, false, 'hasPermission', 'isAssigned', 'isGranted'),
      grantedAt: readString(it, 'grantedAt', 'assignedAt'),
    };
  });

  const username = readString(obj, 'username', 'userName', 'accountName');
  const displayName =
    readString(obj, 'displayName', 'fullName', 'employeeFullName', 'name') ??
    username ??
    `Tài khoản #${fallbackUserId}`;

  return {
    userId: readNumber(obj, 'userId') ?? fallbackUserId,
    employeeCode: readString(obj, 'employeeCode'),
    displayName,
    username,
    isEligibleForAi: readBoolean(obj, true, 'isEligibleForAi', 'isEligible'),
    isUserServiceAvailable: readBoolean(obj, true, 'isUserServiceAvailable'),
    userServiceWarning: readString(obj, 'userServiceWarning'),
    agents: agents
      .filter((a) => !a.isDeleted && Boolean(a.agentPublicId))
      .sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name, 'vi')),
  };
}

function buildQuery(params: GetPermissionUsersParams = {}) {
  const page = Math.max(params.page ?? 1, 1);
  const pageSize = Math.min(Math.max(params.pageSize ?? 20, 1), 50);
  const query: Record<string, string | number> = { page, pageSize };
  const trimmedSearch = params.search?.trim();
  if (trimmedSearch) {
    query.search = trimmedSearch;
  }
  return { page, pageSize, query };
}

export const aiAgentPermissionsService = {
  async getEligibleUsers(
    params: GetPermissionUsersParams = {},
    signal?: AbortSignal,
  ): Promise<EligibleUsersListResponseDto> {
    const { page, pageSize, query } = buildQuery(params);
    const res = await vaiHttpClient.get('/settings/ai/agents/eligible-users', {
      params: query,
      signal,
    });
    return normalizeUsersListResponse(res.data, page, pageSize);
  },

  async getAssignedUsers(
    agentPublicId: string,
    params: GetPermissionUsersParams = {},
    signal?: AbortSignal,
  ): Promise<AgentPermissionUsersResponseDto> {
    const { page, pageSize, query } = buildQuery(params);
    const res = await vaiHttpClient.get(
      `/settings/ai/agents/${agentPublicId}/permissions/assigned`,
      {
        params: query,
        signal,
      },
    );
    return normalizeUsersListResponse(res.data, page, pageSize);
  },

  async getUnassignedUsers(
    agentPublicId: string,
    params: GetPermissionUsersParams = {},
    signal?: AbortSignal,
  ): Promise<AgentPermissionUsersResponseDto> {
    const { page, pageSize, query } = buildQuery(params);
    const res = await vaiHttpClient.get(
      `/settings/ai/agents/${agentPublicId}/permissions/unassigned`,
      {
        params: query,
        signal,
      },
    );
    return normalizeUsersListResponse(res.data, page, pageSize);
  },

  async grantAgentPermissions(
    agentPublicId: string,
    userIds: number[],
  ): Promise<AgentPermissionBatchResultDto> {
    const res = await vaiHttpClient.post(
      `/settings/ai/agents/${agentPublicId}/permissions/grant`,
      { userIds },
    );
    return normalizeBatchResult(res.data);
  },

  async revokeAgentPermissions(
    agentPublicId: string,
    userIds: number[],
  ): Promise<AgentPermissionBatchResultDto> {
    const res = await vaiHttpClient.post(
      `/settings/ai/agents/${agentPublicId}/permissions/revoke`,
      { userIds },
    );
    return normalizeBatchResult(res.data);
  },

  async getUserPermissions(
    userId: number,
    signal?: AbortSignal,
  ): Promise<UserAgentPermissionsResponseDto> {
    const res = await vaiHttpClient.get(`/settings/ai/agents/permissions/users/${userId}`, {
      signal,
    });
    return normalizeUserPermissionsResponse(res.data, userId);
  },

  async updateUserPermissions(
    userId: number,
    payload: UpdateUserAgentPermissionsRequestDto,
  ): Promise<AgentPermissionBatchResultDto> {
    const res = await vaiHttpClient.put(
      `/settings/ai/agents/permissions/users/${userId}`,
      payload,
    );
    return normalizeBatchResult(res.data);
  },
};
