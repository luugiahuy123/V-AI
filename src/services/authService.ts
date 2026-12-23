import { APP_CONFIG } from '@/lib/config';
import { ApiRequestError, httpClient, userHttpClient, vaiHttpClient } from '@/lib/axios';
import { getClientDeviceInfo } from '@/lib/deviceInfo';
import { mockDb, recordMockAudit, simulateApiCall } from '@/mocks/mockDb';
import { verifyDevMockOtp, verifyDevMockPassword } from '@/mocks/devAuthAccounts';
import type { ApiActionResponse, PermissionCode, UserCompanyItem, UserItem } from '@/types';

export interface LoginPayload {
  username: string;
  password: string;
}

export interface LoginStepResult {
  outcome: 'Authenticated' | 'RequiresOtp' | 'RequiresPasskey' | 'RequiresPasswordChange';
  requiresOtp: boolean;
  requiresPasskey?: boolean;
  requiresPasswordChange: boolean;
  loginSessionId?: string | null;
  challengeId?: string | null;
  challengeExpiresAt?: string | null;
  resendAvailableAt?: string | null;
  maskedDestination?: string | null;
  message?: string | null;
  accessToken?: string | null;
  accessTokenExpiresAt?: string | null;
  sessionId?: string | null;
  user?: UserItem | null;
}

export interface VerifyOtpPayload {
  loginSessionId?: string;
  challengeId?: string;
  username?: string;
  otpCode: string;
}

export interface OtpResendResult {
  challengeId: string;
  expiresAt: string;
  resendAvailableAt: string;
  maskedDestination: string;
}

export interface UserSessionItem {
  id: string;
  ipAddress?: string;
  userAgent?: string;
  deviceName?: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  isCurrentSession: boolean;
  isPasswordChangeOnly: boolean;
}

export interface PasskeyOptionsResult {
  status: string;
  challengeId?: string | null;
  expiresAt?: string | null;
  publicKey?: Record<string, unknown> | null;
  message?: string | null;
}

interface UserServiceCompanyDto {
  id?: string | number;
  companyId?: string | number;
  code?: string;
  companyCode?: string;
  name?: string;
  isDefault?: boolean;
  isActive?: boolean;
}

interface UserServicePermissionDto {
  permissionCode?: string;
  permission_code?: string;
  isAllowed?: boolean;
  is_allowed?: boolean;
}

interface UserServiceUserDto {
  userId?: string | number;
  employeeCode?: string | null;
  employee_code?: string | null;
  employeeRef?: string | number | null;
  employee_ref?: string | number | null;
  msnv?: string | null;
  displayName?: string | null;
  email?: string | null;
  isSystemAdmin?: boolean;
  activeCompanyId?: string | number | null;
  activeCompanyCode?: string | null;
  activeCompanyName?: string | null;
  active_company_id?: string | number | null;
  active_company_code?: string | null;
  companies?: UserServiceCompanyDto[] | null;
}

interface UserServiceLoginResponseDto {
  status?: string | null;
  loginSessionId?: string | null;
  message?: string | null;
  requiredSecondFactor?: string | null;
  expiresInSeconds?: number | null;
  user?: UserServiceUserDto | null;
  permissions?: UserServicePermissionDto[] | null;
  companies?: UserServiceCompanyDto[] | null;
}

interface UserServiceVerifyOtpResponseDto {
  status?: string | null;
  message?: string | null;
  expiresInSeconds?: number | null;
  user?: UserServiceUserDto | null;
  hasPasskey?: boolean;
  shouldPromptPasskeyRegistration?: boolean;
  permissions?: UserServicePermissionDto[] | null;
  companies?: UserServiceCompanyDto[] | null;
}

interface UserServicePasskeyVerifyResponseDto {
  status?: string | null;
  message?: string | null;
  loginSessionId?: string | null;
  requiredSecondFactor?: string | null;
  otpSent?: boolean;
  expiresInSeconds?: number | null;
  user?: UserServiceUserDto | null;
  permissions?: UserServicePermissionDto[] | null;
  companies?: UserServiceCompanyDto[] | null;
}

