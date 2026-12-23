import React, { useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  GitFork,
  Info,
  Layers,
  ListFilter,
  MessageSquarePlus,
  Plus,
  RefreshCw,
  SearchCode,
  ShieldAlert,
  ShieldCheck,
  Table2,
  Trash2,
  XCircle,
} from 'lucide-react';
import { Badge, Button, Card, Input, Select, Skeleton, Tabs, Textarea } from '@/components/ui';
import { EmptyState, ErrorState } from '@/components/common';
import { aiAgentsService } from '@/services/aiAgentsService';
import { aiSystemsDataSourcesService } from '@/services/aiSystemsDataSourcesService';
import {
  aiQueryContextPreviewService,
  getCertaintyLabel,
  getQueryContextPreviewErrorInfo,
  getQueryContextStatusMeta,
  getQuestionCategoryLabel,
  getVerificationLevelLabel,
  groupColumnsByTable,
  parseRawEnumMappingEntries,
  type QueryContextBusinessDomainDto,
  type QueryContextBusinessRuleDto,
  type QueryContextColumnDto,
  type QueryContextEnumMappingDto,
  type QueryContextPatternDto,
  type QueryKnowledgeContextDto,
} from '@/services/aiQueryContextPreviewService';
import { toast } from '@/stores/toastStore';
import { formatNumber } from '@/utils/format';
import { QueryContextRelationshipGraph } from './QueryContextRelationshipGraph';

type DetailTabKey =
  | 'question'
  | 'knowledge'
  | 'tables'
  | 'relationships'
  | 'conditions'
  | 'governance';

function formatBoolReady(val: boolean | null): string {
  if (val === true) return 'Sẵn sàng';
  if (val === false) return 'Chưa sẵn sàng';
  return '—';
}

function renderBoolBadge(val: boolean | null, trueText = 'Có', falseText = 'Chưa') {
  if (val === true) {
    return (
      <Badge variant="success" className="gap-1">
        <CheckCircle2 className="h-3 w-3" />
        {trueText}
      </Badge>
    );
  }
  if (val === false) {
    return (
      <Badge variant="warning" className="gap-1">
        <XCircle className="h-3 w-3" />
        {falseText}
      </Badge>
    );
  }
  return <span className="text-content-secondary">—</span>;
}

