import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Archive,
  Eye,
  FileCode2,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Checkbox,
  Drawer,
  type DropdownMenuItem,
  Input,
  RowContextMenu,
  Select,
  Skeleton,
  Switch,
  Textarea,
} from '@/components/ui';
import { ConfirmDialog, EmptyState, ErrorState, Pagination, SearchInput } from '@/components/common';
import { useDebounce } from '@/hooks/useDebounce';
import { aiSystemsDataSourcesService } from '@/services/aiSystemsDataSourcesService';
import {
  aiKnowledgeCatalogService,
  type QueryPatternListItemDto,
  type UpsertQueryPatternRequest,
} from '@/services/aiKnowledgeCatalogService';
import { getKnowledgeErrorMessage } from '@/services/aiKnowledgeService';
import { toast } from '@/stores/toastStore';
import { cn } from '@/utils/cn';
import { formatDateTime } from '@/utils/format';
import {
  ADMIN_PAGINATION_FOOTER_CLASS,
  ADMIN_TABLE_CLASS,
  ADMIN_TBODY_ROW_CLASS,
  ADMIN_THEAD_ROW_CLASS,
  ADMIN_TOOLBAR_CARD_CLASS,
} from '../components/SettingsModuleHeader';
import {
  JsonMappingView,
  KnowledgeStatusBadge,
  SourceEvidenceList,
  SqlCodeViewer,
  StringListEditor,
  VerificationBadge,
} from './knowledgeUiHelpers';

const PAGE_SIZE = 20;

const STATUS_OPTIONS = [
  { value: 'all', label: 'Tất cả trạng thái' },
  { value: 'Draft', label: 'Bản nháp' },
  { value: 'Published', label: 'Đã xuất bản' },
  { value: 'Archived', label: 'Đã lưu trữ' },
];

const SQL_REF_OPTIONS = [
  { value: 'all', label: 'Tất cả loại SQL' },
  { value: 'SqlTemplate', label: 'SQL Template' },
  { value: 'PseudoSql', label: 'Pseudo SQL' },
  { value: 'StoredProcedure', label: 'Stored Procedure' },
];

interface PatternFormState {
  patternCode: string;
  systemCode: string;
  title: string;
  description: string;
  businessCodes: string[];
  tablesAndViews: string[];
  requiredColumns: string[];
  joins: string[];
  filterConditions: string[];
  calculationFormula: string;
  exclusionConditions: string[];
  postQueryProcessingLogic: string;
  cannotReproduceFullyInSql: boolean;
  sqlReferenceType: string;
  sqlTemplate: string;
  verificationLevel: string;
  changeSummary: string;
}

const EMPTY_PATTERN_FORM: PatternFormState = {
  patternCode: '',
  systemCode: '',
  title: '',
  description: '',
  businessCodes: [],
  tablesAndViews: [],
  requiredColumns: [],
  joins: [],
  filterConditions: [],
  calculationFormula: '',
  exclusionConditions: [],
  postQueryProcessingLogic: '',
  cannotReproduceFullyInSql: false,
  sqlReferenceType: 'SqlTemplate',
  sqlTemplate: '',
  verificationLevel: 'Unverified',
  changeSummary: '',
};