interface UserServiceSwitchAppResponseDto {
  status?: string | null;
  message?: string | null;
  applicationCode?: string | null;
  expiresInSeconds?: number | null;
  transferCode?: string | null;
  user?: UserServiceUserDto | null;
  permissions?: UserServicePermissionDto[] | null;
  companies?: UserServiceCompanyDto[] | null;
}

export interface VaiCurrentUserDto {
  userId: number;
  employeeCode?: string | null;
  displayName?: string | null;
  email?: string | null;
  isSystemAdmin: boolean;
  applicationId?: number | null;
  applicationCode?: string | null;
  companyId?: number | null;
  companyCode?: string | null;
  deviceType?: string | null;
  mfaVerified: boolean;
  mfaMethod?: string | null;
  isAuthenticated: boolean;
}

export function mapVaiCurrentUserToUserItem(dto: VaiCurrentUserDto): UserItem {
  const employeeCode = dto.employeeCode?.trim() || undefined;
  const email = dto.email?.trim() || '';
  const displayName = dto.displayName?.trim() || email || employeeCode || String(dto.userId);
  const isSystemAdmin = Boolean(dto.isSystemAdmin);
  const companyCode = dto.companyCode?.trim() || null;
  const nowIso = new Date().toISOString();

  return {
    id: String(dto.userId),
    username: employeeCode || email || String(dto.userId),
    fullName: displayName,
    email,
    department: '',
    position: '',
    avatar: undefined,
    employeeCode,
    isSystemAdmin,
    activeCompanyId: dto.companyId ?? null,
    activeCompanyCode: companyCode,
    activeCompanyName: null,
    applicationCode: dto.applicationCode ?? null,
    deviceType: dto.deviceType ?? null,
    mfaMethod: dto.mfaMethod ?? null,
    roleId: isSystemAdmin ? 'role-system-admin' : 'role-employee',
    roleCode: isSystemAdmin ? 'SYSTEM_ADMIN' : 'EMPLOYEE',
    roleName: isSystemAdmin ? 'Quản trị hệ thống' : companyCode || 'Nhân sự Vinh Gia',
    permissions: [],
    allowedAgentIds: [],
    allowedKnowledgeBaseIds: [],
    canAccessAdminPortal: isSystemAdmin,
    status: 'active',
    mfaEnabled: Boolean(dto.mfaVerified),
    lastLoginAt: nowIso,
    createdAt: nowIso,
  };
}

function mapCompanies(
  rawCompanies?: UserServiceCompanyDto[] | null,
): UserCompanyItem[] | undefined {
  if (!Array.isArray(rawCompanies)) return undefined;
  return rawCompanies.map((c) => ({
    id: c.id,
    companyId: c.companyId ?? c.id,
    code: c.code ?? c.companyCode,
    companyCode: c.companyCode ?? c.code,
    name: c.name,
    isDefault: c.isDefault,
    isActive: c.isActive,
  }));
}

function mapPermissionCodes(
  rawPermissions?: UserServicePermissionDto[] | null,
): PermissionCode[] {
  if (!Array.isArray(rawPermissions)) return [];
  return rawPermissions
    .filter((p) => (p.isAllowed ?? p.is_allowed ?? true) !== false)
    .map((p) => (p.permissionCode || p.permission_code || '').trim())
    .filter(Boolean) as PermissionCode[];
}

