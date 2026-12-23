import { ApiRequestError, vaiHttpClient } from '@/lib/axios';

// ============================================================
// ENUMS & CONSTANTS
// ============================================================

export type DataSourceType = 'RestApi' | 'SqlServerReadOnly' | 'DocumentStore';

export type RestAuthType = 'NoAuth' | 'ForwardUserToken' | 'ApiKey' | 'BearerToken';

export type SqlAuthType = 'SqlLogin' | 'IntegratedSecurity' | 'SecretReferenceConnectionString';

export type SecretStorageType = 'None' | 'ProtectedSecret' | 'SecretReference';

export type DocumentStorageMode = 'PlannedStage08';

export type ConnectionTestStatus =
  | 'NotTested'
  | 'Succeeded'
  | 'AuthenticationFailed'
  | 'Unreachable'
  | 'Timeout'
  | 'InsufficientPermissions'
  | 'InvalidConfiguration'
  | 'NotAllowed'
  | 'NotSupported';

export const SYSTEM_CODE_REGEX = /^[A-Z0-9][A-Z0-9_-]{0,49}$/;
export const DATA_SOURCE_CODE_REGEX = /^[A-Z0-9][A-Z0-9_-]{0,49}$/;
export const SECRET_REFERENCE_REGEX = /^DataSources:Secrets:[A-Za-z0-9_-]+:[A-Za-z0-9_-]+$/;

export const SYSTEM_FIELD_LIMITS = {
  code: 50,
  name: 150,
  description: 500,
  websiteUrl: 500,
  icon: 100,
} as const;

export const DATA_SOURCE_FIELD_LIMITS = {
  code: 50,
  name: 150,
  description: 1000,
  baseUrl: 500,
  swaggerUrl: 500,
  healthCheckPath: 300,
  apiKeyHeaderName: 100,
  serverHost: 255,
  instanceName: 100,
  databaseName: 128,
  username: 128,
  knowledgeCategoryCode: 100,
  collectionName: 150,
  notes: 1000,
  secretReference: 200,
  timeoutMin: 1,
  timeoutMax: 300,
  timeoutDefault: 30,
  portMin: 1,
  portMax: 65535,
} as const;

export const DATA_SOURCE_TYPE_LABELS: Record<DataSourceType, string> = {
  RestApi: 'REST API',
  SqlServerReadOnly: 'SQL Server chỉ đọc',
  DocumentStore: 'Kho tài liệu',
};

export const REST_AUTH_TYPE_LABELS: Record<RestAuthType, string> = {
  NoAuth: 'Không xác thực',
  ForwardUserToken: 'Sử dụng phiên đăng nhập hiện tại',
  ApiKey: 'Khóa API (API Key)',
  BearerToken: 'Bearer Token',
};

export const SQL_AUTH_TYPE_LABELS: Record<SqlAuthType, string> = {
  SqlLogin: 'Tài khoản SQL Server',
  IntegratedSecurity: 'Xác thực Windows của tiến trình Backend',
  SecretReferenceConnectionString: 'Tham chiếu chuỗi kết nối phía máy chủ',
};

export const SECRET_STORAGE_TYPE_LABELS: Record<SecretStorageType, string> = {
  None: 'Không sử dụng',
  ProtectedSecret: 'Lưu trữ mã hóa (Protected Secret)',
  SecretReference: 'Tham chiếu cấu hình (Secret Reference)',
};

export const CONNECTION_TEST_STATUS_META: Record<
  ConnectionTestStatus,
  {
    label: string;
    variant: 'default' | 'success' | 'warning' | 'danger' | 'outline';
  }
> = {
  NotTested: { label: 'Chưa kiểm tra', variant: 'default' },
  Succeeded: { label: 'Kết nối thành công', variant: 'success' },
  AuthenticationFailed: { label: 'Xác thực thất bại', variant: 'danger' },
  Unreachable: { label: 'Không thể kết nối', variant: 'danger' },
  Timeout: { label: 'Quá thời gian chờ', variant: 'warning' },
  InsufficientPermissions: { label: 'Quyền truy cập không phù hợp', variant: 'danger' },
  InvalidConfiguration: { label: 'Cấu hình không hợp lệ', variant: 'warning' },
  NotAllowed: { label: 'Địa chỉ kết nối chưa được máy chủ cho phép', variant: 'warning' },
  NotSupported: { label: 'Chưa hỗ trợ kiểm tra', variant: 'outline' },
};

// ============================================================
// DTOs — GROUP A: BUSINESS SYSTEMS
// ============================================================

export interface BusinessSystemDto {
  publicId: string;
  code: string;
  name: string;
  description: string | null;
  websiteUrl: string | null;
  icon: string | null;
  displayOrder: number;
  isEnabled: boolean;
  dataSourceCount: number;
  isDeleted: boolean;
  deletedAt: string | null;
  deletedByEmployeeCode: string | null;
  createdAt: string;
  updatedAt: string;
  createdByEmployeeCode: string | null;
  updatedByEmployeeCode: string | null;
  createdByEmployeeName?: string | null;
  updatedByEmployeeName?: string | null;
}

export interface PagedResultDto<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasNextPage: boolean;
}

export interface GetSystemsParams {
  page?: number;
  pageSize?: number;
  search?: string;
  isEnabled?: boolean;
  includeDeleted?: boolean;
}

export interface CreateBusinessSystemRequestDto {
  code: string;
  name: string;
  description: string | null;
  websiteUrl: string | null;
  icon: string | null;
  displayOrder: number;
  isEnabled: boolean;
}

export interface UpdateBusinessSystemRequestDto {
  code: string;
  name: string;
  description: string | null;
  websiteUrl: string | null;
  icon: string | null;
  displayOrder: number;
}

export interface ReorderItemDto {
  publicId: string;
  displayOrder: number;
}

// ============================================================
// DTOs — GROUP B: DATA SOURCES
// ============================================================

export interface RestApiConfigDto {
  baseUrl: string;
  swaggerDocumentUrl: string | null;
  healthCheckPath: string | null;
  authType: RestAuthType;
  apiKeyHeaderName: string | null;
  secretStorageType?: SecretStorageType;
  secretValue?: string | null;
  secretReference?: string | null;
  maskedHint?: string | null;
  hasSecret?: boolean;
}

