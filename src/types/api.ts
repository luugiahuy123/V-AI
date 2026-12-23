export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ListQueryParams {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
  category?: string;
  department?: string;
  providerCode?: string;
  applicationCode?: string;
  dateRange?: '7d' | '30d' | '90d' | 'this_month';
  simulateError?: boolean;
}

export interface ApiActionResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
}