function renderListSection(
  title: string,
  items: string[] | null,
  emptyText: string,
  tone: 'neutral' | 'warning' | 'danger' = 'neutral',
) {
  const toneClass =
    tone === 'danger'
      ? 'border-danger/30 bg-danger/5 text-danger'
      : tone === 'warning'
        ? 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200'
        : 'border-border bg-background/50 text-content-primary';

  return (
    <div className="space-y-2">
      <h4 className="text-xs font-semibold uppercase tracking-wide text-content-secondary">
        {title} ({items ? items.length : '—'})
      </h4>
      {items === null ? (
        <p className="text-xs text-content-secondary">Trường này chưa được máy chủ trả về.</p>
      ) : items.length === 0 ? (
        <p className="text-xs text-content-secondary">{emptyText}</p>
      ) : (
        <ul className={`space-y-1.5 rounded-xl border p-3 text-xs ${toneClass}`}>
          {items.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2 whitespace-normal break-words">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-70" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function renderBusinessDomains(domains: QueryContextBusinessDomainDto[] | null) {
  return (
    <div className="space-y-2">
      <h4 className="text-xs font-semibold uppercase tracking-wide text-content-secondary">
        Business Domain — Danh mục nghiệp vụ ({domains ? domains.length : '—'})
      </h4>
      {domains === null ? (
        <p className="text-xs text-content-secondary">API chưa trả về danh sách Business Domain.</p>
      ) : domains.length === 0 ? (
        <p className="text-xs text-content-secondary">Không có Business Domain nào được chọn.</p>
      ) : (
        <div className="space-y-2.5">
          {domains.map((d) => (
            <div
              key={d.publicId || d.id || d.businessCode}
              className="rounded-xl border border-border bg-surface p-3.5 text-xs space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="default" className="font-mono">
                    {d.businessCode || '—'}
                  </Badge>
                  {d.systemCode && <Badge variant="outline">{d.systemCode}</Badge>}
                  {d.moduleCode && <Badge variant="outline">{d.moduleCode}</Badge>}
                  {d.version && <Badge variant="outline">v{d.version}</Badge>}
                </div>
                {d.certainty && (
                  <Badge variant="primary">{getCertaintyLabel(d.certainty)}</Badge>
                )}
              </div>
              {d.name && (
                <div className="font-semibold text-content-primary whitespace-normal break-words">
                  {d.name}
                </div>
              )}
              {d.description && (
                <p className="text-content-secondary whitespace-normal break-words">
                  {d.description}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function renderBusinessRules(rules: QueryContextBusinessRuleDto[] | null) {
  return (
    <div className="space-y-2">
      <h4 className="text-xs font-semibold uppercase tracking-wide text-content-secondary">
        Business Knowledge — Quy tắc & Kiến thức nghiệp vụ ({rules ? rules.length : '—'})
      </h4>
      {rules === null ? (
        <p className="text-xs text-content-secondary">API chưa trả về danh sách Business Knowledge.</p>
      ) : rules.length === 0 ? (
        <p className="text-xs text-content-secondary">Không có Business Knowledge nào được chọn.</p>
      ) : (
        <div className="space-y-2.5">
          {rules.map((item) => (
            <div
              key={item.publicId || item.id || item.knowledgeCode}
              className="rounded-xl border border-border bg-surface p-3.5 text-xs space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="default" className="font-mono">
                    {item.knowledgeCode || '—'}
                  </Badge>
                  {item.knowledgeType && <Badge variant="primary">{item.knowledgeType}</Badge>}
                  {item.systemCode && <Badge variant="outline">{item.systemCode}</Badge>}
                  {item.version !== null && <Badge variant="outline">v{item.version}</Badge>}
                </div>
                {item.certainty && (
                  <Badge variant="outline">{getCertaintyLabel(item.certainty)}</Badge>
                )}
              </div>
              {item.title && (
                <div className="font-semibold text-content-primary whitespace-normal break-words">
                  {item.title}
                </div>
              )}
              {item.description && (
                <p className="text-content-secondary whitespace-normal break-words">
                  {item.description}
                </p>
              )}
              {item.businessRule && (
                <div className="rounded-lg border border-border bg-background/60 p-2.5">
                  <div className="font-semibold text-content-secondary">Quy tắc nghiệp vụ:</div>
                  <div className="mt-1 text-content-primary whitespace-pre-wrap break-words">
                    {item.businessRule}
                  </div>
                </div>
              )}
              {item.formula && (
                <div className="rounded-lg border border-border bg-background/60 p-2.5">
                  <div className="font-semibold text-content-secondary">Công thức tính:</div>
                  <div className="mt-1 font-mono text-content-primary whitespace-pre-wrap break-words">
                    {item.formula}
                  </div>
                </div>
              )}
              {item.applicableConditions.length > 0 && (
                <div className="rounded-lg border border-border bg-background/60 p-2.5">
                  <div className="font-semibold text-content-secondary">Điều kiện áp dụng:</div>
                  <ul className="mt-1 list-disc pl-4 space-y-0.5 text-content-primary">
                    {item.applicableConditions.map((cond, idx) => (
                      <li key={idx}>{cond}</li>
                    ))}
                  </ul>
                </div>
              )}
              {item.exceptions.length > 0 && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-amber-800 dark:text-amber-200">
                  <div className="font-semibold">Điều kiện ngoại lệ:</div>
                  <ul className="mt-1 list-disc pl-4 space-y-0.5">
                    {item.exceptions.map((ex, idx) => (
                      <li key={idx}>{ex}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function renderQueryPatterns(patterns: QueryContextPatternDto[] | null) {
  return (
    <div className="space-y-2">
      <h4 className="text-xs font-semibold uppercase tracking-wide text-content-secondary">
        Query Pattern — Mẫu truy vấn ({patterns ? patterns.length : '—'})
      </h4>
      {patterns === null ? (
        <p className="text-xs text-content-secondary">API chưa trả về danh sách Query Pattern.</p>
      ) : patterns.length === 0 ? (
        <p className="text-xs text-content-secondary">Không có Query Pattern nào được chọn.</p>
      ) : (
        <div className="space-y-3">
          {patterns.map((p) => (
            <div
              key={p.publicId || p.id || p.patternCode}
              className="rounded-xl border border-border bg-surface p-3.5 text-xs space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="default" className="font-mono">
                    {p.patternCode || '—'}
                  </Badge>
                  {p.systemCode && <Badge variant="outline">{p.systemCode}</Badge>}
                  {p.sqlReferenceType && <Badge variant="primary">{p.sqlReferenceType}</Badge>}
                  {p.version !== null && <Badge variant="outline">v{p.version}</Badge>}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {p.cannotReproduceFullyInSql && (
                    <Badge variant="warning">Không tái hiện hoàn toàn bằng SQL</Badge>
                  )}
                  {p.certainty && (
                    <Badge variant="outline">{getCertaintyLabel(p.certainty)}</Badge>
                  )}
                </div>
              </div>

              {p.title && (
                <div className="font-semibold text-content-primary whitespace-normal break-words">
                  {p.title}
                </div>
              )}

              {p.tablesAndViews.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold text-content-secondary">Bảng/View:</span>
                  {p.tablesAndViews.map((tv) => (
                    <Badge key={tv} variant="outline" className="font-mono">
                      {tv}
                    </Badge>
                  ))}
                </div>
              )}

              {p.calculationFormula && (
                <div className="rounded-lg border border-border bg-background/60 p-2.5">
                  <div className="font-semibold text-content-secondary">Công thức tính:</div>
                  <div className="mt-1 font-mono text-content-primary whitespace-pre-wrap break-words">
                    {p.calculationFormula}
                  </div>
                  {(p.roundingRule || p.unit) && (
                    <div className="mt-1 text-[11px] text-content-secondary">
                      {[p.unit ? `Đơn vị: ${p.unit}` : '', p.roundingRule ? `Làm tròn: ${p.roundingRule}` : '']
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {p.joins.length > 0 && (
                  <div className="rounded-lg border border-border bg-background/60 p-2.5">
                    <div className="font-semibold text-content-secondary">JOIN:</div>
                    <ul className="mt-1 space-y-0.5 font-mono text-content-primary">
                      {p.joins.map((j, idx) => (
                        <li key={idx}>{j}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {p.filterConditions.length > 0 && (
                  <div className="rounded-lg border border-border bg-background/60 p-2.5">
                    <div className="font-semibold text-content-secondary">Điều kiện lọc:</div>
                    <ul className="mt-1 list-disc pl-4 space-y-0.5 text-content-primary">
                      {p.filterConditions.map((f, idx) => (
                        <li key={idx}>{f}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {p.aggregates.length > 0 && (
                  <div className="rounded-lg border border-border bg-background/60 p-2.5">
                    <div className="font-semibold text-content-secondary">Tổng hợp (Aggregates):</div>
                    <ul className="mt-1 list-disc pl-4 space-y-0.5 font-mono text-content-primary">
                      {p.aggregates.map((a, idx) => (
                        <li key={idx}>{a}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {p.groupBy.length > 0 && (
                  <div className="rounded-lg border border-border bg-background/60 p-2.5">
                    <div className="font-semibold text-content-secondary">Group By:</div>
                    <div className="mt-1 font-mono text-content-primary">{p.groupBy.join(', ')}</div>
                  </div>
                )}
              </div>

              {p.exclusionConditions.length > 0 && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-amber-800 dark:text-amber-200">
                  <div className="font-semibold">Điều kiện loại trừ:</div>
                  <ul className="mt-1 list-disc pl-4 space-y-0.5">
                    {p.exclusionConditions.map((ex, idx) => (
                      <li key={idx}>{ex}</li>
                    ))}
                  </ul>
                </div>
              )}

              {(p.postQueryProcessingLogic || p.sourceAuthorizationLogic) && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {p.postQueryProcessingLogic && (
                    <div className="rounded-lg border border-border bg-background/60 p-2.5">
                      <div className="font-semibold text-content-secondary">
                        Logic xử lý sau truy vấn:
                      </div>
                      <div className="mt-1 text-content-primary whitespace-pre-wrap break-words">
                        {p.postQueryProcessingLogic}
                      </div>
                    </div>
                  )}
                  {p.sourceAuthorizationLogic && (
                    <div className="rounded-lg border border-border bg-background/60 p-2.5">
                      <div className="font-semibold text-content-secondary">
                        Logic phân quyền nguồn:
                      </div>
                      <div className="mt-1 text-content-primary whitespace-pre-wrap break-words">
                        {p.sourceAuthorizationLogic}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function renderColumnsTable(
  columns: Array<{
    column: QueryContextColumnDto;
    enumMappings: QueryContextEnumMappingDto[];
  }>,
  showTableName = false,
) {
  return (
    <table className="w-full border-collapse text-left text-xs">
      <thead>
        <tr className="border-b border-border bg-background/60 text-[11px] font-semibold uppercase text-content-secondary">
          {showTableName && <th className="px-3.5 py-2">Bảng</th>}
          <th className="px-3.5 py-2">Tên cột</th>
          <th className="px-3.5 py-2">Kiểu dữ liệu</th>
          <th className="px-3.5 py-2">Khóa / Null</th>
          <th className="px-3.5 py-2">Ý nghĩa cột</th>
          <th className="px-3.5 py-2 text-center">Nhạy cảm</th>
          <th className="px-3.5 py-2">Enum / Mapping</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {columns.map(({ column: col, enumMappings }, idx) => {
          const enumEntries = enumMappings.flatMap((em) =>
            parseRawEnumMappingEntries(em.rawMappingJson),
          );
          return (
            <tr key={`${col.tableName}-${col.columnName}-${idx}`} className="hover:bg-background/40">
              {showTableName && (
                <td className="px-3.5 py-2 font-mono text-content-secondary">
                  {[col.schemaName, col.tableName].filter(Boolean).join('.') || '—'}
                </td>
              )}
              <td className="px-3.5 py-2 font-mono font-medium text-content-primary">
                <div>{col.columnName || '—'}</div>
                {col.unit && (
                  <div className="text-[11px] font-sans font-normal text-content-secondary">
                    Đơn vị: {col.unit}
                  </div>
                )}
              </td>
              <td className="px-3.5 py-2 font-mono text-content-secondary">
                {col.dataType || '—'}
              </td>
              <td className="px-3.5 py-2">
                <div className="flex flex-wrap gap-1">
                  {col.isPrimaryKey && <Badge variant="primary">PK</Badge>}
                  {col.isForeignKey && <Badge variant="outline">FK</Badge>}
                  {col.isNullable === false && <Badge variant="outline">NOT NULL</Badge>}
                  {!col.isPrimaryKey && !col.isForeignKey && col.isNullable !== false && '—'}
                </div>
              </td>
              <td className="px-3.5 py-2 text-content-primary whitespace-normal break-words">
                <div>{col.businessMeaning || '—'}</div>
                {col.filterCondition && (
                  <div className="mt-0.5 font-mono text-[11px] text-content-secondary">
                    Lọc: {col.filterCondition}
                  </div>
                )}
              </td>
              <td className="px-3.5 py-2 text-center">
                <div className="flex flex-col items-center gap-1">
                  {col.sensitivityLevel ? (
                    <Badge variant="outline">{col.sensitivityLevel}</Badge>
                  ) : (
                    '—'
                  )}
                  {col.maskingRule && (
                    <span className="text-[10px] text-content-secondary">{col.maskingRule}</span>
                  )}
                </div>
              </td>
              <td className="px-3.5 py-2 text-content-primary whitespace-normal break-words">
                {enumEntries.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {enumEntries.map((entry, eIdx) => (
                      <span
                        key={eIdx}
                        className="inline-flex items-center gap-1 rounded border border-border bg-background px-1.5 py-0.5 text-[11px]"
                      >
                        <span className="font-mono font-semibold">{entry.key}</span>
                        {entry.meaning && (
                          <span className="text-content-secondary">→ {entry.meaning}</span>
                        )}
                      </span>
                    ))}
                  </div>
                ) : col.hasEnumMappings ? (
                  <Badge variant="outline">Có EnumMapping</Badge>
                ) : (
                  '—'
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export const QueryContextPreviewTab: React.FC = () => {
  const [agentPublicId, setAgentPublicId] = useState('');
  const [question, setQuestion] = useState('');
  const [priorDraft, setPriorDraft] = useState('');
  const [priorQuestions, setPriorQuestions] = useState<string[]>([]);
  const [result, setResult] = useState<QueryKnowledgeContextDto | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTabKey>('question');
  const [expandedTables, setExpandedTables] = useState<Record<string, boolean>>({});

  const agentsQuery = useQuery({
    queryKey: ['ai-agents-all-for-query-context'],
    queryFn: () => aiAgentsService.getAllActiveAgentsForReorder(),
    staleTime: 30_000,
  });

  const agents = useMemo(() => agentsQuery.data ?? [], [agentsQuery.data]);
  const effectiveAgentId = agentPublicId || agents[0]?.publicId || '';
  const selectedAgent = useMemo(
    () => agents.find((a) => a.publicId === effectiveAgentId) ?? null,
    [agents, effectiveAgentId],
  );

  const assignedSourcesQuery = useQuery({
    queryKey: ['agent-assigned-sources-preview', effectiveAgentId],
    queryFn: ({ signal }) =>
      aiSystemsDataSourcesService.getAgentAssignedDataSources(
        effectiveAgentId,
        { page: 1, pageSize: 50 },
        signal,
      ),
    enabled: Boolean(effectiveAgentId),
    staleTime: 30_000,
  });

  const assignedSources = useMemo(
    () => assignedSourcesQuery.data?.items ?? [],
    [assignedSourcesQuery.data],
  );

  const assignedSystemsSummary = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of assignedSources) {
      if (item.systemCode && !map.has(item.systemCode)) {
        map.set(item.systemCode, item.systemName || item.systemCode);
      }
    }
    return Array.from(map.entries()).map(([code, name]) => ({ code, name }));
  }, [assignedSources]);

  const agentOptions = useMemo(
    () => agents.map((a) => ({ value: a.publicId, label: `${a.name} (${a.code})` })),
    [agents],
  );

  const groupedTablesResult = useMemo(() => {
    if (!result) return { tables: [], orphanColumns: [] };
    return groupColumnsByTable(
      result.candidateTables,
      result.requiredColumns,
      result.enumMappings,
    );
  }, [result]);

  const selectedDataSourceCodes = useMemo(() => {
    if (!result) return [];
    const codes = new Set<string>();
    for (const t of result.candidateTables ?? []) {
      if (t.dataSourceCode) codes.add(t.dataSourceCode);
    }
    for (const p of result.relevantQueryPatterns ?? []) {
      for (const ds of p.dataSourceCodes) {
        if (ds) codes.add(ds);
      }
    }
    return Array.from(codes);
  }, [result]);

  const previewMutation = useMutation({
    mutationFn: () =>
      aiQueryContextPreviewService.preview({
        agentPublicId: effectiveAgentId,
        question: question.trim(),
        priorUserQuestions: priorQuestions,
      }),
    onSuccess: (res) => {
      setResult(res);
      setDetailTab('question');
      const grouped = groupColumnsByTable(
        res.candidateTables,
        res.requiredColumns,
        res.enumMappings,
      );
      const nextExpanded: Record<string, boolean> = {};
      if (grouped.tables.length > 0) {
        nextExpanded[grouped.tables[0].key] = true;
      }
      setExpandedTables(nextExpanded);
      toast.success('Đã hoàn tất phân tích ngữ cảnh truy vấn.');
    },
    onError: (err) => {
      const info = getQueryContextPreviewErrorInfo(err);
      toast.error(info.message);
    },
  });

  const handleAddPriorQuestion = () => {
    const trimmed = priorDraft.trim();
    if (!trimmed) return;
    setPriorQuestions((prev) => [...prev, trimmed]);
    setPriorDraft('');
  };

  const handleRemovePriorQuestion = (index: number) => {
    setPriorQuestions((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleContinueChain = () => {
    const lastQuestion = result?.originalQuestion?.trim() || question.trim();
    if (!lastQuestion) return;
    setPriorQuestions((prev) => [...prev, lastQuestion]);
    setQuestion('');
    toast.info('Đã thêm câu hỏi vừa phân tích vào ngữ cảnh trước đó.');
  };

  const handleReset = () => {
    setQuestion('');
    setPriorDraft('');
    setPriorQuestions([]);
    setResult(null);
    setExpandedTables({});
    previewMutation.reset();
  };

  const toggleTable = (tableKey: string) => {
    setExpandedTables((prev) => ({ ...prev, [tableKey]: !prev[tableKey] }));
  };

  const canAnalyze =
    Boolean(effectiveAgentId) && Boolean(question.trim()) && !previewMutation.isPending;

  const statusMeta = getQueryContextStatusMeta(result?.status);
  const errorInfo = previewMutation.isError
    ? getQueryContextPreviewErrorInfo(previewMutation.error)
    : null;

  const tablesCount = result?.candidateTables ? result.candidateTables.length : null;
  const columnsCount = result?.requiredColumns ? result.requiredColumns.length : null;
  const includedColumnsCount = result?.dataSensitivity?.includedColumnCount ?? null;
  const relationshipsCount = result?.tableRelationships ? result.tableRelationships.length : null;

  return (
    <div className="space-y-5">
      {/* Lưu ý phạm vi */}
      <div className="flex items-start gap-2.5 rounded-xl border border-sky-500/30 bg-sky-500/10 p-3.5 text-xs text-sky-900 dark:text-sky-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <div className="space-y-1">
          <p className="font-semibold">Thử nghiệm phân tích truy vấn (Query Knowledge Context)</p>
          <p>
            Kiểm tra cách AI hiểu câu hỏi, kế thừa ngữ cảnh hội thoại, chọn kiến thức nghiệp vụ, bảng/cột
            dữ liệu, quan hệ JOIN và trạng thái sẵn sàng phân quyền. Chức năng này{' '}
            <strong>không thực thi SQL</strong> và không truy vấn dữ liệu thực tế.
          </p>
        </div>
      </div>

      {/* Khu vực nhập câu hỏi */}
      <Card className="space-y-4 p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Select
            label="Trợ lý AI *"
            options={agentOptions}
            value={effectiveAgentId}
            loading={agentsQuery.isLoading}
            placeholder="Chọn trợ lý AI..."
            onChange={(val) => {
              setAgentPublicId(val);
              setResult(null);
            }}
          />

          <div className="space-y-1.5">
            <div className="text-xs font-medium text-content-secondary">
              Hệ thống & Nguồn dữ liệu được gán cho trợ lý
            </div>
            <div className="min-h-[42px] rounded-xl border border-border bg-background/60 px-3 py-2 text-xs">
              {!effectiveAgentId ? (
                <span className="text-content-secondary">Vui lòng chọn trợ lý AI.</span>
              ) : assignedSourcesQuery.isLoading ? (
                <span className="text-content-secondary">Đang tải thông tin nguồn dữ liệu...</span>
              ) : assignedSources.length === 0 ? (
                <span className="text-content-secondary">
                  {selectedAgent
                    ? `${selectedAgent.name} chưa được gán nguồn dữ liệu nào.`
                    : 'Chưa có nguồn dữ liệu được gán.'}
                </span>
              ) : (
                <div className="flex flex-wrap items-center gap-1.5">
                  {assignedSystemsSummary.map((sys) => (
                    <Badge key={sys.code} variant="primary">
                      {sys.name} ({sys.code})
                    </Badge>
                  ))}
                  {assignedSources.map((ds) => (
                    <Badge key={ds.dataSourcePublicId} variant="outline">
                      {ds.name} ({ds.sourceType})
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Chuỗi câu hỏi trước đó (priorUserQuestions) */}
        <div className="space-y-2 rounded-xl border border-border bg-background/40 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-content-primary">
              Câu hỏi trước đó để kiểm thử kế thừa ngữ cảnh ({priorQuestions.length})
            </span>
            {priorQuestions.length > 0 && (
              <button
                type="button"
                onClick={() => setPriorQuestions([])}
                className="text-[11px] font-medium text-danger hover:underline"
              >
                Xóa tất cả ngữ cảnh trước
              </button>
            )}
          </div>

          {priorQuestions.length > 0 && (
            <ol className="space-y-1.5">
              {priorQuestions.map((pq, idx) => (
                <li
                  key={idx}
                  className="flex items-start justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs"
                >
                  <div className="min-w-0 flex-1 whitespace-normal break-words text-content-primary">
                    <span className="mr-1.5 font-semibold text-primary">#{idx + 1}</span>
                    {pq}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemovePriorQuestion(idx)}
                    aria-label={`Xóa câu hỏi trước #${idx + 1}`}
                    className="shrink-0 rounded p-1 text-content-secondary hover:bg-background hover:text-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ol>
          )}

          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              value={priorDraft}
              onChange={(e) => setPriorDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddPriorQuestion();
                }
              }}
              placeholder="Thêm câu hỏi người dùng trước đó (VD: Phòng IT có những nhóm nào?)..."
              aria-label="Câu hỏi trước đó"
              className="flex-1"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!priorDraft.trim()}
              onClick={handleAddPriorQuestion}
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              className="shrink-0"
            >
              Thêm ngữ cảnh
            </Button>
          </div>
        </div>

        <Textarea
          label="Câu hỏi cần phân tích *"
          rows={3}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="VD: Phòng IT hiện có bao nhiêu nhân viên đang làm việc?"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="primary"
              disabled={!canAnalyze}
              isLoading={previewMutation.isPending}
              onClick={() => previewMutation.mutate()}
              leftIcon={<SearchCode className="h-4 w-4" />}
            >
              Phân tích
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={previewMutation.isPending}
              onClick={handleReset}
              leftIcon={<RefreshCw className="h-4 w-4" />}
            >
              Làm mới
            </Button>
          </div>

          {result && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleContinueChain}
              leftIcon={<MessageSquarePlus className="h-4 w-4" />}
            >
              Tiếp tục chuỗi câu hỏi
            </Button>
          )}
        </div>
      </Card>

      {/* Trạng thái Loading */}
      {previewMutation.isPending && (
        <Card className="space-y-3 p-5">
          <Skeleton className="h-8 w-64" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
          <Skeleton className="h-40 w-full" />
        </Card>
      )}

      {/* Trạng thái Lỗi */}
      {!previewMutation.isPending && errorInfo && (
        <Card className="p-5">
          {errorInfo.isNotFound ? (
            <EmptyState
              icon={<AlertCircle className="h-6 w-6 text-warning" />}
              title="Chưa có API phân tích truy vấn trên máy chủ"
              description={errorInfo.message}
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => previewMutation.mutate()}
                  disabled={!canAnalyze}
                  leftIcon={<RefreshCw className="h-4 w-4" />}
                >
                  Thử lại
                </Button>
              }
            />
          ) : (
            <ErrorState
              title="Phân tích truy vấn thất bại"
              message={errorInfo.message}
              onRetry={() => previewMutation.mutate()}
            />
          )}
        </Card>
      )}

      {/* Kết quả phân tích */}
      {!previewMutation.isPending && !errorInfo && result && (
        <div className="space-y-4">
          {(result.status ?? '').toLowerCase() === 'authorizationpending' && (
            <div className="flex items-start gap-2.5 rounded-xl border border-primary/30 bg-primary-light/50 p-3.5 text-xs text-content-primary">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div className="space-y-0.5">
                <div className="font-semibold text-primary">
                  Chờ cấu hình phân quyền dữ liệu (Không phải lỗi hệ thống)
                </div>
                <p className="text-content-secondary">{statusMeta.description}</p>
              </div>
            </div>
          )}

          {/* Tổng quan */}
          <Card className="space-y-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <SearchCode className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-semibold text-content-primary">
                  Tổng quan kết quả phân tích
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={result.isStructurallyReady ? 'success' : 'warning'}>
                  Cấu trúc: {formatBoolReady(result.isStructurallyReady)}
                </Badge>
                <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
              <div className="rounded-xl border border-border bg-background/50 p-3">
                <div className="text-content-secondary">Loại câu hỏi</div>
                <div className="mt-1 font-semibold text-content-primary">
                  {getQuestionCategoryLabel(result.questionCategory)}
                </div>
                {result.questionCategory && (
                  <div className="mt-0.5 font-mono text-[11px] text-content-secondary">
                    {result.questionCategory}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-border bg-background/50 p-3">
                <div className="text-content-secondary">Trợ lý & Hệ thống được cấp quyền</div>
                <div className="mt-1 font-semibold text-content-primary whitespace-normal break-words">
                  {result.assistantContext?.agentName ||
                    result.assistantContext?.agentCode ||
                    selectedAgent?.name ||
                    '—'}
                </div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {result.authorizedSystems && result.authorizedSystems.length > 0 ? (
                    result.authorizedSystems.map((sys) => (
                      <Badge key={sys.businessSystemPublicId || sys.systemCode} variant="outline">
                        {sys.systemName || sys.systemCode}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-[11px] text-content-secondary">Chưa có hệ thống</span>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-border bg-background/50 p-3">
                <div className="text-content-secondary">Nguồn dữ liệu</div>
                <div className="mt-1 space-y-1">
                  <div className="text-[11px] text-content-secondary">Được cấp quyền:</div>
                  {result.authorizedDataSources && result.authorizedDataSources.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {result.authorizedDataSources.map((ds) => (
                        <Badge key={ds.dataSourcePublicId || ds.dataSourceCode} variant="outline">
                          {ds.dataSourceName || ds.dataSourceCode}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <span className="font-semibold text-content-primary">—</span>
                  )}
                  {selectedDataSourceCodes.length > 0 && (
                    <div className="pt-1 text-[11px] text-content-secondary">
                      Được chọn trong truy vấn:{' '}
                      <span className="font-mono font-semibold text-content-primary">
                        {selectedDataSourceCodes.join(', ')}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-border bg-background/50 p-3">
                <div className="text-content-secondary">Trạng thái phân quyền</div>
                <div className="mt-1 font-semibold text-content-primary whitespace-normal break-words">
                  {result.authorizationRequirements?.authorizationStatus
                    ? getQueryContextStatusMeta(
                        result.authorizationRequirements.authorizationStatus,
                      ).label
                    : '—'}
                </div>
                <div className="mt-0.5 text-[11px] text-content-secondary tabular-nums">
                  Thời gian phân tích:{' '}
                  {result.buildDurationMs !== null
                    ? `${formatNumber(Math.round(result.buildDurationMs))} ms`
                    : '—'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 text-xs">
              <div className="rounded-xl border border-border bg-background/50 p-3">
                <div className="text-content-secondary">Số bảng</div>
                <div className="mt-1 text-lg font-bold text-content-primary tabular-nums">
                  {tablesCount !== null ? formatNumber(tablesCount) : '—'}
                </div>
              </div>
              <div className="rounded-xl border border-border bg-background/50 p-3">
                <div className="text-content-secondary">Số cột yêu cầu</div>
                <div className="mt-1 text-lg font-bold text-content-primary tabular-nums">
                  {columnsCount !== null ? formatNumber(columnsCount) : '—'}
                </div>
              </div>
              <div className="rounded-xl border border-border bg-background/50 p-3">
                <div className="text-content-secondary">Cột đưa vào context</div>
                <div className="mt-1 text-lg font-bold text-content-primary tabular-nums">
                  {includedColumnsCount !== null ? formatNumber(includedColumnsCount) : '—'}
                </div>
              </div>
              <div className="rounded-xl border border-border bg-background/50 p-3">
                <div className="text-content-secondary">Số quan hệ</div>
                <div className="mt-1 text-lg font-bold text-content-primary tabular-nums">
                  {relationshipsCount !== null ? formatNumber(relationshipsCount) : '—'}
                </div>
              </div>
              <div className="rounded-xl border border-border bg-background/50 p-3">
                <div className="text-content-secondary">Kích thước context</div>
                <div className="mt-1 text-lg font-bold text-content-primary tabular-nums">
                  {result.estimatedContextChars !== null
                    ? `${formatNumber(result.estimatedContextChars)} ký tự`
                    : '—'}
                </div>
              </div>
              <div className="rounded-xl border border-border bg-background/50 p-3">
                <div className="text-content-secondary">Thời gian phân tích</div>
                <div className="mt-1 text-lg font-bold text-content-primary tabular-nums">
                  {result.buildDurationMs !== null
                    ? `${formatNumber(Math.round(result.buildDurationMs))} ms`
                    : '—'}
                </div>
              </div>
            </div>
          </Card>

          {/* 6 nhóm chi tiết */}
          <Card className="p-4 sm:p-5 space-y-4">
            <Tabs
              activeKey={detailTab}
              onChange={(key) => setDetailTab(key as DetailTabKey)}
              items={[
                {
                  key: 'question',
                  label: '1. Phân tích câu hỏi',
                  icon: <SearchCode className="h-3.5 w-3.5" />,
                },
                {
                  key: 'knowledge',
                  label: '2. Kiến thức nghiệp vụ',
                  icon: <BookOpen className="h-3.5 w-3.5" />,
                },
                {
                  key: 'tables',
                  label: `3. Bảng & Cột (${groupedTablesResult.tables.length})`,
                  icon: <Table2 className="h-3.5 w-3.5" />,
                },
                {
                  key: 'relationships',
                  label: `4. Quan hệ (${relationshipsCount ?? 0})`,
                  icon: <GitFork className="h-3.5 w-3.5" />,
                },
                {
                  key: 'conditions',
                  label: '5. Trạng thái & Điều kiện',
                  icon: <ListFilter className="h-3.5 w-3.5" />,
                },
                {
                  key: 'governance',
                  label: '6. Phân quyền & Cảnh báo',
                  icon: <ShieldCheck className="h-3.5 w-3.5" />,
                },
              ]}
            />

            {/* Tab 1: Phân tích câu hỏi */}
            {detailTab === 'question' && (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-border bg-background/50 p-3.5">
                    <div className="font-semibold text-content-secondary">Câu hỏi gốc</div>
                    <div className="mt-1 text-sm text-content-primary whitespace-normal break-words">
                      {result.originalQuestion || question.trim() || '—'}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border bg-background/50 p-3.5">
                    <div className="font-semibold text-content-secondary">
                      Câu hỏi sau xử lý ngữ cảnh
                    </div>
                    <div className="mt-1 text-sm text-content-primary whitespace-normal break-words">
                      {result.resolvedQuestion || '—'}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border bg-background/50 p-3.5">
                    <div className="font-semibold text-content-secondary">Loại câu hỏi</div>
                    <div className="mt-1 text-content-primary whitespace-normal break-words">
                      {getQuestionCategoryLabel(result.questionCategory)}
                      {result.questionCategory && (
                        <span className="ml-1.5 font-mono text-[11px] text-content-secondary">
                          ({result.questionCategory})
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border bg-background/50 p-3.5">
                    <div className="font-semibold text-content-secondary">
                      Khoảng thời gian nhận diện
                    </div>
                    {result.dateAndTimeConditions && result.dateAndTimeConditions.length > 0 ? (
                      <ul className="mt-1 space-y-1 text-content-primary">
                        {result.dateAndTimeConditions.map((tc, idx) => (
                          <li key={idx}>
                            {tc.expressionText || `${tc.startDate ?? '—'} → ${tc.endDate ?? '—'}`}
                            {tc.granularity ? ` (${tc.granularity})` : ''}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <div className="mt-1 text-content-secondary">Không có điều kiện thời gian.</div>
                    )}
                  </div>
                </div>

                {renderListSection(
                  'Ngữ cảnh hội thoại kế thừa (conversationContext)',
                  result.conversationContext,
                  'Không có ngữ cảnh hội thoại trước đó.',
                )}
              </div>
            )}

            {/* Tab 2: Kiến thức nghiệp vụ */}
            {detailTab === 'knowledge' && (
              <div className="space-y-5">
                {renderBusinessDomains(result.selectedBusinessDomains)}
                {renderBusinessRules(result.relevantBusinessRules)}
                {renderQueryPatterns(result.relevantQueryPatterns)}

                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-content-secondary">
                    Phiên bản & Bằng chứng xác minh (
                    {result.knowledgeVersionAndEvidence
                      ? result.knowledgeVersionAndEvidence.length
                      : '—'}
                    )
                  </h4>
                  {result.knowledgeVersionAndEvidence === null ? (
                    <p className="text-xs text-content-secondary">
                      API chưa trả về thông tin phiên bản và bằng chứng.
                    </p>
                  ) : result.knowledgeVersionAndEvidence.length === 0 ? (
                    <p className="text-xs text-content-secondary">
                      Chưa có bản ghi phiên bản & bằng chứng nào.
                    </p>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-border">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-border bg-background/60 text-[11px] font-semibold uppercase text-content-secondary">
                            <th className="px-3.5 py-2">Loại đối tượng</th>
                            <th className="px-3.5 py-2">Mã đối tượng</th>
                            <th className="px-3.5 py-2 text-center">Phiên bản</th>
                            <th className="px-3.5 py-2 text-center">Mức độ xác minh</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {result.knowledgeVersionAndEvidence.map((ev, idx) => (
                            <tr key={`${ev.objectCode}-${idx}`} className="hover:bg-background/40">
                              <td className="px-3.5 py-2 text-content-secondary">
                                {ev.objectType || '—'}
                              </td>
                              <td className="px-3.5 py-2 font-mono font-medium text-content-primary">
                                {ev.objectCode || '—'}
                              </td>
                              <td className="px-3.5 py-2 text-center font-mono">
                                {ev.version || '—'}
                              </td>
                              <td className="px-3.5 py-2 text-center">
                                <Badge
                                  variant={
                                    ev.verificationLevel === 'InferredNeedsReview'
                                      ? 'warning'
                                      : 'success'
                                  }
                                >
                                  {getVerificationLevelLabel(ev.verificationLevel)}
                                </Badge>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Tab 3: Bảng và cột dữ liệu */}
            {detailTab === 'tables' && (
              <div className="space-y-3">
                {result.candidateTables === null && result.requiredColumns === null ? (
                  <p className="text-xs text-content-secondary">
                    API chưa trả về danh sách bảng và cột dữ liệu.
                  </p>
                ) : groupedTablesResult.tables.length === 0 &&
                  groupedTablesResult.orphanColumns.length === 0 ? (
                  <p className="text-xs text-content-secondary">
                    Chưa có bảng dữ liệu nào được xác định cho câu hỏi này.
                  </p>
                ) : (
                  <>
                    {groupedTablesResult.tables.map(({ key, table, columns }) => {
                      const isOpen = Boolean(expandedTables[key]);
                      const isRoot = table.expansionDepth === 0;
                      const tableStatusEntries = parseRawEnumMappingEntries(
                        table.statusMappingsJson,
                      );

                      return (
                        <div
                          key={key}
                          className="overflow-hidden rounded-xl border border-border bg-surface"
                        >
                          <button
                            type="button"
                            onClick={() => toggleTable(key)}
                            className="flex w-full items-start justify-between gap-3 p-3.5 text-left transition-colors hover:bg-background/60"
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Database className="h-3.5 w-3.5 text-primary" />
                                <span className="font-mono text-xs font-semibold text-content-primary">
                                  {table.schemaName ? `${table.schemaName}.` : ''}
                                  {table.objectName || '(Không rõ tên bảng)'}
                                </span>
                                {table.objectType && (
                                  <Badge variant="outline">{table.objectType}</Badge>
                                )}
                                {table.expansionDepth !== null && (
                                  <Badge variant={isRoot ? 'success' : 'warning'}>
                                    {isRoot ? 'Bảng gốc' : `Mở rộng +${table.expansionDepth}`}
                                  </Badge>
                                )}
                                {table.systemCode && (
                                  <Badge variant="outline">{table.systemCode}</Badge>
                                )}
                                {table.dataSourceCode && (
                                  <Badge variant="outline">{table.dataSourceCode}</Badge>
                                )}
                                {table.version && (
                                  <Badge variant="outline">v{table.version}</Badge>
                                )}
                                {table.certainty && (
                                  <Badge variant="primary">
                                    {getCertaintyLabel(table.certainty)}
                                  </Badge>
                                )}
                              </div>
                              {table.businessMeaning && (
                                <div className="text-xs text-content-secondary whitespace-normal break-words">
                                  {table.businessMeaning}
                                </div>
                              )}
                            </div>
                            <div className="flex shrink-0 items-center gap-2 text-xs text-content-secondary">
                              <span className="tabular-nums">{columns.length} cột</span>
                              {isOpen ? (
                                <ChevronUp className="h-4 w-4" />
                              ) : (
                                <ChevronDown className="h-4 w-4" />
                              )}
                            </div>
                          </button>

                          {isOpen && (
                            <div className="border-t border-border">
                              {(table.primaryKeys.length > 0 ||
                                table.softDeleteRule ||
                                table.defaultFilterConditions.length > 0 ||
                                tableStatusEntries.length > 0) && (
                                <div className="grid grid-cols-1 gap-2 border-b border-border bg-background/40 p-3 text-xs sm:grid-cols-2">
                                  {table.primaryKeys.length > 0 && (
                                    <div>
                                      <span className="font-semibold text-content-secondary">
                                        Khóa chính (PK):{' '}
                                      </span>
                                      <span className="font-mono text-content-primary">
                                        {table.primaryKeys.join(', ')}
                                      </span>
                                    </div>
                                  )}
                                  {table.softDeleteRule && (
                                    <div>
                                      <span className="font-semibold text-content-secondary">
                                        Quy tắc xóa mềm:{' '}
                                      </span>
                                      <span className="font-mono text-content-primary">
                                        {table.softDeleteRule}
                                      </span>
                                    </div>
                                  )}
                                  {table.defaultFilterConditions.length > 0 && (
                                    <div className="sm:col-span-2">
                                      <span className="font-semibold text-content-secondary">
                                        Điều kiện lọc mặc định:{' '}
                                      </span>
                                      <span className="font-mono text-content-primary">
                                        {table.defaultFilterConditions.join(' ; ')}
                                      </span>
                                    </div>
                                  )}
                                  {tableStatusEntries.length > 0 && (
                                    <div className="sm:col-span-2 flex flex-wrap items-center gap-1.5">
                                      <span className="font-semibold text-content-secondary">
                                        Trạng thái bảng:
                                      </span>
                                      {tableStatusEntries.map((entry, idx) => (
                                        <Badge key={idx} variant="outline">
                                          {entry.key}
                                          {entry.meaning ? `: ${entry.meaning}` : ''}
                                        </Badge>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              )}

                              <div className="overflow-x-auto">
                                {columns.length === 0 ? (
                                  <div className="p-3 text-xs text-content-secondary">
                                    Không có cột nào trong requiredColumns khớp với bảng này.
                                  </div>
                                ) : (
                                  renderColumnsTable(columns, false)
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {groupedTablesResult.orphanColumns.length > 0 && (
                      <div className="overflow-hidden rounded-xl border border-amber-500/30 bg-surface">
                        <div className="border-b border-border bg-amber-500/10 px-3.5 py-2.5 text-xs font-semibold text-amber-800 dark:text-amber-200">
                          Cột yêu cầu chưa khớp bảng trong candidateTables (
                          {groupedTablesResult.orphanColumns.length})
                        </div>
                        <div className="overflow-x-auto">
                          {renderColumnsTable(groupedTablesResult.orphanColumns, true)}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* Tab 4: Quan hệ dữ liệu */}
            {detailTab === 'relationships' && (
              <div className="space-y-4">
                <QueryContextRelationshipGraph
                  tables={result.candidateTables ?? []}
                  columns={result.requiredColumns ?? []}
                  relationships={result.tableRelationships ?? []}
                />

                {result.tableRelationships && result.tableRelationships.length > 0 && (
                  <div className="overflow-x-auto rounded-xl border border-border">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-border bg-background/60 text-[11px] font-semibold uppercase text-content-secondary">
                          <th className="px-3.5 py-2.5">Bảng nguồn</th>
                          <th className="px-3.5 py-2.5">Cột nguồn</th>
                          <th className="px-3.5 py-2.5">Bảng đích</th>
                          <th className="px-3.5 py-2.5">Cột đích</th>
                          <th className="px-3.5 py-2.5 text-center">Loại quan hệ</th>
                          <th className="px-3.5 py-2.5">Ý nghĩa</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {result.tableRelationships.map((rel, idx) => (
                          <tr key={idx} className="hover:bg-background/40">
                            <td className="px-3.5 py-2.5 font-mono font-medium text-content-primary">
                              {[rel.fromSchema, rel.fromTable].filter(Boolean).join('.') || '—'}
                            </td>
                            <td className="px-3.5 py-2.5 font-mono text-content-secondary">
                              {rel.fromColumn || '—'}
                            </td>
                            <td className="px-3.5 py-2.5 font-mono font-medium text-content-primary">
                              {[rel.toSchema, rel.toTable].filter(Boolean).join('.') || '—'}
                            </td>
                            <td className="px-3.5 py-2.5 font-mono text-content-secondary">
                              {rel.toColumn || '—'}
                            </td>
                            <td className="px-3.5 py-2.5 text-center">
                              <Badge variant="outline">{rel.cardinality || 'JOIN'}</Badge>
                            </td>
                            <td className="px-3.5 py-2.5 text-content-secondary whitespace-normal break-words">
                              {rel.meaning || '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-content-secondary">
                    JoinPaths ({result.joinPaths ? result.joinPaths.length : '—'})
                  </h4>
                  {result.joinPaths === null ? (
                    <p className="text-xs text-content-secondary">API chưa trả về JoinPaths.</p>
                  ) : result.joinPaths.length === 0 ? (
                    <p className="text-xs text-content-secondary">Chưa có JoinPaths.</p>
                  ) : (
                    <div className="space-y-2">
                      {result.joinPaths.map((jp, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl border border-border bg-background/50 p-3 text-xs space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="font-mono font-semibold text-content-primary">
                              {jp.fromTable || '—'} → {jp.toTable || '—'}
                            </div>
                            <div className="flex items-center gap-1.5">
                              {jp.hopCount !== null && (
                                <Badge variant="outline">{jp.hopCount} bước</Badge>
                              )}
                              {jp.certainty && (
                                <Badge variant="primary">{getCertaintyLabel(jp.certainty)}</Badge>
                              )}
                            </div>
                          </div>
                          {jp.joinExpressions.length > 0 && (
                            <div className="space-y-1">
                              {jp.joinExpressions.map((expr, sIdx) => (
                                <div
                                  key={sIdx}
                                  className="rounded border border-border bg-surface px-2.5 py-1.5 font-mono text-content-primary whitespace-pre-wrap break-words"
                                >
                                  {expr}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Tab 5: Trạng thái và điều kiện */}
            {detailTab === 'conditions' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-content-secondary">
                    EnumMappings ({result.enumMappings ? result.enumMappings.length : '—'})
                  </h4>
                  {result.enumMappings === null ? (
                    <p className="text-xs text-content-secondary">API chưa trả về EnumMappings.</p>
                  ) : result.enumMappings.length === 0 ? (
                    <p className="text-xs text-content-secondary">Không có EnumMappings.</p>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-border">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-border bg-background/60 text-[11px] font-semibold uppercase text-content-secondary">
                            <th className="px-3.5 py-2">Bảng / Cột</th>
                            <th className="px-3.5 py-2">Nguồn</th>
                            <th className="px-3.5 py-2">Ánh xạ giá trị & ý nghĩa</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {result.enumMappings.map((em, idx) => {
                            const entries = parseRawEnumMappingEntries(em.rawMappingJson);
                            return (
                              <tr key={idx}>
                                <td className="px-3.5 py-2 font-mono text-content-primary">
                                  {[em.schemaName, em.tableName, em.columnName]
                                    .filter(Boolean)
                                    .join('.') || '—'}
                                </td>
                                <td className="px-3.5 py-2 text-content-secondary">
                                  {em.sourceKind || '—'}
                                </td>
                                <td className="px-3.5 py-2 text-content-primary whitespace-normal break-words">
                                  {entries.length > 0 ? (
                                    <div className="flex flex-wrap gap-1.5">
                                      {entries.map((entry, eIdx) => (
                                        <span
                                          key={eIdx}
                                          className="inline-flex items-center gap-1 rounded border border-border bg-background px-2 py-0.5 text-[11px]"
                                        >
                                          <span className="font-mono font-semibold">
                                            {entry.key}
                                          </span>
                                          {entry.meaning && (
                                            <span className="text-content-secondary">
                                              → {entry.meaning}
                                            </span>
                                          )}
                                        </span>
                                      ))}
                                    </div>
                                  ) : (
                                    '—'
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Điều kiện thời gian (ResolvedTimeConditionDto[]) */}
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-content-secondary">
                    Điều kiện thời gian (
                    {result.dateAndTimeConditions ? result.dateAndTimeConditions.length : '—'})
                  </h4>
                  {result.dateAndTimeConditions === null ? (
                    <p className="text-xs text-content-secondary">
                      API chưa trả về điều kiện thời gian.
                    </p>
                  ) : result.dateAndTimeConditions.length === 0 ? (
                    <p className="text-xs text-content-secondary">Không có điều kiện thời gian.</p>
                  ) : (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {result.dateAndTimeConditions.map((tc, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl border border-border bg-background/50 p-3 text-xs space-y-1"
                        >
                          <div className="font-semibold text-content-primary">
                            {tc.expressionText || 'Khoảng thời gian đã phân giải'}
                          </div>
                          <div className="font-mono text-content-secondary">
                            {tc.startDate || '—'} → {tc.endDate || '—'}
                          </div>
                          <div className="text-[11px] text-content-secondary">
                            {[
                              tc.granularity ? `Độ chi tiết: ${tc.granularity}` : '',
                              tc.timeZoneId ? `Múi giờ: ${tc.timeZoneId}` : '',
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {renderListSection(
                    'Điều kiện lọc (filterConditions)',
                    result.filterConditions,
                    'Không có điều kiện lọc.',
                  )}
                  {renderListSection(
                    'Quy tắc tổng hợp (aggregationRules)',
                    result.aggregationRules,
                    'Không có quy tắc tổng hợp.',
                  )}
                  {renderListSection(
                    'Công thức tính toán (calculationFormulas)',
                    result.calculationFormulas,
                    'Không có công thức tính toán.',
                  )}
                  {renderListSection(
                    'Điều kiện trạng thái phê duyệt (approvalStatusConditions)',
                    result.approvalStatusConditions,
                    'Không có điều kiện phê duyệt.',
                  )}
                  {renderListSection(
                    'Điều kiện ngoại lệ (exclusionConditions)',
                    result.exclusionConditions,
                    'Không có điều kiện ngoại lệ.',
                    'warning',
                  )}
                  {renderListSection(
                    'Logic xử lý sau truy vấn (postQueryProcessingLogic)',
                    result.postQueryProcessingLogic,
                    'Không có logic xử lý sau truy vấn.',
                  )}
                </div>
              </div>
            )}

            {/* Tab 6: Phân quyền và cảnh báo */}
            {detailTab === 'governance' && (
              <div className="space-y-4 text-xs">
                {/* 3 lớp phân quyền */}
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-content-secondary">
                    Kiểm tra phân quyền 3 lớp
                  </h4>
                  {result.authorizationRequirements === null ? (
                    <p className="text-xs text-content-secondary">
                      API chưa trả về thông tin yêu cầu phân quyền.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="rounded-xl border border-border bg-background/50 p-3.5 space-y-1.5">
                        <div className="font-semibold text-content-secondary">
                          1. Quyền sử dụng trợ lý
                        </div>
                        <div>
                          {renderBoolBadge(
                            result.authorizationRequirements.agentAuthorized,
                            'Được phép',
                            'Không được phép',
                          )}
                        </div>
                      </div>
                      <div className="rounded-xl border border-border bg-background/50 p-3.5 space-y-1.5">
                        <div className="font-semibold text-content-secondary">
                          2. Quyền nguồn dữ liệu
                        </div>
                        <div>
                          {renderBoolBadge(
                            result.authorizationRequirements.dataSourcesAuthorized,
                            'Được phép',
                            'Không được phép',
                          )}
                        </div>
                      </div>
                      <div className="rounded-xl border border-border bg-background/50 p-3.5 space-y-1.5">
                        <div className="font-semibold text-content-secondary">
                          3. Quyền dữ liệu theo dòng (Row-level)
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {result.authorizationRequirements.requiresSourceRowLevelAuthorization ? (
                            result.authorizationRequirements.rowLevelAuthorizationConfigured ? (
                              <Badge variant="success">Đã cấu hình phân quyền dòng</Badge>
                            ) : (
                              <Badge variant="primary">Chưa cấu hình phân quyền dòng</Badge>
                            )
                          ) : (
                            <Badge variant="outline">Không yêu cầu phân quyền dòng</Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {result.authorizationRequirements &&
                    result.authorizationRequirements.sourceAuthorizationLogics.length > 0 &&
                    renderListSection(
                      'Logic phân quyền từ phần mềm nguồn (sourceAuthorizationLogics)',
                      result.authorizationRequirements.sourceAuthorizationLogics,
                      'Không có logic phân quyền nguồn.',
                    )}
                </div>

                {/* Độ nhạy cảm dữ liệu */}
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-content-secondary">
                    Kiểm soát độ nhạy cảm dữ liệu (dataSensitivity)
                  </h4>
                  {result.dataSensitivity === null ? (
                    <p className="text-xs text-content-secondary">
                      API chưa trả về thống kê độ nhạy cảm dữ liệu.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <div className="rounded-xl border border-border bg-background/50 p-3">
                          <div className="text-content-secondary">Cột được đưa vào context</div>
                          <div className="mt-1 text-base font-bold text-content-primary tabular-nums">
                            {result.dataSensitivity.includedColumnCount !== null
                              ? formatNumber(result.dataSensitivity.includedColumnCount)
                              : '—'}
                          </div>
                        </div>
                        <div className="rounded-xl border border-border bg-background/50 p-3">
                          <div className="text-content-secondary">Cột SecretForbidden đã loại</div>
                          <div className="mt-1 text-base font-bold text-content-primary tabular-nums">
                            {result.dataSensitivity.excludedSecretForbiddenCount !== null
                              ? formatNumber(result.dataSensitivity.excludedSecretForbiddenCount)
                              : '—'}
                          </div>
                        </div>
                        <div className="rounded-xl border border-border bg-background/50 p-3">
                          <div className="text-content-secondary">Cột cần che dữ liệu (Masked)</div>
                          <div className="mt-1 text-base font-bold text-content-primary tabular-nums">
                            {formatNumber(result.dataSensitivity.maskedColumns.length)}
                          </div>
                        </div>
                        <div className="rounded-xl border border-border bg-background/50 p-3">
                          <div className="text-content-secondary">Cột hạn chế (Restricted)</div>
                          <div className="mt-1 text-base font-bold text-content-primary tabular-nums">
                            {formatNumber(result.dataSensitivity.restrictedColumns.length)}
                          </div>
                        </div>
                      </div>
                      {(result.dataSensitivity.maskedColumns.length > 0 ||
                        result.dataSensitivity.restrictedColumns.length > 0) && (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          {renderListSection(
                            'Cột cần che dữ liệu (maskedColumns)',
                            result.dataSensitivity.maskedColumns,
                            'Không có cột cần che.',
                            'warning',
                          )}
                          {renderListSection(
                            'Cột bị hạn chế (restrictedColumns)',
                            result.dataSensitivity.restrictedColumns,
                            'Không có cột bị hạn chế.',
                            'warning',
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Thông tin còn thiếu (missingInformation) */}
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-content-secondary">
                    Thông tin còn thiếu / Cảnh báo (
                    {result.missingInformation ? result.missingInformation.length : '—'})
                  </h4>
                  {result.missingInformation === null ? (
                    <p className="text-xs text-content-secondary">
                      API chưa trả về danh sách missingInformation.
                    </p>
                  ) : result.missingInformation.length === 0 ? (
                    <p className="text-xs text-content-secondary">
                      Không phát hiện thông tin còn thiếu.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {result.missingInformation.map((mi, idx) => (
                        <div
                          key={`${mi.code}-${idx}`}
                          className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-amber-800 dark:text-amber-200"
                        >
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {mi.code && (
                                <Badge variant="warning" className="font-mono">
                                  {mi.code}
                                </Badge>
                              )}
                              {mi.category && <Badge variant="outline">{mi.category}</Badge>}
                            </div>
                            <div className="whitespace-normal break-words">
                              {mi.message || 'Thiếu thông tin cấu hình.'}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      {!previewMutation.isPending && !errorInfo && !result && (
        <Card className="p-6">
          <EmptyState
            icon={<Layers className="h-6 w-6 text-content-secondary" />}
            title="Chưa có kết quả phân tích truy vấn"
            description="Chọn trợ lý AI, nhập câu hỏi tiếng Việt (và câu hỏi ngữ cảnh trước đó nếu cần) rồi nhấn Phân tích."
          />
        </Card>
      )}
    </div>
  );
};