export interface SqlServerConfigDto {
  serverHost: string;
  port: number | null;
  instanceName: string | null;
  databaseName: string;
  authType: SqlAuthType;
  username: string | null;
  secretStorageType?: SecretStorageType;
  secretValue?: string | null;
  secretReference?: string | null;
  maskedHint?: string | null;
  hasSecret?: boolean;
  encryptConnection: boolean;
  trustServerCertificate: boolean;
  readOnlyPermissionVerified?: boolean | null;
}

export interface DocumentStoreConfigDto {
  knowledgeCategoryCode: string | null;
  collectionName: string | null;
  notes: string | null;
  storageMode: DocumentStorageMode;
}

export interface DataSourceSecretSummaryDto {
  secretStorageType: SecretStorageType;
  hasSecret: boolean;
  maskedHint: string | null;
  secretReference: string | null;
}

export interface DataSourceConnectionTestResultDto {
  isSuccess: boolean;
  status: ConnectionTestStatus;
  responseTimeMs: number | null;
  testedAt: string | null;
  message: string | null;
  readOnlyPermissionVerified: boolean | null;
}

export interface DataSourceDto {
  publicId: string;
  systemPublicId: string;
  systemCode: string;
  systemName: string;
  systemIsEnabled: boolean;
  code: string;
  name: string;
  sourceType: DataSourceType;
  description: string | null;
  timeoutSeconds: number;
  displayOrder: number;
  isEnabled: boolean;
  isDeleted: boolean;
  deletedAt: string | null;
  deletedByEmployeeCode: string | null;
  assignedAgentCount: number;
  restApiConfig: RestApiConfigDto | null;
  sqlServerConfig: SqlServerConfigDto | null;
  documentStoreConfig: DocumentStoreConfigDto | null;
  secretSummary: DataSourceSecretSummaryDto;
  lastTestStatus: ConnectionTestStatus;
  lastTestMessage: string | null;
  lastTestResponseTimeMs: number | null;
  lastTestedAt: string | null;
  lastReadOnlyPermissionVerified: boolean | null;
  createdAt: string;
  updatedAt: string;
  createdByEmployeeCode: string | null;
  updatedByEmployeeCode: string | null;
  createdByEmployeeName?: string | null;
  updatedByEmployeeName?: string | null;
}

export interface GetDataSourcesParams {
  page?: number;
  pageSize?: number;
  search?: string;
  systemPublicId?: string;
  sourceType?: DataSourceType;
  isEnabled?: boolean;
  includeDeleted?: boolean;
}

export interface CreateDataSourceRequestDto {
  systemPublicId: string;
  code: string;
  name: string;
  sourceType: DataSourceType;
  description: string | null;
  timeoutSeconds: number;
  displayOrder: number;
  isEnabled: boolean;
  restApiConfig?: RestApiConfigDto | null;
  sqlServerConfig?: SqlServerConfigDto | null;
  documentStoreConfig?: DocumentStoreConfigDto | null;
}

export interface UpdateDataSourceRequestDto {
  systemPublicId: string;
  code: string;
  name: string;
  description: string | null;
  timeoutSeconds: number;
  displayOrder: number;
  isEnabled: boolean;
  restApiConfig?: RestApiConfigDto | null;
  sqlServerConfig?: SqlServerConfigDto | null;
  documentStoreConfig?: DocumentStoreConfigDto | null;
}

export interface UpdateDataSourceSecretRequestDto {
  secretStorageType: SecretStorageType;
  secretValue: string | null;
  secretReference: string | null;
  clearSecret?: boolean;
}

export interface DataSourceAgentUsageDto {
  agentPublicId: string;
  code: string;
  name: string;
  icon: string | null;
  isEnabled: boolean;
  isDeleted: boolean;
  isEffectivelyAvailable: boolean;
  assignedAt: string | null;
  assignedByEmployeeCode: string | null;
}

// ============================================================
// DTOs — GROUP C: AGENT <-> DATA SOURCE ALLOCATION
// ============================================================

export interface AgentDataSourceItemDto {
  dataSourcePublicId: string;
  systemPublicId: string;
  systemCode: string;
  systemName: string;
  systemIsEnabled: boolean;
  code: string;
  name: string;
  sourceType: DataSourceType;
  description: string | null;
  isEnabled: boolean;
  isDeleted: boolean;
  agentIsEnabled: boolean;
  isAssigned: boolean;
  isEffectivelyAvailable: boolean;
  lastTestStatus: ConnectionTestStatus;
  assignedAt: string | null;
  assignedByEmployeeCode: string | null;
}

export interface AgentDataSourcesListResponseDto extends PagedResultDto<AgentDataSourceItemDto> {
  totalAssignedCount: number | null;
  totalUnassignedCount: number | null;
}

export interface GetAgentDataSourcesParams {
  page?: number;
  pageSize?: number;
  search?: string;
  systemPublicId?: string;
  sourceType?: DataSourceType;
  isEnabled?: boolean;
}

export interface BatchDataSourceFailureDto {
  dataSourcePublicId: string;
  code: string | null;
  name: string | null;
  reason: string;
}

export interface BatchDataSourceAllocationResultDto {
  requestedCount: number;
  succeededCount: number;
  skippedCount: number;
  failedCount: number;
  failures: BatchDataSourceFailureDto[];
}

// ============================================================
// VALIDATORS
// ============================================================

export function validateSystemCode(code: string): string | null {
  const trimmed = code.trim().toUpperCase();
  if (!trimmed) return 'Vui lòng nhập mã hệ thống.';
  if (trimmed.length > SYSTEM_FIELD_LIMITS.code) {
    return `Mã hệ thống tối đa ${SYSTEM_FIELD_LIMITS.code} ký tự.`;
  }
  if (!SYSTEM_CODE_REGEX.test(trimmed)) {
    return 'Mã hệ thống chỉ gồm chữ in hoa (A–Z), số (0–9), gạch ngang (-) hoặc gạch dưới (_), bắt đầu bằng chữ hoặc số.';
  }
  return null;
}

export function validateDataSourceCode(code: string): string | null {
  const trimmed = code.trim().toUpperCase();
  if (!trimmed) return 'Vui lòng nhập mã nguồn dữ liệu.';
  if (trimmed.length > DATA_SOURCE_FIELD_LIMITS.code) {
    return `Mã nguồn dữ liệu tối đa ${DATA_SOURCE_FIELD_LIMITS.code} ký tự.`;
  }
  if (!DATA_SOURCE_CODE_REGEX.test(trimmed)) {
    return 'Mã nguồn chỉ gồm chữ in hoa (A–Z), số (0–9), gạch ngang (-) hoặc gạch dưới (_), bắt đầu bằng chữ hoặc số.';
  }
  return null;
}