export function mapUserServiceToUserItem(
  dto: UserServiceUserDto,
  rawPermissions?: UserServicePermissionDto[] | null,
  rawCompanies?: UserServiceCompanyDto[] | null,
): UserItem {
  const employeeCode = dto.employeeCode ?? dto.employee_code ?? undefined;
  const msnv = dto.msnv ?? undefined;
  const email = dto.email ?? '';
  const displayName = dto.displayName?.trim() || email || employeeCode || msnv || 'Người dùng Vinh Gia';
  const isSystemAdmin = Boolean(dto.isSystemAdmin);
  const activeCompanyId = dto.activeCompanyId ?? dto.active_company_id ?? null;
  const activeCompanyCode = dto.activeCompanyCode ?? dto.active_company_code ?? null;
  const activeCompanyName = dto.activeCompanyName ?? null;
  const companies = mapCompanies(rawCompanies ?? dto.companies);
  const permissions = mapPermissionCodes(rawPermissions);
  const nowIso = new Date().toISOString();

  return {
    id: String(dto.userId ?? employeeCode ?? email ?? 'unknown'),
    username: employeeCode || msnv || email || String(dto.userId ?? ''),
    fullName: displayName,
    email,
    department: activeCompanyName || activeCompanyCode || '',
    position: '',
    employeeCode,
    employeeRef: dto.employeeRef ?? dto.employee_ref ?? null,
    msnv,
    isSystemAdmin,
    activeCompanyId,
    activeCompanyCode,
    activeCompanyName,
    companies,
    roleId: isSystemAdmin ? 'role-system-admin' : 'role-employee',
    roleCode: isSystemAdmin ? 'SYSTEM_ADMIN' : 'EMPLOYEE',
    roleName: isSystemAdmin ? 'Quản trị hệ thống' : activeCompanyName || 'Nhân sự Vinh Gia',
    permissions,
    allowedAgentIds: [],
    allowedKnowledgeBaseIds: [],
    canAccessAdminPortal: isSystemAdmin || permissions.includes('ADMIN:ACCESS'),
    status: 'active',
    mfaEnabled: true,
    lastLoginAt: nowIso,
    createdAt: nowIso,
  };
}

function resolveLoginOutcome(
  status?: string | null,
  requiredSecondFactor?: string | null,
): LoginStepResult['outcome'] {
  const normalizedStatus = (status || '').toUpperCase();
  const normalizedFactor = (requiredSecondFactor || '').toUpperCase();

  if (normalizedStatus === 'PASSKEY_REQUIRED' || normalizedFactor === 'PASSKEY') {
    return 'RequiresPasskey';
  }
  if (normalizedStatus === 'OTP_REQUIRED' || normalizedFactor === 'OTP') {
    return 'RequiresOtp';
  }
  return 'Authenticated';
}

let inFlightRefreshPromise: Promise<LoginStepResult> | null = null;

