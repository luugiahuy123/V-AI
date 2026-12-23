import { httpClient } from '@/lib/axios';

export interface HealthCheckResponse {
  status: string;
  service: string;
  timestampUtc: string;
}

/**
 * Service kiểm tra kết nối nền tảng tới Backend V-AI qua endpoint public GET /api/health.
 */
export const healthService = {
  async checkHealth(signal?: AbortSignal): Promise<HealthCheckResponse> {
    const response = await httpClient.get<HealthCheckResponse>('/health', { signal });
    return response.data;
  },
};