export function validateWebsiteUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.length > SYSTEM_FIELD_LIMITS.websiteUrl) {
    return `Địa chỉ website tối đa ${SYSTEM_FIELD_LIMITS.websiteUrl} ký tự.`;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return 'Địa chỉ website phải bắt đầu bằng http:// hoặc https://.';
    }
    if (parsed.username || parsed.password) {
      return 'Địa chỉ website không được chứa thông tin đăng nhập (userinfo).';
    }
    if (parsed.search) {
      return 'Địa chỉ website không được chứa tham số truy vấn (?query).';
    }
    if (parsed.hash) {
      return 'Địa chỉ website không được chứa ký tự neo (#fragment).';
    }
    return null;
  } catch {
    return 'Địa chỉ website chưa đúng định dạng URL HTTP/HTTPS.';
  }
}

export function validateHttpUrl(raw: string, label: string, required = false): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return required ? `Vui lòng nhập ${label}.` : null;
  if (trimmed.length > DATA_SOURCE_FIELD_LIMITS.baseUrl) {
    return `${label} tối đa ${DATA_SOURCE_FIELD_LIMITS.baseUrl} ký tự.`;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return `${label} phải bắt đầu bằng http:// hoặc https://.`;
    }
    if (parsed.username || parsed.password) {
      return `${label} không được chứa thông tin đăng nhập (userinfo).`;
    }
    return null;
  } catch {
    return `${label} chưa đúng định dạng URL HTTP/HTTPS.`;
  }
}

export function validateHealthCheckPath(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.length > DATA_SOURCE_FIELD_LIMITS.healthCheckPath) {
    return `Đường dẫn kiểm tra kết nối tối đa ${DATA_SOURCE_FIELD_LIMITS.healthCheckPath} ký tự.`;
  }
  if (!trimmed.startsWith('/')) {
    return 'Đường dẫn kiểm tra kết nối phải bắt đầu bằng dấu "/".';
  }
  if (trimmed.includes('://')) {
    return 'Đường dẫn kiểm tra kết nối không được chứa "://".';
  }
  if (trimmed.includes('#')) {
    return 'Đường dẫn kiểm tra kết nối không được chứa ký tự "#".';
  }
  return null;
}

export function validateSecretReference(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return 'Vui lòng nhập mã tham chiếu Secret Reference.';
  if (trimmed.length > DATA_SOURCE_FIELD_LIMITS.secretReference) {
    return `Secret Reference tối đa ${DATA_SOURCE_FIELD_LIMITS.secretReference} ký tự.`;
  }
  if (!SECRET_REFERENCE_REGEX.test(trimmed)) {
    return 'Secret Reference phải theo định dạng DataSources:Secrets:{SystemCode}:{KeyAlias}.';
  }
  return null;
}

// ============================================================
// ERROR MAPPING
// ============================================================

export const SYSTEMS_DATA_SOURCES_ERROR_MESSAGES: Record<string, string> = {
  SYSTEM_NOT_FOUND: 'Không tìm thấy hệ thống nghiệp vụ được yêu cầu.',
  SYSTEM_CODE_DUPLICATE:
    'Mã hệ thống đã tồn tại (bao gồm cả hệ thống đã xóa). Vui lòng chọn mã khác hoặc kiểm tra danh sách hệ thống đã xóa để khôi phục.',
  SYSTEM_CODE_INVALID:
    'Mã hệ thống chỉ gồm chữ in hoa, số, gạch ngang (-) hoặc gạch dưới (_), bắt đầu bằng chữ hoặc số.',
  SYSTEM_ALREADY_DELETED: 'Hệ thống này đã được xóa trước đó.',
  SYSTEM_NOT_DELETED: 'Hệ thống này chưa bị xóa nên không cần khôi phục.',
  SYSTEM_CANNOT_ENABLE_DELETED: 'Không thể bật hệ thống đã xóa. Vui lòng khôi phục trước.',
  SYSTEM_REORDER_INVALID:
    'Danh sách sắp xếp hệ thống không hợp lệ hoặc thiếu bản ghi. Vui lòng tải lại và thử lại.',
  DATA_SOURCE_NOT_FOUND: 'Không tìm thấy nguồn dữ liệu được yêu cầu.',
  DATA_SOURCE_CODE_DUPLICATE:
    'Mã nguồn dữ liệu đã tồn tại trong hệ thống này (bao gồm cả bản ghi đã xóa).',
  DATA_SOURCE_ALREADY_DELETED: 'Nguồn dữ liệu này đã được xóa trước đó.',
  DATA_SOURCE_NOT_DELETED: 'Nguồn dữ liệu này chưa bị xóa nên không cần khôi phục.',
  DATA_SOURCE_CANNOT_ENABLE_DELETED:
    'Không thể bật nguồn dữ liệu đã xóa. Vui lòng khôi phục trước.',
  DATA_SOURCE_REORDER_INVALID:
    'Danh sách sắp xếp nguồn dữ liệu không hợp lệ hoặc thiếu bản ghi trong hệ thống.',
  DATA_SOURCE_SYSTEM_DELETED:
    'Hệ thống sở hữu đang ở trạng thái đã xóa. Vui lòng khôi phục hệ thống trước.',
  AGENT_NOT_FOUND: 'Không tìm thấy trợ lý AI được yêu cầu.',
  AGENT_DELETED_CANNOT_ASSIGN: 'Không thể gán nguồn dữ liệu cho trợ lý đã xóa.',
  DATASOURCE_SECRET_REQUIRED:
    'Vui lòng nhập thông tin xác thực cho phương thức xác thực đã chọn.',
  DATASOURCE_SECRET_INVALID:
    'Thông tin xác thực hoặc mã tham chiếu Secret Reference không hợp lệ.',
  DATASOURCE_INSECURE_TRANSPORT:
    'Kết nối chưa đáp ứng yêu cầu bảo mật truyền tải (HTTPS / mã hóa kết nối).',
  SECRET_REFERENCE_INVALID:
    'Secret Reference phải theo định dạng DataSources:Secrets:{SystemCode}:{KeyAlias}.',
  CONNECTION_HOST_NOT_ALLOWED:
    'Địa chỉ kết nối chưa được máy chủ cho phép. Vui lòng liên hệ quản trị máy chủ để bổ sung vào danh sách cho phép.',
  SYSTEM_ADMIN_REQUIRED:
    'Chỉ Quản trị viên hệ thống (System Admin) mới có quyền truy cập chức năng này.',
  CSRF_HEADER_REQUIRED: 'Thiếu xác thực bảo mật CSRF. Vui lòng tải lại trang và thử lại.',
  CSRF_ORIGIN_DENIED: 'Nguồn gửi yêu cầu không được phép thực hiện thao tác này.',
};

