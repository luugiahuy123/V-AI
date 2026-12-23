import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Info,
  ShieldAlert,
} from 'lucide-react';
import { Badge, Button, Drawer } from '@/components/ui';
import {
  extractItemVerificationLevel,
  getImportItemErrors,
  getImportItemWarnings,
  isInferredNeedsReview,
  type KnowledgeImportItemPreviewDto,
  type KnowledgeSourceEvidenceDto,
} from '@/services/aiKnowledgeService';
import { toast } from '@/stores/toastStore';
import {
  DiffClassificationBadge,
  JsonMappingView,
  KnowledgePriorityBadge,
  KnowledgeTypeBadge,
  SourceEvidenceList,
  SqlCodeViewer,
  VerificationBadge,
} from './knowledgeUiHelpers';

export interface ImportItemDetailDrawerProps {
  open: boolean;
  item: KnowledgeImportItemPreviewDto | null;
  onClose: () => void;
}

type ComponentKind =
  | 'BusinessDomain'
  | 'BusinessKnowledge'
  | 'DataDictionary'
  | 'QueryPattern'
  | 'Unknown';

const COMPONENT_LABELS: Record<ComponentKind, string> = {
  BusinessDomain: 'Danh mục nghiệp vụ',
  BusinessKnowledge: 'Kiến thức nghiệp vụ',
  DataDictionary: 'Từ điển dữ liệu',
  QueryPattern: 'Mẫu truy vấn',
  Unknown: 'Thành phần kiến thức',
};

function normalizeComponentKind(componentType?: string | null): ComponentKind {
  const lower = (componentType || '').toLowerCase();
  if (lower.includes('domain')) return 'BusinessDomain';
  if (lower.includes('dictionary') || lower.includes('table')) return 'DataDictionary';
  if (lower.includes('pattern') || lower.includes('query')) return 'QueryPattern';
  if (lower.includes('knowledge')) return 'BusinessKnowledge';
  return 'Unknown';
}

function hasAnyMeaningfulValue(obj: Record<string, unknown>): boolean {
  return Object.values(obj).some((v) => {
    if (v === null || v === undefined) return false;
    if (typeof v === 'string') return v.trim().length > 0;
    if (Array.isArray(v)) return v.length > 0;
    if (typeof v === 'object') return Object.keys(v as Record<string, unknown>).length > 0;
    return true;
  });
}

function extractSnapshotRecord(
  componentSnapshot?: unknown,
  legacySnapshot?: unknown,
  snapshotJson?: string | null,
): Record<string, unknown> | null {
  for (const cand of [componentSnapshot, legacySnapshot]) {
    if (cand && typeof cand === 'object' && !Array.isArray(cand)) {
      const rec = cand as Record<string, unknown>;
      if (hasAnyMeaningfulValue(rec)) return rec;
    }
  }
  if (typeof snapshotJson === 'string' && snapshotJson.trim()) {
    try {
      const parsed: unknown = JSON.parse(snapshotJson);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const rec = parsed as Record<string, unknown>;
        if (hasAnyMeaningfulValue(rec)) return rec;
      }
    } catch {
      return null;
    }
  }
  return null;
}

/** Case-insensitive property lookup supporting both camelCase and PascalCase. */
function getProp(rec: Record<string, unknown>, ...keys: string[]): unknown {
  for (const k of keys) {
    if (rec[k] !== undefined && rec[k] !== null) return rec[k];
    const pascal = k.charAt(0).toUpperCase() + k.slice(1);
    if (rec[pascal] !== undefined && rec[pascal] !== null) return rec[pascal];
  }
  const lowerMap = new Map<string, unknown>();
  for (const [rk, rv] of Object.entries(rec)) {
    if (rv !== undefined && rv !== null) lowerMap.set(rk.toLowerCase(), rv);
  }
  for (const k of keys) {
    const found = lowerMap.get(k.toLowerCase());
    if (found !== undefined && found !== null) return found;
  }
  return undefined;
}

function asStr(rec: Record<string, unknown>, ...keys: string[]): string | null {
  const v = getProp(rec, ...keys);
  if (typeof v === 'string' && v.trim() !== '') return v.trim();
  if (typeof v === 'number') return String(v);
  return null;
}

function asBool(rec: Record<string, unknown>, ...keys: string[]): boolean | null {
  const v = getProp(rec, ...keys);
  if (typeof v === 'boolean') return v;
  return null;
}

