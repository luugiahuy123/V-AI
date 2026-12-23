import axios, { AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';
import { APP_CONFIG } from './config';
import { getClientDeviceInfo } from './deviceInfo';
import { tokenStore } from './tokenStore';

export class ApiRequestError extends Error {
  readonly status?: number;
  readonly code?: string;
  readonly isNetworkError: boolean;

  constructor(
    message: string,
    status?: number,
    options: { isNetworkError?: boolean; code?: string } = {},
  ) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = options.code;
    this.isNetworkError = Boolean(options.isNetworkError);
  }
}

interface ApiErrorPayload {
  title?: string;
  detail?: string;
  message?: string;
  errorCode?: string;
  code?: string;
  status?: number | string;
  correlationId?: string;
  requiresPasswordChange?: boolean;
  errors?: Record<string, string[]>;
  extensions?: {
    errorCode?: string;
    code?: string;
    [key: string]: unknown;
  };
}

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
  _appExchangeRetry?: boolean;
}

function createBaseClient(baseURL: string): AxiosInstance {
  return axios.create({
    baseURL,
    timeout: 30_000,
    withCredentials: true,
    headers: {
      'Content-Type': 'application/json',
    },
  });
}

export const userHttpClient = createBaseClient(APP_CONFIG.userApiUrl);
export const hrHttpClient = createBaseClient(APP_CONFIG.hrProfileApiUrl);
export const vaiHttpClient = createBaseClient(APP_CONFIG.apiBaseUrl);

// Alias tương thích ngược cho toàn bộ các service V-AI hiện có
export const httpClient = vaiHttpClient;

const AUTH_SKIP_REFRESH_PATHS = [
  '/health',
  '/Auth/login',
  '/Auth/verify-otp',
  '/Auth/refresh-token',
  '/Auth/logout',
  '/Auth/logout-app',
  '/Auth/logout-all',
  '/Auth/passkey/',
  '/Auth/sso/',
  '/PasswordReset/',
  '/auth/login',
  '/auth/verify-otp',
  '/auth/resend-otp',
  '/auth/refresh',
  '/auth/logout',
  '/auth/forgot-password',
  '/auth/reset-password',
];

let activeRefreshPromise: Promise<boolean> | null = null;
let activeAppExchangePromise: Promise<boolean> | null = null;

/**
 * Single-flight đồng bộ lại Cookie phiên cho đúng applicationCode = 'AI'
 * khi trình duyệt dùng chung Cookie giữa nhiều dự án khác nhau.
 */
export async function performSingleFlightAppExchange(): Promise<boolean> {
  if (!activeAppExchangePromise) {
    const device = getClientDeviceInfo();
    activeAppExchangePromise = userHttpClient
      .post('/Auth/sso/exchange', {
        applicationCode: APP_CONFIG.applicationCode,
        deviceId: device.deviceId,
        deviceName: device.deviceName,
      })
      .then(() => true)
      .catch(() => false)
      .finally(() => {
        activeAppExchangePromise = null;
      });
  }

  return activeAppExchangePromise;
}

/**
 * Single-flight refresh phiên đăng nhập qua HttpOnly Cookie trên User Service.
 * Không đọc hoặc lưu Access/Refresh Token ở JavaScript/localStorage.
 */
export async function performSingleFlightRefresh(): Promise<boolean> {
  if (!activeRefreshPromise) {
    activeRefreshPromise = userHttpClient
      .post('/Auth/refresh-token')
      .then(() => true)
      .catch(() => {
        tokenStore.clear();
        window.dispatchEvent(new CustomEvent('vai:session-expired'));
        return false;
      })
      .finally(() => {
        activeRefreshPromise = null;
      });
  }

  return activeRefreshPromise;
}