export function getSystemsDataSourcesErrorMessage(
  err: unknown,
  fallback = 'Không thể xử lý yêu cầu. Vui lòng thử lại sau.',
): string {
  if (err instanceof ApiRequestError) {
    const code = err.code?.trim().toUpperCase();
    if (code && SYSTEMS_DATA_SOURCES_ERROR_MESSAGES[code]) {
      return SYSTEMS_DATA_SOURCES_ERROR_MESSAGES[code];
    }
    if (err.status === 401) {
      return 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.';
    }
    if (err.status === 403) {
      return err.message || 'Bạn không có quyền thực hiện thao tác này.';
    }
    if (err.status === 404) {
      return err.message || 'Không tìm thấy dữ liệu được yêu cầu.';
    }
    if (err.status === 409) {
      return err.message || 'Dữ liệu đang xung đột hoặc đã thay đổi. Vui lòng làm mới và thử lại.';
    }
    if (err.status === 400) {
      return err.message || 'Thông tin gửi lên chưa hợp lệ. Vui lòng kiểm tra lại.';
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

// ============================================================
// DEFENSIVE NORMALIZERS
// ============================================================

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord {
  return value && typeof value === 'object' ? (value as UnknownRecord) : {};
}

function readString(obj: UnknownRecord, ...keys: string[]): string | null {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string') return val;
  }
  return null;
}

function readNumber(obj: UnknownRecord, fallback: number, ...keys: string[]): number {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'number' && Number.isFinite(val)) return val;
    if (typeof val === 'string' && val.trim() !== '' && Number.isFinite(Number(val))) {
      return Number(val);
    }
  }
  return fallback;
}