function asStrArray(rec: Record<string, unknown>, ...keys: string[]): string[] {
  const v = getProp(rec, ...keys);
  if (Array.isArray(v)) {
    return v
      .map((x) => {
        if (typeof x === 'string') return x.trim();
        if (x && typeof x === 'object') {
          const obj = x as Record<string, unknown>;
          const label =
            asStr(obj, 'name', 'columnName', 'code', 'expression', 'condition', 'table') ?? null;
          const desc = asStr(obj, 'description', 'meaning', 'type', 'dataType') ?? null;
          if (label && desc) return `${label} (${desc})`;
          if (label) return label;
          return JSON.stringify(obj);
        }
        return x != null ? String(x) : '';
      })
      .filter(Boolean);
  }
  if (typeof v === 'string' && v.trim() !== '') {
    return [v.trim()];
  }
  return [];
}

function asObjectArray(rec: Record<string, unknown>, ...keys: string[]): Array<Record<string, unknown>> {
  const v = getProp(rec, ...keys);
  if (Array.isArray(v)) {
    return v.filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === 'object');
  }
  if (typeof v === 'string' && v.trim().startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(v);
      if (Array.isArray(parsed)) {
        return parsed.filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === 'object');
      }
    } catch {
      return [];
    }
  }
  return [];
}

function asEvidenceArray(
  rec: Record<string, unknown> | null,
  fallback?: KnowledgeSourceEvidenceDto[] | null,
): KnowledgeSourceEvidenceDto[] {
  if (rec) {
    const raw = getProp(rec, 'sourceEvidence');
    if (Array.isArray(raw) && raw.length > 0) {
      return raw.map((ev) => {
        const obj = ev as Record<string, unknown>;
        return {
          filePath: asStr(obj, 'filePath'),
          symbol: asStr(obj, 'symbol'),
          lineRange: asStr(obj, 'lineRange'),
          excerptSummary: asStr(obj, 'excerptSummary', 'summary'),
        };
      });
    }
  }
  return fallback ?? [];
}

const FieldBlock: React.FC<{ label: string; children: React.ReactNode }> = ({
  label,
  children,
}) => (
  <div className="space-y-1">
    <div className="text-[11px] font-semibold uppercase tracking-wide text-content-secondary">
      {label}
    </div>
    <div className="text-xs text-content-primary whitespace-pre-wrap break-words">{children}</div>
  </div>
);

const BadgeListBlock: React.FC<{
  label: string;
  items: string[];
  variant?: 'default' | 'primary' | 'outline' | 'warning';
}> = ({ label, items, variant = 'outline' }) => {
  if (items.length === 0) return null;
  return (
    <FieldBlock label={label}>
      <div className="flex flex-wrap gap-1.5 pt-0.5">
        {items.map((it, idx) => (
          <Badge key={`${it}-${idx}`} variant={variant} className="whitespace-normal break-words">
            {it}
          </Badge>
        ))}
      </div>
    </FieldBlock>
  );
};

const BulletListBlock: React.FC<{ label: string; items: string[] }> = ({ label, items }) => {
  if (items.length === 0) return null;
  return (
    <FieldBlock label={label}>
      <ul className="list-disc space-y-1 pl-4 text-xs text-content-primary">
        {items.map((it, idx) => (
          <li key={idx} className="whitespace-pre-wrap break-words">
            {it}
          </li>
        ))}
      </ul>
    </FieldBlock>
  );
};