export const authService = {
  async login(payload: LoginPayload): Promise<LoginStepResult> {
    if (!APP_CONFIG.useMockApi) {
      const device = getClientDeviceInfo();
      const { data } = await userHttpClient.post<UserServiceLoginResponseDto>('/Auth/login', {
        usernameOrEmail: payload.username.trim(),
        password: payload.password,
        applicationCode: APP_CONFIG.applicationCode,
        deviceType: device.deviceType,
        deviceId: device.deviceId,
        deviceName: device.deviceName,
      });

      const outcome = resolveLoginOutcome(data.status, data.requiredSecondFactor);
      const user = data.user
        ? mapUserServiceToUserItem(data.user, data.permissions, data.companies)
        : null;

      return {
        outcome,
        requiresOtp: outcome === 'RequiresOtp',
        requiresPasskey: outcome === 'RequiresPasskey',
        requiresPasswordChange: false,
        loginSessionId: data.loginSessionId ?? null,
        challengeId: data.loginSessionId ?? null,
        message: data.message ?? null,
        user,
      };
    }

    return simulateApiCall(() => {
      const normalized = payload.username.trim().toLowerCase();
      const matchedUser = mockDb.users.find((u) => u.username.toLowerCase() === normalized);

      if (!matchedUser || !verifyDevMockPassword(normalized, payload.password)) {
        throw new Error('Tên đăng nhập hoặc mật khẩu không chính xác.');
      }

      if (matchedUser.status !== 'active') {
        throw new Error('Tài khoản hiện đang tạm khóa hoặc ngưng kích hoạt.');
      }

      return {
        outcome: 'RequiresOtp' as const,
        requiresOtp: true,
        requiresPasswordChange: false,
        maskedDestination: matchedUser.email,
        user: structuredClone(matchedUser),
      };
    }, { delayMs: 350 });
  },

  async verifyOtp(payload: VerifyOtpPayload): Promise<LoginStepResult> {
    if (!APP_CONFIG.useMockApi) {
      const loginSessionId = payload.loginSessionId || payload.challengeId;
      if (!loginSessionId) {
        throw new Error('Thiếu mã phiên đăng nhập (loginSessionId). Vui lòng đăng nhập lại.');
      }

      const { data } = await userHttpClient.post<UserServiceVerifyOtpResponseDto>(
        '/Auth/verify-otp',
        {
          loginSessionId,
          otp: payload.otpCode.trim(),
        },
      );

      if (data.status && data.status.toUpperCase() !== 'LOGIN_SUCCESS') {
        throw new Error(data.message || 'Xác thực OTP chưa thành công.');
      }

      const user = data.user
        ? mapUserServiceToUserItem(data.user, data.permissions, data.companies)
        : null;

      return {
        outcome: 'Authenticated',
        requiresOtp: false,
        requiresPasswordChange: false,
        message: data.message ?? null,
        user,
      };
    }

    return simulateApiCall(() => {
      if (!verifyDevMockOtp(payload.otpCode)) {
        throw new Error('Mã xác thực OTP không hợp lệ. Vui lòng kiểm tra lại.');
      }

      const matchedUser = mockDb.users.find(
        (u) => u.username.toLowerCase() === (payload.username ?? '').trim().toLowerCase(),
      );

      if (!matchedUser) {
        throw new Error('Phiên xác thực đã hết hạn. Vui lòng đăng nhập lại.');
      }

      matchedUser.lastLoginAt = new Date().toISOString();
      recordMockAudit(
        'LOGIN_OTP_SUCCESS',
        'Xác thực',
        matchedUser.fullName,
        `Đăng nhập thành công vào V-AI (${matchedUser.roleName}).`,
      );

      return {
        outcome: 'Authenticated' as const,
        requiresOtp: false,
        requiresPasswordChange: false,
        accessToken: `mock-session-${matchedUser.id}-${Date.now()}`,
        user: structuredClone(matchedUser),
      };
    }, { delayMs: 350 });
  },

  async getPasskeyLoginOptions(loginSessionId: string): Promise<PasskeyOptionsResult> {
    const device = getClientDeviceInfo();
    const { data } = await userHttpClient.post<PasskeyOptionsResult>(
      '/Auth/passkey/login/options',
      {
        loginSessionId,
        deviceId: device.deviceId,
        deviceName: device.deviceName,
      },
    );
    return data;
  },

  async verifyPasskeyLogin(payload: {
    loginSessionId: string;
    challengeId: string;
    credential: Record<string, unknown>;
  }): Promise<LoginStepResult> {
    const device = getClientDeviceInfo();
    const { data } = await userHttpClient.post<UserServicePasskeyVerifyResponseDto>(
      '/Auth/passkey/login/verify',
      {
        loginSessionId: payload.loginSessionId,
        challengeId: payload.challengeId,
        credential: payload.credential,
        deviceId: device.deviceId,
        deviceName: device.deviceName,
      },
    );

    const outcome = resolveLoginOutcome(data.status, data.requiredSecondFactor);
    const user = data.user
      ? mapUserServiceToUserItem(data.user, data.permissions, data.companies)
      : null;

    return {
      outcome,
      requiresOtp: outcome === 'RequiresOtp',
      requiresPasskey: outcome === 'RequiresPasskey',
      requiresPasswordChange: false,
      loginSessionId: data.loginSessionId ?? payload.loginSessionId,
      challengeId: data.loginSessionId ?? payload.loginSessionId,
      message: data.message ?? null,
      user,
    };
  },

  async fallbackPasskeyToOtp(
    loginSessionId: string,
    reason = 'USER_FALLBACK_TO_OTP',
  ): Promise<LoginStepResult> {
    const { data } = await userHttpClient.post<UserServicePasskeyVerifyResponseDto>(
      '/Auth/passkey/login/fallback-otp',
      {
        loginSessionId,
        reason,
      },
    );

    return {
      outcome: 'RequiresOtp',
      requiresOtp: true,
      requiresPasskey: false,
      requiresPasswordChange: false,
      loginSessionId: data.loginSessionId ?? loginSessionId,
      challengeId: data.loginSessionId ?? loginSessionId,
      message: data.message ?? 'Mã OTP đã được gửi tới email/thiết bị đăng ký của bạn.',
      user: data.user
        ? mapUserServiceToUserItem(data.user, data.permissions, data.companies)
        : null,
    };
  },

  async ssoExchange(): Promise<LoginStepResult> {
    const device = getClientDeviceInfo();
    const { data } = await userHttpClient.post<UserServiceSwitchAppResponseDto>(
      '/Auth/sso/exchange',
      {
        applicationCode: APP_CONFIG.applicationCode,
        deviceId: device.deviceId,
        deviceName: device.deviceName,
      },
    );

    const user = data.user
      ? mapUserServiceToUserItem(data.user, data.permissions, data.companies)
      : null;

    return {
      outcome: 'Authenticated',
      requiresOtp: false,
      requiresPasswordChange: false,
      message: data.message ?? null,
      user,
    };
  },

  async ssoExchangeCode(transferCode: string): Promise<LoginStepResult> {
    const device = getClientDeviceInfo();
    const { data } = await userHttpClient.post<UserServiceSwitchAppResponseDto>(
      '/Auth/sso/exchange-code',
      {
        applicationCode: APP_CONFIG.applicationCode,
        transferCode,
        deviceId: device.deviceId,
        deviceName: device.deviceName,
      },
    );

    const user = data.user
      ? mapUserServiceToUserItem(data.user, data.permissions, data.companies)
      : null;

    return {
      outcome: 'Authenticated',
      requiresOtp: false,
      requiresPasswordChange: false,
      message: data.message ?? null,
      user,
    };
  },

  async switchApplication(
    applicationCode: string = APP_CONFIG.applicationCode,
  ): Promise<UserServiceSwitchAppResponseDto> {
    const device = getClientDeviceInfo();
    const { data } = await userHttpClient.post<UserServiceSwitchAppResponseDto>(
      '/Auth/switch-application',
      {
        applicationCode,
        deviceId: device.deviceId,
        deviceName: device.deviceName,
      },
    );
    return data;
  },

  async resendOtp(challengeId: string): Promise<OtpResendResult> {
    if (!APP_CONFIG.useMockApi) {
      throw new Error('Vui lòng quay lại màn hình đăng nhập để yêu cầu gửi mã OTP mới.');
    }

    return simulateApiCall(() => ({
      challengeId,
      expiresAt: new Date(Date.now() + 5 * 60_000).toISOString(),
      resendAvailableAt: new Date(Date.now() + 60_000).toISOString(),
      maskedDestination: 'mock@vinhgia.local',
    }), { delayMs: 300 });
  },

  async refreshSession(): Promise<LoginStepResult> {
    if (!inFlightRefreshPromise) {
      inFlightRefreshPromise = userHttpClient
        .post<UserServiceLoginResponseDto>('/Auth/refresh-token')
        .then((res) => ({
          outcome: 'Authenticated' as const,
          requiresOtp: false,
          requiresPasswordChange: false,
          user: res.data?.user
            ? mapUserServiceToUserItem(res.data.user, res.data.permissions, res.data.companies)
            : null,
        }))
        .finally(() => {
          inFlightRefreshPromise = null;
        });
    }
    return inFlightRefreshPromise;
  },

  async getMe(): Promise<UserItem> {
    const { data } = await userHttpClient.get<UserServiceUserDto>('/Auth/me');
    return mapUserServiceToUserItem(data);
  },

  async getVaiMe(): Promise<UserItem> {
    const { data } = await vaiHttpClient.get<VaiCurrentUserDto>('/auth/me');
    if (!data?.isAuthenticated) {
      throw new ApiRequestError('Phiên đăng nhập không hợp lệ.', 401);
    }
    return mapVaiCurrentUserToUserItem(data);
  },

  async logout(): Promise<void> {
    if (!APP_CONFIG.useMockApi) {
      try {
        await userHttpClient.post('/Auth/logout');
      } catch {
        // Always allow local state cleanup even if network call fails
      }
    }
  },

  async logoutAllSessions(): Promise<ApiActionResponse> {
    if (!APP_CONFIG.useMockApi) {
      await userHttpClient.post('/Auth/logout-all');
      return { success: true, message: 'Đã thu hồi toàn bộ phiên đăng nhập trên hệ thống.' };
    }
    return { success: true, message: 'Đã thu hồi toàn bộ phiên đăng nhập (Mô phỏng).' };
  },

  async requestPasswordReset(identifier: string): Promise<ApiActionResponse> {
    if (!APP_CONFIG.useMockApi) {
      const { data } = await userHttpClient.post<ApiActionResponse>(
        '/PasswordReset/forgot-password',
        { email: identifier.trim() },
      );
      return data;
    }

    return simulateApiCall(() => ({
      success: true,
      message: `Yêu cầu khôi phục mật khẩu cho "${identifier}" đã được ghi nhận (Mô phỏng). Hướng dẫn đã được gửi tới hộp thư nội bộ Vinh Gia.`,
    }), { delayMs: 400 });
  },

  async resetPassword(payload: {
    token: string;
    newPassword: string;
  }): Promise<ApiActionResponse> {
    if (!APP_CONFIG.useMockApi) {
      const { data } = await userHttpClient.post<ApiActionResponse>(
        '/PasswordReset/reset-password',
        payload,
      );
      return data;
    }
    return simulateApiCall(() => ({
      success: true,
      message: 'Đặt lại mật khẩu thành công (Mô phỏng).',
    }), { delayMs: 400 });
  },

  async changePassword(payload: {
    currentPassword: string;
    newPassword: string;
  }): Promise<ApiActionResponse<LoginStepResult>> {
    if (!APP_CONFIG.useMockApi) {
      const { data } = await httpClient.post<LoginStepResult>('/auth/change-password', payload);
      return {
        success: true,
        message: 'Đổi mật khẩu thành công. Phiên làm việc đã được làm mới.',
        data,
      };
    }

    return simulateApiCall(() => {
      if (payload.currentPassword === payload.newPassword) {
        throw new Error('Mật khẩu mới không được trùng với mật khẩu hiện tại.');
      }
      recordMockAudit(
        'CHANGE_PASSWORD',
        'Xác thực',
        'Tài khoản cá nhân',
        'Thực hiện đổi mật khẩu mô phỏng thành công.',
      );
      return {
        success: true,
        message: 'Đổi mật khẩu thành công (Mô phỏng giao diện Phase 01).',
      };
    }, { delayMs: 400 });
  },

  async getSessions(): Promise<UserSessionItem[]> {
    if (!APP_CONFIG.useMockApi) {
      const { data } = await httpClient.get<UserSessionItem[]>('/auth/sessions');
      return data;
    }
    return [];
  },

  async revokeSession(sessionId: string): Promise<void> {
    if (!APP_CONFIG.useMockApi) {
      await httpClient.delete(`/auth/sessions/${sessionId}`);
    }
  },
};