function attachClientInterceptors(
  client: AxiosInstance,
  options: { networkErrorMessage?: string; enableAppExchangeOn403?: boolean } = {},
): void {
  const defaultNetworkMsg =
    options.networkErrorMessage || 'Không thể kết nối đến máy chủ Backend.';

  client.interceptors.request.use((config) => {
    if (config.headers) {
      const token = tokenStore.getAccessToken();
      if (token && !token.startsWith('mock-session-')) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }

    return config;
  });

  client.interceptors.response.use(
    (response) => response,
    async (error: AxiosError<ApiErrorPayload>) => {
      if (axios.isCancel(error) || error.code === 'ERR_CANCELED') {
        return Promise.reject(error);
      }

      const originalRequest = error.config as RetryableRequestConfig | undefined;
      const status = error.response?.status;
      const requestUrl = originalRequest?.url ?? '';

      const shouldSkipRefresh = AUTH_SKIP_REFRESH_PATHS.some((p) =>
        requestUrl.toLowerCase().includes(p.toLowerCase()),
      );

      if (
        !APP_CONFIG.useMockApi &&
        status === 401 &&
        originalRequest &&
        !originalRequest._retry &&
        !shouldSkipRefresh
      ) {
        originalRequest._retry = true;
        const refreshed = await performSingleFlightRefresh();
        if (refreshed) {
          return client(originalRequest);
        }
      }

      const payload = error.response?.data;
      const payloadErrorCode =
        payload && typeof payload === 'object'
          ? (typeof payload.errorCode === 'string' && payload.errorCode) ||
            (typeof payload.code === 'string' && payload.code) ||
            (typeof payload.extensions?.errorCode === 'string' && payload.extensions.errorCode) ||
            (typeof payload.extensions?.code === 'string' && payload.extensions.code) ||
            undefined
          : undefined;

      let hasExplicitLogout = false;
      try {
        hasExplicitLogout = window.sessionStorage.getItem('vai_explicit_logout') === '1';
      } catch {
        // ignore storage errors
      }

      if (
        options.enableAppExchangeOn403 &&
        !APP_CONFIG.useMockApi &&
        status === 403 &&
        originalRequest &&
        !originalRequest._appExchangeRetry &&
        !shouldSkipRefresh &&
        !hasExplicitLogout &&
        !(payload && typeof payload === 'object' && payload.requiresPasswordChange) &&
        !payloadErrorCode
      ) {
        originalRequest._appExchangeRetry = true;
        const exchanged = await performSingleFlightAppExchange();
        if (exchanged) {
          return client(originalRequest);
        }
      }

      const isNetworkError =
        !error.response || status === 502 || status === 503 || status === 504;

      if (payload && typeof payload === 'object') {
        if (status === 403 && payload.requiresPasswordChange) {
          window.dispatchEvent(new CustomEvent('vai:requires-password-change'));
        }

        const validationMessages = payload.errors
          ? Object.values(payload.errors).flat().filter(Boolean)
          : [];

        const errorCode =
          (typeof payload.errorCode === 'string' && payload.errorCode) ||
          (typeof payload.code === 'string' && payload.code) ||
          (typeof payload.extensions?.errorCode === 'string' && payload.extensions.errorCode) ||
          (typeof payload.extensions?.code === 'string' && payload.extensions.code) ||
          undefined;

        const friendlyMessage =
          validationMessages[0] ||
          payload.message ||
          payload.detail ||
          payload.title ||
          (isNetworkError ? defaultNetworkMsg : getFallbackStatusMessage(status)) ||
          error.message ||
          defaultNetworkMsg;

        return Promise.reject(
          new ApiRequestError(friendlyMessage, status, { isNetworkError, code: errorCode }),
        );
      }

      const fallbackMessage = isNetworkError
        ? defaultNetworkMsg
        : getFallbackStatusMessage(status) || error.message || defaultNetworkMsg;

      return Promise.reject(
        new ApiRequestError(fallbackMessage, status, { isNetworkError }),
      );
    },
  );
}

attachClientInterceptors(userHttpClient, {
  networkErrorMessage: 'Không thể kết nối đến máy chủ User Service.',
});
attachClientInterceptors(hrHttpClient, {
  networkErrorMessage: 'Không thể kết nối đến máy chủ HRM Service.',
});
attachClientInterceptors(vaiHttpClient, {
  networkErrorMessage: 'Không thể kết nối đến máy chủ V-AI',
  enableAppExchangeOn403: true,
});

vaiHttpClient.interceptors.request.use((config) => {
  const method = config.method?.toUpperCase();
  if (method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE') {
    config.headers.set('X-Requested-With', 'XMLHttpRequest');
  }
  return config;
});

function getFallbackStatusMessage(status?: number): string | null {
  switch (status) {
    case 401:
      return 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.';
    case 403:
      return 'Tài khoản hoặc phiên đăng nhập không hợp lệ cho ứng dụng AI.';
    case 404:
      return 'Không tìm thấy dữ liệu yêu cầu.';
    case 409:
      return 'Dữ liệu bị xung đột hoặc đã được chỉnh sửa bởi người dùng khác.';
    case 429:
      return 'Bạn gửi yêu cầu quá nhanh. Vui lòng thử lại sau ít giây.';
    case 500:
      return 'Hệ thống gặp lỗi nội bộ. Vui lòng thử lại hoặc liên hệ Phòng CNTT.';
    default:
      return null;
  }
}