function readNullableNumber(obj: UnknownRecord, ...keys: string[]): number | null {
  for (const key of keys) {
    const val = obj[key];
    if (val === null || val === undefined) continue;
    if (typeof val === 'number' && Number.isFinite(val)) return val;
    if (typeof val === 'string' && val.trim() !== '' && Number.isFinite(Number(val))) {
      return Number(val);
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

function readNullableBoolean(obj: UnknownRecord, ...keys: string[]): boolean | null {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'boolean') return val;
  }
  return null;
}

function normalizeSourceType(val: unknown): DataSourceType {
  if (val === 'SqlServerReadOnly' || val === 'DocumentStore' || val === 'RestApi') return val;
  return 'RestApi';
}

function normalizeTestStatus(val: unknown): ConnectionTestStatus {
  const valid: ConnectionTestStatus[] = [
    'NotTested',
    'Succeeded',
    'AuthenticationFailed',
    'Unreachable',
    'Timeout',
    'InsufficientPermissions',
    'InvalidConfiguration',
    'NotAllowed',
    'NotSupported',
  ];
  if (typeof val === 'string' && valid.includes(val as ConnectionTestStatus)) {
    return val as ConnectionTestStatus;
  }
  return 'NotTested';
}

function normalizeSecretStorageType(val: unknown): SecretStorageType {
  if (val === 'ProtectedSecret' || val === 'SecretReference' || val === 'None') return val;
  return 'None';
}

function normalizeRestAuthType(val: unknown): RestAuthType {
  if (
    val === 'NoAuth' ||
    val === 'ForwardUserToken' ||
    val === 'ApiKey' ||
    val === 'BearerToken'
  ) {
    return val;
  }
  return 'NoAuth';
}

function normalizeSqlAuthType(val: unknown): SqlAuthType {
  if (
    val === 'SqlLogin' ||
    val === 'IntegratedSecurity' ||
    val === 'SecretReferenceConnectionString'
  ) {
    return val;
  }
  return 'SqlLogin';
}

function normalizeSystem(raw: unknown): BusinessSystemDto {
  const r = asRecord(raw);
  return {
    publicId: readString(r, 'publicId', 'PublicId') ?? '',
    code: readString(r, 'code', 'Code') ?? '',
    name: readString(r, 'name', 'Name') ?? '',
    description: readString(r, 'description', 'Description'),
    websiteUrl: readString(r, 'websiteUrl', 'WebsiteUrl'),
    icon: readString(r, 'icon', 'Icon'),
    displayOrder: readNumber(r, 0, 'displayOrder', 'DisplayOrder'),
    isEnabled: readBoolean(r, false, 'isEnabled', 'IsEnabled'),
    dataSourceCount: readNumber(r, 0, 'dataSourceCount', 'DataSourceCount'),
    isDeleted: readBoolean(r, false, 'isDeleted', 'IsDeleted'),
    deletedAt: readString(r, 'deletedAt', 'DeletedAt'),
    deletedByEmployeeCode: readString(r, 'deletedByEmployeeCode', 'DeletedByEmployeeCode'),
    createdAt: readString(r, 'createdAt', 'CreatedAt') ?? '',
    updatedAt: readString(r, 'updatedAt', 'UpdatedAt') ?? '',
    createdByEmployeeCode: readString(r, 'createdByEmployeeCode', 'CreatedByEmployeeCode'),
    updatedByEmployeeCode: readString(r, 'updatedByEmployeeCode', 'UpdatedByEmployeeCode'),
    createdByEmployeeName: readString(r, 'createdByEmployeeName', 'CreatedByEmployeeName'),
    updatedByEmployeeName: readString(r, 'updatedByEmployeeName', 'UpdatedByEmployeeName'),
  };
}

function normalizeDataSource(raw: unknown): DataSourceDto {
  const r = asRecord(raw);
  const restObj =
    r.restApiConfig && typeof r.restApiConfig === 'object'
      ? asRecord(r.restApiConfig)
      : r.RestApiConfig && typeof r.RestApiConfig === 'object'
        ? asRecord(r.RestApiConfig)
        : null;
  const sqlObj =
    r.sqlServerConfig && typeof r.sqlServerConfig === 'object'
      ? asRecord(r.sqlServerConfig)
      : r.SqlServerConfig && typeof r.SqlServerConfig === 'object'
        ? asRecord(r.SqlServerConfig)
        : null;
  const docObj =
    r.documentStoreConfig && typeof r.documentStoreConfig === 'object'
      ? asRecord(r.documentStoreConfig)
      : r.DocumentStoreConfig && typeof r.DocumentStoreConfig === 'object'
        ? asRecord(r.DocumentStoreConfig)
        : null;
  const secretRaw = asRecord(r.secretSummary ?? r.SecretSummary);
  const lastTestRaw = asRecord(r.lastTestResult ?? r.LastTestResult);

  const restApiConfig: RestApiConfigDto | null = restObj
    ? {
        baseUrl: readString(restObj, 'baseUrl', 'BaseUrl') ?? '',
        swaggerDocumentUrl: readString(
          restObj,
          'swaggerDocumentUrl',
          'SwaggerDocumentUrl',
          'swaggerUrl',
          'SwaggerUrl',
        ),
        healthCheckPath: readString(restObj, 'healthCheckPath', 'HealthCheckPath'),
        authType: normalizeRestAuthType(restObj.authType ?? restObj.AuthType),
        apiKeyHeaderName: readString(restObj, 'apiKeyHeaderName', 'ApiKeyHeaderName'),
        secretStorageType: normalizeSecretStorageType(
          restObj.secretStorageType ?? restObj.SecretStorageType,
        ),
        secretReference: readString(restObj, 'secretReference', 'SecretReference'),
        maskedHint: readString(restObj, 'maskedHint', 'MaskedHint'),
        hasSecret: readBoolean(restObj, false, 'hasSecret', 'HasSecret'),
      }
    : null;

  const sqlServerConfig: SqlServerConfigDto | null = sqlObj
    ? {
        serverHost: readString(sqlObj, 'serverHost', 'ServerHost') ?? '',
        port: readNullableNumber(sqlObj, 'port', 'Port'),
        instanceName: readString(sqlObj, 'instanceName', 'InstanceName'),
        databaseName: readString(sqlObj, 'databaseName', 'DatabaseName') ?? '',
        authType: normalizeSqlAuthType(sqlObj.authType ?? sqlObj.AuthType),
        username: readString(sqlObj, 'username', 'Username'),
        secretStorageType: normalizeSecretStorageType(
          sqlObj.secretStorageType ?? sqlObj.SecretStorageType,
        ),
        secretReference: readString(sqlObj, 'secretReference', 'SecretReference'),
        maskedHint: readString(sqlObj, 'maskedHint', 'MaskedHint'),
        hasSecret: readBoolean(sqlObj, false, 'hasSecret', 'HasSecret'),
        encryptConnection: readBoolean(
          sqlObj,
          readBoolean(sqlObj, true, 'encrypt', 'Encrypt'),
          'encryptConnection',
          'EncryptConnection',
        ),
        trustServerCertificate: readBoolean(
          sqlObj,
          false,
          'trustServerCertificate',
          'TrustServerCertificate',
        ),
        readOnlyPermissionVerified: readNullableBoolean(
          sqlObj,
          'readOnlyPermissionVerified',
          'ReadOnlyPermissionVerified',
        ),
      }
    : null;

  const documentStoreConfig: DocumentStoreConfigDto | null = docObj
    ? {
        knowledgeCategoryCode: readString(
          docObj,
          'knowledgeCategoryCode',
          'KnowledgeCategoryCode',
        ),
        collectionName: readString(docObj, 'collectionName', 'CollectionName'),
        notes: readString(docObj, 'notes', 'Notes'),
        storageMode: 'PlannedStage08',
      }
    : null;

  const configSecretSource = restApiConfig ?? sqlServerConfig;

  return {
    publicId: readString(r, 'publicId', 'PublicId') ?? '',
    systemPublicId: readString(r, 'systemPublicId', 'SystemPublicId') ?? '',
    systemCode: readString(r, 'systemCode', 'SystemCode') ?? '',
    systemName: readString(r, 'systemName', 'SystemName') ?? '',
    systemIsEnabled: readBoolean(r, true, 'systemIsEnabled', 'SystemIsEnabled'),
    code: readString(r, 'code', 'Code') ?? '',
    name: readString(r, 'name', 'Name') ?? '',
    sourceType: normalizeSourceType(r.sourceType ?? r.SourceType),
    description: readString(r, 'description', 'Description'),
    timeoutSeconds: readNumber(r, 30, 'timeoutSeconds', 'TimeoutSeconds'),
    displayOrder: readNumber(r, 0, 'displayOrder', 'DisplayOrder'),
    isEnabled: readBoolean(r, false, 'isEnabled', 'IsEnabled'),
    isDeleted: readBoolean(r, false, 'isDeleted', 'IsDeleted'),
    deletedAt: readString(r, 'deletedAt', 'DeletedAt'),
    deletedByEmployeeCode: readString(r, 'deletedByEmployeeCode', 'DeletedByEmployeeCode'),
    assignedAgentCount: readNumber(r, 0, 'assignedAgentCount', 'AssignedAgentCount'),
    restApiConfig,
    sqlServerConfig,
    documentStoreConfig,
    secretSummary: {
      secretStorageType: normalizeSecretStorageType(
        configSecretSource?.secretStorageType ??
          secretRaw.secretStorageType ??
          secretRaw.SecretStorageType ??
          r.secretStorageType ??
          r.SecretStorageType,
      ),
      hasSecret:
        configSecretSource?.hasSecret ??
        readBoolean(
          secretRaw,
          readBoolean(r, false, 'hasSecret', 'HasSecret'),
          'hasSecret',
          'HasSecret',
        ),
      maskedHint:
        configSecretSource?.maskedHint ??
        readString(secretRaw, 'maskedHint', 'MaskedHint') ??
        readString(r, 'maskedHint', 'MaskedHint'),
      secretReference:
        configSecretSource?.secretReference ??
        readString(secretRaw, 'secretReference', 'SecretReference') ??
        readString(r, 'secretReference', 'SecretReference'),
    },
    lastTestStatus: normalizeTestStatus(
      r.lastConnectionTestStatus ??
        r.LastConnectionTestStatus ??
        r.lastTestStatus ??
        r.LastTestStatus ??
        lastTestRaw.status ??
        lastTestRaw.Status,
    ),
    lastTestMessage:
      readString(
        r,
        'lastConnectionTestMessage',
        'LastConnectionTestMessage',
        'lastTestMessage',
        'LastTestMessage',
      ) ?? readString(lastTestRaw, 'message', 'Message'),
    lastTestResponseTimeMs:
      readNullableNumber(
        r,
        'lastConnectionTestDurationMs',
        'LastConnectionTestDurationMs',
        'lastTestResponseTimeMs',
        'LastTestResponseTimeMs',
      ) ?? readNullableNumber(lastTestRaw, 'durationMs', 'DurationMs', 'responseTimeMs', 'ResponseTimeMs'),
    lastTestedAt:
      readString(
        r,
        'lastConnectionTestedAt',
        'LastConnectionTestedAt',
        'lastTestedAt',
        'LastTestedAt',
      ) ?? readString(lastTestRaw, 'testedAt', 'TestedAt'),
    lastReadOnlyPermissionVerified:
      sqlServerConfig?.readOnlyPermissionVerified ??
      readNullableBoolean(r, 'lastReadOnlyPermissionVerified', 'LastReadOnlyPermissionVerified') ??
      readNullableBoolean(lastTestRaw, 'readOnlyPermissionVerified', 'ReadOnlyPermissionVerified'),
    createdAt: readString(r, 'createdAt', 'CreatedAt') ?? '',
    updatedAt: readString(r, 'updatedAt', 'UpdatedAt') ?? '',
    createdByEmployeeCode: readString(r, 'createdByEmployeeCode', 'CreatedByEmployeeCode'),
    updatedByEmployeeCode: readString(r, 'updatedByEmployeeCode', 'UpdatedByEmployeeCode'),
    createdByEmployeeName: readString(r, 'createdByEmployeeName', 'CreatedByEmployeeName'),
    updatedByEmployeeName: readString(r, 'updatedByEmployeeName', 'UpdatedByEmployeeName'),
  };
}

function normalizePaged<T>(raw: unknown, itemMapper: (item: unknown) => T): PagedResultDto<T> {
  const r = asRecord(raw);
  const itemsRaw = Array.isArray(r.items)
    ? r.items
    : Array.isArray(r.Items)
      ? r.Items
      : Array.isArray(raw)
        ? raw
        : [];
  const items = itemsRaw.map(itemMapper);
  const totalCount = readNumber(r, items.length, 'totalCount', 'TotalCount');
  const page = readNumber(r, 1, 'page', 'Page');
  const pageSize = readNumber(r, items.length || 20, 'pageSize', 'PageSize');
  const totalPages = readNumber(
    r,
    pageSize > 0 ? Math.max(1, Math.ceil(totalCount / pageSize)) : 1,
    'totalPages',
    'TotalPages',
  );
  return {
    items,
    page,
    pageSize,
    totalCount,
    totalPages,
    hasNextPage: readBoolean(r, page < totalPages, 'hasNextPage', 'HasNextPage'),
  };
}

function normalizeTestResult(raw: unknown): DataSourceConnectionTestResultDto {
  const r = asRecord(raw);
  const status = normalizeTestStatus(r.status ?? r.Status);
  return {
    isSuccess: readBoolean(r, status === 'Succeeded', 'isSuccess', 'IsSuccess'),
    status,
    responseTimeMs: readNullableNumber(
      r,
      'durationMs',
      'DurationMs',
      'responseTimeMs',
      'ResponseTimeMs',
    ),
    testedAt: readString(r, 'testedAt', 'TestedAt'),
    message: readString(r, 'message', 'Message'),
    readOnlyPermissionVerified: readNullableBoolean(
      r,
      'readOnlyPermissionVerified',
      'ReadOnlyPermissionVerified',
    ),
  };
}

function normalizeAgentUsage(raw: unknown): DataSourceAgentUsageDto {
  const r = asRecord(raw);
  const isEnabled = readBoolean(r, false, 'agentIsEnabled', 'AgentIsEnabled', 'isEnabled', 'IsEnabled');
  const isDeleted = readBoolean(r, false, 'agentIsDeleted', 'AgentIsDeleted', 'isDeleted', 'IsDeleted');
  return {
    agentPublicId: readString(r, 'agentPublicId', 'AgentPublicId', 'publicId', 'PublicId') ?? '',
    code: readString(r, 'agentCode', 'AgentCode', 'code', 'Code') ?? '',
    name: readString(r, 'agentName', 'AgentName', 'name', 'Name') ?? '',
    icon: readString(r, 'icon', 'Icon'),
    isEnabled,
    isDeleted,
    isEffectivelyAvailable: readBoolean(
      r,
      isEnabled && !isDeleted,
      'isEffectivelyAvailable',
      'IsEffectivelyAvailable',
    ),
    assignedAt: readString(r, 'assignedAt', 'AssignedAt'),
    assignedByEmployeeCode: readString(r, 'assignedByEmployeeCode', 'AssignedByEmployeeCode'),
  };
}

function normalizeAgentDataSourceItem(raw: unknown): AgentDataSourceItemDto {
  const r = asRecord(raw);
  return {
    dataSourcePublicId:
      readString(r, 'dataSourcePublicId', 'DataSourcePublicId', 'publicId', 'PublicId') ?? '',
    systemPublicId: readString(r, 'systemPublicId', 'SystemPublicId') ?? '',
    systemCode: readString(r, 'systemCode', 'SystemCode') ?? '',
    systemName: readString(r, 'systemName', 'SystemName') ?? '',
    systemIsEnabled: readBoolean(r, true, 'systemIsEnabled', 'SystemIsEnabled'),
    code: readString(r, 'code', 'Code') ?? '',
    name: readString(r, 'name', 'Name') ?? '',
    sourceType: normalizeSourceType(r.sourceType ?? r.SourceType),
    description: readString(r, 'description', 'Description'),
    isEnabled: readBoolean(
      r,
      false,
      'dataSourceIsEnabled',
      'DataSourceIsEnabled',
      'isEnabled',
      'IsEnabled',
    ),
    isDeleted: readBoolean(r, false, 'isDeleted', 'IsDeleted'),
    agentIsEnabled: readBoolean(r, true, 'agentIsEnabled', 'AgentIsEnabled'),
    isAssigned: readBoolean(r, false, 'isAssigned', 'IsAssigned'),
    isEffectivelyAvailable: readBoolean(
      r,
      false,
      'isEffectivelyAvailable',
      'IsEffectivelyAvailable',
    ),
    lastTestStatus: normalizeTestStatus(
      r.lastConnectionTestStatus ??
        r.LastConnectionTestStatus ??
        r.lastTestStatus ??
        r.LastTestStatus,
    ),
    assignedAt: readString(r, 'assignedAt', 'AssignedAt'),
    assignedByEmployeeCode: readString(r, 'assignedByEmployeeCode', 'AssignedByEmployeeCode'),
  };
}

function normalizeBatchResult(raw: unknown): BatchDataSourceAllocationResultDto {
  const r = asRecord(raw);
  const failuresRaw = Array.isArray(r.failures)
    ? r.failures
    : Array.isArray(r.Failures)
      ? r.Failures
      : [];
  const failures: BatchDataSourceFailureDto[] = failuresRaw.map((item) => {
    const f = asRecord(item);
    return {
      dataSourcePublicId: readString(f, 'dataSourcePublicId', 'DataSourcePublicId') ?? '',
      code: readString(f, 'code', 'Code'),
      name: readString(f, 'name', 'Name'),
      reason: readString(f, 'reason', 'Reason') ?? 'Không thể xử lý nguồn dữ liệu này.',
    };
  });
  return {
    requestedCount: readNumber(r, 0, 'requestedCount', 'RequestedCount'),
    succeededCount: readNumber(r, 0, 'succeededCount', 'SucceededCount'),
    skippedCount: readNumber(r, 0, 'skippedCount', 'SkippedCount'),
    failedCount: readNumber(r, failures.length, 'failedCount', 'FailedCount'),
    failures,
  };
}

// ============================================================
// SERVICE — 23 ENDPOINTS (Groups A, B, C)
// ============================================================

export const aiSystemsDataSourcesService = {
  // ---------------- GROUP A: BUSINESS SYSTEMS (8 APIs) ----------------

  async getSystems(
    params: GetSystemsParams = {},
    signal?: AbortSignal,
  ): Promise<PagedResultDto<BusinessSystemDto>> {
    const query: Record<string, unknown> = {
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 20,
      includeDeleted: params.includeDeleted ?? false,
    };
    if (params.search && params.search.trim()) query.search = params.search.trim();
    if (typeof params.isEnabled === 'boolean') query.isEnabled = params.isEnabled;

    const { data } = await vaiHttpClient.get('/settings/ai/systems', {
      params: query,
      signal,
    });
    return normalizePaged(data, normalizeSystem);
  },

  async getAllActiveSystems(signal?: AbortSignal): Promise<BusinessSystemDto[]> {
    const all: BusinessSystemDto[] = [];
    let page = 1;
    const pageSize = 100;
    while (page <= 20) {
      const res = await this.getSystems(
        { page, pageSize, includeDeleted: false },
        signal,
      );
      all.push(...res.items.filter((item) => !item.isDeleted));
      if (!res.hasNextPage || res.items.length === 0) break;
      page += 1;
    }
    return all;
  },

  async getSystemDetail(publicId: string, signal?: AbortSignal): Promise<BusinessSystemDto> {
    const { data } = await vaiHttpClient.get(`/settings/ai/systems/${publicId}`, { signal });
    return normalizeSystem(data);
  },

  async createSystem(payload: CreateBusinessSystemRequestDto): Promise<BusinessSystemDto> {
    const { data } = await vaiHttpClient.post('/settings/ai/systems', payload);
    return normalizeSystem(data);
  },

  async updateSystem(
    publicId: string,
    payload: UpdateBusinessSystemRequestDto,
  ): Promise<BusinessSystemDto> {
    const { data } = await vaiHttpClient.put(`/settings/ai/systems/${publicId}`, payload);
    return normalizeSystem(data);
  },

  async updateSystemStatus(publicId: string, isEnabled: boolean): Promise<BusinessSystemDto | null> {
    const res = await vaiHttpClient.patch(`/settings/ai/systems/${publicId}/status`, { isEnabled });
    if (res.status === 204 || !res.data) return null;
    return normalizeSystem(res.data);
  },

  async reorderSystems(items: ReorderItemDto[]): Promise<void> {
    await vaiHttpClient.patch('/settings/ai/systems/reorder', { items });
  },

  async deleteSystem(publicId: string): Promise<void> {
    await vaiHttpClient.delete(`/settings/ai/systems/${publicId}`);
  },

  async restoreSystem(publicId: string): Promise<BusinessSystemDto> {
    const { data } = await vaiHttpClient.post(`/settings/ai/systems/${publicId}/restore`);
    return normalizeSystem(data);
  },

  // ---------------- GROUP B: DATA SOURCES (11 APIs) ----------------

  async getDataSources(
    params: GetDataSourcesParams = {},
    signal?: AbortSignal,
  ): Promise<PagedResultDto<DataSourceDto>> {
    const query: Record<string, unknown> = {
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 20,
      includeDeleted: params.includeDeleted ?? false,
    };
    if (params.search && params.search.trim()) query.search = params.search.trim();
    if (params.systemPublicId) query.systemPublicId = params.systemPublicId;
    if (params.sourceType) query.sourceType = params.sourceType;
    if (typeof params.isEnabled === 'boolean') query.isEnabled = params.isEnabled;

    const { data } = await vaiHttpClient.get('/settings/ai/data-sources', {
      params: query,
      signal,
    });
    return normalizePaged(data, normalizeDataSource);
  },

  async getAllActiveDataSourcesBySystem(
    systemPublicId: string,
    signal?: AbortSignal,
  ): Promise<DataSourceDto[]> {
    const all: DataSourceDto[] = [];
    let page = 1;
    const pageSize = 100;
    while (page <= 20) {
      const res = await this.getDataSources(
        { page, pageSize, systemPublicId, includeDeleted: false },
        signal,
      );
      all.push(...res.items.filter((item) => !item.isDeleted));
      if (!res.hasNextPage || res.items.length === 0) break;
      page += 1;
    }
    return all;
  },

  async getDataSourceDetail(publicId: string, signal?: AbortSignal): Promise<DataSourceDto> {
    const { data } = await vaiHttpClient.get(`/settings/ai/data-sources/${publicId}`, { signal });
    return normalizeDataSource(data);
  },

  async createDataSource(payload: CreateDataSourceRequestDto): Promise<DataSourceDto> {
    const { data } = await vaiHttpClient.post('/settings/ai/data-sources', payload);
    return normalizeDataSource(data);
  },

  async updateDataSource(
    publicId: string,
    payload: UpdateDataSourceRequestDto,
  ): Promise<DataSourceDto> {
    const { data } = await vaiHttpClient.put(`/settings/ai/data-sources/${publicId}`, payload);
    return normalizeDataSource(data);
  },

  async updateDataSourceSecret(
    publicId: string,
    payload: UpdateDataSourceSecretRequestDto,
  ): Promise<DataSourceDto | null> {
    const res = await vaiHttpClient.put(`/settings/ai/data-sources/${publicId}/secret`, payload);
    if (res.status === 204 || !res.data) return null;
    return normalizeDataSource(res.data);
  },

  async updateDataSourceStatus(
    publicId: string,
    isEnabled: boolean,
  ): Promise<DataSourceDto | null> {
    const res = await vaiHttpClient.patch(`/settings/ai/data-sources/${publicId}/status`, {
      isEnabled,
    });
    if (res.status === 204 || !res.data) return null;
    return normalizeDataSource(res.data);
  },

  async reorderDataSources(systemPublicId: string, items: ReorderItemDto[]): Promise<void> {
    await vaiHttpClient.patch('/settings/ai/data-sources/reorder', {
      systemPublicId,
      dataSourcePublicIds: items.map((item) => item.publicId),
    });
  },

  async deleteDataSource(publicId: string): Promise<void> {
    await vaiHttpClient.delete(`/settings/ai/data-sources/${publicId}`);
  },

  async restoreDataSource(publicId: string): Promise<DataSourceDto> {
    const { data } = await vaiHttpClient.post(`/settings/ai/data-sources/${publicId}/restore`);
    return normalizeDataSource(data);
  },

  async testDataSourceConnection(publicId: string): Promise<DataSourceConnectionTestResultDto> {
    const { data } = await vaiHttpClient.post(
      `/settings/ai/data-sources/${publicId}/test-connection`,
    );
    return normalizeTestResult(data);
  },

  async getDataSourceAgents(
    publicId: string,
    signal?: AbortSignal,
  ): Promise<DataSourceAgentUsageDto[]> {
    const { data } = await vaiHttpClient.get(`/settings/ai/data-sources/${publicId}/agents`, {
      signal,
    });
    const list = Array.isArray(data)
      ? data
      : Array.isArray(asRecord(data).items)
        ? (asRecord(data).items as unknown[])
        : Array.isArray(asRecord(data).Items)
          ? (asRecord(data).Items as unknown[])
          : [];
    return list.map(normalizeAgentUsage);
  },

  // ---------------- GROUP C: AGENT <-> DATA SOURCE ALLOCATION (4 APIs) ----------------

  async getAgentAssignedDataSources(
    agentPublicId: string,
    params: GetAgentDataSourcesParams = {},
    signal?: AbortSignal,
  ): Promise<AgentDataSourcesListResponseDto> {
    const query: Record<string, unknown> = {
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 20,
    };
    if (params.search && params.search.trim()) query.search = params.search.trim();
    if (params.systemPublicId) query.systemPublicId = params.systemPublicId;
    if (params.sourceType) query.sourceType = params.sourceType;
    if (typeof params.isEnabled === 'boolean') query.isEnabled = params.isEnabled;

    const { data } = await vaiHttpClient.get(
      `/settings/ai/agents/${agentPublicId}/data-sources/assigned`,
      { params: query, signal },
    );
    const paged = normalizePaged(data, normalizeAgentDataSourceItem);
    const r = asRecord(data);
    const totalFiltered = readNullableNumber(r, 'totalFilteredCount', 'TotalFilteredCount');
    return {
      ...paged,
      totalCount: totalFiltered ?? paged.totalCount,
      totalAssignedCount: readNullableNumber(r, 'totalAssignedCount', 'TotalAssignedCount'),
      totalUnassignedCount: readNullableNumber(r, 'totalUnassignedCount', 'TotalUnassignedCount'),
    };
  },

  async getAgentUnassignedDataSources(
    agentPublicId: string,
    params: GetAgentDataSourcesParams = {},
    signal?: AbortSignal,
  ): Promise<AgentDataSourcesListResponseDto> {
    const query: Record<string, unknown> = {
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 20,
    };
    if (params.search && params.search.trim()) query.search = params.search.trim();
    if (params.systemPublicId) query.systemPublicId = params.systemPublicId;
    if (params.sourceType) query.sourceType = params.sourceType;
    if (typeof params.isEnabled === 'boolean') query.isEnabled = params.isEnabled;

    const { data } = await vaiHttpClient.get(
      `/settings/ai/agents/${agentPublicId}/data-sources/unassigned`,
      { params: query, signal },
    );
    const paged = normalizePaged(data, normalizeAgentDataSourceItem);
    const r = asRecord(data);
    const totalFiltered = readNullableNumber(r, 'totalFilteredCount', 'TotalFilteredCount');
    return {
      ...paged,
      totalCount: totalFiltered ?? paged.totalCount,
      totalAssignedCount: readNullableNumber(r, 'totalAssignedCount', 'TotalAssignedCount'),
      totalUnassignedCount: readNullableNumber(r, 'totalUnassignedCount', 'TotalUnassignedCount'),
    };
  },

  async assignAgentDataSources(
    agentPublicId: string,
    dataSourcePublicIds: string[],
  ): Promise<BatchDataSourceAllocationResultDto> {
    const { data } = await vaiHttpClient.post(
      `/settings/ai/agents/${agentPublicId}/data-sources/assign`,
      { dataSourcePublicIds },
    );
    return normalizeBatchResult(data);
  },

  async revokeAgentDataSources(
    agentPublicId: string,
    dataSourcePublicIds: string[],
  ): Promise<BatchDataSourceAllocationResultDto> {
    const { data } = await vaiHttpClient.post(
      `/settings/ai/agents/${agentPublicId}/data-sources/revoke`,
      { dataSourcePublicIds },
    );
    return normalizeBatchResult(data);
  },
};
