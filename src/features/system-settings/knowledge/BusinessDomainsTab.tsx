import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Eye,
  FolderKanban,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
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
  type BusinessDomainDetailDto,
  type BusinessDomainListItemDto,
  type UpsertBusinessDomainRequest,
} from '@/services/aiKnowledgeCatalogService';
import { aiKnowledgeService, getKnowledgeErrorMessage } from '@/services/aiKnowledgeService';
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
  KnowledgeStatusBadge,
  SourceEvidenceList,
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

const ACTIVE_OPTIONS = [
  { value: 'all', label: 'Tất cả hiệu lực' },
  { value: 'active', label: 'Đang kích hoạt' },
  { value: 'inactive', label: 'Đang tắt' },
];

const VERIFICATION_OPTIONS = [
  { value: 'Unverified', label: 'Chưa xác minh' },
  { value: 'Reviewed', label: 'Đã rà soát' },
  { value: 'Verified', label: 'Đã xác minh' },
];

interface DomainFormState {
  businessCode: string;
  systemCode: string;
  moduleCode: string;
  name: string;
  description: string;
  keywords: string[];
  synonyms: string[];
  exampleQuestions: string[];
  relatedBusinessCodes: string[];
  relatedDataSourceCodes: string[];
  verificationLevel: string;
  version: string;
  isActive: boolean;
}

const EMPTY_FORM: DomainFormState = {
  businessCode: '',
  systemCode: '',
  moduleCode: '',
  name: '',
  description: '',
  keywords: [],
  synonyms: [],
  exampleQuestions: [],
  relatedBusinessCodes: [],
  relatedDataSourceCodes: [],
  verificationLevel: 'Unverified',
  version: '1.0',
  isActive: true,
};

