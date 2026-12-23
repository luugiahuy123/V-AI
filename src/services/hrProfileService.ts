import { APP_CONFIG } from '@/lib/config';
import { hrHttpClient } from '@/lib/axios';

export interface HrEmployeeProfile {
  employeeCode?: string | null;
  fullName?: string | null;
  avatarUrl?: string | null;
  departmentName?: string | null;
  jobTitle?: string | null;
  positionName?: string | null;
}

/**
 * Chuẩn hóa đường dẫn tệp từ HRM Service qua `VITE_HR_FILE_BASE_URL` (mặc định `/hr-files`).
 */
export function resolveHrFileUrl(filePath?: string | null): string | undefined {
  if (!filePath || !filePath.trim()) return undefined;
  const trimmed = filePath.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;

  const normalizedPath = trimmed.replace(/^\/+/, '').replace(/^files\//i, '');
  return `${APP_CONFIG.hrFileBaseUrl}/${normalizedPath}`;
}

/**
 * HRM Profile Service — sử dụng `hrHttpClient` độc lập.
 * Hiện tại Backend đang rà soát quyền truy cập HRM cho ứng dụng `VAI`;
 * chưa tự ý gọi API nhân sự cho đến khi Backend xác nhận endpoint hồ sơ cá nhân chính thức.
 */
export const hrProfileService = {
  client: hrHttpClient,

  async getMyProfile(): Promise<HrEmployeeProfile | null> {
    return null;
  },
};
