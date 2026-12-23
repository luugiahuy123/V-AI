import { ApiRequestError, vaiHttpClient } from '@/lib/axios';

export interface QueryContextPreviewRequestDto {
  agentPublicId: string;
  question: string;
  priorUserQuestions: string[];
}

export type QueryContextStatusKey =
  | 'ContextReady'
  | 'MissingKnowledge'
  | 'MissingRelationship'
  | 'MissingEnumMapping'
  | 'AmbiguousQuestion'
  | 'AuthorizationPending'
  | 'AccessDenied'
  | 'UnsupportedQuery'
  | 'KnowledgeConflict';

export interface QueryContextStatusMeta {
  label: string;
  variant: 'success' | 'warning' | 'danger' | 'primary' | 'default';
  description: string;
}

export const QUERY_CONTEXT_STATUS_META: Record<QueryContextStatusKey, QueryContextStatusMeta> = {
  ContextReady: {
    label: 'Đã đủ kiến thức',
    variant: 'success',
    description: 'Đã thu thập đủ kiến thức nghiệp vụ, bảng dữ liệu và quan hệ để xử lý câu hỏi.',
  },
  MissingKnowledge: {
    label: 'Thiếu kiến thức',
    variant: 'warning',
    description: 'Chưa tìm thấy đầy đủ quy tắc, công thức hoặc thuật ngữ nghiệp vụ liên quan.',
  },
  MissingRelationship: {
    label: 'Thiếu quan hệ dữ liệu',
    variant: 'warning',
    description: 'Thiếu khai báo liên kết JOIN giữa các bảng dữ liệu liên quan.',
  },
  MissingEnumMapping: {
    label: 'Thiếu định nghĩa trạng thái',
    variant: 'warning',
    description: 'Thiếu ánh xạ giá trị Enum / Status Mapping cho cột điều kiện.',
  },
  AmbiguousQuestion: {
    label: 'Câu hỏi chưa rõ ràng',
    variant: 'warning',
    description: 'Câu hỏi có thể hiểu theo nhiều nghĩa hoặc thiếu phạm vi cụ thể.',
  },
  AuthorizationPending: {
    label: 'Chờ cấu hình phân quyền dữ liệu',
    variant: 'primary',
    description:
      'Đây không phải lỗi hệ thống. Cấu trúc kiến thức đã nhận diện xong, đang chờ hoàn tất cấu hình phân quyền dữ liệu ở giai đoạn tiếp theo.',
  },
  AccessDenied: {
    label: 'Không có quyền truy cập',
    variant: 'danger',
    description: 'Người dùng hoặc trợ lý không có quyền truy cập dữ liệu liên quan.',
  },
  UnsupportedQuery: {
    label: 'Chưa hỗ trợ truy vấn',
    variant: 'warning',
    description: 'Loại câu hỏi này hiện chưa nằm trong phạm vi hỗ trợ truy vấn của hệ thống.',
  },
  KnowledgeConflict: {
    label: 'Xung đột kiến thức',
    variant: 'danger',
    description: 'Phát hiện nhiều mục kiến thức có quy tắc hoặc định nghĩa mâu thuẫn nhau.',
  },
};

export function getQueryContextStatusMeta(status?: string | null): QueryContextStatusMeta {
  if (!status) {
    return {
      label: 'Không xác định',
      variant: 'default',
      description: 'Máy chủ không trả về trạng thái phân tích.',
    };
  }
  const matchedKey = (Object.keys(QUERY_CONTEXT_STATUS_META) as QueryContextStatusKey[]).find(
    (k) => k.toLowerCase() === status.trim().toLowerCase(),
  );
  if (matchedKey) return QUERY_CONTEXT_STATUS_META[matchedKey];
  return {
    label: status,
    variant: 'default',
    description: 'Trạng thái phân tích trả về từ máy chủ.',
  };
}

const QUESTION_CATEGORY_LABELS: Record<string, string> = {
  LiveDataQuery: 'Truy vấn dữ liệu thực tế',
  DataQuery: 'Truy vấn dữ liệu',
  OperationalData: 'Dữ liệu vận hành',
  BusinessRule: 'Hỏi quy tắc nghiệp vụ',
  BusinessRuleQuestion: 'Hỏi quy tắc nghiệp vụ',
  PolicyQuestion: 'Hỏi chính sách / quy định',
  Hybrid: 'Kết hợp nghiệp vụ & dữ liệu',
  General: 'Câu hỏi chung',
  OutOfScope: 'Ngoài phạm vi hỗ trợ',
  ClarificationNeeded: 'Cần làm rõ thêm',
};

export function getQuestionCategoryLabel(category?: string | null): string {
  if (!category) return '—';
  const normalized = category.trim().toLowerCase();
  const matched = Object.entries(QUESTION_CATEGORY_LABELS).find(
    ([key]) => key.toLowerCase() === normalized,
  );
  return matched ? matched[1] : category;
}

const VERIFICATION_LEVEL_LABELS: Record<string, string> = {
  VerifiedFromSource: 'Đã xác minh từ mã nguồn',
  InferredNeedsReview: 'Cần xác minh nghiệp vụ',
  BusinessConfirmed: 'Đã xác nhận nghiệp vụ',
};

