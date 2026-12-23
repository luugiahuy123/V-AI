import type { ListQueryParams, PaginatedResult } from '@/types';

/**
 * Backend Phase 03 Pagination Contract:
 * { items: T[], page: number, pageSize: number, totalCount: number, totalPages: number }
 */
export interface BackendPagedResponse<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export function mapBackendPagedResult<T>(
  payload: BackendPagedResponse<T>,
): PaginatedResult<T> {
  return {
    items: payload.items ?? [],
    page: payload.page ?? 1,
    pageSize: payload.pageSize ?? 20,
    total: payload.totalCount ?? 0,
    totalPages: payload.totalPages ?? 0,
  };
}

export function toBackendQueryParams(
  params: ListQueryParams = {},
): Record<string, string | number | undefined> {
  return {
    page: params.page,
    pageSize: params.pageSize,
    search: params.search || undefined,
    status: params.status && params.status !== 'all' ? params.status : undefined,
    category: params.category && params.category !== 'all' ? params.category : undefined,
    department:
      params.department && params.department !== 'all' ? params.department : undefined,
    providerCode:
      params.providerCode && params.providerCode !== 'all'
        ? params.providerCode
        : undefined,
    applicationCode:
      params.applicationCode && params.applicationCode !== 'all'
        ? params.applicationCode
        : undefined,
  };
}