const StructuredIoTable: React.FC<{
  label: string;
  rows: Array<Record<string, unknown>>;
}> = ({ label, rows }) => {
  if (rows.length === 0) return null;
  return (
    <div className="space-y-1.5">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-content-secondary">
        {label} ({rows.length})
      </div>
      <div className="overflow-x-auto rounded-lg border border-border bg-surface">
        <table className="w-full min-w-[480px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-border bg-background/70 font-semibold text-content-secondary">
              <th className="px-2.5 py-2">Tên trường / Tham số</th>
              <th className="px-2.5 py-2">Kiểu dữ liệu</th>
              <th className="px-2.5 py-2 text-center">Bắt buộc</th>
              <th className="px-2.5 py-2">Mô tả / Đơn vị</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r, idx) => {
              const name = asStr(r, 'name', 'fieldName', 'key', 'parameterName') ?? `#${idx + 1}`;
              const dataType = asStr(r, 'dataType', 'type') ?? '—';
              const req = asBool(r, 'required', 'isRequired');
              const desc = asStr(r, 'description', 'meaning', 'label');
              const unit = asStr(r, 'unit');
              const defaultVal = asStr(r, 'defaultValue');
              return (
                <tr key={idx} className="align-top">
                  <td className="px-2.5 py-2 font-mono font-semibold text-content-primary">{name}</td>
                  <td className="px-2.5 py-2 font-mono text-content-secondary">{dataType}</td>
                  <td className="px-2.5 py-2 text-center">
                    {req === null ? '—' : req ? <Badge variant="primary">Có</Badge> : 'Không'}
                  </td>
                  <td className="px-2.5 py-2 text-content-primary whitespace-normal break-words">
                    {desc || '—'}
                    {unit && <span className="ml-1.5 text-content-secondary">(Đơn vị: {unit})</span>}
                    {defaultVal && (
                      <span className="ml-1.5 text-content-secondary">(Mặc định: {defaultVal})</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const ImportItemDetailDrawer: React.FC<ImportItemDetailDrawerProps> = ({
  open,
  item,
  onClose,
}) => {
  const [showRawJson, setShowRawJson] = useState(false);
  const [showBeforeFull, setShowBeforeFull] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);

  const beforeRecord = useMemo(
    () =>
      item
        ? extractSnapshotRecord(
            item.componentBeforeSnapshot,
            item.beforeSnapshot,
            item.beforeSnapshotJson,
          )
        : null,
    [item],
  );
  const afterRecord = useMemo(
    () =>
      item
        ? extractSnapshotRecord(
            item.componentAfterSnapshot,
            item.afterSnapshot,
            item.afterSnapshotJson,
          )
        : null,
    [item],
  );

  if (!item) return null;

  const kind = normalizeComponentKind(item.componentType);
  const diffType = item.diffClassification || '';
  const primarySnapshot = afterRecord ?? beforeRecord;
  const evidences = asEvidenceArray(primarySnapshot, item.sourceEvidence);
  const itemErrors = getImportItemErrors(item);
  const itemWarnings = getImportItemWarnings(item);
  const verificationLevel = extractItemVerificationLevel(item);
  const needsBizConfirm = isInferredNeedsReview(verificationLevel);

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(item, null, 2));
      setCopiedJson(true);
      toast.success('Đã sao chép JSON gốc.');
      window.setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      toast.error('Không thể sao chép JSON.');
    }
  };

  const renderSnapshotBody = (rec: Record<string, unknown>) => {
    if (kind === 'BusinessDomain') {
      const name = asStr(rec, 'name', 'title');
      const code = asStr(rec, 'businessCode', 'knowledgeCode');
      const systemCode = asStr(rec, 'systemCode');
      const moduleCode = asStr(rec, 'moduleCode', 'module');
      const version = asStr(rec, 'version', 'versionLabel');
      const desc = asStr(rec, 'description');
      const keywords = asStrArray(rec, 'keywords');
      const synonyms = asStrArray(rec, 'synonyms', 'aliases');
      const examples = asStrArray(rec, 'exampleQuestions');
      const relatedBiz = asStrArray(rec, 'relatedBusinessCodes');
      const relatedDs = asStrArray(rec, 'relatedDataSourceCodes');
      const verLevel = asStr(rec, 'verificationLevel');

      return (
        <div className="space-y-3 rounded-xl border border-border bg-background/40 p-4">
          <div className="flex flex-wrap items-center gap-2">
            {code && (
              <Badge variant="default" className="font-mono">
                {code}
              </Badge>
            )}
            {systemCode && <Badge variant="outline">Hệ thống: {systemCode}</Badge>}
            {moduleCode && <Badge variant="outline">Phân hệ: {moduleCode}</Badge>}
            {version && <Badge variant="outline">Phiên bản: {version}</Badge>}
            {verLevel && <VerificationBadge value={verLevel} />}
          </div>
          {name && <FieldBlock label="Tên nghiệp vụ">{name}</FieldBlock>}
          {desc && <FieldBlock label="Mô tả nghiệp vụ">{desc}</FieldBlock>}
          <BadgeListBlock label="Từ khóa" items={keywords} variant="primary" />
          <BadgeListBlock label="Từ đồng nghĩa" items={synonyms} />
          <BulletListBlock label="Câu hỏi ví dụ" items={examples} />
          <BadgeListBlock label="Nghiệp vụ liên quan" items={relatedBiz} />
          <BadgeListBlock label="Nguồn dữ liệu liên quan" items={relatedDs} />
        </div>
      );
    }

    if (kind === 'DataDictionary') {
      const schemaName = asStr(rec, 'schemaName');
      const objectName = asStr(rec, 'objectName', 'tableName', 'title', 'name');
      const objectType = asStr(rec, 'objectType');
      const dataSourceCode = asStr(rec, 'dataSourceCode');
      const databaseEngine = asStr(rec, 'databaseEngine');
      const sensitivityLevel = asStr(rec, 'sensitivityLevel');
      const verLevel = asStr(rec, 'verificationLevel');
      const needsVer = asBool(rec, 'needsVerification') ?? false;
      const meaning = asStr(rec, 'businessMeaning', 'description');
      const primaryKeys = asStrArray(rec, 'primaryKeys');
      const defaultFilters = asStrArray(rec, 'defaultFilterConditions');
      const softDeleteRule = asStr(rec, 'softDeleteRule');
      const statusMappingsData = getProp(rec, 'statusMappings', 'statusMappingsJson');
      const enumMappingsData = getProp(rec, 'enumMappings', 'enumMappingsJson');
      const businessCodes = asStrArray(rec, 'businessCodes');
      const evidenceText = asStr(rec, 'evidence');
      const columns = asObjectArray(rec, 'columns');
      const relationships = asObjectArray(rec, 'relationships');

      return (
        <div className="space-y-4 rounded-xl border border-border bg-background/40 p-4">
          <div className="flex flex-wrap items-center gap-2">
            {(schemaName || objectName) && (
              <Badge variant="primary" className="font-mono">
                {schemaName ? `${schemaName}.` : ''}
                {objectName || ''}
              </Badge>
            )}
            {objectType && <Badge variant="outline">{objectType}</Badge>}
            {dataSourceCode && <Badge variant="outline">Nguồn: {dataSourceCode}</Badge>}
            {databaseEngine && <Badge variant="outline">{databaseEngine}</Badge>}
            {sensitivityLevel && (
              <Badge variant="warning">Độ nhạy cảm: {sensitivityLevel}</Badge>
            )}
            {(verLevel || needsVer) && (
              <VerificationBadge value={verLevel} needsVerification={needsVer} />
            )}
          </div>
          {meaning && <FieldBlock label="Mô tả nghiệp vụ">{meaning}</FieldBlock>}
          <BadgeListBlock label="Khóa chính (Primary Keys)" items={primaryKeys} />
          <BulletListBlock label="Điều kiện lọc mặc định" items={defaultFilters} />
          {softDeleteRule && <FieldBlock label="Quy tắc xóa mềm">{softDeleteRule}</FieldBlock>}
          <BadgeListBlock label="Mã nghiệp vụ liên quan (BusinessCodes)" items={businessCodes} variant="primary" />
          {enumMappingsData !== undefined && (
            <FieldBlock label="Enum Mappings (cấp bảng)">
              <JsonMappingView data={enumMappingsData} />
            </FieldBlock>
          )}
          {statusMappingsData !== undefined && (
            <FieldBlock label="Status Mappings">
              <JsonMappingView data={statusMappingsData} />
            </FieldBlock>
          )}
          {columns.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-content-secondary">
                Danh sách cột ({columns.length})
              </div>
              <div className="overflow-x-auto rounded-lg border border-border bg-surface">
                <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-border bg-background/70 font-semibold text-content-secondary">
                      <th className="px-2.5 py-2">Tên cột</th>
                      <th className="px-2.5 py-2">Kiểu dữ liệu</th>
                      <th className="px-2.5 py-2 text-center">Nullable</th>
                      <th className="px-2.5 py-2 text-center">PK/FK</th>
                      <th className="px-2.5 py-2">Ý nghĩa nghiệp vụ</th>
                      <th className="px-2.5 py-2">Enum / Status Mapping</th>
                      <th className="px-2.5 py-2">Nhạy cảm</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {columns.map((c, idx) => {
                      const colName = asStr(c, 'columnName', 'name') ?? '—';
                      const colType = asStr(c, 'dataType', 'type') ?? '—';
                      const isNullable = asBool(c, 'isNullable');
                      const isPk = asBool(c, 'isPrimaryKey') ?? false;
                      const isFk = asBool(c, 'isForeignKey') ?? false;
                      const fkTarget = getProp(c, 'foreignKeyTarget', 'foreignKeyTargetJson');
                      const colMeaning = asStr(c, 'businessMeaning', 'description');
                      const colUnit = asStr(c, 'unit');
                      const colEnum = getProp(c, 'enumMappings', 'enumMappingsJson');
                      const colSens = asStr(c, 'sensitivityLevel');
                      const colMask = asStr(c, 'maskingRule');
                      return (
                        <tr key={idx} className="align-top">
                          <td className="px-2.5 py-2 font-mono font-semibold text-content-primary">
                            {colName}
                          </td>
                          <td className="px-2.5 py-2 font-mono text-content-secondary">{colType}</td>
                          <td className="px-2.5 py-2 text-center">
                            {isNullable === null ? '—' : isNullable ? 'NULL' : 'NOT NULL'}
                          </td>
                          <td className="px-2.5 py-2 text-center space-y-1">
                            <div className="flex flex-wrap justify-center gap-1">
                              {isPk && <Badge variant="primary">PK</Badge>}
                              {isFk && <Badge variant="warning">FK</Badge>}
                              {!isPk && !isFk && '—'}
                            </div>
                            {fkTarget !== undefined && (
                              <div className="font-mono text-[10px] text-content-secondary">
                                {typeof fkTarget === 'string' ? fkTarget : JSON.stringify(fkTarget)}
                              </div>
                            )}
                          </td>
                          <td className="px-2.5 py-2 text-content-primary whitespace-normal break-words">
                            {colMeaning || '—'}
                            {colUnit && (
                              <div className="mt-0.5 text-[11px] text-content-secondary">
                                Đơn vị: {colUnit}
                              </div>
                            )}
                          </td>
                          <td className="px-2.5 py-2">
                            {colEnum !== undefined ? <JsonMappingView data={colEnum} /> : '—'}
                          </td>
                          <td className="px-2.5 py-2 text-content-secondary">
                            {colSens ? <Badge variant="outline">{colSens}</Badge> : '—'}
                            {colMask && (
                              <div className="mt-1 text-[10px] text-content-secondary">
                                Che: {colMask}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          {relationships.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-content-secondary">
                Quan hệ bảng ({relationships.length})
              </div>
              <div className="space-y-1">
                {relationships.map((r, idx) => {
                  const fromCol = asStr(r, 'fromColumn') ?? '';
                  const toSchema = asStr(r, 'toSchema') ?? 'dbo';
                  const toTable = asStr(r, 'toTable') ?? '';
                  const toCol = asStr(r, 'toColumn') ?? '';
                  const card = asStr(r, 'cardinality');
                  const relMeaning = asStr(r, 'meaning', 'description');
                  return (
                    <div
                      key={idx}
                      className="rounded border border-border bg-surface px-2.5 py-1.5 text-xs"
                    >
                      <code className="font-mono text-primary">{fromCol}</code> →{' '}
                      <code className="font-mono">
                        {toSchema}.{toTable}.{toCol}
                      </code>
                      {card && (
                        <Badge variant="outline" className="ml-2 text-[10px]">
                          {card}
                        </Badge>
                      )}
                      {relMeaning && (
                        <span className="text-content-secondary"> • {relMeaning}</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          {evidenceText && <FieldBlock label="Bằng chứng">{evidenceText}</FieldBlock>}
        </div>
      );
    }

    if (kind === 'QueryPattern') {
      const patternCode = asStr(rec, 'patternCode', 'knowledgeCode');
      const title = asStr(rec, 'title', 'name');
      const desc = asStr(rec, 'description');
      const businessCodes = asStrArray(rec, 'businessCodes');
      const dataSourceCodes = asStrArray(rec, 'dataSourceCodes');
      const tables = asStrArray(rec, 'tablesAndViews');
      const cols = asStrArray(rec, 'requiredColumns');
      const joins = asStrArray(rec, 'joins');
      const filters = asStrArray(rec, 'filterConditions');
      const groupBy = asStrArray(rec, 'groupBy');
      const aggregates = asStrArray(rec, 'aggregates');
      const orderBy = asStrArray(rec, 'orderBy');
      const inputParams = asObjectArray(rec, 'inputParameters', 'inputParametersJson');
      const outputFields = asObjectArray(rec, 'outputFields', 'outputFieldsJson');
      const formula = asStr(rec, 'calculationFormula', 'formula');
      const roundingRule = asStr(rec, 'roundingRule');
      const unit = asStr(rec, 'unit');
      const exclusions = asStrArray(rec, 'exclusionConditions', 'exceptions');
      const timeConditions = asStrArray(rec, 'timeConditions');
      const approvalConditions = asStrArray(rec, 'approvalStatusConditions');
      const sourceAuthLogic = asStr(rec, 'sourceAuthorizationLogic');
      const nullHandlingRules = asStrArray(rec, 'nullHandlingRules');
      const joinDedupLogic = asStr(rec, 'joinDeduplicationLogic');
      const postLogic = asStr(rec, 'postQueryProcessingLogic');
      const cannotSql = asBool(rec, 'cannotReproduceFullyInSql');
      const sqlRefType = asStr(rec, 'sqlReferenceType');
      const sqlTemplate = asStr(rec, 'sqlTemplate');
      const verLevel = asStr(rec, 'verificationLevel');

      return (
        <div className="space-y-3 rounded-xl border border-border bg-background/40 p-4">
          <div className="flex flex-wrap items-center gap-2">
            {patternCode && (
              <Badge variant="default" className="font-mono">
                {patternCode}
              </Badge>
            )}
            {sqlRefType && <Badge variant="outline">{sqlRefType}</Badge>}
            {verLevel && <VerificationBadge value={verLevel} />}
            {cannotSql && (
              <Badge variant="warning">Không thể tái hiện hoàn toàn bằng SQL</Badge>
            )}
          </div>
          {cannotSql && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-900 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Nghiệp vụ này có xử lý ở tầng ứng dụng, không thể tái hiện hoàn toàn chỉ bằng SQL.
              </span>
            </div>
          )}
          {title && <FieldBlock label="Tên mẫu truy vấn">{title}</FieldBlock>}
          {desc && <FieldBlock label="Mục đích truy vấn">{desc}</FieldBlock>}
          <BadgeListBlock label="Mã nghiệp vụ (BusinessCodes)" items={businessCodes} variant="primary" />
          <BadgeListBlock label="Nguồn dữ liệu (DataSourceCodes)" items={dataSourceCodes} />
          <BadgeListBlock label="Bảng & View sử dụng (TablesAndViews)" items={tables} variant="primary" />
          <BadgeListBlock label="Cột cần thiết (RequiredColumns)" items={cols} />
          <BulletListBlock label="Quan hệ JOIN" items={joins} />
          <BulletListBlock label="Điều kiện lọc (FilterConditions)" items={filters} />
          <BadgeListBlock label="Nhóm dữ liệu (GroupBy)" items={groupBy} />
          <BulletListBlock label="Hàm tổng hợp (Aggregates)" items={aggregates} />
          <BadgeListBlock label="Sắp xếp (OrderBy)" items={orderBy} />
          <StructuredIoTable label="Tham số đầu vào (InputParameters)" rows={inputParams} />
          <StructuredIoTable label="Trường đầu ra (OutputFields)" rows={outputFields} />
          {(formula || roundingRule || unit) && (
            <FieldBlock label="Công thức tính toán (CalculationFormula)">
              {formula && (
                <pre className="overflow-x-auto rounded-lg border border-border bg-surface p-2.5 font-mono text-xs">
                  {formula}
                </pre>
              )}
              {(roundingRule || unit) && (
                <div className="mt-1.5 flex flex-wrap gap-3 text-content-secondary">
                  {roundingRule && <span>Quy tắc làm tròn: {roundingRule}</span>}
                  {unit && <span>Đơn vị: {unit}</span>}
                </div>
              )}
            </FieldBlock>
          )}
          <BulletListBlock label="Điều kiện ngoại lệ (ExclusionConditions)" items={exclusions} />
          <BulletListBlock label="Điều kiện thời gian (TimeConditions)" items={timeConditions} />
          <BulletListBlock
            label="Điều kiện trạng thái duyệt (ApprovalStatusConditions)"
            items={approvalConditions}
          />
          {sourceAuthLogic && (
            <FieldBlock label="Logic phân quyền nguồn (SourceAuthorizationLogic)">
              {sourceAuthLogic}
            </FieldBlock>
          )}
          <BulletListBlock label="Quy tắc xử lý NULL (NullHandlingRules)" items={nullHandlingRules} />
          {joinDedupLogic && (
            <FieldBlock label="Logic khử trùng khi JOIN (JoinDeduplicationLogic)">
              {joinDedupLogic}
            </FieldBlock>
          )}
          {postLogic && (
            <FieldBlock label="Logic xử lý sau truy vấn (PostQueryProcessingLogic)">
              {postLogic}
            </FieldBlock>
          )}
          {sqlTemplate && (
            <FieldBlock label={sqlRefType ? `SQL Template (${sqlRefType})` : 'SQL Template'}>
              <SqlCodeViewer code={sqlTemplate} label={sqlRefType || 'SQL Template'} />
            </FieldBlock>
          )}
        </div>
      );
    }

    // Default: BusinessKnowledge (and generic fallback)
    const title = asStr(rec, 'title', 'name');
    const term = asStr(rec, 'term');
    const moduleName = asStr(rec, 'module', 'moduleCode');
    const kType = asStr(rec, 'knowledgeType');
    const priority = asStr(rec, 'priority');
    const verLevel = asStr(rec, 'verificationLevel');
    const desc = asStr(rec, 'description');
    const rule = asStr(rec, 'businessRule');
    const formula = asStr(rec, 'formula');
    const conditions = asStrArray(rec, 'applicableConditions');
    const exceptions = asStrArray(rec, 'exceptions');
    const keywords = asStrArray(rec, 'keywords');
    const aliases = asStrArray(rec, 'aliases', 'synonyms');
    const businessCodes = asStrArray(rec, 'businessCodes');
    const relatedDs = asStrArray(rec, 'relatedDataSourceCodes');
    const versionLabel = asStr(rec, 'versionLabel');
    const effFrom = asStr(rec, 'effectiveFrom');
    const effTo = asStr(rec, 'effectiveTo');

    return (
      <div className="space-y-3 rounded-xl border border-border bg-background/40 p-4">
        <div className="flex flex-wrap items-center gap-2">
          {kType && <KnowledgeTypeBadge value={kType} />}
          {priority && <KnowledgePriorityBadge value={priority} />}
          {verLevel && <VerificationBadge value={verLevel} />}
          {moduleName && <Badge variant="outline">Phân hệ: {moduleName}</Badge>}
          {versionLabel && <Badge variant="outline">Phiên bản: {versionLabel}</Badge>}
        </div>
        {title && <FieldBlock label="Tên kiến thức">{title}</FieldBlock>}
        {term && <FieldBlock label="Thuật ngữ">{term}</FieldBlock>}
        {desc && <FieldBlock label="Nội dung mô tả">{desc}</FieldBlock>}
        {rule && (
          <FieldBlock label="Quy tắc nghiệp vụ">
            <div className="rounded-lg border border-border bg-surface p-3">{rule}</div>
          </FieldBlock>
        )}
        {formula && (
          <FieldBlock label="Công thức">
            <pre className="overflow-x-auto rounded-lg border border-border bg-surface p-2.5 font-mono text-xs">
              {formula}
            </pre>
          </FieldBlock>
        )}
        <BulletListBlock label="Điều kiện áp dụng" items={conditions} />
        <BulletListBlock label="Ngoại lệ" items={exceptions} />
        <BadgeListBlock label="Từ khóa" items={keywords} variant="primary" />
        <BadgeListBlock label="Từ đồng nghĩa" items={aliases} />
        <BadgeListBlock label="Nghiệp vụ liên quan" items={businessCodes} />
        <BadgeListBlock label="Nguồn dữ liệu liên quan" items={relatedDs} />
        {(effFrom || effTo) && (
          <FieldBlock label="Thời gian hiệu lực">
            {effFrom || '—'} → {effTo || '—'}
          </FieldBlock>
        )}
      </div>
    );
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={item.knowledgeCode || `Mục #${item.itemIndex}`}
      description={`${COMPONENT_LABELS[kind]} • Trạng thái duyệt: ${item.reviewStatus || 'Chờ xác nhận'}`}
      widthClassName="max-w-4xl"
      footer={
        <Button variant="outline" onClick={onClose}>
          Đóng
        </Button>
      }
    >
      <div className="space-y-4 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <DiffClassificationBadge value={item.diffClassification} />
          <Badge variant="outline">{COMPONENT_LABELS[kind]}</Badge>
          {verificationLevel && <VerificationBadge value={verificationLevel} />}
          {item.hasManualEditWarning && (
            <Badge variant="warning">Cảnh báo: Đã chỉnh sửa thủ công trước đó</Badge>
          )}
        </div>

        {needsBizConfirm && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-amber-900 dark:text-amber-200">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Mục này có mức xác minh <strong>Cần xác minh nghiệp vụ (InferredNeedsReview)</strong>.
              Quản trị viên nên rà soát kỹ logic nghiệp vụ trước khi phê duyệt xuất bản.
            </span>
          </div>
        )}

        {diffType === 'New' && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-emerald-900 dark:text-emerald-200">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Đây là mục kiến thức <strong>Mới</strong> sắp được nhập vào hệ thống (chưa có phiên
              bản cũ để đối chiếu).
            </span>
          </div>
        )}

        {diffType === 'Unchanged' && (
          <div className="flex items-start gap-2 rounded-xl border border-border bg-background/60 p-3 text-content-secondary">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Nội dung gói nhập trùng khớp với dữ liệu hiện có trên hệ thống.</span>
          </div>
        )}

        {/* Lỗi bắt buộc xử lý (Error) */}
        {itemErrors.length > 0 && (
          <div className="space-y-1.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-danger">
            <div className="flex items-center gap-1.5 font-semibold">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>Lỗi bắt buộc xử lý ({itemErrors.length})</span>
            </div>
            {itemErrors.map((err, i) => (
              <div key={i} className="whitespace-normal break-words">
                {err.jsonPath && <code className="font-mono font-semibold">{err.jsonPath}: </code>}
                {err.errorCode && (
                  <Badge variant="danger" className="mr-1.5 font-mono text-[10px]">
                    {err.errorCode}
                  </Badge>
                )}
                <span>{err.message}</span>
              </div>
            ))}
          </div>
        )}

        {/* Cảnh báo cần xem xét (Warning) */}
        {itemWarnings.length > 0 && (
          <div className="space-y-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-amber-900 dark:text-amber-200">
            <div className="flex items-center gap-1.5 font-semibold">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>Cảnh báo cần xem xét ({itemWarnings.length})</span>
            </div>
            {itemWarnings.map((warn, i) => (
              <div key={i} className="whitespace-normal break-words">
                {warn.jsonPath && <code className="font-mono font-semibold">{warn.jsonPath}: </code>}
                {warn.errorCode && (
                  <Badge variant="warning" className="mr-1.5 font-mono text-[10px]">
                    {warn.errorCode}
                  </Badge>
                )}
                <span>{warn.message}</span>
              </div>
            ))}
          </div>
        )}

        {/* Diff Trước / Sau khi có thay đổi hoặc xung đột */}
        {(item.diffFields?.length ?? 0) > 0 && (
          <div className="space-y-2">
            <div className="font-semibold uppercase tracking-wide text-content-secondary">
              Các trường thay đổi ({item.diffFields!.length})
            </div>
            {item.diffFields!.map((d, i) => (
              <div key={i} className="space-y-1.5 rounded-xl border border-border p-3">
                <div className="font-mono font-semibold text-primary">{d.fieldName}</div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-2.5">
                    <div className="mb-1 text-[10px] font-semibold text-danger">Trước</div>
                    <div className="whitespace-pre-wrap break-words text-content-primary">
                      {d.beforeValue || '—'}
                    </div>
                  </div>
                  <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-2.5">
                    <div className="mb-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                      Sau
                    </div>
                    <div className="whitespace-pre-wrap break-words text-content-primary">
                      {d.afterValue || '—'}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Nội dung chi tiết sắp nhập (hoặc hiện có) */}
        {primarySnapshot ? (
          <div className="space-y-2">
            <div className="font-semibold uppercase tracking-wide text-content-secondary">
              {diffType === 'New'
                ? 'Nội dung kiến thức sắp được nhập'
                : diffType === 'Modified'
                  ? 'Nội dung đầy đủ sau thay đổi'
                  : 'Nội dung chi tiết'}
            </div>
            {renderSnapshotBody(primarySnapshot)}
          </div>
        ) : (item.diffFields?.length ?? 0) === 0 ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-amber-900 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="space-y-1">
              <div className="font-semibold">
                Backend chưa trả về nội dung chi tiết cho mục này trong API xem trước
              </div>
              <p>
                Phản hồi xem trước hiện tại chưa có dữ liệu trong{' '}
                <code>componentAfterSnapshot</code> / <code>afterSnapshot</code> hoặc{' '}
                <code>componentBeforeSnapshot</code> / <code>beforeSnapshot</code>. Bạn có thể kiểm
                tra JSON gốc bên dưới.
              </p>
            </div>
          </div>
        ) : null}

        {/* Nếu Modified và có cả beforeRecord & afterRecord, cho phép mở xem toàn bộ bản trước */}
        {beforeRecord && afterRecord && (
          <div className="rounded-xl border border-border bg-background/30">
            <button
              type="button"
              onClick={() => setShowBeforeFull((v) => !v)}
              className="flex w-full items-center justify-between px-3.5 py-2.5 font-semibold text-content-primary hover:text-primary"
            >
              <span>Xem nội dung đầy đủ trước thay đổi</span>
              {showBeforeFull ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
            {showBeforeFull && (
              <div className="border-t border-border p-3">{renderSnapshotBody(beforeRecord)}</div>
            )}
          </div>
        )}

        {evidences.length > 0 && (
          <div className="space-y-2">
            <div className="font-semibold uppercase tracking-wide text-content-secondary">
              Bằng chứng mã nguồn (SourceEvidence)
            </div>
            <SourceEvidenceList items={evidences} />
          </div>
        )}

        {/* Tùy chọn xem JSON gốc */}
        <div className="rounded-xl border border-border bg-background/40">
          <div className="flex items-center justify-between px-3.5 py-2.5">
            <button
              type="button"
              onClick={() => setShowRawJson((v) => !v)}
              className="inline-flex items-center gap-2 font-semibold text-content-primary hover:text-primary"
            >
              <Code2 className="h-4 w-4 text-primary" />
              <span>Xem JSON gốc từ Backend</span>
              {showRawJson ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void handleCopyJson()}
              leftIcon={
                copiedJson ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )
              }
            >
              {copiedJson ? 'Đã sao chép' : 'Sao chép JSON'}
            </Button>
          </div>
          {showRawJson && (
            <div className="border-t border-border p-3">
              <pre className="max-h-72 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-slate-100 dark:bg-slate-900">
                {JSON.stringify(item, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </div>
    </Drawer>
  );
};
