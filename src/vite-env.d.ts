/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_NAME: string;
  readonly VITE_APPLICATION_CODE?: string;
  readonly VITE_USE_MOCK_API: string;
  readonly VITE_API_BASE_URL: string;
  readonly VITE_VAI_API_URL?: string;
  readonly VITE_USER_API_URL?: string;
  readonly VITE_HR_PROFILE_API_URL?: string;
  readonly VITE_HR_FILE_BASE_URL?: string;
  readonly VITE_USER_PROXY_TARGET?: string;
  readonly VITE_HR_PROXY_TARGET?: string;
  readonly VITE_VAI_PROXY_TARGET?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
