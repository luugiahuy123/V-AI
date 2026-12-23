import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  BookOpen,
  Eye,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  type DropdownMenuItem,
  Input,
  RowContextMenu,
  Select,
  Skeleton,
  Switch,
} from '@/components/ui';
import { ConfirmDialog, EmptyState, ErrorState, Pagination, SearchInput } from '@/components/common';
import { useDebounce } from '@/hooks/useDebounce';
import { aiAgentsService } from '@/services/aiAgentsService';
import { aiSystemsDataSourcesService } from '@/services/aiSystemsDataSourcesService';
import {
  aiKnowledgeService,
  getKnowledgeErrorMessage,
  KNOWLEDGE_SCOPE_TYPE_LABELS,
  type BusinessKnowledgeSummaryDto,
} from '@/services/aiKnowledgeService';
import { toast } from '@/stores/toastStore';
import { cn } from '@/utils/cn';
import {
  ADMIN_PAGINATION_FOOTER_CLASS,
  ADMIN_TABLE_CLASS,
  ADMIN_TBODY_ROW_CLASS,
  ADMIN_THEAD_ROW_CLASS,
  ADMIN_TOOLBAR_CARD_CLASS,
} from '../components/SettingsModuleHeader';
import { KnowledgeDetailDrawer } from './KnowledgeDetailDrawer';
import { KnowledgeEditorDrawer } from './KnowledgeEditorDrawer';
import {
  KnowledgePriorityBadge,
  KnowledgeStatusBadge,
  KnowledgeTypeBadge,
  VerificationBadge,
} from './knowledgeUiHelpers';

const PAGE_SIZE = 20;

const TYPE_OPTIONS = [
  { value: 'all', label: 'Tất cả loại kiến thức' },
  { value: 'Term', label: 'Thuật ngữ' },
  { value: 'BusinessRule', label: 'Quy tắc nghiệp vụ' },
  { value: 'Formula', label: 'Công thức' },
  { value: 'Condition', label: 'Điều kiện' },
  { value: 'Process', label: 'Quy trình' },
  { value: 'Policy', label: 'Chính sách' },
];

const PRIORITY_OPTIONS = [
  { value: 'all', label: 'Tất cả mức độ ưu tiên' },
  { value: 'Critical', label: 'Rất cao' },
  { value: 'High', label: 'Cao' },
  { value: 'Medium', label: 'Trung bình' },
  { value: 'Low', label: 'Thấp' },
];

const STATUS_OPTIONS = [
  { value: 'all', label: 'Tất cả trạng thái' },
  { value: 'Draft', label: 'Bản nháp' },
  { value: 'Published', label: 'Đã xuất bản' },
  { value: 'Archived', label: 'Đã lưu trữ' },
];