export function getVerificationLevelLabel(level?: string | null): string {
  if (!level) return '—';
  const normalized = level.trim().toLowerCase();
  const matched = Object.entries(VERIFICATION_LEVEL_LABELS).find(
    ([key]) => key.toLowerCase() === normalized,
  );
  return matched ? matched[1] : level;
}

const CERTAINTY_LABELS: Record<string, string> = {
  High: 'Độ tin cậy cao',
  Medium: 'Độ tin cậy trung bình',
  Low: 'Độ tin cậy thấp',
  Verified: 'Đã xác minh',
  Inferred: 'Suy luận',
};

export function getCertaintyLabel(certainty?: string | null): string {
  if (!certainty) return '';
  const normalized = certainty.trim().toLowerCase();
  const matched = Object.entries(CERTAINTY_LABELS).find(
    ([key]) => key.toLowerCase() === normalized,
  );
  return matched ? matched[1] : certainty;
}

// ============================================================
// Swagger DTOs (khớp 100% QueryKnowledgeContext và 18 schema con)
// ============================================================

export interface ChatAllowedSystemDto {
  businessSystemId: number;
  businessSystemPublicId: string;
  systemCode: string | null;
  systemName: string | null;
  qdrantCollectionName: string | null;
}

export interface ChatAllowedDataSourceDto {
  dataSourceId: number;
  dataSourcePublicId: string;
  dataSourceCode: string | null;
  dataSourceName: string | null;
  sourceType: string | null;
  businessSystemId: number;
  systemCode: string | null;
}

export interface ChatDataScopePolicy {
  userId: number;
  employeeCode: string | null;
  requiresSourceRowLevelAuthorization: boolean;
  allowedSystemCodes: string[];
  allowedDataSourceCodes: string[];
}

export interface ChatRuntimeCapabilities {
  canRetrieveBusinessKnowledge: boolean;
  canExecuteSql: boolean;
  canCallBusinessApi: boolean;
  canExecuteLiveDataQuery: boolean;
}

export interface ChatAgentContext {
  userId: number;
  employeeCode: string | null;
  isAgentBound: boolean;
  canViewTechnicalDetails: boolean;
  agentId: number | null;
  agentPublicId: string | null;
  agentCode: string | null;
  agentName: string | null;
  instructions: string | null;
  supportedScope: string | null;
  unsupportedScope: string | null;
  allowedSystems: ChatAllowedSystemDto[];
  allowedDataSources: ChatAllowedDataSourceDto[];
  allowedCollections: string[];
  dataScopePolicy: ChatDataScopePolicy | null;
  runtimeCapabilities: ChatRuntimeCapabilities | null;
}

export interface QueryContextBusinessDomainDto {
  id: number;
  publicId: string;
  businessCode: string | null;
  systemCode: string | null;
  moduleCode: string | null;
  name: string | null;
  description: string | null;
  version: string | null;
  certainty: string | null;
}

export interface QueryContextBusinessRuleDto {
  id: number;
  publicId: string;
  knowledgeCode: string | null;
  title: string | null;
  knowledgeType: string | null;
  systemCode: string | null;
  description: string | null;
  businessRule: string | null;
  formula: string | null;
  applicableConditions: string[];
  exceptions: string[];
  version: number | null;
  certainty: string | null;
}

export interface QueryContextPatternDto {
  id: number;
  publicId: string;
  patternCode: string | null;
  title: string | null;
  systemCode: string | null;
  sqlReferenceType: string | null;
  cannotReproduceFullyInSql: boolean;
  dataSourceCodes: string[];
  tablesAndViews: string[];
  requiredColumns: string[];
  joins: string[];
  filterConditions: string[];
  groupBy: string[];
  aggregates: string[];
  orderBy: string[];
  exclusionConditions: string[];
  timeConditions: string[];
  approvalStatusConditions: string[];
  calculationFormula: string | null;
  roundingRule: string | null;
  unit: string | null;
  sourceAuthorizationLogic: string | null;
  postQueryProcessingLogic: string | null;
  inputParametersJson: string | null;
  outputFieldsJson: string | null;
  version: number | null;
  certainty: string | null;
}

export interface QueryContextTableDto {
  id: number;
  publicId: string;
  dataSourceId: number;
  systemCode: string | null;
  dataSourceCode: string | null;
  schemaName: string | null;
  objectName: string | null;
  objectType: string | null;
  businessMeaning: string | null;
  primaryKeys: string[];
  defaultFilterConditions: string[];
  softDeleteRule: string | null;
  statusMappingsJson: string | null;
  version: string | null;
  expansionDepth: number | null;
  certainty: string | null;
}

export interface QueryContextColumnDto {
  systemCode: string | null;
  dataSourceCode: string | null;
  schemaName: string | null;
  tableName: string | null;
  columnName: string | null;
  dataType: string | null;
  isNullable: boolean | null;
  isPrimaryKey: boolean;
  isForeignKey: boolean;
  businessMeaning: string | null;
  sensitivityLevel: string | null;
  maskingRule: string | null;
  filterCondition: string | null;
  unit: string | null;
  hasEnumMappings: boolean;
}