export const BusinessDomainsTab: React.FC = () => {
  const queryClient = useQueryClient();

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 300);
  const [systemCode, setSystemCode] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [activeFilter, setActiveFilter] = useState('all');
  const [includeDeleted, setIncludeDeleted] = useState(false);
  const [page, setPage] = useState(1);

  const [detailTarget, setDetailTarget] = useState<BusinessDomainListItemDto | null>(null);
  const [editorState, setEditorState] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    target: BusinessDomainDetailDto | null;
  }>({ open: false, mode: 'create', target: null });
  const [form, setForm] = useState<DomainFormState>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<BusinessDomainListItemDto | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    item: BusinessDomainListItemDto;
  } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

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

  const isActiveParam =
    activeFilter === 'active' ? true : activeFilter === 'inactive' ? false : undefined;

  const listQuery = useQuery({
    queryKey: [
      'ai-business-domains',
      page,
      debouncedSearch,
      systemCode,
      statusFilter,
      isActiveParam,
      includeDeleted,
    ],
    queryFn: ({ signal }) =>
      aiKnowledgeCatalogService.getBusinessDomains(
        {
          page,
          pageSize: PAGE_SIZE,
          keyword: debouncedSearch,
          systemCode,
          status: statusFilter,
          isActive: isActiveParam,
          includeDeleted,
        },
        signal,
      ),
    placeholderData: (prev) => prev,
  });

  const detailQuery = useQuery({
    queryKey: ['ai-business-domain-detail', detailTarget?.publicId ?? ''],
    queryFn: ({ signal }) =>
      aiKnowledgeCatalogService.getBusinessDomainDetail(detailTarget!.publicId, signal),
    enabled: Boolean(detailTarget?.publicId),
  });

  const detailData = detailQuery.data;

  // Cross-references when viewing detail
  const relatedTablesQuery = useQuery({
    queryKey: ['ai-domain-related-tables', detailData?.systemCode, detailData?.businessCode],
    queryFn: ({ signal }) =>
      aiKnowledgeCatalogService.getDataDictionary(
        { page: 1, pageSize: 20, systemCode: detailData?.systemCode ?? undefined },
        signal,
      ),
    enabled: Boolean(detailData?.publicId),
  });

  const relatedPatternsQuery = useQuery({
    queryKey: ['ai-domain-related-patterns', detailData?.systemCode, detailData?.businessCode],
    queryFn: ({ signal }) =>
      aiKnowledgeCatalogService.getQueryPatterns(
        {
          page: 1,
          pageSize: 20,
          systemCode: detailData?.systemCode ?? undefined,
          businessCode: detailData?.businessCode ?? undefined,
        },
        signal,
      ),
    enabled: Boolean(detailData?.publicId && detailData?.businessCode),
  });

  const relatedKnowledgeQuery = useQuery({
    queryKey: ['ai-domain-related-knowledge', detailData?.businessCode],
    queryFn: ({ signal }) =>
      aiKnowledgeService.getKnowledgeList(
        { page: 1, pageSize: 10, search: detailData?.businessCode ?? undefined },
        signal,
      ),
    enabled: Boolean(detailData?.publicId && detailData?.businessCode),
  });

  const relatedTables = useMemo(() => {
    const code = detailData?.businessCode;
    if (!code) return [];
    return (relatedTablesQuery.data?.items ?? []).filter((t) =>
      (t.businessCodes ?? []).includes(code),
    );
  }, [relatedTablesQuery.data?.items, detailData?.businessCode]);

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['ai-business-domains'] });
    void queryClient.invalidateQueries({ queryKey: ['ai-business-domain-detail'] });
    void queryClient.invalidateQueries({ queryKey: ['knowledge-hub-overview'] });
  };

  const openCreate = () => {
    setForm({
      ...EMPTY_FORM,
      systemCode: systems[0]?.code ?? '',
    });
    setFormErrors({});
    setEditorState({ open: true, mode: 'create', target: null });
  };

  const openEdit = async (item: BusinessDomainListItemDto) => {
    setBusyId(item.publicId);
    try {
      const detail = await aiKnowledgeCatalogService.getBusinessDomainDetail(item.publicId);
      setForm({
        businessCode: detail.businessCode ?? '',
        systemCode: detail.systemCode ?? '',
        moduleCode: detail.moduleCode ?? '',
        name: detail.name ?? '',
        description: detail.description ?? '',
        keywords: detail.keywords ?? [],
        synonyms: detail.synonyms ?? [],
        exampleQuestions: detail.exampleQuestions ?? [],
        relatedBusinessCodes: detail.relatedBusinessCodes ?? [],
        relatedDataSourceCodes: detail.relatedDataSourceCodes ?? [],
        verificationLevel: detail.verificationLevel ?? 'Unverified',
        version: detail.version ?? '1.0',
        isActive: detail.isActive,
      });
      setFormErrors({});
      setEditorState({ open: true, mode: 'edit', target: detail });
    } catch (err) {
      toast.error(getKnowledgeErrorMessage(err, 'Không thể tải chi tiết danh mục nghiệp vụ.'));
    } finally {
      setBusyId(null);
    }
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload: UpsertBusinessDomainRequest = {
        businessCode: form.businessCode.trim().toUpperCase(),
        systemCode: form.systemCode.trim(),
        moduleCode: form.moduleCode.trim(),
        name: form.name.trim(),
        description: form.description.trim(),
        keywords: form.keywords,
        synonyms: form.synonyms,
        exampleQuestions: form.exampleQuestions,
        relatedBusinessCodes: form.relatedBusinessCodes,
        relatedDataSourceCodes: form.relatedDataSourceCodes,
        verificationLevel: form.verificationLevel || null,
        version: form.version.trim() || null,
        sourceEvidence: editorState.target?.sourceEvidence ?? null,
        isActive: form.isActive,
      };
      if (editorState.mode === 'create') {
        return aiKnowledgeCatalogService.createBusinessDomain(payload);
      }
      return aiKnowledgeCatalogService.updateBusinessDomain(editorState.target!.publicId, payload);
    },
    onSuccess: (saved) => {
      toast.success(
        editorState.mode === 'create'
          ? `Đã thêm danh mục nghiệp vụ “${saved.name}”.`
          : `Đã cập nhật danh mục nghiệp vụ “${saved.name}”.`,
      );
      setEditorState({ open: false, mode: 'create', target: null });
      invalidateAll();
    },
    onError: (err) => {
      toast.error(getKnowledgeErrorMessage(err, 'Không thể lưu danh mục nghiệp vụ.'));
    },
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!form.businessCode.trim()) errs.businessCode = 'Vui lòng nhập mã nghiệp vụ.';
    if (!form.systemCode.trim()) errs.systemCode = 'Vui lòng chọn hệ thống.';
    if (!form.moduleCode.trim()) errs.moduleCode = 'Vui lòng nhập mã phân hệ.';
    if (!form.name.trim()) errs.name = 'Vui lòng nhập tên nghiệp vụ.';
    if (!form.description.trim()) errs.description = 'Vui lòng nhập mô tả nghiệp vụ.';
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) return;
    saveMutation.mutate();
  };

  const handleToggleActive = async (item: BusinessDomainListItemDto) => {
    if (item.isDeleted || busyId) return;
    setBusyId(item.publicId);
    try {
      await aiKnowledgeCatalogService.updateBusinessDomainStatus(item.publicId, !item.isActive);
      toast.success(
        !item.isActive
          ? `Đã bật danh mục “${item.name}”.`
          : `Đã tắt danh mục “${item.name}”.`,
      );
      invalidateAll();
    } catch (err) {
      toast.error(getKnowledgeErrorMessage(err, 'Không thể đổi trạng thái hiệu lực.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleRestore = async (item: BusinessDomainListItemDto) => {
    if (!item.isDeleted || busyId) return;
    setBusyId(item.publicId);
    try {
      await aiKnowledgeCatalogService.restoreBusinessDomain(item.publicId);
      toast.success(`Đã khôi phục danh mục “${item.name}”.`);
      invalidateAll();
    } catch (err) {
      toast.error(getKnowledgeErrorMessage(err, 'Không thể khôi phục danh mục.'));
    } finally {
      setBusyId(null);
    }
  };

  const deleteMutation = useMutation({
    mutationFn: (item: BusinessDomainListItemDto) =>
      aiKnowledgeCatalogService.deleteBusinessDomain(item.publicId),
    onSuccess: (_res, item) => {
      toast.success(`Đã xóa mềm danh mục “${item.name}”.`);
      setDeleteTarget(null);
      if (detailTarget?.publicId === item.publicId) setDetailTarget(null);
      invalidateAll();
    },
    onError: (err) => {
      toast.error(getKnowledgeErrorMessage(err, 'Không thể xóa mềm danh mục nghiệp vụ.'));
    },
  });

  const items = listQuery.data?.items ?? [];
  const totalCount = listQuery.data?.totalCount ?? 0;

  const buildActions = (item: BusinessDomainListItemDto): DropdownMenuItem[] => {
    if (item.isDeleted) {
      return [
        {
          key: 'detail',
          label: 'Xem chi tiết',
          icon: <Eye className="h-4 w-4" />,
          onClick: () => setDetailTarget(item),
        },
        {
          key: 'restore',
          label: 'Khôi phục',
          icon: <RotateCcw className="h-4 w-4" />,
          onClick: () => void handleRestore(item),
        },
      ];
    }
    return [
      {
        key: 'detail',
        label: 'Xem chi tiết',
        icon: <Eye className="h-4 w-4" />,
        onClick: () => setDetailTarget(item),
      },
      {
        key: 'edit',
        label: 'Chỉnh sửa',
        icon: <Pencil className="h-4 w-4" />,
        onClick: () => void openEdit(item),
      },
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
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
            <SearchInput
              value={searchInput}
              onChange={(val) => {
                setSearchInput(val);
                setPage(1);
              }}
              placeholder="Tìm mã, tên, từ khóa nghiệp vụ..."
            />
            <Select
              options={systemFilterOptions}
              value={systemCode}
              onChange={(val) => {
                setSystemCode(val);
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
            <Select
              options={ACTIVE_OPTIONS}
              value={activeFilter}
              onChange={(val) => {
                setActiveFilter(val);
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
                Thêm danh mục nghiệp vụ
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
            title="Không thể tải danh mục nghiệp vụ"
            message={getKnowledgeErrorMessage(listQuery.error)}
            onRetry={() => void listQuery.refetch()}
          />
        </Card>
      ) : items.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<FolderKanban className="h-6 w-6 text-primary" />}
            title="Chưa có danh mục nghiệp vụ nào"
            description="Nhập gói Knowledge Package hoặc thêm mới danh mục nghiệp vụ để phân nhóm kiến thức."
            action={
              <Button variant="primary" size="sm" onClick={openCreate}>
                Thêm danh mục nghiệp vụ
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
            <table className={cn(ADMIN_TABLE_CLASS, 'min-w-[920px]')}>
              <thead>
                <tr className={ADMIN_THEAD_ROW_CLASS}>
                  <th className="px-3.5 py-2.5 text-center">Mã nghiệp vụ</th>
                  <th className="px-3.5 py-2.5 text-left">Tên & Mô tả</th>
                  <th className="px-3.5 py-2.5 text-center">Hệ thống / Phân hệ</th>
                  <th className="px-3.5 py-2.5 text-center">Xác minh</th>
                  <th className="px-3.5 py-2.5 text-center">Phiên bản</th>
                  <th className="px-3.5 py-2.5 text-center">Hiệu lực</th>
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
                        {item.businessCode || '—'}
                      </Badge>
                    </td>
                    <td className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => setDetailTarget(item)}
                        className="text-left font-semibold text-content-primary hover:text-primary whitespace-normal break-words"
                      >
                        {item.name || '—'}
                      </button>
                      {item.description && (
                        <p className="mt-0.5 text-xs text-content-secondary whitespace-normal break-words">
                          {item.description}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-3 text-center text-xs">
                      <div className="font-medium text-content-primary">
                        {item.systemCode || '—'}
                      </div>
                      <div className="text-content-secondary">{item.moduleCode || '—'}</div>
                    </td>
                    <td className="px-3 py-3 text-center">
                      <VerificationBadge value={item.verificationLevel} />
                    </td>
                    <td className="px-3 py-3 text-center font-mono text-xs">
                      {item.version || '1.0'}
                    </td>
                    <td className="px-3 py-3 text-center">
                      <Switch
                        checked={item.isActive}
                        disabled={item.isDeleted || busyId === item.publicId}
                        onCheckedChange={() => void handleToggleActive(item)}
                      />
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

      {/* Detail Drawer */}
      <Drawer
        open={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        title={detailData?.name || detailTarget?.name || 'Chi tiết danh mục nghiệp vụ'}
        description={
          detailData
            ? `${detailData.businessCode} • Hệ thống: ${detailData.systemCode} • Phân hệ: ${detailData.moduleCode}`
            : undefined
        }
        widthClassName="max-w-3xl"
      >
        {detailQuery.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-40 w-full rounded-xl" />
          </div>
        ) : detailQuery.isError ? (
          <ErrorState
            title="Không thể tải chi tiết"
            message={getKnowledgeErrorMessage(detailQuery.error)}
            onRetry={() => void detailQuery.refetch()}
          />
        ) : detailData ? (
          <div className="space-y-5 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <KnowledgeStatusBadge value={detailData.status} isDeleted={detailData.isDeleted} />
              <VerificationBadge value={detailData.verificationLevel} />
              <Badge variant="outline" className="font-mono">
                Phiên bản {detailData.version || '1.0'}
              </Badge>
              <Badge variant={detailData.isActive ? 'success' : 'warning'}>
                {detailData.isActive ? 'Đang kích hoạt' : 'Đang tắt'}
              </Badge>
            </div>

            <section className="space-y-2 rounded-xl border border-border bg-background/50 p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-content-secondary">
                Mô tả nghiệp vụ
              </h4>
              <p className="text-content-primary whitespace-normal break-words">
                {detailData.description || '—'}
              </p>
              <div className="text-xs text-content-secondary">
                Cập nhật gần nhất: {formatDateTime(detailData.updatedAt)}
                {detailData.updatedByEmployeeCode ? ` bởi ${detailData.updatedByEmployeeCode}` : ''}
              </div>
            </section>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <section className="space-y-2 rounded-xl border border-border p-4">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-content-secondary">
                  Từ khóa & Từ đồng nghĩa
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {(detailData.keywords ?? []).map((kw) => (
                    <Badge key={kw} variant="primary">
                      {kw}
                    </Badge>
                  ))}
                  {(detailData.synonyms ?? []).map((syn) => (
                    <Badge key={syn} variant="outline">
                      {syn}
                    </Badge>
                  ))}
                  {(detailData.keywords?.length ?? 0) === 0 &&
                    (detailData.synonyms?.length ?? 0) === 0 && (
                      <span className="text-xs text-content-secondary">Chưa có từ khóa.</span>
                    )}
                </div>
              </section>

              <section className="space-y-2 rounded-xl border border-border p-4">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-content-secondary">
                  Ví dụ câu hỏi
                </h4>
                {(detailData.exampleQuestions?.length ?? 0) > 0 ? (
                  <ul className="list-disc space-y-1 pl-4 text-xs text-content-primary">
                    {detailData.exampleQuestions!.map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ul>
                ) : (
                  <span className="text-xs text-content-secondary">Chưa có câu hỏi minh họa.</span>
                )}
              </section>
            </div>

            {/* Liên kết Kiến thức, Bảng & Mẫu truy vấn */}
            <section className="space-y-3 rounded-xl border border-border p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-content-secondary">
                Liên kết nghiệp vụ (Kiến thức • Bảng dữ liệu • Mẫu truy vấn)
              </h4>

              <div className="space-y-2 text-xs">
                <div>
                  <span className="font-semibold text-content-primary">Nguồn dữ liệu liên quan: </span>
                  {(detailData.relatedDataSourceCodes?.length ?? 0) > 0
                    ? detailData.relatedDataSourceCodes!.join(', ')
                    : '—'}
                </div>

                <div>
                  <div className="mb-1 font-semibold text-content-primary">
                    Bảng dữ liệu liên quan ({relatedTables.length}):
                  </div>
                  {relatedTables.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {relatedTables.map((t) => (
                        <Badge key={t.publicId} variant="outline" className="font-mono">
                          {t.schemaName}.{t.objectName}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <span className="text-content-secondary">Chưa ghi nhận bảng liên kết trực tiếp.</span>
                  )}
                </div>

                <div>
                  <div className="mb-1 font-semibold text-content-primary">
                    Mẫu truy vấn liên quan ({relatedPatternsQuery.data?.items.length ?? 0}):
                  </div>
                  {(relatedPatternsQuery.data?.items.length ?? 0) > 0 ? (
                    <div className="space-y-1">
                      {relatedPatternsQuery.data!.items.map((p) => (
                        <div
                          key={p.publicId}
                          className="flex items-center gap-2 rounded border border-border/70 px-2 py-1"
                        >
                          <code className="font-mono text-primary">{p.patternCode}</code>
                          <span className="text-content-primary">{p.title}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <span className="text-content-secondary">Chưa có mẫu truy vấn gắn mã nghiệp vụ này.</span>
                  )}
                </div>

                <div>
                  <div className="mb-1 font-semibold text-content-primary">
                    Kiến thức liên quan theo mã ({relatedKnowledgeQuery.data?.items.length ?? 0}):
                  </div>
                  {(relatedKnowledgeQuery.data?.items.length ?? 0) > 0 ? (
                    <div className="space-y-1">
                      {relatedKnowledgeQuery.data!.items.map((k) => (
                        <div
                          key={k.publicId}
                          className="flex items-center gap-2 rounded border border-border/70 px-2 py-1"
                        >
                          <code className="font-mono text-primary">{k.knowledgeCode}</code>
                          <span className="text-content-primary">{k.title}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <span className="text-content-secondary">Không tìm thấy kiến thức liên quan.</span>
                  )}
                </div>
              </div>
            </section>

            <section className="space-y-2 rounded-xl border border-border p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-content-secondary">
                Bằng chứng mã nguồn
              </h4>
              <SourceEvidenceList items={detailData.sourceEvidence} />
            </section>
          </div>
        ) : null}
      </Drawer>

      {/* Editor Drawer */}
      <Drawer
        open={editorState.open}
        onClose={() => setEditorState({ open: false, mode: 'create', target: null })}
        title={
          editorState.mode === 'create' ? 'Thêm danh mục nghiệp vụ' : 'Chỉnh sửa danh mục nghiệp vụ'
        }
        widthClassName="max-w-3xl"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setEditorState({ open: false, mode: 'create', target: null })}
            >
              Hủy
            </Button>
            <Button
              variant="primary"
              type="submit"
              form="business-domain-form"
              isLoading={saveMutation.isPending}
            >
              {editorState.mode === 'create' ? 'Tạo danh mục' : 'Lưu thay đổi'}
            </Button>
          </>
        }
      >
        <form id="business-domain-form" onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Mã nghiệp vụ *"
              value={form.businessCode}
              disabled={editorState.mode === 'edit'}
              placeholder="VD: HR_ATTENDANCE_OVERTIME"
              onChange={(e) => setForm((p) => ({ ...p, businessCode: e.target.value.toUpperCase() }))}
              error={formErrors.businessCode}
            />
            <Select
              label="Hệ thống *"
              options={systemSelectOptions}
              value={form.systemCode}
              onChange={(val) => setForm((p) => ({ ...p, systemCode: val }))}
              error={formErrors.systemCode}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Mã phân hệ *"
              value={form.moduleCode}
              placeholder="VD: ATTENDANCE"
              onChange={(e) => setForm((p) => ({ ...p, moduleCode: e.target.value }))}
              error={formErrors.moduleCode}
            />
            <Input
              label="Tên nghiệp vụ *"
              value={form.name}
              placeholder="VD: Quản lý chấm công và làm thêm giờ"
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              error={formErrors.name}
            />
          </div>

          <Textarea
            label="Mô tả nghiệp vụ *"
            rows={3}
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            error={formErrors.description}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Mức độ xác minh"
              options={VERIFICATION_OPTIONS}
              value={form.verificationLevel}
              onChange={(val) => setForm((p) => ({ ...p, verificationLevel: val }))}
            />
            <Input
              label="Phiên bản"
              value={form.version}
              onChange={(e) => setForm((p) => ({ ...p, version: e.target.value }))}
            />
          </div>

          <StringListEditor
            label="Từ khóa"
            values={form.keywords}
            onChange={(keywords) => setForm((p) => ({ ...p, keywords }))}
          />
          <StringListEditor
            label="Từ đồng nghĩa"
            values={form.synonyms}
            onChange={(synonyms) => setForm((p) => ({ ...p, synonyms }))}
          />
          <StringListEditor
            label="Ví dụ câu hỏi"
            values={form.exampleQuestions}
            onChange={(exampleQuestions) => setForm((p) => ({ ...p, exampleQuestions }))}
          />
          <StringListEditor
            label="Mã nguồn dữ liệu liên quan"
            values={form.relatedDataSourceCodes}
            onChange={(relatedDataSourceCodes) =>
              setForm((p) => ({ ...p, relatedDataSourceCodes }))
            }
          />

          <div className="flex items-center justify-between rounded-lg border border-border bg-background/60 p-3">
            <span className="text-sm font-medium text-content-primary">Kích hoạt sử dụng</span>
            <Switch
              checked={form.isActive}
              onCheckedChange={(checked) => setForm((p) => ({ ...p, isActive: checked }))}
            />
          </div>
        </form>
      </Drawer>

      <RowContextMenu
        open={Boolean(contextMenu)}
        x={contextMenu?.x ?? 0}
        y={contextMenu?.y ?? 0}
        title={contextMenu?.item.name || contextMenu?.item.businessCode || undefined}
        items={contextMenu ? buildActions(contextMenu.item) : []}
        onClose={() => setContextMenu(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xác nhận xóa mềm danh mục nghiệp vụ?"
        description={
          deleteTarget
            ? `Bạn có chắc muốn xóa mềm danh mục “${deleteTarget.name}” (${deleteTarget.businessCode})?`
            : ''
        }
        confirmLabel="Xóa mềm"
        variant="danger"
        isLoading={deleteMutation.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget);
        }}
      />
    </div>
  );
};
