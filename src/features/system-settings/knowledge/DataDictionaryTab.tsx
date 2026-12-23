import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  Database,
  Info,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldAlert,
  Table2,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Checkbox,
  Drawer,
  Input,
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
  type UpsertDataDictionaryObjectRequest,
} from '@/services/aiKnowledgeCatalogService';
import { getKnowledgeErrorMessage } from '@/services/aiKnowledgeService';
import { toast } from '@/stores/toastStore';
import { cn } from '@/utils/cn';
import { formatDateTime } from '@/utils/format';
import {
  JsonMappingView,
  KnowledgeStatusBadge,
  StringListEditor,
  VerificationBadge,
} from './knowledgeUiHelpers';

const PAGE_SIZE = 20;

const OBJECT_TYPE_OPTIONS = [
  { value: 'all', label: 'Tất cả Table & View' },
  { value: 'Table', label: 'Table' },
  { value: 'View', label: 'View' },
];

const STATUS_OPTIONS = [
  { value: 'all', label: 'Tất cả trạng thái' },
  { value: 'Draft', label: 'Bản nháp' },
  { value: 'Published', label: 'Đã xuất bản' },
  { value: 'Archived', label: 'Đã lưu trữ' },
];

interface DictFormState {
  dataSourcePublicId: string;
  schemaName: string;
  objectName: string;
  objectType: string;
  businessMeaning: string;
  primaryKeys: string[];
  defaultFilterConditions: string[];
  softDeleteRule: string;
  statusMappingsJson: string;
  evidence: string;
  needsVerification: boolean;
  verificationLevel: string;
  version: string;
  businessCodes: string[];
}

const EMPTY_DICT_FORM: DictFormState = {
  dataSourcePublicId: '',
  schemaName: 'dbo',
  objectName: '',
  objectType: 'Table',
  businessMeaning: '',
  primaryKeys: [],
  defaultFilterConditions: [],
  softDeleteRule: '',
  statusMappingsJson: '',
  evidence: '',
  needsVerification: true,
  verificationLevel: 'Unverified',
  version: '1.0',
  businessCodes: [],
};