export interface QueryContextRelationshipDto {
  systemCode: string | null;
  dataSourceCode: string | null;
  fromSchema: string | null;
  fromTable: string | null;
  fromColumn: string | null;
  toSchema: string | null;
  toTable: string | null;
  toColumn: string | null;
  cardinality: string | null;
  meaning: string | null;
  certainty: string | null;
}

export interface QueryContextJoinPathDto {
  systemCode: string | null;
  dataSourceCode: string | null;
  fromTable: string | null;
  toTable: string | null;
  hopCount: number | null;
  joinExpressions: string[];
  certainty: string | null;
}

export interface QueryContextEnumMappingDto {
  systemCode: string | null;
  dataSourceCode: string | null;
  schemaName: string | null;
  tableName: string | null;
  columnName: string | null;
  rawMappingJson: string | null;
  sourceKind: string | null;
}

export interface ResolvedTimeConditionDto {
  expressionText: string | null;
  timeZoneId: string | null;
  startDate: string | null;
  endDate: string | null;
  granularity: string | null;
}

export interface QueryContextSensitivitySummaryDto {
  includedColumnCount: number | null;
  excludedSecretForbiddenCount: number | null;
  maskedColumns: string[];
  restrictedColumns: string[];
}

export interface QueryContextAuthorizationRequirementDto {
  agentAuthorized: boolean | null;
  dataSourcesAuthorized: boolean | null;
  requiresSourceRowLevelAuthorization: boolean | null;
  rowLevelAuthorizationConfigured: boolean | null;
  sourceAuthorizationLogics: string[];
  authorizationStatus: string | null;
}

export interface QueryContextMissingInfoDto {
  code: string | null;
  category: string | null;
  message: string | null;
}

export interface QueryContextVersionEvidenceDto {
  objectType: string | null;
  objectCode: string | null;
  version: string | null;
  verificationLevel: string | null;
}

export interface QueryKnowledgeContextDto {
  status: string | null;
  isStructurallyReady: boolean | null;
  buildDurationMs: number | null;
  estimatedContextChars: number | null;
  originalQuestion: string | null;
  resolvedQuestion: string | null;
  conversationContext: string[] | null;
  questionCategory: string | null;
  assistantContext: ChatAgentContext | null;
  authorizedSystems: ChatAllowedSystemDto[] | null;
  authorizedDataSources: ChatAllowedDataSourceDto[] | null;
  selectedBusinessDomains: QueryContextBusinessDomainDto[] | null;
  relevantBusinessRules: QueryContextBusinessRuleDto[] | null;
  relevantQueryPatterns: QueryContextPatternDto[] | null;
  candidateTables: QueryContextTableDto[] | null;
  requiredColumns: QueryContextColumnDto[] | null;
  tableRelationships: QueryContextRelationshipDto[] | null;
  joinPaths: QueryContextJoinPathDto[] | null;
  enumMappings: QueryContextEnumMappingDto[] | null;
  filterConditions: string[] | null;
  aggregationRules: string[] | null;
  dateAndTimeConditions: ResolvedTimeConditionDto[] | null;
  approvalStatusConditions: string[] | null;
  exclusionConditions: string[] | null;
  calculationFormulas: string[] | null;
  postQueryProcessingLogic: string[] | null;
  dataSensitivity: QueryContextSensitivitySummaryDto | null;
  authorizationRequirements: QueryContextAuthorizationRequirementDto | null;
  missingInformation: QueryContextMissingInfoDto[] | null;
  knowledgeVersionAndEvidence: QueryContextVersionEvidenceDto[] | null;
}

export interface EnumMappingEntry {
  key: string;
  meaning: string;
}

export interface GroupedColumnItem {
  column: QueryContextColumnDto;
  enumMappings: QueryContextEnumMappingDto[];
}

export interface GroupedTableWithColumns {
  key: string;
  table: QueryContextTableDto;
  columns: GroupedColumnItem[];
}

export interface GroupedTablesResult {
  tables: GroupedTableWithColumns[];
  orphanColumns: GroupedColumnItem[];
}

export interface QueryContextPreviewErrorInfo {
  message: string;
  status?: number;
  isNotFound: boolean;
}

// ============================================================
// Sanitizers & Helpers
// ============================================================

const SENSITIVE_PATTERN =
  /(secretforbidden|connectionstring|password|secret|apikey|token|credential)/i;

function sanitizeText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (SENSITIVE_PATTERN.test(trimmed) && (trimmed.includes('=') || trimmed.includes('://'))) {
    return '[Đã ẩn thông tin nhạy cảm]';
  }
  return trimmed;
}

function isSecretForbiddenSensitivity(level: string | null): boolean {
  if (!level) return false;
  return level.replace(/[\s_-]/g, '').toLowerCase() === 'secretforbidden';
}

