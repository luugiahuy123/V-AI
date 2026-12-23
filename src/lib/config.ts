function normalizeBaseUrl(value: string | undefined, fallback: string): string {
  return (value || fallback).trim().replace(/\/+$/, '') || fallback;
}

export const APP_CONFIG = {
  appName: import.meta.env.VITE_APP_NAME || 'V-AI',
  applicationCode: import.meta.env.VITE_APPLICATION_CODE || 'AI',
  fullProjectName: 'Vinh Gia AI Hub',
  companyName: 'Vinh Gia',
  timezone: 'Asia/Ho_Chi_Minh',
  locale: 'vi-VN',
  useMockApi: import.meta.env.VITE_USE_MOCK_API !== 'false',
  userApiUrl: normalizeBaseUrl(import.meta.env.VITE_USER_API_URL, '/user-api'),
  hrProfileApiUrl: normalizeBaseUrl(import.meta.env.VITE_HR_PROFILE_API_URL, '/hr-api'),
  hrFileBaseUrl: normalizeBaseUrl(import.meta.env.VITE_HR_FILE_BASE_URL, '/hr-files'),
  apiBaseUrl: normalizeBaseUrl(
    import.meta.env.VITE_VAI_API_URL || import.meta.env.VITE_API_BASE_URL,
    '/api',
  ),
  defaultMonthlyBudgetVnd: 500_000,
  isDevMode: import.meta.env.DEV,
} as const;