export const DataDictionaryTab: React.FC = () => {
  const queryClient = useQueryClient();

  const [systemCode, setSystemCode] = useState('all');
  const [dataSourceCode, setDataSourceCode] = useState('all');
  const [objectType, setObjectType] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 300);
  const [includeDeleted, setIncludeDeleted] = useState(false);
  const [page, setPage] = useState(1);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editorState, setEditorState] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
  }>({ open: false, mode: 'create' });
  const [form, setForm] = useState<DictFormState>(EMPTY_DICT_FORM);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [deleteOpen, setDeleteOpen] = useState(false);

  const systemsQuery = useQuery({
    queryKey: ['ai-systems-all'],
    queryFn: ({ signal }) => aiSystemsDataSourcesService.getAllActiveSystems(signal),
    staleTime: 30_000,
  });

  const sqlSourcesQuery = useQuery({
    queryKey: ['ai-sql-data-sources'],
    queryFn: ({ signal }) =>
      aiSystemsDataSourcesService.getDataSources(
        { page: 1, pageSize: 100, sourceType: 'SqlServerReadOnly' },
        signal,
      ),
    staleTime: 30_000,
  });

  const systems = useMemo(() => systemsQuery.data ?? [], [systemsQuery.data]);
  const sqlSources = useMemo(() => sqlSourcesQuery.data?.items ?? [], [sqlSourcesQuery.data?.items]);

  const filteredSqlSources = useMemo(() => {
    if (systemCode === 'all') return sqlSources;
    return sqlSources.filter((s) => s.systemCode === systemCode);
  }, [sqlSources, systemCode]);

  const systemOptions = useMemo(
    () => [
      { value: 'all', label: 'Tất cả hệ thống' },
      ...systems.map((s) => ({ value: s.code, label: `${s.name} (${s.code})` })),
    ],
    [systems],
  );

  const dataSourceFilterOptions = useMemo(
    () => [
      { value: 'all', label: 'Tất cả nguồn SQL Server' },
      ...filteredSqlSources.map((ds) => ({ value: ds.code, label: `${ds.name} (${ds.code})` })),
    ],
    [filteredSqlSources],
  );

  const dataSourceSelectOptions = useMemo(
    () => sqlSources.map((ds) => ({ value: ds.publicId, label: `${ds.systemCode} • ${ds.name} (${ds.code})` })),
    [sqlSources],
  );

  const listQuery = useQuery({
    queryKey: [
      'ai-data-dictionary-list',
      page,
      debouncedSearch,
      systemCode,
      dataSourceCode,
      objectType,
      statusFilter,
      includeDeleted,
    ],
    queryFn: ({ signal }) =>
      aiKnowledgeCatalogService.getDataDictionary(
        {
          page,
          pageSize: PAGE_SIZE,
          keyword: debouncedSearch,
          systemCode,
          dataSourceCode,
          objectType,
          status: statusFilter,
          includeDeleted,
        },
        signal,
      ),
    placeholderData: (prev) => prev,
  });

  const items = useMemo(() => listQuery.data?.items ?? [], [listQuery.data?.items]);
  const totalCount = listQuery.data?.totalCount ?? 0;

  useEffect(() => {
    if (items.length > 0 && (!selectedId || !items.some((x) => x.publicId === selectedId))) {
      setSelectedId(items[0].publicId);
    } else if (items.length === 0) {
      setSelectedId(null);
    }
  }, [items, selectedId]);

  const detailQuery = useQuery({
    queryKey: ['ai-data-dictionary-detail', selectedId ?? ''],
    queryFn: ({ signal }) => aiKnowledgeCatalogService.getDataDictionaryDetail(selectedId!, signal),
    enabled: Boolean(selectedId),
  });

  const detail = detailQuery.data;

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['ai-data-dictionary-list'] });
    void queryClient.invalidateQueries({ queryKey: ['ai-data-dictionary-detail'] });
    void queryClient.invalidateQueries({ queryKey: ['knowledge-hub-overview'] });
  };

  const publishMutation = useMutation({
    mutationFn: (id: string) => aiKnowledgeCatalogService.publishDataDictionaryObject(id),
    onSuccess: () => {
      toast.success('Đã xuất bản đối tượng từ điển dữ liệu.');
      invalidateAll();
    },
    onError: (err) => toast.error(getKnowledgeErrorMessage(err, 'Không thể xuất bản.')),
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => aiKnowledgeCatalogService.archiveDataDictionaryObject(id),
    onSuccess: () => {
      toast.success('Đã lưu trữ đối tượng từ điển dữ liệu.');
      invalidateAll();
    },
    onError: (err) => toast.error(getKnowledgeErrorMessage(err, 'Không thể lưu trữ.')),
  });

  const restoreMutation = useMutation({
    mutationFn: (id: string) => aiKnowledgeCatalogService.restoreDataDictionaryObject(id),
    onSuccess: () => {
      toast.success('Đã khôi phục đối tượng từ điển dữ liệu.');
      invalidateAll();
    },
    onError: (err) => toast.error(getKnowledgeErrorMessage(err, 'Không thể khôi phục.')),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => aiKnowledgeCatalogService.deleteDataDictionaryObject(id),
    onSuccess: () => {
      toast.success('Đã xóa mềm đối tượng từ điển dữ liệu.');
      setDeleteOpen(false);
      invalidateAll();
    },
    onError: (err) => toast.error(getKnowledgeErrorMessage(err, 'Không thể xóa mềm.')),
  });

  const openCreate = () => {
    setForm({
      ...EMPTY_DICT_FORM,
      dataSourcePublicId: sqlSources[0]?.publicId ?? '',
    });
    setFormErrors({});
    setEditorState({ open: true, mode: 'create' });
  };

  const openEdit = () => {
    if (!detail) return;
    const matchedDs = sqlSources.find((ds) => ds.code === detail.dataSourceCode);
    setForm({
      dataSourcePublicId: matchedDs?.publicId ?? sqlSources[0]?.publicId ?? '',
      schemaName: detail.schemaName ?? 'dbo',
      objectName: detail.objectName ?? '',
      objectType: detail.objectType ?? 'Table',
      businessMeaning: detail.businessMeaning ?? '',
      primaryKeys: detail.primaryKeys ?? [],
      defaultFilterConditions: detail.defaultFilterConditions ?? [],
      softDeleteRule: detail.softDeleteRule ?? '',
      statusMappingsJson: detail.statusMappingsJson ?? '',
      evidence: detail.evidence ?? '',
      needsVerification: detail.needsVerification,
      verificationLevel: detail.verificationLevel ?? 'Unverified',
      version: detail.version ?? '1.0',
      businessCodes: detail.businessCodes ?? [],
    });
    setFormErrors({});
    setEditorState({ open: true, mode: 'edit' });
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload: UpsertDataDictionaryObjectRequest = {
        dataSourcePublicId: form.dataSourcePublicId,
        schemaName: form.schemaName.trim(),
        objectName: form.objectName.trim(),
        objectType: form.objectType,
        businessMeaning: form.businessMeaning.trim(),
        primaryKeys: form.primaryKeys,
        defaultFilterConditions: form.defaultFilterConditions,
        softDeleteRule: form.softDeleteRule.trim() || null,
        statusMappingsJson: form.statusMappingsJson.trim() || null,
        evidence: form.evidence.trim(),
        needsVerification: form.needsVerification,
        verificationLevel: form.verificationLevel || null,
        version: form.version.trim() || null,
        businessCodes: form.businessCodes,
        columns:
          editorState.mode === 'edit' && detail?.columns
            ? detail.columns.map((c) => ({
                columnName: c.columnName ?? '',
                dataType: c.dataType ?? 'nvarchar',
                isNullable: c.isNullable,
                businessMeaning: c.businessMeaning ?? '',
                isPrimaryKey: c.isPrimaryKey,
                isForeignKey: c.isForeignKey,
                foreignKeyTargetJson: c.foreignKeyTargetJson ?? null,
                enumMappingsJson: c.enumMappingsJson ?? null,
                unit: c.unit ?? null,
                filterCondition: c.filterCondition ?? null,
                sensitivityLevel: c.sensitivityLevel ?? null,
                maskingRule: c.maskingRule ?? null,
                evidence: c.evidence ?? '',
                needsVerification: c.needsVerification,
              }))
            : null,
        relationships:
          editorState.mode === 'edit' && detail?.relationships
            ? detail.relationships.map((r) => ({
                fromColumn: r.fromColumn ?? '',
                toSchema: r.toSchema ?? 'dbo',
                toTable: r.toTable ?? '',
                toColumn: r.toColumn ?? '',
                cardinality: r.cardinality ?? '',
                meaning: r.meaning ?? '',
              }))
            : null,
      };
      if (editorState.mode === 'create') {
        return aiKnowledgeCatalogService.createDataDictionaryObject(payload);
      }
      return aiKnowledgeCatalogService.updateDataDictionaryObject(detail!.publicId, payload);
    },
    onSuccess: (saved) => {
      toast.success(`Đã lưu bảng/view “${saved.schemaName}.${saved.objectName}”.`);
      setEditorState({ open: false, mode: 'create' });
      setSelectedId(saved.publicId);
      invalidateAll();
    },
    onError: (err) => toast.error(getKnowledgeErrorMessage(err, 'Không thể lưu từ điển dữ liệu.')),
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!form.dataSourcePublicId) errs.dataSourcePublicId = 'Vui lòng chọn nguồn SQL Server.';
    if (!form.schemaName.trim()) errs.schemaName = 'Vui lòng nhập Schema.';
    if (!form.objectName.trim()) errs.objectName = 'Vui lòng nhập tên Table/View.';
    if (!form.businessMeaning.trim()) errs.businessMeaning = 'Vui lòng nhập ý nghĩa nghiệp vụ.';
    if (!form.evidence.trim()) errs.evidence = 'Vui lòng nhập bằng chứng nguồn.';
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) return;
    saveMutation.mutate();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 p-3 text-xs text-sky-900 dark:text-sky-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          Từ điển dữ liệu chỉ quản lý siêu dữ liệu (tên bảng, cột, quan hệ, ý nghĩa và mapping giá
          trị từ gói import), không hiển thị dữ liệu thực tế trong cơ sở dữ liệu nguồn.
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* LEFT PANE: MASTER LIST */}
        <Card className="flex flex-col gap-3 p-3.5 lg:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-content-primary">Danh sách Table & View</h3>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="icon"
                isLoading={listQuery.isFetching && !listQuery.isLoading}
                onClick={() => void listQuery.refetch()}
                aria-label="Làm mới"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={openCreate}
                leftIcon={<Plus className="h-3.5 w-3.5" />}
              >
                Thêm
              </Button>
            </div>
          </div>

          <SearchInput
            value={searchInput}
            onChange={(val) => {
              setSearchInput(val);
              setPage(1);
            }}
            placeholder="Tìm nhanh theo tên bảng, cột..."
          />

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
            <Select
              options={systemOptions}
              value={systemCode}
              onChange={(val) => {
                setSystemCode(val);
                setDataSourceCode('all');
                setPage(1);
              }}
            />
            <Select
              options={dataSourceFilterOptions}
              value={dataSourceCode}
              onChange={(val) => {
                setDataSourceCode(val);
                setPage(1);
              }}
            />
            <div className="grid grid-cols-2 gap-2">
              <Select
                options={OBJECT_TYPE_OPTIONS}
                value={objectType}
                onChange={(val) => {
                  setObjectType(val);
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
          </div>

          <div className="inline-flex items-center gap-2 text-xs text-content-secondary">
            <Switch
              checked={includeDeleted}
              onCheckedChange={(checked) => {
                setIncludeDeleted(checked);
                setPage(1);
              }}
            />
            <span>Hiển thị bản ghi đã xóa</span>
          </div>

          <div className="space-y-1.5 border-t border-border pt-2">
            {listQuery.isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full rounded-lg" />
              ))
            ) : listQuery.isError ? (
              <ErrorState
                title="Lỗi tải danh sách"
                message={getKnowledgeErrorMessage(listQuery.error)}
                onRetry={() => void listQuery.refetch()}
              />
            ) : items.length === 0 ? (
              <EmptyState
                icon={<Table2 className="h-5 w-5 text-primary" />}
                title="Chưa có bảng/view nào"
                description="Thử thay đổi bộ lọc hoặc import Knowledge Package 1.1."
              />
            ) : (
              items.map((item) => {
                const isSelected = item.publicId === selectedId;
                return (
                  <button
                    key={item.publicId}
                    type="button"
                    onClick={() => setSelectedId(item.publicId)}
                    className={cn(
                      'w-full rounded-xl border p-2.5 text-left transition-colors',
                      isSelected
                        ? 'border-primary bg-primary-light/60'
                        : 'border-border bg-surface hover:bg-background/70',
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 font-mono text-xs font-semibold text-content-primary break-all">
                        {item.schemaName}.{item.objectName}
                      </div>
                      <Badge variant="outline" className="shrink-0 text-[10px]">
                        {item.objectType}
                      </Badge>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-content-secondary">
                      <span>{item.systemCode}</span>
                      <span>•</span>
                      <span>{item.columnCount} cột</span>
                      <KnowledgeStatusBadge value={item.status} isDeleted={item.isDeleted} />
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {totalCount > PAGE_SIZE && (
            <div className="border-t border-border pt-2">
              <Pagination
                page={page}
                pageSize={PAGE_SIZE}
                total={totalCount}
                onPageChange={setPage}
              />
            </div>
          )}
        </Card>

        {/* RIGHT PANE: DETAIL */}
        <Card className="p-4 sm:p-5 lg:col-span-8">
          {!selectedId ? (
            <EmptyState
              icon={<Database className="h-6 w-6 text-primary" />}
              title="Chọn một Table hoặc View bên trái"
              description="Xem thông tin nghiệp vụ, danh sách cột, quan hệ khóa ngoại và mapping giá trị trạng thái."
            />
          ) : detailQuery.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-20 w-full rounded-xl" />
              <Skeleton className="h-64 w-full rounded-xl" />
            </div>
          ) : detailQuery.isError ? (
            <ErrorState
              title="Không thể tải chi tiết bảng/view"
              message={getKnowledgeErrorMessage(detailQuery.error)}
              onRetry={() => void detailQuery.refetch()}
            />
          ) : detail ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-mono text-lg font-bold text-content-primary break-all">
                      {detail.schemaName}.{detail.objectName}
                    </h3>
                    <Badge variant="outline">{detail.objectType}</Badge>
                    <KnowledgeStatusBadge value={detail.status} isDeleted={detail.isDeleted} />
                    <VerificationBadge
                      value={detail.verificationLevel}
                      needsVerification={detail.needsVerification}
                    />
                  </div>
                  <div className="text-xs text-content-secondary">
                    Hệ thống: <strong>{detail.systemCode}</strong> • Nguồn:{' '}
                    <strong>{detail.dataSourceCode}</strong> • Phiên bản:{' '}
                    <span className="font-mono">{detail.version || '1.0'}</span> • Cập nhật:{' '}
                    {formatDateTime(detail.updatedAt)}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {detail.isDeleted ? (
                    <Button
                      variant="primary"
                      size="sm"
                      isLoading={restoreMutation.isPending}
                      onClick={() => restoreMutation.mutate(detail.publicId)}
                      leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                    >
                      Khôi phục
                    </Button>
                  ) : (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={openEdit}
                        leftIcon={<Pencil className="h-3.5 w-3.5" />}
                      >
                        Chỉnh sửa
                      </Button>
                      {detail.status !== 'Archived' && (
                        <Button
                          variant="outline"
                          size="sm"
                          isLoading={archiveMutation.isPending}
                          onClick={() => archiveMutation.mutate(detail.publicId)}
                          leftIcon={<Archive className="h-3.5 w-3.5" />}
                        >
                          Lưu trữ
                        </Button>
                      )}
                      <Button
                        variant="primary"
                        size="sm"
                        isLoading={publishMutation.isPending}
                        onClick={() => publishMutation.mutate(detail.publicId)}
                        leftIcon={<Send className="h-3.5 w-3.5" />}
                      >
                        Xuất bản
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => setDeleteOpen(true)}
                        leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                      >
                        Xóa
                      </Button>
                    </>
                  )}
                </div>
              </div>

              {/* Mô tả nghiệp vụ & Metadata */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
                <div className="space-y-2 rounded-xl border border-border bg-background/50 p-3.5">
                  <div className="font-semibold uppercase tracking-wide text-content-secondary">
                    Ý nghĩa nghiệp vụ
                  </div>
                  <p className="text-sm text-content-primary whitespace-normal break-words">
                    {detail.businessMeaning || '—'}
                  </p>
                  {detail.softDeleteRule && (
                    <div>
                      <span className="font-semibold text-content-secondary">Quy tắc xóa mềm: </span>
                      <code className="font-mono text-content-primary">{detail.softDeleteRule}</code>
                    </div>
                  )}
                  {(detail.businessCodes?.length ?? 0) > 0 && (
                    <div className="flex flex-wrap items-center gap-1 pt-1">
                      <span className="text-content-secondary">Nghiệp vụ liên quan:</span>
                      {detail.businessCodes!.map((bc) => (
                        <Badge key={bc} variant="primary" className="font-mono text-[10px]">
                          {bc}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2 rounded-xl border border-border bg-background/50 p-3.5">
                  <div className="font-semibold uppercase tracking-wide text-content-secondary">
                    Enum & Status Mapping
                  </div>
                  <JsonMappingView
                    raw={detail.statusMappingsJson}
                    emptyText="Bảng này chưa khai báo mapping trạng thái cấp bảng."
                  />
                </div>
              </div>

              {detail.evidence && (
                <div className="rounded-xl border border-border p-3 text-xs">
                  <span className="font-semibold text-content-secondary">Bằng chứng nguồn: </span>
                  <span className="text-content-primary whitespace-normal break-words">
                    {detail.evidence}
                  </span>
                </div>
              )}

              {/* Danh sách cột */}
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-content-secondary">
                  Danh sách cột ({detail.columns?.length ?? 0})
                </h4>
                <div className="overflow-x-auto rounded-xl border border-border">
                  <table className="w-full min-w-[820px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-border bg-background/70 font-semibold text-content-secondary">
                        <th className="px-3 py-2.5">Tên cột</th>
                        <th className="px-3 py-2.5">Kiểu dữ liệu</th>
                        <th className="px-3 py-2.5 text-center">Nullable</th>
                        <th className="px-3 py-2.5 text-center">PK / FK</th>
                        <th className="px-3 py-2.5">Ý nghĩa nghiệp vụ</th>
                        <th className="px-3 py-2.5">Đơn vị</th>
                        <th className="px-3 py-2.5">Mapping giá trị</th>
                        <th className="px-3 py-2.5 text-center">Nhạy cảm</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {(detail.columns ?? []).length === 0 ? (
                        <tr>
                          <td colSpan={8} className="px-3 py-6 text-center text-content-secondary">
                            Chưa có thông tin cột nào.
                          </td>
                        </tr>
                      ) : (
                        detail.columns!.map((col) => (
                          <tr key={col.publicId} className="align-top hover:bg-background/40">
                            <td className="px-3 py-2.5 font-mono font-semibold text-content-primary">
                              {col.columnName}
                            </td>
                            <td className="px-3 py-2.5 font-mono text-content-secondary">
                              {col.dataType}
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              {col.isNullable ? 'Có' : 'Không'}
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              <div className="flex justify-center gap-1">
                                {col.isPrimaryKey && <Badge variant="primary">PK</Badge>}
                                {col.isForeignKey && <Badge variant="warning">FK</Badge>}
                                {!col.isPrimaryKey && !col.isForeignKey && '—'}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-content-primary whitespace-normal break-words">
                              {col.businessMeaning || '—'}
                            </td>
                            <td className="px-3 py-2.5 text-content-secondary">{col.unit || '—'}</td>
                            <td className="px-3 py-2.5 min-w-[180px]">
                              <JsonMappingView raw={col.enumMappingsJson} emptyText="—" />
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              {col.sensitivityLevel ? (
                                <Badge variant="danger" className="gap-1">
                                  <ShieldAlert className="h-3 w-3" />
                                  {col.sensitivityLevel}
                                </Badge>
                              ) : (
                                '—'
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Quan hệ */}
              {(detail.relationships?.length ?? 0) > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-content-secondary">
                    Quan hệ bảng ({detail.relationships!.length})
                  </h4>
                  <div className="space-y-1.5">
                    {detail.relationships!.map((rel) => (
                      <div
                        key={rel.publicId}
                        className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-background/50 px-3 py-2 text-xs"
                      >
                        <code className="font-mono font-semibold text-primary">
                          {rel.fromColumn}
                        </code>
                        <span>→</span>
                        <code className="font-mono text-content-primary">
                          {rel.toSchema}.{rel.toTable}.{rel.toColumn}
                        </code>
                        {rel.cardinality && <Badge variant="outline">{rel.cardinality}</Badge>}
                        {rel.meaning && (
                          <span className="text-content-secondary">• {rel.meaning}</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </Card>
      </div>

      {/* Editor Drawer */}
      <Drawer
        open={editorState.open}
        onClose={() => setEditorState({ open: false, mode: 'create' })}
        title={
          editorState.mode === 'create'
            ? 'Thêm đối tượng Từ điển dữ liệu'
            : 'Chỉnh sửa Từ điển dữ liệu'
        }
        widthClassName="max-w-3xl"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setEditorState({ open: false, mode: 'create' })}
            >
              Hủy
            </Button>
            <Button
              variant="primary"
              type="submit"
              form="data-dict-form"
              isLoading={saveMutation.isPending}
            >
              Lưu đối tượng
            </Button>
          </>
        }
      >
        <form id="data-dict-form" onSubmit={handleSave} className="space-y-4">
          <Select
            label="Nguồn dữ liệu SQL Server *"
            options={dataSourceSelectOptions}
            value={form.dataSourcePublicId}
            onChange={(val) => setForm((p) => ({ ...p, dataSourcePublicId: val }))}
            error={formErrors.dataSourcePublicId}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              label="Schema *"
              value={form.schemaName}
              onChange={(e) => setForm((p) => ({ ...p, schemaName: e.target.value }))}
              error={formErrors.schemaName}
            />
            <Input
              label="Tên Table / View *"
              value={form.objectName}
              onChange={(e) => setForm((p) => ({ ...p, objectName: e.target.value }))}
              error={formErrors.objectName}
            />
            <Select
              label="Loại đối tượng *"
              options={[
                { value: 'Table', label: 'Table' },
                { value: 'View', label: 'View' },
              ]}
              value={form.objectType}
              onChange={(val) => setForm((p) => ({ ...p, objectType: val }))}
            />
          </div>
          <Textarea
            label="Ý nghĩa nghiệp vụ *"
            rows={3}
            value={form.businessMeaning}
            onChange={(e) => setForm((p) => ({ ...p, businessMeaning: e.target.value }))}
            error={formErrors.businessMeaning}
          />
          <Textarea
            label="Bằng chứng nguồn (Evidence) *"
            rows={2}
            value={form.evidence}
            onChange={(e) => setForm((p) => ({ ...p, evidence: e.target.value }))}
            error={formErrors.evidence}
          />
          <Input
            label="Quy tắc xóa mềm (Soft Delete Rule)"
            value={form.softDeleteRule}
            placeholder="VD: IsDeleted = 0"
            onChange={(e) => setForm((p) => ({ ...p, softDeleteRule: e.target.value }))}
          />
          <Textarea
            label="Status Mappings JSON"
            rows={3}
            value={form.statusMappingsJson}
            onChange={(e) => setForm((p) => ({ ...p, statusMappingsJson: e.target.value }))}
          />
          <StringListEditor
            label="Mã nghiệp vụ liên quan"
            values={form.businessCodes}
            onChange={(businessCodes) => setForm((p) => ({ ...p, businessCodes }))}
          />
          <Checkbox
            label="Cần xác minh lại nội dung"
            checked={form.needsVerification}
            onChange={(e) => setForm((p) => ({ ...p, needsVerification: e.target.checked }))}
          />
        </form>
      </Drawer>

      <ConfirmDialog
        open={deleteOpen}
        title="Xác nhận xóa mềm bảng/view?"
        description={
          detail
            ? `Bạn có chắc muốn xóa mềm “${detail.schemaName}.${detail.objectName}” khỏi Từ điển dữ liệu?`
            : ''
        }
        confirmLabel="Xóa mềm"
        variant="danger"
        isLoading={deleteMutation.isPending}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => {
          if (detail) deleteMutation.mutate(detail.publicId);
        }}
      />
    </div>
  );
};