function toNullableNumber(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function toNullableBoolean(val: unknown): boolean | null {
  return typeof val === 'boolean' ? val : null;
}

function toNullableStringArray(val: unknown): string[] | null {
  if (val === null || val === undefined) return null;
  if (!Array.isArray(val)) return null;
  return val
    .map((item) => (typeof item === 'string' ? sanitizeText(item) : null))
    .filter((s): s is string => Boolean(s));
}

function toStringArray(val: unknown): string[] {
  return toNullableStringArray(val) ?? [];
}

function asObj(val: unknown): Record<string, unknown> | null {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

function normalizeAllowedSystems(raw: unknown): ChatAllowedSystemDto[] | null {
  if (raw === null || raw === undefined) return null;
  if (!Array.isArray(raw)) return null;
  return raw
    .map(asObj)
    .filter((o): o is Record<string, unknown> => o !== null)
    .map((o) => ({
      businessSystemId: toNullableNumber(o.businessSystemId) ?? 0,
      businessSystemPublicId: sanitizeText(o.businessSystemPublicId) ?? '',
      systemCode: sanitizeText(o.systemCode),
      systemName: sanitizeText(o.systemName),
      qdrantCollectionName: sanitizeText(o.qdrantCollectionName),
    }));
}

function normalizeAllowedDataSources(raw: unknown): ChatAllowedDataSourceDto[] | null {
  if (raw === null || raw === undefined) return null;
  if (!Array.isArray(raw)) return null;
  return raw
    .map(asObj)
    .filter((o): o is Record<string, unknown> => o !== null)
    .map((o) => ({
      dataSourceId: toNullableNumber(o.dataSourceId) ?? 0,
      dataSourcePublicId: sanitizeText(o.dataSourcePublicId) ?? '',
      dataSourceCode: sanitizeText(o.dataSourceCode),
      dataSourceName: sanitizeText(o.dataSourceName),
      sourceType: sanitizeText(o.sourceType),
      businessSystemId: toNullableNumber(o.businessSystemId) ?? 0,
      systemCode: sanitizeText(o.systemCode),
    }));
}

function normalizeAssistantContext(raw: unknown): ChatAgentContext | null {
  const o = asObj(raw);
  if (!o) return null;
  const scopeObj = asObj(o.dataScopePolicy);
  const capObj = asObj(o.runtimeCapabilities);

  return {
    userId: toNullableNumber(o.userId) ?? 0,
    employeeCode: sanitizeText(o.employeeCode),
    isAgentBound: Boolean(o.isAgentBound),
    canViewTechnicalDetails: Boolean(o.canViewTechnicalDetails),
    agentId: toNullableNumber(o.agentId),
    agentPublicId: sanitizeText(o.agentPublicId),
    agentCode: sanitizeText(o.agentCode),
    agentName: sanitizeText(o.agentName),
    instructions: sanitizeText(o.instructions),
    supportedScope: sanitizeText(o.supportedScope),
    unsupportedScope: sanitizeText(o.unsupportedScope),
    allowedSystems: normalizeAllowedSystems(o.allowedSystems) ?? [],
    allowedDataSources: normalizeAllowedDataSources(o.allowedDataSources) ?? [],
    allowedCollections: toStringArray(o.allowedCollections),
    dataScopePolicy: scopeObj
      ? {
          userId: toNullableNumber(scopeObj.userId) ?? 0,
          employeeCode: sanitizeText(scopeObj.employeeCode),
          requiresSourceRowLevelAuthorization: Boolean(
            scopeObj.requiresSourceRowLevelAuthorization,
          ),
          allowedSystemCodes: toStringArray(scopeObj.allowedSystemCodes),
          allowedDataSourceCodes: toStringArray(scopeObj.allowedDataSourceCodes),
        }
      : null,
    runtimeCapabilities: capObj
      ? {
          canRetrieveBusinessKnowledge: Boolean(capObj.canRetrieveBusinessKnowledge),
          canExecuteSql: Boolean(capObj.canExecuteSql),
          canCallBusinessApi: Boolean(capObj.canCallBusinessApi),
          canExecuteLiveDataQuery: Boolean(capObj.canExecuteLiveDataQuery),
        }
      : null,
  };
}

function normalizeBusinessDomains(raw: unknown): QueryContextBusinessDomainDto[] | null {
  if (raw === null || raw === undefined) return null;
  if (!Array.isArray(raw)) return null;
  return raw
    .map(asObj)
    .filter((o): o is Record<string, unknown> => o !== null)
    .map((o) => ({
      id: toNullableNumber(o.id) ?? 0,
      publicId: sanitizeText(o.publicId) ?? '',
      businessCode: sanitizeText(o.businessCode),
      systemCode: sanitizeText(o.systemCode),
      moduleCode: sanitizeText(o.moduleCode),
      name: sanitizeText(o.name),
      description: sanitizeText(o.description),
      version: sanitizeText(o.version),
      certainty: sanitizeText(o.certainty),
    }));
}

function normalizeBusinessRules(raw: unknown): QueryContextBusinessRuleDto[] | null {
  if (raw === null || raw === undefined) return null;
  if (!Array.isArray(raw)) return null;
  return raw
    .map(asObj)
    .filter((o): o is Record<string, unknown> => o !== null)
    .map((o) => ({
      id: toNullableNumber(o.id) ?? 0,
      publicId: sanitizeText(o.publicId) ?? '',
      knowledgeCode: sanitizeText(o.knowledgeCode),
      title: sanitizeText(o.title),
      knowledgeType: sanitizeText(o.knowledgeType),
      systemCode: sanitizeText(o.systemCode),
      description: sanitizeText(o.description),
      businessRule: sanitizeText(o.businessRule),
      formula: sanitizeText(o.formula),
      applicableConditions: toStringArray(o.applicableConditions),
      exceptions: toStringArray(o.exceptions),
      version: toNullableNumber(o.version),
      certainty: sanitizeText(o.certainty),
    }));
}

function normalizePatterns(raw: unknown): QueryContextPatternDto[] | null {
  if (raw === null || raw === undefined) return null;
  if (!Array.isArray(raw)) return null;
  return raw
    .map(asObj)
    .filter((o): o is Record<string, unknown> => o !== null)
    .map((o) => ({
      id: toNullableNumber(o.id) ?? 0,
      publicId: sanitizeText(o.publicId) ?? '',
      patternCode: sanitizeText(o.patternCode),
      title: sanitizeText(o.title),
      systemCode: sanitizeText(o.systemCode),
      sqlReferenceType: sanitizeText(o.sqlReferenceType),
      cannotReproduceFullyInSql: Boolean(o.cannotReproduceFullyInSql),
      dataSourceCodes: toStringArray(o.dataSourceCodes),
      tablesAndViews: toStringArray(o.tablesAndViews),
      requiredColumns: toStringArray(o.requiredColumns),
      joins: toStringArray(o.joins),
      filterConditions: toStringArray(o.filterConditions),
      groupBy: toStringArray(o.groupBy),
      aggregates: toStringArray(o.aggregates),
      orderBy: toStringArray(o.orderBy),
      exclusionConditions: toStringArray(o.exclusionConditions),
      timeConditions: toStringArray(o.timeConditions),
      approvalStatusConditions: toStringArray(o.approvalStatusConditions),
      calculationFormula: sanitizeText(o.calculationFormula),
      roundingRule: sanitizeText(o.roundingRule),
      unit: sanitizeText(o.unit),
      sourceAuthorizationLogic: sanitizeText(o.sourceAuthorizationLogic),
      postQueryProcessingLogic: sanitizeText(o.postQueryProcessingLogic),
      inputParametersJson: sanitizeText(o.inputParametersJson),
      outputFieldsJson: sanitizeText(o.outputFieldsJson),
      version: toNullableNumber(o.version),
      certainty: sanitizeText(o.certainty),
    }));
}

function normalizeTables(raw: unknown): QueryContextTableDto[] | null {
  if (raw === null || raw === undefined) return null;
  if (!Array.isArray(raw)) return null;
  return raw
    .map(asObj)
    .filter((o): o is Record<string, unknown> => o !== null)
    .map((o) => ({
      id: toNullableNumber(o.id) ?? 0,
      publicId: sanitizeText(o.publicId) ?? '',
      dataSourceId: toNullableNumber(o.dataSourceId) ?? 0,
      systemCode: sanitizeText(o.systemCode),
      dataSourceCode: sanitizeText(o.dataSourceCode),
      schemaName: sanitizeText(o.schemaName),
      objectName: sanitizeText(o.objectName),
      objectType: sanitizeText(o.objectType),
      businessMeaning: sanitizeText(o.businessMeaning),
      primaryKeys: toStringArray(o.primaryKeys),
      defaultFilterConditions: toStringArray(o.defaultFilterConditions),
      softDeleteRule: sanitizeText(o.softDeleteRule),
      statusMappingsJson: sanitizeText(o.statusMappingsJson),
      version: sanitizeText(o.version),
      expansionDepth: toNullableNumber(o.expansionDepth),
      certainty: sanitizeText(o.certainty),
    }));
}

function normalizeColumns(raw: unknown): QueryContextColumnDto[] | null {
  if (raw === null || raw === undefined) return null;
  if (!Array.isArray(raw)) return null;
  const cols: QueryContextColumnDto[] = [];
  for (const item of raw) {
    const o = asObj(item);
    if (!o) continue;
    const sensitivityLevel = sanitizeText(o.sensitivityLevel);
    if (isSecretForbiddenSensitivity(sensitivityLevel)) {
      continue;
    }
    cols.push({
      systemCode: sanitizeText(o.systemCode),
      dataSourceCode: sanitizeText(o.dataSourceCode),
      schemaName: sanitizeText(o.schemaName),
      tableName: sanitizeText(o.tableName),
      columnName: sanitizeText(o.columnName),
      dataType: sanitizeText(o.dataType),
      isNullable: toNullableBoolean(o.isNullable),
      isPrimaryKey: Boolean(o.isPrimaryKey),
      isForeignKey: Boolean(o.isForeignKey),
      businessMeaning: sanitizeText(o.businessMeaning),
      sensitivityLevel,
      maskingRule: sanitizeText(o.maskingRule),
      filterCondition: sanitizeText(o.filterCondition),
      unit: sanitizeText(o.unit),
      hasEnumMappings: Boolean(o.hasEnumMappings),
    });
  }
  return cols;
}

function normalizeRelationships(raw: unknown): QueryContextRelationshipDto[] | null {
  if (raw === null || raw === undefined) return null;
  if (!Array.isArray(raw)) return null;
  return raw
    .map(asObj)
    .filter((o): o is Record<string, unknown> => o !== null)
    .map((o) => ({
      systemCode: sanitizeText(o.systemCode),
      dataSourceCode: sanitizeText(o.dataSourceCode),
      fromSchema: sanitizeText(o.fromSchema),
      fromTable: sanitizeText(o.fromTable),
      fromColumn: sanitizeText(o.fromColumn),
      toSchema: sanitizeText(o.toSchema),
      toTable: sanitizeText(o.toTable),
      toColumn: sanitizeText(o.toColumn),
      cardinality: sanitizeText(o.cardinality),
      meaning: sanitizeText(o.meaning),
      certainty: sanitizeText(o.certainty),
    }));
}

function normalizeJoinPaths(raw: unknown): QueryContextJoinPathDto[] | null {
  if (raw === null || raw === undefined) return null;
  if (!Array.isArray(raw)) return null;
  return raw
    .map(asObj)
    .filter((o): o is Record<string, unknown> => o !== null)
    .map((o) => ({
      systemCode: sanitizeText(o.systemCode),
      dataSourceCode: sanitizeText(o.dataSourceCode),
      fromTable: sanitizeText(o.fromTable),
      toTable: sanitizeText(o.toTable),
      hopCount: toNullableNumber(o.hopCount),
      joinExpressions: toStringArray(o.joinExpressions),
      certainty: sanitizeText(o.certainty),
    }));
}

function normalizeEnumMappings(raw: unknown): QueryContextEnumMappingDto[] | null {
  if (raw === null || raw === undefined) return null;
  if (!Array.isArray(raw)) return null;
  return raw
    .map(asObj)
    .filter((o): o is Record<string, unknown> => o !== null)
    .map((o) => ({
      systemCode: sanitizeText(o.systemCode),
      dataSourceCode: sanitizeText(o.dataSourceCode),
      schemaName: sanitizeText(o.schemaName),
      tableName: sanitizeText(o.tableName),
      columnName: sanitizeText(o.columnName),
      rawMappingJson: sanitizeText(o.rawMappingJson),
      sourceKind: sanitizeText(o.sourceKind),
    }));
}

function normalizeTimeConditions(raw: unknown): ResolvedTimeConditionDto[] | null {
  if (raw === null || raw === undefined) return null;
  if (!Array.isArray(raw)) return null;
  return raw
    .map(asObj)
    .filter((o): o is Record<string, unknown> => o !== null)
    .map((o) => ({
      expressionText: sanitizeText(o.expressionText),
      timeZoneId: sanitizeText(o.timeZoneId),
      startDate: sanitizeText(o.startDate),
      endDate: sanitizeText(o.endDate),
      granularity: sanitizeText(o.granularity),
    }));
}

function normalizeSensitivitySummary(raw: unknown): QueryContextSensitivitySummaryDto | null {
  const o = asObj(raw);
  if (!o) return null;
  return {
    includedColumnCount: toNullableNumber(o.includedColumnCount),
    excludedSecretForbiddenCount: toNullableNumber(o.excludedSecretForbiddenCount),
    maskedColumns: toStringArray(o.maskedColumns),
    restrictedColumns: toStringArray(o.restrictedColumns),
  };
}

function normalizeAuthorizationRequirements(
  raw: unknown,
): QueryContextAuthorizationRequirementDto | null {
  const o = asObj(raw);
  if (!o) return null;
  return {
    agentAuthorized: toNullableBoolean(o.agentAuthorized),
    dataSourcesAuthorized: toNullableBoolean(o.dataSourcesAuthorized),
    requiresSourceRowLevelAuthorization: toNullableBoolean(
      o.requiresSourceRowLevelAuthorization,
    ),
    rowLevelAuthorizationConfigured: toNullableBoolean(o.rowLevelAuthorizationConfigured),
    sourceAuthorizationLogics: toStringArray(o.sourceAuthorizationLogics),
    authorizationStatus: sanitizeText(o.authorizationStatus),
  };
}

function normalizeMissingInfo(raw: unknown): QueryContextMissingInfoDto[] | null {
  if (raw === null || raw === undefined) return null;
  if (!Array.isArray(raw)) return null;
  return raw
    .map(asObj)
    .filter((o): o is Record<string, unknown> => o !== null)
    .map((o) => ({
      code: sanitizeText(o.code),
      category: sanitizeText(o.category),
      message: sanitizeText(o.message),
    }));
}

function normalizeVersionEvidence(raw: unknown): QueryContextVersionEvidenceDto[] | null {
  if (raw === null || raw === undefined) return null;
  if (!Array.isArray(raw)) return null;
  return raw
    .map(asObj)
    .filter((o): o is Record<string, unknown> => o !== null)
    .map((o) => ({
      objectType: sanitizeText(o.objectType),
      objectCode: sanitizeText(o.objectCode),
      version: sanitizeText(o.version),
      verificationLevel: sanitizeText(o.verificationLevel),
    }));
}

function normalizePreviewResponse(raw: unknown): QueryKnowledgeContextDto {
  const root = asObj(raw) ?? {};

  return {
    status: sanitizeText(root.status),
    isStructurallyReady: toNullableBoolean(root.isStructurallyReady),
    buildDurationMs: toNullableNumber(root.buildDurationMs),
    estimatedContextChars: toNullableNumber(root.estimatedContextChars),
    originalQuestion: sanitizeText(root.originalQuestion),
    resolvedQuestion: sanitizeText(root.resolvedQuestion),
    conversationContext: toNullableStringArray(root.conversationContext),
    questionCategory: sanitizeText(root.questionCategory),
    assistantContext: normalizeAssistantContext(root.assistantContext),
    authorizedSystems: normalizeAllowedSystems(root.authorizedSystems),
    authorizedDataSources: normalizeAllowedDataSources(root.authorizedDataSources),
    selectedBusinessDomains: normalizeBusinessDomains(root.selectedBusinessDomains),
    relevantBusinessRules: normalizeBusinessRules(root.relevantBusinessRules),
    relevantQueryPatterns: normalizePatterns(root.relevantQueryPatterns),
    candidateTables: normalizeTables(root.candidateTables),
    requiredColumns: normalizeColumns(root.requiredColumns),
    tableRelationships: normalizeRelationships(root.tableRelationships),
    joinPaths: normalizeJoinPaths(root.joinPaths),
    enumMappings: normalizeEnumMappings(root.enumMappings),
    filterConditions: toNullableStringArray(root.filterConditions),
    aggregationRules: toNullableStringArray(root.aggregationRules),
    dateAndTimeConditions: normalizeTimeConditions(root.dateAndTimeConditions),
    approvalStatusConditions: toNullableStringArray(root.approvalStatusConditions),
    exclusionConditions: toNullableStringArray(root.exclusionConditions),
    calculationFormulas: toNullableStringArray(root.calculationFormulas),
    postQueryProcessingLogic: toNullableStringArray(root.postQueryProcessingLogic),
    dataSensitivity: normalizeSensitivitySummary(root.dataSensitivity),
    authorizationRequirements: normalizeAuthorizationRequirements(root.authorizationRequirements),
    missingInformation: normalizeMissingInfo(root.missingInformation),
    knowledgeVersionAndEvidence: normalizeVersionEvidence(root.knowledgeVersionAndEvidence),
  };
}

// ============================================================
// Grouping & Formatting Utilities
// ============================================================

function makeTableKey(
  systemCode: string | null | undefined,
  dataSourceCode: string | null | undefined,
  schemaName: string | null | undefined,
  tableName: string | null | undefined,
): string {
  return [
    (systemCode ?? '').trim().toLowerCase(),
    (dataSourceCode ?? '').trim().toLowerCase(),
    (schemaName ?? '').trim().toLowerCase(),
    (tableName ?? '').trim().toLowerCase(),
  ].join('::');
}

function makeShortTableKey(
  schemaName: string | null | undefined,
  tableName: string | null | undefined,
): string {
  return [
    (schemaName ?? '').trim().toLowerCase(),
    (tableName ?? '').trim().toLowerCase(),
  ].join('::');
}

export function groupColumnsByTable(
  candidateTables: QueryContextTableDto[] | null,
  requiredColumns: QueryContextColumnDto[] | null,
  enumMappings: QueryContextEnumMappingDto[] | null,
): GroupedTablesResult {
  const tables = candidateTables ?? [];
  const columns = requiredColumns ?? [];
  const enums = enumMappings ?? [];

  const enumMapByFull = new Map<string, QueryContextEnumMappingDto[]>();
  const enumMapByShort = new Map<string, QueryContextEnumMappingDto[]>();

  for (const em of enums) {
    const colKey = (em.columnName ?? '').trim().toLowerCase();
    if (!colKey) continue;
    const fullKey = `${makeTableKey(em.systemCode, em.dataSourceCode, em.schemaName, em.tableName)}::${colKey}`;
    const shortKey = `${makeShortTableKey(em.schemaName, em.tableName)}::${colKey}`;

    const fullList = enumMapByFull.get(fullKey) ?? [];
    fullList.push(em);
    enumMapByFull.set(fullKey, fullList);

    const shortList = enumMapByShort.get(shortKey) ?? [];
    shortList.push(em);
    enumMapByShort.set(shortKey, shortList);
  }

  const groupedTables: GroupedTableWithColumns[] = tables.map((table, idx) => ({
    key: `${makeTableKey(table.systemCode, table.dataSourceCode, table.schemaName, table.objectName)}#${idx}`,
    table,
    columns: [],
  }));

  const fullIndex = new Map<string, GroupedTableWithColumns>();
  const shortIndex = new Map<string, GroupedTableWithColumns>();
  const nameOnlyIndex = new Map<string, GroupedTableWithColumns>();

  for (const entry of groupedTables) {
    const { table } = entry;
    const full = makeTableKey(
      table.systemCode,
      table.dataSourceCode,
      table.schemaName,
      table.objectName,
    );
    const short = makeShortTableKey(table.schemaName, table.objectName);
    const nameOnly = (table.objectName ?? '').trim().toLowerCase();

    if (!fullIndex.has(full)) fullIndex.set(full, entry);
    if (!shortIndex.has(short)) shortIndex.set(short, entry);
    if (nameOnly && !nameOnlyIndex.has(nameOnly)) nameOnlyIndex.set(nameOnly, entry);
  }

  const orphanColumns: GroupedColumnItem[] = [];

  for (const col of columns) {
    const colNameKey = (col.columnName ?? '').trim().toLowerCase();
    const fullColEnumKey = `${makeTableKey(col.systemCode, col.dataSourceCode, col.schemaName, col.tableName)}::${colNameKey}`;
    const shortColEnumKey = `${makeShortTableKey(col.schemaName, col.tableName)}::${colNameKey}`;
    const matchedEnums =
      enumMapByFull.get(fullColEnumKey) ?? enumMapByShort.get(shortColEnumKey) ?? [];

    const item: GroupedColumnItem = {
      column: col,
      enumMappings: matchedEnums,
    };

    const fullTableKey = makeTableKey(
      col.systemCode,
      col.dataSourceCode,
      col.schemaName,
      col.tableName,
    );
    const shortTableKey = makeShortTableKey(col.schemaName, col.tableName);
    const nameOnlyKey = (col.tableName ?? '').trim().toLowerCase();

    const target =
      fullIndex.get(fullTableKey) ??
      shortIndex.get(shortTableKey) ??
      (nameOnlyKey ? nameOnlyIndex.get(nameOnlyKey) : undefined);

    if (target) {
      target.columns.push(item);
    } else {
      orphanColumns.push(item);
    }
  }

  return {
    tables: groupedTables,
    orphanColumns,
  };
}

export function parseRawEnumMappingEntries(rawJson: string | null | undefined): EnumMappingEntry[] {
  if (!rawJson) return [];
  const trimmed = rawJson.trim();
  if (!trimmed) return [];

  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (Array.isArray(parsed)) {
      return parsed
        .map((entry): EnumMappingEntry | null => {
          if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
            const obj = entry as Record<string, unknown>;
            const rawVal = obj.value ?? obj.code ?? obj.key ?? obj.rawValue ?? obj.status;
            const meaningVal =
              obj.meaning ?? obj.label ?? obj.displayName ?? obj.description ?? obj.name;
            const keyStr =
              rawVal !== undefined && rawVal !== null ? String(rawVal) : JSON.stringify(obj);
            const meaningStr =
              meaningVal !== undefined && meaningVal !== null ? String(meaningVal) : '';
            return { key: keyStr, meaning: meaningStr };
          }
          if (entry !== null && entry !== undefined) {
            return { key: String(entry), meaning: '' };
          }
          return null;
        })
        .filter((x): x is EnumMappingEntry => x !== null);
    }
    if (parsed && typeof parsed === 'object') {
      return Object.entries(parsed as Record<string, unknown>).map(([key, val]) => ({
        key,
        meaning:
          val === null || val === undefined
            ? ''
            : typeof val === 'object'
              ? JSON.stringify(val)
              : String(val),
      }));
    }
    return [{ key: String(parsed), meaning: '' }];
  } catch {
    return [{ key: trimmed, meaning: '' }];
  }
}