export const QueryPatternsTab: React.FC = () => {
  const queryClient = useQueryClient();

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 300);
  const [businessCodeInput, setBusinessCodeInput] = useState('');
  const debouncedBusinessCode = useDebounce(businessCodeInput, 300);
  const [systemCode, setSystemCode] = useState('all');
  const [sqlRefType, setSqlRefType] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [includeDeleted, setIncludeDeleted] = useState(false);
  const [page, setPage] = useState(1);

  const [detailId, setDetailId] = useState<string | null>(null);
  const [editorState, setEditorState] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    publicId: string | null;
  }>({ open: false, mode: 'create', publicId: null });
  const [form, setForm] = useState<PatternFormState>(EMPTY_PATTERN_FORM);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<QueryPatternListItemDto | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    item: QueryPatternListItemDto;
  } | null>(null);

  const systemsQuery = useQuery({
    queryKey: ['ai-systems-all'],
    queryFn: ({ signal }) => aiSystemsDataSourcesService.getAllActiveSystems(signal),
    staleTime: 30_000,
  });

  const systems = useMemo(() => systemsQuery.data ?? [], [systemsQuery.data]);
  const systemFilterOptions = useMemo(
    () => [
      { value: 'all', label: 'Tất cả hệ thống' },
      ...systems.map((s) => ({ value: s.code, label: `${s.name} (${s.code})` })),
    ],
    [systems],
  );
  const systemSelectOptions = useMemo(
    () => systems.map((s) => ({ value: s.code, label: `${s.name} (${s.code})` })),
    [systems],
  );

  const listQuery = useQuery({
    queryKey: [
      'ai-query-patterns',
      page,
      debouncedSearch,
      debouncedBusinessCode,
      systemCode,
      sqlRefType,
      statusFilter,
      includeDeleted,
    ],
    queryFn: ({ signal }) =>
      aiKnowledgeCatalogService.getQueryPatterns(
        {
          page,
          pageSize: PAGE_SIZE,
          keyword: debouncedSearch,
          businessCode: debouncedBusinessCode,
          systemCode,
          sqlReferenceType: sqlRefType,
          status: statusFilter,
          includeDeleted,
        },
        signal,
      ),
    placeholderData: (prev) => prev,
  });

  const detailQuery = useQuery({
    queryKey: ['ai-query-pattern-detail', detailId ?? ''],
    queryFn: ({ signal }) => aiKnowledgeCatalogService.getQueryPatternDetail(detailId!, signal),
    enabled: Boolean(detailId),
  });

  const versionsQuery = useQuery({
    queryKey: ['ai-query-pattern-versions', detailId ?? ''],
    queryFn: ({ signal }) => aiKnowledgeCatalogService.getQueryPatternVersions(detailId!, signal),
    enabled: Boolean(detailId),
  });

  const detail = detailQuery.data;

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['ai-query-patterns'] });
    void queryClient.invalidateQueries({ queryKey: ['ai-query-pattern-detail'] });
    void queryClient.invalidateQueries({ queryKey: ['knowledge-hub-overview'] });
  };

  const publishMutation = useMutation({
    mutationFn: (id: string) => aiKnowledgeCatalogService.publishQueryPattern(id),
    onSuccess: () => {
      toast.success('Đã xuất bản mẫu truy vấn.');
      invalidateAll();
    },
    onError: (err) => toast.error(getKnowledgeErrorMessage(err, 'Không thể xuất bản mẫu truy vấn.')),
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => aiKnowledgeCatalogService.archiveQueryPattern(id),
    onSuccess: () => {
      toast.success('Đã lưu trữ mẫu truy vấn.');
      invalidateAll();
    },
    onError: (err) => toast.error(getKnowledgeErrorMessage(err, 'Không thể lưu trữ mẫu truy vấn.')),
  });

  const restoreMutation = useMutation({
    mutationFn: (id: string) => aiKnowledgeCatalogService.restoreQueryPattern(id),
    onSuccess: () => {
      toast.success('Đã khôi phục mẫu truy vấn.');
      invalidateAll();
    },
    onError: (err) => toast.error(getKnowledgeErrorMessage(err, 'Không thể khôi phục mẫu truy vấn.')),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => aiKnowledgeCatalogService.deleteQueryPattern(id),
    onSuccess: () => {
      toast.success('Đã xóa mềm mẫu truy vấn.');
      setDeleteTarget(null);
      invalidateAll();
    },
    onError: (err) => toast.error(getKnowledgeErrorMessage(err, 'Không thể xóa mềm mẫu truy vấn.')),
  });

  const openCreate = () => {
    setForm({ ...EMPTY_PATTERN_FORM, systemCode: systems[0]?.code ?? '' });
    setFormErrors({});
    setEditorState({ open: true, mode: 'create', publicId: null });
  };

  const openEdit = async (item: QueryPatternListItemDto) => {
    try {
      const d = await aiKnowledgeCatalogService.getQueryPatternDetail(item.publicId);
      setForm({
        patternCode: d.patternCode ?? '',
        systemCode: d.systemCode ?? '',
        title: d.title ?? '',
        description: d.description ?? '',
        businessCodes: d.businessCodes ?? [],
        tablesAndViews: d.tablesAndViews ?? [],
        requiredColumns: d.requiredColumns ?? [],
        joins: d.joins ?? [],
        filterConditions: d.filterConditions ?? [],
        calculationFormula: d.calculationFormula ?? '',
        exclusionConditions: d.exclusionConditions ?? [],
        postQueryProcessingLogic: d.postQueryProcessingLogic ?? '',
        cannotReproduceFullyInSql: d.cannotReproduceFullyInSql,
        sqlReferenceType: d.sqlReferenceType ?? 'SqlTemplate',
        sqlTemplate: d.sqlTemplate ?? '',
        verificationLevel: d.verificationLevel ?? 'Unverified',
        changeSummary: '',
      });
      setFormErrors({});
      setEditorState({ open: true, mode: 'edit', publicId: item.publicId });
    } catch (err) {
      toast.error(getKnowledgeErrorMessage(err, 'Không thể tải chi tiết mẫu truy vấn.'));
    }
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload: UpsertQueryPatternRequest = {
        patternCode: form.patternCode.trim().toUpperCase(),
        systemCode: form.systemCode,
        title: form.title.trim(),
        description: form.description.trim(),
        businessCodes: form.businessCodes,
        tablesAndViews: form.tablesAndViews,
        requiredColumns: form.requiredColumns,
        joins: form.joins,
        filterConditions: form.filterConditions,
        calculationFormula: form.calculationFormula.trim() || null,
        exclusionConditions: form.exclusionConditions,
        postQueryProcessingLogic: form.postQueryProcessingLogic.trim() || null,
        cannotReproduceFullyInSql: form.cannotReproduceFullyInSql,
        sqlReferenceType: form.sqlReferenceType || null,
        sqlTemplate: form.sqlTemplate.trim() || null,
        verificationLevel: form.verificationLevel || null,
        changeSummary: form.changeSummary.trim() || null,
      };
      if (editorState.mode === 'create') {
        return aiKnowledgeCatalogService.createQueryPattern(payload);
      }
      return aiKnowledgeCatalogService.updateQueryPattern(editorState.publicId!, payload);
    },
    onSuccess: (saved) => {
      toast.success(`Đã lưu mẫu truy vấn “${saved.patternCode}”.`);
      setEditorState({ open: false, mode: 'create', publicId: null });
      invalidateAll();
    },
    onError: (err) => toast.error(getKnowledgeErrorMessage(err, 'Không thể lưu mẫu truy vấn.')),
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!form.patternCode.trim()) errs.patternCode = 'Vui lòng nhập mã mẫu truy vấn.';
    if (!form.systemCode) errs.systemCode = 'Vui lòng chọn hệ thống.';
    if (!form.title.trim()) errs.title = 'Vui lòng nhập tên mẫu truy vấn.';
    if (!form.description.trim()) errs.description = 'Vui lòng nhập mô tả mục đích.';
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) return;
    saveMutation.mutate();
  };

  const items = listQuery.data?.items ?? [];
  const totalCount = listQuery.data?.totalCount ?? 0;

  const buildActions = (item: QueryPatternListItemDto): DropdownMenuItem[] => {
    if (item.isDeleted) {
      return [
        {
          key: 'detail',
          label: 'Xem chi tiết',
          icon: <Eye className="h-4 w-4" />,
          onClick: () => setDetailId(item.publicId),
        },
        {
          key: 'restore',
          label: 'Khôi phục',
          icon: <RotateCcw className="h-4 w-4" />,
          onClick: () => restoreMutation.mutate(item.publicId),
        },
      ];
    }
    return [
      {
        key: 'detail',
        label: 'Xem chi tiết 12 nhóm',
        icon: <Eye className="h-4 w-4" />,
        onClick: () => setDetailId(item.publicId),
      },
      {
        key: 'edit',
        label: 'Chỉnh sửa',
        icon: <Pencil className="h-4 w-4" />,
        onClick: () => void openEdit(item),
      },
      {
        key: 'publish',
        label: 'Xuất bản',
        icon: <Send className="h-4 w-4" />,
        onClick: () => publishMutation.mutate(item.publicId),
      },
      ...(item.status !== 'Archived'
        ? [
            {
              key: 'archive',
              label: 'Lưu trữ',
              icon: <Archive className="h-4 w-4" />,
              onClick: () => archiveMutation.mutate(item.publicId),
            },
          ]
        : []),
      {
        key: 'delete',
        label: 'Xóa mềm',
        icon: <Trash2 className="h-4 w-4" />,
        danger: true,
        onClick: () => setDeleteTarget(item),
      },
    ];
  };

  return (
    <div className="space-y-4">
      <Card className={ADMIN_TOOLBAR_CARD_CLASS}>
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            <SearchInput
              value={searchInput}
              onChange={(val) => {
                setSearchInput(val);
                setPage(1);
              }}
              placeholder="Tìm mã, tên mẫu truy vấn..."
            />
            <Select
              options={systemFilterOptions}
              value={systemCode}
              onChange={(val) => {
                setSystemCode(val);
                setPage(1);
              }}
            />
            <Input
              value={businessCodeInput}
              onChange={(e) => {
                setBusinessCodeInput(e.target.value);
                setPage(1);
              }}
              placeholder="Lọc mã nghiệp vụ..."
            />
            <Select
              options={SQL_REF_OPTIONS}
              value={sqlRefType}
              onChange={(val) => {
                setSqlRefType(val);
                setPage(1);
              }}
            />
            <Select
              options={STATUS_OPTIONS}
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val);
                setPage(1);
              }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-content-secondary">
              <Switch
                checked={includeDeleted}
                onCheckedChange={(checked) => {
                  setIncludeDeleted(checked);
                  setPage(1);
                }}
              />
              <span>Hiển thị bản ghi đã xóa</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                isLoading={listQuery.isFetching && !listQuery.isLoading}
                onClick={() => void listQuery.refetch()}
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              >
                Làm mới
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={openCreate}
                leftIcon={<Plus className="h-3.5 w-3.5" />}
              >
                Thêm mẫu truy vấn
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {listQuery.isLoading ? (
        <Card className="space-y-3 p-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-lg" />
          ))}
        </Card>
      ) : listQuery.isError ? (
        <Card className="p-6">
          <ErrorState
            title="Không thể tải mẫu truy vấn"
            message={getKnowledgeErrorMessage(listQuery.error)}
            onRetry={() => void listQuery.refetch()}
          />
        </Card>
      ) : items.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<FileCode2 className="h-6 w-6 text-primary" />}
            title="Chưa có mẫu truy vấn nào"
            description="Nhập gói Knowledge Package 1.1 hoặc thêm mới mẫu truy vấn."
            action={
              <Button variant="primary" size="sm" onClick={openCreate}>
                Thêm mẫu truy vấn
              </Button>
            }
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="border-b border-border bg-background/40 px-4 py-2 text-[11px] text-content-secondary">
            Mẹo: Nhấp chuột phải vào một dòng để mở menu thao tác.
          </div>
          <div className="overflow-x-auto">
            <table className={cn(ADMIN_TABLE_CLASS, 'min-w-[960px]')}>
              <thead>
                <tr className={ADMIN_THEAD_ROW_CLASS}>
                  <th className="px-3.5 py-2.5 text-center">PatternCode</th>
                  <th className="px-3.5 py-2.5 text-left">Tên mẫu truy vấn</th>
                  <th className="px-3.5 py-2.5 text-center">Hệ thống</th>
                  <th className="px-3.5 py-2.5 text-left">Nghiệp vụ</th>
                  <th className="px-3.5 py-2.5 text-center">Loại SQL</th>
                  <th className="px-3.5 py-2.5 text-center">Phiên bản</th>
                  <th className="px-3.5 py-2.5 text-center">Xác minh</th>
                  <th className="px-3.5 py-2.5 text-center">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((item) => (
                  <tr
                    key={item.publicId}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setContextMenu({ x: e.clientX, y: e.clientY, item });
                    }}
                    className={cn(ADMIN_TBODY_ROW_CLASS, 'cursor-context-menu')}
                  >
                    <td className="px-3 py-3 text-center">
                      <Badge variant="default" className="font-mono text-xs">
                        {item.patternCode}
                      </Badge>
                    </td>
                    <td className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => setDetailId(item.publicId)}
                        className="text-left font-semibold text-content-primary hover:text-primary whitespace-normal break-words"
                      >
                        {item.title}
                      </button>
                      {item.cannotReproduceFullyInSql && (
                        <div className="mt-1">
                          <Badge variant="warning" className="text-[10px]">
                            Không tái hiện hoàn toàn bằng SQL
                          </Badge>
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 text-center text-xs">{item.systemCode}</td>
                    <td className="px-3 py-3 text-xs">
                      <div className="flex flex-wrap gap-1">
                        {(item.businessCodes ?? []).map((bc) => (
                          <Badge key={bc} variant="outline" className="font-mono text-[10px]">
                            {bc}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-center text-xs">
                      {item.sqlReferenceType || '—'}
                    </td>
                    <td className="px-3 py-3 text-center font-mono text-xs">
                      v{item.currentVersion}
                      {item.publishedVersion != null ? ` (XB v${item.publishedVersion})` : ''}
                    </td>
                    <td className="px-3 py-3 text-center">
                      <VerificationBadge value={item.verificationLevel} />
                    </td>
                    <td className="px-3 py-3 text-center">
                      <KnowledgeStatusBadge value={item.status} isDeleted={item.isDeleted} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={ADMIN_PAGINATION_FOOTER_CLASS}>
            <Pagination page={page} pageSize={PAGE_SIZE} total={totalCount} onPageChange={setPage} />
          </div>
        </Card>
      )}

      {/* Detail Drawer — 12 Nhóm */}
      <Drawer
        open={Boolean(detailId)}
        onClose={() => setDetailId(null)}
        title={detail?.title || 'Chi tiết mẫu truy vấn'}
        description={
          detail
            ? `${detail.patternCode} • Hệ thống: ${detail.systemCode} • Phiên bản: v${detail.currentVersion}`
            : undefined
        }
        widthClassName="max-w-4xl"
      >
        {detailQuery.isLoading ? (
          <Skeleton className="h-64 w-full rounded-xl" />
        ) : detailQuery.isError ? (
          <ErrorState
            title="Không thể tải chi tiết mẫu truy vấn"
            message={getKnowledgeErrorMessage(detailQuery.error)}
            onRetry={() => void detailQuery.refetch()}
          />
        ) : detail ? (
          <div className="space-y-4 text-xs">
            {detail.cannotReproduceFullyInSql && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-amber-800 dark:text-amber-300">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  <strong>Cảnh báo nghiệp vụ:</strong> Nghiệp vụ này không thể tái hiện hoàn toàn
                  bằng SQL thuần (có logic xử lý bổ sung tại tầng ứng dụng).
                </span>
              </div>
            )}

            {/* 1. Thông tin chung */}
            <section className="space-y-2 rounded-xl border border-border p-3.5">
              <h4 className="font-semibold text-content-primary">1. Thông tin chung</h4>
              <div className="flex flex-wrap gap-2">
                <KnowledgeStatusBadge value={detail.status} isDeleted={detail.isDeleted} />
                <VerificationBadge value={detail.verificationLevel} />
                <Badge variant="outline">{detail.sqlReferenceType || 'SqlTemplate'}</Badge>
              </div>
              <div className="text-content-secondary">
                Mã nghiệp vụ: {(detail.businessCodes ?? []).join(', ') || '—'} • Nguồn dữ liệu:{' '}
                {(detail.dataSourceCodes ?? []).join(', ') || '—'} • Cập nhật:{' '}
                {formatDateTime(detail.updatedAt)}
              </div>
            </section>

            {/* 2. Mô tả / Câu hỏi nghiệp vụ minh họa */}
            <section className="space-y-1.5 rounded-xl border border-border p-3.5">
              <h4 className="font-semibold text-content-primary">
                2. Mục đích & Câu hỏi nghiệp vụ minh họa
              </h4>
              <p className="text-sm text-content-primary whitespace-pre-wrap break-words">
                {detail.description || '—'}
              </p>
            </section>

            {/* 3. Bảng và cột sử dụng */}
            <section className="space-y-1.5 rounded-xl border border-border p-3.5">
              <h4 className="font-semibold text-content-primary">3. Bảng và cột sử dụng</h4>
              <div>
                <span className="text-content-secondary">Bảng / View: </span>
                <span className="font-mono text-content-primary">
                  {(detail.tablesAndViews ?? []).join(', ') || '—'}
                </span>
              </div>
              <div>
                <span className="text-content-secondary">Cột sử dụng: </span>
                <span className="font-mono text-content-primary">
                  {(detail.requiredColumns ?? []).join(', ') || '—'}
                </span>
              </div>
            </section>

            {/* 4. Quan hệ JOIN */}
            <section className="space-y-1.5 rounded-xl border border-border p-3.5">
              <h4 className="font-semibold text-content-primary">4. Quan hệ JOIN</h4>
              {(detail.joins?.length ?? 0) > 0 ? (
                <ul className="list-disc space-y-1 pl-4 font-mono">
                  {detail.joins!.map((j, i) => (
                    <li key={i}>{j}</li>
                  ))}
                </ul>
              ) : (
                <span className="text-content-secondary">—</span>
              )}
              {detail.joinDeduplicationLogic && (
                <div className="pt-1 text-content-secondary">
                  Chống trùng lặp JOIN: {detail.joinDeduplicationLogic}
                </div>
              )}
            </section>

            {/* 5. Điều kiện lọc */}
            <section className="space-y-1.5 rounded-xl border border-border p-3.5">
              <h4 className="font-semibold text-content-primary">5. Điều kiện lọc</h4>
              {(detail.filterConditions?.length ?? 0) > 0 ? (
                <ul className="list-disc space-y-1 pl-4">
                  {detail.filterConditions!.map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
              ) : (
                <span className="text-content-secondary">—</span>
              )}
            </section>

            {/* 6. Công thức tính toán */}
            <section className="space-y-1.5 rounded-xl border border-border p-3.5">
              <h4 className="font-semibold text-content-primary">6. Công thức tính toán</h4>
              <div>Công thức: {detail.calculationFormula || '—'}</div>
              <div>
                Làm tròn: {detail.roundingRule || '—'} • Đơn vị: {detail.unit || '—'}
              </div>
            </section>

            {/* 7. Điều kiện ngoại lệ */}
            <section className="space-y-1.5 rounded-xl border border-border p-3.5">
              <h4 className="font-semibold text-content-primary">7. Điều kiện ngoại lệ</h4>
              {(detail.exclusionConditions?.length ?? 0) > 0 ? (
                <ul className="list-disc space-y-1 pl-4">
                  {detail.exclusionConditions!.map((ex, i) => (
                    <li key={i}>{ex}</li>
                  ))}
                </ul>
              ) : (
                <span className="text-content-secondary">—</span>
              )}
            </section>

            {/* 8 & 9. Tham số đầu vào & Kết quả đầu ra */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <section className="space-y-1.5 rounded-xl border border-border p-3.5">
                <h4 className="font-semibold text-content-primary">8. Tham số đầu vào</h4>
                <JsonMappingView raw={detail.inputParametersJson} emptyText="Không có tham số." />
              </section>
              <section className="space-y-1.5 rounded-xl border border-border p-3.5">
                <h4 className="font-semibold text-content-primary">9. Kết quả đầu ra</h4>
                <JsonMappingView raw={detail.outputFieldsJson} emptyText="Chưa khai báo." />
              </section>
            </div>

            {/* 10. Logic xử lý sau truy vấn */}
            <section className="space-y-1.5 rounded-xl border border-border p-3.5">
              <h4 className="font-semibold text-content-primary">10. Logic xử lý sau truy vấn</h4>
              <p className="whitespace-pre-wrap break-words text-content-primary">
                {detail.postQueryProcessingLogic || '—'}
              </p>
            </section>

            {/* 11. SQL Template hoặc Pseudo SQL (Không có nút thực thi SQL) */}
            <section className="space-y-2 rounded-xl border border-border p-3.5">
              <h4 className="font-semibold text-content-primary">
                11. {detail.sqlReferenceType || 'SQL Template / Pseudo SQL'} (Chỉ tham khảo)
              </h4>
              {detail.sqlTemplate ? (
                <SqlCodeViewer
                  code={detail.sqlTemplate}
                  label={detail.sqlReferenceType || 'SQL Template'}
                />
              ) : (
                <span className="text-content-secondary">Chưa có SQL Template.</span>
              )}
            </section>

            {/* 12. Bằng chứng source code */}
            <section className="space-y-2 rounded-xl border border-border p-3.5">
              <h4 className="font-semibold text-content-primary">12. Bằng chứng source code</h4>
              <SourceEvidenceList items={detail.sourceEvidence} />
              {(versionsQuery.data?.length ?? 0) > 0 && (
                <div className="border-t border-border pt-2 text-[11px] text-content-secondary">
                  Lịch sử phiên bản: {versionsQuery.data!.map((v) => `v${v.versionNumber}`).join(', ')}
                </div>
              )}
            </section>
          </div>
        ) : null}
      </Drawer>

      {/* Editor Drawer */}
      <Drawer
        open={editorState.open}
        onClose={() => setEditorState({ open: false, mode: 'create', publicId: null })}
        title={editorState.mode === 'create' ? 'Thêm mẫu truy vấn' : 'Chỉnh sửa mẫu truy vấn'}
        widthClassName="max-w-4xl"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setEditorState({ open: false, mode: 'create', publicId: null })}
            >
              Hủy
            </Button>
            <Button
              variant="primary"
              type="submit"
              form="query-pattern-form"
              isLoading={saveMutation.isPending}
            >
              Lưu mẫu truy vấn
            </Button>
          </>
        }
      >
        <form id="query-pattern-form" onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Mã mẫu truy vấn *"
              value={form.patternCode}
              disabled={editorState.mode === 'edit'}
              onChange={(e) => setForm((p) => ({ ...p, patternCode: e.target.value.toUpperCase() }))}
              error={formErrors.patternCode}
            />
            <Select
              label="Hệ thống *"
              options={systemSelectOptions}
              value={form.systemCode}
              onChange={(val) => setForm((p) => ({ ...p, systemCode: val }))}
              error={formErrors.systemCode}
            />
          </div>
          <Input
            label="Tên mẫu truy vấn *"
            value={form.title}
            onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            error={formErrors.title}
          />
          <Textarea
            label="Mô tả mục đích & câu hỏi minh họa *"
            rows={2}
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            error={formErrors.description}
          />
          <StringListEditor
            label="Mã nghiệp vụ liên quan"
            values={form.businessCodes}
            onChange={(businessCodes) => setForm((p) => ({ ...p, businessCodes }))}
          />
          <StringListEditor
            label="Bảng và View sử dụng"
            values={form.tablesAndViews}
            onChange={(tablesAndViews) => setForm((p) => ({ ...p, tablesAndViews }))}
          />
          <StringListEditor
            label="Điều kiện lọc"
            values={form.filterConditions}
            onChange={(filterConditions) => setForm((p) => ({ ...p, filterConditions }))}
          />
          <Textarea
            label="SQL Template / Pseudo SQL"
            rows={5}
            value={form.sqlTemplate}
            onChange={(e) => setForm((p) => ({ ...p, sqlTemplate: e.target.value }))}
          />
          <Checkbox
            label="Nghiệp vụ không thể tái hiện hoàn toàn bằng SQL"
            checked={form.cannotReproduceFullyInSql}
            onChange={(e) =>
              setForm((p) => ({ ...p, cannotReproduceFullyInSql: e.target.checked }))
            }
          />
        </form>
      </Drawer>

      <RowContextMenu
        open={Boolean(contextMenu)}
        x={contextMenu?.x ?? 0}
        y={contextMenu?.y ?? 0}
        title={contextMenu?.item.title || contextMenu?.item.patternCode || undefined}
        items={contextMenu ? buildActions(contextMenu.item) : []}
        onClose={() => setContextMenu(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xác nhận xóa mềm mẫu truy vấn?"
        description={
          deleteTarget ? `Bạn có chắc muốn xóa mềm mẫu truy vấn “${deleteTarget.patternCode}”?` : ''
        }
        confirmLabel="Xóa mềm"
        variant="danger"
        isLoading={deleteMutation.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.publicId);
        }}
      />
    </div>
  );
};
