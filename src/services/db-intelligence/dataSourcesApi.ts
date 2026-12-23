import { httpClient } from '@/lib/axios';
import {
  type BackendPagedResponse,
  mapBackendPagedResult,
  toBackendQueryParams,
} from '../apiMappers';
import type { ListQueryParams } from '@/types';
import type {
  DbAuthCapability,
  DbConnectionTestResult,
  DbDataSourceDetail,
  DbDataSourceListResponse,
  DbDataSourceSummary,
  SaveDbDataSourcePayload,
} from './types';

interface RawListResponse {
  page: BackendPagedResponse<DbDataSourceSummary>;
  totalCount: number;
  testedCount: number;
  untestedCount: number;
  disabledCount: number;
  errorCount: number;
  featureEnabled: boolean;
  authCapabilities: DbAuthCapability[];
}

export const dataSourcesApi = {
  async getDataSources(
    params: ListQueryParams & { applicationId?: string; status?: string } = {},
  ): Promise<DbDataSourceListResponse> {
    const query: Record<string, unknown> = toBackendQueryParams(params);
    if (params.applicationId && params.applicationId !== 'all') {
      query.applicationId = params.applicationId;
    }
    if (params.status && params.status !== 'all') {
      query.status = params.status;
    }
    const { data } = await httpClient.get<RawListResponse>('/db-intelligence/data-sources', {
      params: query,
    });
    return {
      ...data,
      page: mapBackendPagedResult(data.page),
    };
  },

  async getDataSourceById(id: string): Promise<DbDataSourceDetail> {
    const { data } = await httpClient.get<DbDataSourceDetail>(
      `/db-intelligence/data-sources/${id}`,
    );
    return data;
  },

  async createDataSource(payload: SaveDbDataSourcePayload): Promise<DbDataSourceDetail> {
    const { data } = await httpClient.post<DbDataSourceDetail>(
      '/db-intelligence/data-sources',
      payload,
    );
    return data;
  },

  async updateDataSource(id: string, payload: SaveDbDataSourcePayload): Promise<DbDataSourceDetail> {
    const { data } = await httpClient.put<DbDataSourceDetail>(
      `/db-intelligence/data-sources/${id}`,
      payload,
    );
    return data;
  },

  async testConnection(id: string): Promise<DbConnectionTestResult> {
    const { data } = await httpClient.post<DbConnectionTestResult>(
      `/db-intelligence/data-sources/${id}/test-connection`,
      {},
      { timeout: 45_000 },
    );
    return data;
  },

  async toggleEnabled(
    id: string,
    payload: { isEnabled: boolean; reason?: string; rowVersionBase64?: string },
  ): Promise<DbDataSourceDetail> {
    const { data } = await httpClient.post<DbDataSourceDetail>(
      `/db-intelligence/data-sources/${id}/toggle`,
      payload,
    );
    return data;
  },
};