export function getQueryContextPreviewErrorInfo(err: unknown): QueryContextPreviewErrorInfo {
  if (err instanceof ApiRequestError) {
    if (err.status === 404) {
      return {
        status: 404,
        isNotFound: true,
        message:
          'API phân tích ngữ cảnh truy vấn (/api/admin/knowledge-retrieval/query-context-preview) chưa được kích hoạt trên máy chủ Backend hiện tại.',
      };
    }
    if (err.status === 403) {
      return {
        status: 403,
        isNotFound: false,
        message: 'Chỉ System Admin mới có quyền sử dụng chức năng thử nghiệm phân tích truy vấn.',
      };
    }
    if (err.status === 400) {
      return {
        status: 400,
        isNotFound: false,
        message: err.message || 'Dữ liệu đầu vào chưa hợp lệ. Vui lòng kiểm tra trợ lý và câu hỏi.',
      };
    }
    return {
      status: err.status,
      isNotFound: false,
      message: err.message || 'Không thể phân tích ngữ cảnh truy vấn. Vui lòng thử lại sau.',
    };
  }

  return {
    isNotFound: false,
    message:
      err instanceof Error
        ? err.message
        : 'Không thể phân tích ngữ cảnh truy vấn. Vui lòng thử lại sau.',
  };
}

export const aiQueryContextPreviewService = {
  async preview(
    payload: QueryContextPreviewRequestDto,
    signal?: AbortSignal,
  ): Promise<QueryKnowledgeContextDto> {
    const { data } = await vaiHttpClient.post<unknown>(
      '/admin/knowledge-retrieval/query-context-preview',
      {
        agentPublicId: payload.agentPublicId,
        question: payload.question.trim(),
        priorUserQuestions: payload.priorUserQuestions.map((q) => q.trim()).filter(Boolean),
      },
      { signal },
    );

    return normalizePreviewResponse(data);
  },
};