export const BusinessKnowledgeTab: React.FC = () => {
  const queryClient = useQueryClient();

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 300);
  const [moduleInput, setModuleInput] = useState('');
  const debouncedModule = useDebounce(moduleInput, 300);

  const [systemPublicId, setSystemPublicId] = useState('all');
  const [dataSourcePublicId, setDataSourcePublicId] = useState('all');
  const [agentPublicId, setAgentPublicId] = useState('all');
  const [knowledgeType, setKnowledgeType] = useState('all');
  const [priority, setPriority] = useState('all');
  const [status, setStatus] = useState('all');
  const [includeDeleted, setIncludeDeleted] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [page, setPage] = useState(1);

  const [detailId, setDetailId] = useState<string | null>(null);
  const [editorState, setEditorState] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    publicId: string | null;
  }>({ open: false, mode: 'create', publicId: null });
  const [deleteTarget, setDeleteTarget] = useState<BusinessKnowledgeSummaryDto | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    item: BusinessKnowledgeSummaryDto;
  } | null>(null);

  const systemsQuery = useQuery({
    queryKey: ['ai-systems-all'],
    queryFn: ({ signal }) => aiSystemsDataSourcesService.getAllActiveSystems(signal),
    staleTime: 30_000,
  });

  const dataSourcesQuery = useQuery({
    queryKey: ['ai-data-sources-filter-list', systemPublicId],
    queryFn: ({ signal }) =>
      aiSystemsDataSourcesService.getDataSources(
        {
          page: 1,
          pageSize: 100,
          systemPublicId: systemPublicId !== 'all' ? systemPublicId : undefined,
        },
        signal,
      ),
    staleTime: 30_000,
  });

  const agentsQuery = useQuery({
    queryKey: ['ai-agents-all-for-test'],
    queryFn: () => aiAgentsService.getAllActiveAgentsForReorder(),
    staleTime: 30_000,
  });

  const systemOptions = useMemo(
    () => [
      { value: 'all', label: 'Tất cả hệ thống nghiệp vụ' },
      ...(systemsQuery.data ?? []).map((s) => ({ value: s.publicId, label: `${s.name} (${s.code})` })),
    ],
    [systemsQuery.data],
  );

  const dataSourceOptions = useMemo(
    () => [
      { value: 'all', label: 'Tất cả nguồn dữ liệu' },
      ...(dataSourcesQuery.data?.items ?? []).map((ds) => ({
        value: ds.publicId,
        label: `${ds.name} (${ds.code})`,
      })),
    ],
    [dataSourcesQuery.data?.items],
  );

  const agentOptions = useMemo(
    () => [
      { value: 'all', label: 'Tất cả trợ lý AI' },
      ...(agentsQuery.data ?? []).map((a) => ({ value: a.publicId, label: `${a.name} (${a.code})` })),
    ],
    [agentsQuery.data],
  );

  const listQuery = useQuery({
    queryKey: [
      'ai-knowledge-list',
      page,
      debouncedSearch,
      debouncedModule,
      systemPublicId,
      dataSourcePublicId,
      agentPublicId,
      knowledgeType,
      priority,
      status,
      includeDeleted,
    ],
    queryFn: ({ signal }) =>
      aiKnowledgeService.getKnowledgeList(
        {
          page,
          pageSize: PAGE_SIZE,
          search: debouncedSearch,
          module: debouncedModule,
          systemPublicId,
          dataSourcePublicId,
          agentPublicId,
          knowledgeType,
          priority,
          status,
          includeDeleted,
        },
        signal,
      ),
    placeholderData: (prev) => prev,
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['ai-knowledge-list'] });
    void queryClient.invalidateQueries({ queryKey: ['ai-knowledge-detail'] });
    void queryClient.invalidateQueries({ queryKey: ['knowledge-hub-overview'] });
  };

  const publishMutation = useMutation({
    mutationFn: (id: string) => aiKnowledgeService.publishKnowledge(id),
    onSuccess: () => {
      toast.success('Đã xuất bản kiến thức.');
      invalidateAll();
    },
    onError: (err) => toast.error(getKnowledgeErrorMessage(err, 'Không thể xuất bản kiến thức.')),
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => aiKnowledgeService.archiveKnowledge(id),
    onSuccess: () => {
      toast.success('Đã lưu trữ kiến thức.');
      invalidateAll();
    },
    onError: (err) => toast.error(getKnowledgeErrorMessage(err, 'Không thể lưu trữ kiến thức.')),
  });

  const restoreMutation = useMutation({
    mutationFn: (id: string) => aiKnowledgeService.restoreKnowledge(id),
    onSuccess: () => {
      toast.success('Đã khôi phục kiến thức.');
      invalidateAll();
    },
    onError: (err) => toast.error(getKnowledgeErrorMessage(err, 'Không thể khôi phục kiến thức.')),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => aiKnowledgeService.deleteKnowledge(id),
    onSuccess: () => {
      toast.success('Đã xóa mềm kiến thức.');
      setDeleteTarget(null);
      invalidateAll();
    },
    onError: (err) => toast.error(getKnowledgeErrorMessage(err, 'Không thể xóa mềm kiến thức.')),
  });

  const items = listQuery.data?.items ?? [];
  const totalCount = listQuery.data?.totalCount ?? 0;

  const buildActions = (item: BusinessKnowledgeSummaryDto): DropdownMenuItem[] => {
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

    const menu: DropdownMenuItem[] = [
      {
        key: 'detail',
        label: 'Xem chi tiết & Phiên bản',
        icon: <Eye className="h-4 w-4" />,
        onClick: () => setDetailId(item.publicId),
      },
      {
        key: 'edit',
        label: 'Chỉnh sửa bản nháp',
        icon: <Pencil className="h-4 w-4" />,
        onClick: () => setEditorState({ open: true, mode: 'edit', publicId: item.publicId }),
      },
      {
        key: 'publish',
        label: 'Xuất bản',
        icon: <Send className="h-4 w-4" />,
        onClick: () => publishMutation.mutate(item.publicId),
      },
    ];

    if (item.status !== 'Archived') {
      menu.push({
        key: 'archive',
        label: 'Lưu trữ',
        icon: <Archive className="h-4 w-4" />,
        onClick: () => archiveMutation.mutate(item.publicId),
      });
    }

    menu.push({
      key: 'delete',
      label: 'Xóa mềm',
      icon: <Trash2 className="h-4 w-4" />,
      danger: true,
      onClick: () => setDeleteTarget(item),
    });

    return menu;
  };

  const activeAdvancedCount =
    (dataSourcePublicId !== 'all' ? 1 : 0) +
    (agentPublicId !== 'all' ? 1 : 0) +
    (moduleInput.trim() ? 1 : 0) +
    (knowledgeType !== 'all' ? 1 : 0) +
    (priority !== 'all' ? 1 : 0) +
    (includeDeleted ? 1 : 0);

  return (
    <div className="space-y-4">
      <Card className={ADMIN_TOOLBAR_CARD_CLASS}>
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="grid flex-1 grid-cols-1 gap-2.5 sm:grid-cols-3">
              <SearchInput
                value={searchInput}
                onChange={(val) => {
                  setSearchInput(val);
                  setPage(1);
                }}
                placeholder="Tìm mã, tiêu đề, thuật ngữ..."
              />
              <Select
                options={systemOptions}
                value={systemPublicId}
                onChange={(val) => {
                  setSystemPublicId(val);
                  setDataSourcePublicId('all');
                  setPage(1);
                }}
              />
              <Select
                options={STATUS_OPTIONS}
                value={status}
                onChange={(val) => {
                  setStatus(val);
                  setPage(1);
                }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                variant={showAdvancedFilters || activeAdvancedCount > 0 ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setShowAdvancedFilters((v) => !v)}
                leftIcon={<SlidersHorizontal className="h-3.5 w-3.5" />}
              >
                Bộ lọc nâng cao{activeAdvancedCount > 0 ? ` (${activeAdvancedCount})` : ''}
              </Button>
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
                onClick={() => setEditorState({ open: true, mode: 'create', publicId: null })}
                leftIcon={<Plus className="h-3.5 w-3.5" />}
              >
                Thêm mới kiến thức
              </Button>
            </div>
          </div>

          {showAdvancedFilters && (
            <div className="space-y-3 border-t border-border pt-3">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                <Select
                  options={dataSourceOptions}
                  value={dataSourcePublicId}
                  onChange={(val) => {
                    setDataSourcePublicId(val);
                    setPage(1);
                  }}
                />
                <Select
                  options={agentOptions}
                  value={agentPublicId}
                  onChange={(val) => {
                    setAgentPublicId(val);
                    setPage(1);
                  }}
                />
                <Input
                  value={moduleInput}
                  onChange={(e) => {
                    setModuleInput(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Lọc theo phân hệ (VD: PAYROLL)..."
                />
                <Select
                  options={TYPE_OPTIONS}
                  value={knowledgeType}
                  onChange={(val) => {
                    setKnowledgeType(val);
                    setPage(1);
                  }}
                />
                <Select
                  options={PRIORITY_OPTIONS}
                  value={priority}
                  onChange={(val) => {
                    setPriority(val);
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
                {activeAdvancedCount > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setDataSourcePublicId('all');
                      setAgentPublicId('all');
                      setModuleInput('');
                      setKnowledgeType('all');
                      setPriority('all');
                      setIncludeDeleted(false);
                      setPage(1);
                    }}
                  >
                    Xóa bộ lọc nâng cao
                  </Button>
                )}
              </div>
            </div>
          )}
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
            title="Không thể tải danh sách kiến thức"
            message={getKnowledgeErrorMessage(listQuery.error)}
            onRetry={() => void listQuery.refetch()}
          />
        </Card>
      ) : items.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<BookOpen className="h-6 w-6 text-primary" />}
            title="Chưa có kiến thức nghiệp vụ phù hợp"
            description="Thử thay đổi bộ lọc, nhập gói Knowledge Package hoặc thêm mới kiến thức."
            action={
              <Button
                variant="primary"
                size="sm"
                onClick={() => setEditorState({ open: true, mode: 'create', publicId: null })}
              >
                Thêm mới kiến thức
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
            <table className={cn(ADMIN_TABLE_CLASS, 'min-w-[1040px]')}>
              <thead>
                <tr className={ADMIN_THEAD_ROW_CLASS}>
                  <th className="px-3.5 py-2.5 text-center">Mã kiến thức</th>
                  <th className="px-3.5 py-2.5 text-left">Tên kiến thức</th>
                  <th className="px-3.5 py-2.5 text-center">Phân hệ</th>
                  <th className="px-3.5 py-2.5 text-center">Loại</th>
                  <th className="px-3.5 py-2.5 text-left">Phạm vi áp dụng</th>
                  <th className="px-3.5 py-2.5 text-center">Xác minh</th>
                  <th className="px-3.5 py-2.5 text-center">Phiên bản</th>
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
                        {item.knowledgeCode || '—'}
                      </Badge>
                    </td>
                    <td className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => setDetailId(item.publicId)}
                        className="text-left font-semibold text-content-primary hover:text-primary whitespace-normal break-words"
                      >
                        {item.title || item.term || '—'}
                      </button>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <KnowledgePriorityBadge value={item.priority} />
                        {item.hasUnpublishedDraftChanges && (
                          <Badge variant="warning" className="text-[10px]">
                            Có nháp chưa xuất bản
                          </Badge>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-center text-xs text-content-secondary">
                      {item.module || '—'}
                    </td>
                    <td className="px-3 py-3 text-center">
                      <KnowledgeTypeBadge value={item.knowledgeType} />
                    </td>
                    <td className="px-3 py-3 text-xs">
                      <div className="flex flex-wrap gap-1">
                        {(item.scopes ?? []).length > 0 ? (
                          item.scopes!.map((sc, i) => (
                            <Badge key={i} variant="outline" className="text-[11px]">
                              {sc.targetCode ||
                                KNOWLEDGE_SCOPE_TYPE_LABELS[sc.scopeType || ''] ||
                                sc.scopeType}
                            </Badge>
                          ))
                        ) : (
                          <span className="text-content-secondary">Toàn hệ thống</span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-center">
                      <VerificationBadge value={item.verificationLevel} />
                    </td>
                    <td className="px-3 py-3 text-center font-mono text-xs">
                      <div>Nháp v{item.currentDraftVersionNumber}</div>
                      <div className="text-[11px] text-content-secondary">
                        {item.publishedVersionNumber != null
                          ? `XB v${item.publishedVersionNumber}`
                          : 'Chưa XB'}
                      </div>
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

      <KnowledgeDetailDrawer
        open={Boolean(detailId)}
        knowledgePublicId={detailId}
        onClose={() => setDetailId(null)}
        onEdit={(id) => {
          setDetailId(null);
          setEditorState({ open: true, mode: 'edit', publicId: id });
        }}
      />

      <KnowledgeEditorDrawer
        open={editorState.open}
        mode={editorState.mode}
        knowledgePublicId={editorState.publicId}
        onClose={() => setEditorState((prev) => ({ ...prev, open: false }))}
      />

      <RowContextMenu
        open={Boolean(contextMenu)}
        x={contextMenu?.x ?? 0}
        y={contextMenu?.y ?? 0}
        title={contextMenu?.item.title || contextMenu?.item.knowledgeCode || undefined}
        items={contextMenu ? buildActions(contextMenu.item) : []}
        onClose={() => setContextMenu(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xác nhận xóa mềm kiến thức?"
        description={
          deleteTarget
            ? `Bạn có chắc muốn xóa mềm kiến thức “${deleteTarget.title || deleteTarget.knowledgeCode}”?`
            : ''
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
