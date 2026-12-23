import React, { useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  Archive,
  Bug,
  Calculator,
  ChevronDown,
  Download,
  FileText,
  History,
  Image as ImageIcon,
  Layers,
  MoreHorizontal,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  Trash2,
  Upload,
  Zap,
} from 'lucide-react';
import {
  Badge,
  Button,
  DropdownMenu,
  Input,
  Modal,
  Select,
} from '@/components/ui';
import {
  ConfirmDialog,
  DataTable,
  ErrorState,
  FilterBar,
  PageHeader,
  SearchInput,
  StatusBadge,
  type DataTableColumn,
} from '@/components/common';
import { APP_CONFIG } from '@/lib/config';
import { knowledgeService } from '@/services/knowledgeService';
import { DocumentInspectionDrawer } from './components/DocumentInspectionDrawer';
import { BulkImportModal } from './components/BulkImportModal';
import { ImportBatchesPanel } from './components/ImportBatchesPanel';
import { RagDebugModal } from './components/RagDebugModal';
import { BulkCloudApprovalModal } from './components/BulkCloudApprovalModal';
import { BulkStructureAnalysisModal } from './components/BulkStructureAnalysisModal';
import { BulkImagesModal } from './components/BulkImagesModal';
import { BulkCostEstimateModal } from './components/BulkCostEstimateModal';
import { BulkFullProcessingModal } from './components/BulkFullProcessingModal';
import { BulkProcessingProgressModal } from './components/BulkProcessingProgressModal';
import {
  bulkProcessingService,
  type BulkDocumentScope,
} from '@/services/bulkProcessingService';
import { toast } from '@/stores/toastStore';
import { formatCurrencyVnd, formatDateTime, formatFileSize } from '@/utils/format';
import type { IndexingEstimateResult, KnowledgeDocument } from '@/types';

export const AdminDocumentsPage: React.FC = () => {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);

  const [search, setSearch] = useState('');
  const [kbFilter, setKbFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [bulkImportOpen, setBulkImportOpen] = useState(false);
  const [batchesOpen, setBatchesOpen] = useState(false);
  const [ragDebugOpen, setRagDebugOpen] = useState(false);
  const [inspectingDoc, setInspectingDoc] = useState<{ id: string; title: string } | null>(null);

  // ===== BULK SELECTION STATE (MULTI-PAGE + FILTER SCOPE) =====
  const [selectedDocIds, setSelectedDocIds] = useState<Set<string>>(new Set());
  const [selectAllMatchingFilter, setSelectAllMatchingFilter] = useState(false);
  const [excludedDocIds, setExcludedDocIds] = useState<Set<string>>(new Set());

  // ===== BULK PROCESSING MODALS =====
  const [bulkCloudModal, setBulkCloudModal] = useState<'approve' | 'revoke' | null>(null);
  const [bulkStructureOpen, setBulkStructureOpen] = useState(false);
  const [bulkImagesOpen, setBulkImagesOpen] = useState(false);
  const [bulkCostOpen, setBulkCostOpen] = useState(false);
  const [bulkFullOpen, setBulkFullOpen] = useState(false);
  const [bulkProgressState, setBulkProgressState] = useState<{ open: boolean; batchId: string | null }>({
    open: false,
    batchId: null,
  });
  const [bulkConfirmAction, setBulkConfirmAction] = useState<'archive' | 'delete' | null>(null);

  const clearSelection = () => {
    setSelectedDocIds(new Set());
    setSelectAllMatchingFilter(false);
    setExcludedDocIds(new Set());
  };
  const [selectedKbId, setSelectedKbId] = useState('');
  const [docTitle, setDocTitle] = useState('');
  const [classification, setClassification] = useState('INTERNAL');
  const [rawFile, setRawFile] = useState<File | null>(null);
  const [pickedFile, setPickedFile] = useState<{
    name: string;
    size: number;
    type: 'PDF' | 'DOCX' | 'XLSX' | 'TXT';
  } | null>(null);

  const [estimateModal, setEstimateModal] = useState<{
    doc: KnowledgeDocument;
    estimate: IndexingEstimateResult;
  } | null>(null);
  const [deleting, setDeleting] = useState<KnowledgeDocument | null>(null);

  const { data: kbs } = useQuery({
    queryKey: ['kbs-dropdown'],
    queryFn: () => knowledgeService.getKnowledgeBases({ pageSize: 50 }),
  });

  const effectiveKbId = selectedKbId || kbs?.items?.[0]?.id || '';

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-documents', search, kbFilter, statusFilter, page],
    queryFn: () =>
      knowledgeService.getDocuments({
        search,
        knowledgeBaseId: kbFilter,
        status: statusFilter,
        page,
        pageSize: 8,
      }),
  });

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!APP_CONFIG.useMockApi) {
        if (!rawFile) throw new Error('Vui lòng chọn tệp tài liệu thực tế để tải lên.');
        return knowledgeService.uploadRealDocument(effectiveKbId, rawFile, {
          title: docTitle || rawFile.name.replace(/\.[^/.]+$/, ''),
          dataClassification: classification,
        });
      }
      return knowledgeService.uploadMockDocument({
        knowledgeBaseId: effectiveKbId,
        title: docTitle || pickedFile?.name || 'Tài liệu nội bộ mới',
        fileName: pickedFile?.name || 'Tai_lieu_mau.pdf',
        fileType: pickedFile?.type || 'PDF',
        fileSize: pickedFile?.size || 512_000,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-documents'] });
      qc.invalidateQueries({ queryKey: ['admin-kbs'] });
      toast.success(
        APP_CONFIG.useMockApi ? 'Tải tài liệu giả lập thành công' : 'Tải lên tài liệu thành công',
        APP_CONFIG.useMockApi
          ? 'Tài liệu đã chuyển sang trạng thái Pending chờ lập chỉ mục.'
          : 'Tài liệu đã được lưu an toàn và đang chờ phê duyệt xử lý Cloud AI trước khi lập chỉ mục.',
      );
      setUploadOpen(false);
      setDocTitle('');
      setPickedFile(null);
      setRawFile(null);
    },
    onError: (err: unknown) => {
      toast.error('Tải tài liệu thất bại', err instanceof Error ? err.message : undefined);
    },
  });

  const approveCloudMutation = useMutation({
    mutationFn: (doc: KnowledgeDocument) =>
      knowledgeService.approveDocumentCloud(doc.id, doc.cloudApprovalStatus !== 'Approved'),
    onSuccess: (doc) => {
      qc.invalidateQueries({ queryKey: ['admin-documents'] });
      toast.success(
        'Đã cập nhật phê duyệt Cloud',
        `"${doc.title}" -> ${doc.cloudApprovalStatus ?? 'Updated'}.`,
      );
    },
    onError: (err: unknown) => {
      toast.error('Không thể phê duyệt Cloud', err instanceof Error ? err.message : undefined);
    },
  });

  const estimateMutation = useMutation({
    mutationFn: async (doc: KnowledgeDocument) => {
      const estimate = await knowledgeService.estimateDocumentIndexing(doc.id);
      return { doc, estimate };
    },
    onSuccess: (res) => {
      setEstimateModal(res);
    },
    onError: (err: unknown) => {
      toast.error('Ước tính chi phí thất bại', err instanceof Error ? err.message : undefined);
    },
  });

  const startIndexMutation = useMutation({
    mutationFn: ({ docId, isReindex }: { docId: string; isReindex: boolean }) =>
      knowledgeService.startDocumentIndexing(docId, isReindex),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-documents'] });
      qc.invalidateQueries({ queryKey: ['admin-kbs'] });
      toast.success('Đã đưa vào hàng đợi lập chỉ mục', 'Document Indexing Worker sẽ xử lý theo lô và cập nhật tiến độ.');
      setEstimateModal(null);
    },
    onError: (err: unknown) => {
      toast.error('Không thể lập chỉ mục', err instanceof Error ? err.message : undefined);
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => knowledgeService.archiveDocument(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-documents'] });
      qc.invalidateQueries({ queryKey: ['admin-kbs'] });
      toast.success('Đã lưu trữ tài liệu', 'Các vector tìm kiếm liên quan đã được gỡ khỏi phạm vi RAG.');
    },
  });

  const reindexMutation = useMutation({
    mutationFn: (id: string) => knowledgeService.reindexDocument(id),
    onSuccess: (doc) => {
      qc.invalidateQueries({ queryKey: ['admin-documents'] });
      qc.invalidateQueries({ queryKey: ['admin-kbs'] });
      toast.success('Đã lập chỉ mục tài liệu', `"${doc.title}" đã sẵn sàng (${doc.chunkCount} chunks).`);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => knowledgeService.deleteDocument(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-documents'] });
      qc.invalidateQueries({ queryKey: ['admin-kbs'] });
      toast.success('Đã xóa tài liệu');
      setDeleting(null);
    },
  });

  const currentPageItems = data?.items ?? [];
  const totalMatching = data?.total ?? 0;

  const isRowSelected = (id: string) =>
    selectAllMatchingFilter ? !excludedDocIds.has(id) : selectedDocIds.has(id);

  const allOnPageSelected =
    currentPageItems.length > 0 && currentPageItems.every((r) => isRowSelected(r.id));

  const effectiveSelectedCount = selectAllMatchingFilter
    ? Math.max(0, totalMatching - excludedDocIds.size)
    : selectedDocIds.size;

  const currentBulkScope: BulkDocumentScope = useMemo(
    () =>
      selectAllMatchingFilter
        ? {
            selectionMode: 'Filter',
            knowledgeBaseId: kbFilter !== 'all' ? kbFilter : undefined,
            search: search.trim() || undefined,
            status: statusFilter !== 'all' ? statusFilter : undefined,
            excludedDocumentIds: Array.from(excludedDocIds),
          }
        : {
            selectionMode: 'Ids',
            documentIds: Array.from(selectedDocIds),
          },
    [selectAllMatchingFilter, kbFilter, search, statusFilter, excludedDocIds, selectedDocIds],
  );

  const toggleRowSelection = (id: string) => {
    if (selectAllMatchingFilter) {
      setExcludedDocIds((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
    } else {
      setSelectedDocIds((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
    }
  };

  const toggleSelectAllOnPage = () => {
    if (allOnPageSelected) {
      if (selectAllMatchingFilter) {
        setExcludedDocIds((prev) => {
          const next = new Set(prev);
          currentPageItems.forEach((r) => next.add(r.id));
          return next;
        });
      } else {
        setSelectedDocIds((prev) => {
          const next = new Set(prev);
          currentPageItems.forEach((r) => next.delete(r.id));
          return next;
        });
      }
    } else {
      if (selectAllMatchingFilter) {
        setExcludedDocIds((prev) => {
          const next = new Set(prev);
          currentPageItems.forEach((r) => next.delete(r.id));
          return next;
        });
      } else {
        setSelectedDocIds((prev) => {
          const next = new Set(prev);
          currentPageItems.forEach((r) => next.add(r.id));
          return next;
        });
      }
    }
  };

  const bulkArchiveOrDeleteMutation = useMutation({
    mutationFn: (action: 'archive' | 'delete') =>
      action === 'archive'
        ? bulkProcessingService.archiveBulk(currentBulkScope)
        : bulkProcessingService.deleteBulk(currentBulkScope),
    onSuccess: (res, action) => {
      qc.invalidateQueries({ queryKey: ['admin-documents'] });
      qc.invalidateQueries({ queryKey: ['admin-kbs'] });
      toast.success(
        action === 'archive' ? 'Đã lưu trữ hàng loạt' : 'Đã xóa hàng loạt',
        `Thành công: ${res.succeededCount} • Bỏ qua: ${res.skippedCount} • Lỗi: ${res.failedCount}`,
      );
      setBulkConfirmAction(null);
      clearSelection();
    },
    onError: (err: unknown) => {
      toast.error('Thao tác hàng loạt thất bại', err instanceof Error ? err.message : undefined);
    },
  });

  const columns: DataTableColumn<KnowledgeDocument>[] = [
    ...(!APP_CONFIG.useMockApi
      ? [
          {
            key: 'select',
            header: '',
            className: 'w-10 text-center',
            headerRender: () => (
              <input
                type="checkbox"
                checked={allOnPageSelected}
                onChange={toggleSelectAllOnPage}
                title="Chọn / bỏ chọn tất cả trên trang hiện tại"
                className="h-3.5 w-3.5 accent-primary cursor-pointer"
              />
            ),
            render: (row: KnowledgeDocument) => (
              <input
                type="checkbox"
                checked={isRowSelected(row.id)}
                onChange={() => toggleRowSelection(row.id)}
                className="h-3.5 w-3.5 accent-primary cursor-pointer"
              />
            ),
          } as DataTableColumn<KnowledgeDocument>,
        ]
      : []),
    {
      key: 'title',
      header: 'Tài liệu',
      render: (row) => (
        <div className="flex items-start gap-2.5">
          <FileText className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <div>
            <div className="font-semibold text-content-primary">{row.title}</div>
            <div className="text-xs text-content-secondary">
              {row.fileName} • {formatFileSize(row.fileSize)}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'kb',
      header: 'Kho tri thức',
      render: (row) => <Badge variant="outline">{row.knowledgeBaseName}</Badge>,
    },
    {
      key: 'type',
      header: 'Định dạng / Chunks / Chi phí',
      render: (row) => (
        <div className="space-y-1 text-xs">
          <div>
            <Badge variant="primary">{row.fileType}</Badge>
            <span className="ml-2 text-content-secondary">{row.chunkCount} chunks</span>
          </div>
          {!APP_CONFIG.useMockApi && (row.actualEmbeddingTokens || row.totalIndexingCostVnd) ? (
            <div className="text-[11px] text-content-secondary">
              {row.actualEmbeddingTokens ? `${row.actualEmbeddingTokens.toLocaleString('vi-VN')} tokens · ` : ''}
              <span className="font-medium text-primary">
                {formatCurrencyVnd(row.totalIndexingCostVnd ?? 0)}
              </span>
            </div>
          ) : null}
        </div>
      ),
    },
    {
      key: 'cloudApproval',
      header: 'Phê duyệt Cloud',
      render: (row) => {
        const docApproved = row.cloudApprovalStatus === 'Approved';
        const kbAllowed = Boolean(row.knowledgeBaseCloudAllowed);
        return (
          <div className="space-y-1 text-xs">
            <div className="flex flex-wrap items-center gap-1">
              <Badge variant={docApproved ? 'success' : 'warning'}>
                Tài liệu: {docApproved ? 'Đã duyệt' : row.cloudApprovalStatus || 'Chưa duyệt'}
              </Badge>
              <span className="font-mono text-[10px] text-content-secondary">
                {(row.dataClassification || 'INTERNAL').toUpperCase()}
              </span>
            </div>
            {!APP_CONFIG.useMockApi && (
              <div>
                <Badge variant={kbAllowed ? 'success' : 'danger'}>
                  Kho tri thức: {kbAllowed ? 'Đã bật Cloud' : 'Chưa bật Cloud'}
                </Badge>
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Trạng thái chỉ mục',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'uploadedAt',
      header: 'Người tải / Thời gian',
      render: (row) => (
        <div className="text-xs">
          <div className="font-medium">{row.uploadedBy}</div>
          <div className="text-content-secondary">{formatDateTime(row.uploadedAt)}</div>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Thao tác',
      className: 'text-right',
      render: (row) => (
        <div className="flex justify-end">
          <DropdownMenu
            items={
              APP_CONFIG.useMockApi
                ? [
                    {
                      key: 'reindex',
                      label: 'Chạy lập chỉ mục giả lập',
                      icon: <RefreshCw className="h-4 w-4 text-primary" />,
                      onClick: () => reindexMutation.mutate(row.id),
                    },
                    {
                      key: 'delete',
                      label: 'Xóa tài liệu',
                      icon: <Trash2 className="h-4 w-4" />,
                      danger: true,
                      onClick: () => setDeleting(row),
                    },
                  ]
                : [
                    {
                      key: 'approve',
                      label:
                        row.cloudApprovalStatus === 'Approved'
                          ? 'Thu hồi phê duyệt Cloud'
                          : 'Phê duyệt xử lý Cloud',
                      icon: <ShieldCheck className="h-4 w-4 text-primary" />,
                      onClick: () => approveCloudMutation.mutate(row),
                    },
                    {
                      key: 'inspect',
                      label: 'Kiểm tra cấu trúc & ảnh (8 Tab)',
                      icon: <FileText className="h-4 w-4 text-primary" />,
                      onClick: () => setInspectingDoc(row),
                    },
                    {
                      key: 'estimate',
                      label: 'Ước tính & Lập chỉ mục',
                      icon: <Calculator className="h-4 w-4 text-primary" />,
                      onClick: () => estimateMutation.mutate(row),
                    },
                    {
                      key: 'download',
                      label: 'Tải xuống tệp gốc',
                      icon: <Download className="h-4 w-4" />,
                      onClick: () => void knowledgeService.downloadDocument(row.id, row.fileName),
                    },
                    {
                      key: 'archive',
                      label: 'Lưu trữ (Archive)',
                      icon: <Archive className="h-4 w-4" />,
                      onClick: () => archiveMutation.mutate(row.id),
                    },
                    {
                      key: 'delete',
                      label: 'Xóa tài liệu',
                      icon: <Trash2 className="h-4 w-4" />,
                      danger: true,
                      onClick: () => setDeleting(row),
                    },
                  ]
            }
            trigger={
              <Button variant="ghost" size="icon">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            }
          />
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Quản lý Tài liệu RAG"
        subtitle="Theo dõi trạng thái xử lý và lập chỉ mục tài liệu (Pending, Processing, Indexed, Failed, Archived)."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {!APP_CONFIG.useMockApi && (
              <>
                <Button
                  variant="outline"
                  leftIcon={<Activity className="h-4 w-4" />}
                  onClick={() => setBulkProgressState({ open: true, batchId: null })}
                >
                  Tiến độ xử lý
                </Button>
                <Button
                  variant="outline"
                  leftIcon={<Bug className="h-4 w-4" />}
                  onClick={() => setRagDebugOpen(true)}
                >
                  Kiểm tra RAG
                </Button>
                <Button
                  variant="outline"
                  leftIcon={<History className="h-4 w-4" />}
                  onClick={() => setBatchesOpen(true)}
                >
                  Lịch sử Import
                </Button>
                <Button
                  variant="outline"
                  leftIcon={<Layers className="h-4 w-4" />}
                  onClick={() => setBulkImportOpen(true)}
                >
                  Tải tài liệu hàng loạt
                </Button>
              </>
            )}
            <Button leftIcon={<Upload className="h-4 w-4" />} onClick={() => setUploadOpen(true)}>
              Tải tài liệu mới
            </Button>
          </div>
        }
      />

      <FilterBar
        onReset={() => {
          setSearch('');
          setKbFilter('all');
          setStatusFilter('all');
          setPage(1);
          clearSelection();
        }}
      >
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
            clearSelection();
          }}
          placeholder="Tìm theo tiêu đề hoặc tên tệp..."
          className="w-full sm:w-72"
        />
        <div className="w-full sm:w-52">
          <Select
            value={kbFilter}
            onChange={(v) => {
              setKbFilter(v);
              setPage(1);
              clearSelection();
            }}
            options={[
              { value: 'all', label: 'Tất cả Kho tri thức' },
              ...(kbs?.items ?? []).map((kb) => ({ value: kb.id, label: kb.name })),
            ]}
          />
        </div>
        <div className="w-full sm:w-44">
          <Select
            value={statusFilter}
            onChange={(v) => {
              setStatusFilter(v);
              setPage(1);
              clearSelection();
            }}
            options={[
              { value: 'all', label: 'Tất cả trạng thái' },
              { value: 'Pending', label: 'Pending (Chờ xử lý)' },
              { value: 'Processing', label: 'Processing (Đang xử lý)' },
              { value: 'Indexed', label: 'Indexed (Đã chỉ mục)' },
              { value: 'Failed', label: 'Failed (Lỗi)' },
              { value: 'Archived', label: 'Archived (Lưu trữ)' },
            ]}
          />
        </div>
      </FilterBar>

      {!APP_CONFIG.useMockApi && effectiveSelectedCount > 0 && (
        <div className="rounded-xl border border-primary/35 bg-primary/5 px-4 py-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="primary">
                {selectAllMatchingFilter
                  ? `Đang chọn toàn bộ ${effectiveSelectedCount} tài liệu khớp bộ lọc`
                  : `Đã chọn ${effectiveSelectedCount} tài liệu`}
              </Badge>
              {!selectAllMatchingFilter && totalMatching > effectiveSelectedCount && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectAllMatchingFilter(true);
                    setExcludedDocIds(new Set());
                  }}
                  className="font-semibold text-primary underline hover:opacity-80"
                >
                  Chọn toàn bộ {totalMatching} tài liệu khớp bộ lọc
                </button>
              )}
              <button
                type="button"
                onClick={clearSelection}
                className="text-content-secondary underline hover:text-content-primary"
              >
                Bỏ chọn tất cả
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                size="sm"
                leftIcon={<Zap className="h-3.5 w-3.5" />}
                onClick={() => setBulkFullOpen(true)}
              >
                Xử lý toàn bộ
              </Button>
              <Button
                size="sm"
                variant="outline"
                leftIcon={<ShieldCheck className="h-3.5 w-3.5" />}
                onClick={() => setBulkCloudModal('approve')}
              >
                Phê duyệt Cloud
              </Button>
              <Button
                size="sm"
                variant="outline"
                leftIcon={<Layers className="h-3.5 w-3.5" />}
                onClick={() => setBulkStructureOpen(true)}
              >
                Cấu trúc & Ảnh
              </Button>
              <Button
                size="sm"
                variant="outline"
                leftIcon={<Calculator className="h-3.5 w-3.5" />}
                onClick={() => setBulkCostOpen(true)}
              >
                Ước tính & Lập chỉ mục
              </Button>
              <DropdownMenu
                items={[
                  {
                    key: 'bulk-revoke-cloud',
                    label: 'Thu hồi phê duyệt Cloud hàng loạt',
                    icon: <ShieldOff className="h-3.5 w-3.5" />,
                    onClick: () => setBulkCloudModal('revoke'),
                  },
                  {
                    key: 'bulk-images-vision',
                    label: 'Quản lý, Duyệt ảnh & Chạy Vision hàng loạt',
                    icon: <ImageIcon className="h-3.5 w-3.5" />,
                    onClick: () => setBulkImagesOpen(true),
                  },
                  {
                    key: 'bulk-progress-history',
                    label: 'Theo dõi tiến độ & Thử lại lỗi',
                    icon: <Activity className="h-3.5 w-3.5" />,
                    onClick: () => setBulkProgressState({ open: true, batchId: null }),
                  },
                  {
                    key: 'bulk-archive',
                    label: 'Lưu trữ hàng loạt',
                    icon: <Archive className="h-3.5 w-3.5" />,
                    onClick: () => setBulkConfirmAction('archive'),
                  },
                  {
                    key: 'bulk-delete',
                    label: 'Xóa hàng loạt',
                    icon: <Trash2 className="h-3.5 w-3.5" />,
                    danger: true,
                    onClick: () => setBulkConfirmAction('delete'),
                  },
                ]}
                trigger={
                  <Button size="sm" variant="outline" rightIcon={<ChevronDown className="h-3.5 w-3.5" />}>
                    Thao tác khác
                  </Button>
                }
              />
            </div>
          </div>
        </div>
      )}

      {isError ? (
        <ErrorState
          message={error instanceof Error ? error.message : undefined}
          onRetry={() => refetch()}
        />
      ) : (
        <DataTable
          columns={columns}
          data={data?.items ?? []}
          rowKey={(r) => r.id}
          isLoading={isLoading}
          page={data?.page}
          pageSize={data?.pageSize}
          total={data?.total}
          onPageChange={setPage}
        />
      )}

      <Modal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title={APP_CONFIG.useMockApi ? 'Tải lên Tài liệu (Mô phỏng giao diện)' : 'Tải lên Tài liệu Kho tri thức'}
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setUploadOpen(false)}>
              Hủy
            </Button>
            <Button
              onClick={() => uploadMutation.mutate()}
              isLoading={uploadMutation.isPending}
              disabled={!APP_CONFIG.useMockApi ? !rawFile : !docTitle.trim() && !pickedFile}
            >
              Xác nhận tải lên
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Select
            label="Chọn Kho tri thức đích"
            value={effectiveKbId}
            onChange={setSelectedKbId}
            options={(kbs?.items ?? []).map((kb) => ({ value: kb.id, label: kb.name }))}
          />
          {!APP_CONFIG.useMockApi && (
            <Select
              label="Phân loại dữ liệu (Data Classification)"
              value={classification}
              onChange={setClassification}
              options={[
                { value: 'PUBLIC', label: 'PUBLIC — Công khai' },
                { value: 'INTERNAL', label: 'INTERNAL — Nội bộ (cần phê duyệt Cloud)' },
                { value: 'CONFIDENTIAL', label: 'CONFIDENTIAL — Mật (cần phê duyệt Cloud)' },
                { value: 'RESTRICTED', label: 'RESTRICTED — Hạn chế (chặn gửi Cloud AI)' },
              ]}
            />
          )}
          <Input
            label="Tiêu đề tài liệu"
            placeholder="vd: Quy định kiểm tra an toàn kho vận 2026"
            value={docTitle}
            onChange={(e) => setDocTitle(e.target.value)}
          />
          <div>
            <input
              ref={fileRef}
              type="file"
              accept=".md,.pdf,.docx,.xlsx,.txt"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const ext = file.name.split('.').pop()?.toUpperCase() || 'PDF';
                const validType = (['PDF', 'DOCX', 'XLSX', 'TXT'].includes(ext)
                  ? ext
                  : 'TXT') as 'PDF' | 'DOCX' | 'XLSX' | 'TXT';
                setRawFile(file);
                setPickedFile({ name: file.name, size: file.size, type: validType });
                if (!docTitle) setDocTitle(file.name.replace(/\.[^/.]+$/, ''));
              }}
            />
            <div
              onClick={() => fileRef.current?.click()}
              className="cursor-pointer rounded-lg border-2 border-dashed border-border bg-background/50 p-6 text-center transition-colors hover:border-primary"
            >
              <Upload className="mx-auto h-6 w-6 text-primary" />
              <div className="mt-2 text-sm font-medium text-content-primary">
                {pickedFile ? `${pickedFile.name} (${formatFileSize(pickedFile.size)})` : 'Nhấp để chọn tệp tài liệu từ máy tính'}
              </div>
              <div className="mt-1 text-xs text-content-secondary">
                {APP_CONFIG.useMockApi
                  ? 'Hỗ trợ MD, PDF, DOCX, XLSX, TXT (Chỉ ghi nhận metadata cục bộ ở Phase 01)'
                  : 'Hỗ trợ MD, PDF, DOCX, XLSX, TXT (tối đa 20 MB). Tệp được kiểm tra chữ ký số & lưu an toàn ngoài web root.'}
              </div>
            </div>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(estimateModal)}
        onClose={() => setEstimateModal(null)}
        title="Ước tính chi phí & Xác nhận lập chỉ mục RAG"
        size="md"
        footer={
          estimateModal && (
            <>
              <Button variant="outline" onClick={() => setEstimateModal(null)}>
                Đóng
              </Button>
              <Button
                disabled={
                  estimateModal.estimate.needsOcr ||
                  !estimateModal.estimate.cloudApproved ||
                  !estimateModal.estimate.budgetSufficient
                }
                isLoading={startIndexMutation.isPending}
                onClick={() =>
                  startIndexMutation.mutate({
                    docId: estimateModal.doc.id,
                    isReindex: estimateModal.doc.status === 'Indexed',
                  })
                }
              >
                Bắt đầu lập chỉ mục
              </Button>
            </>
          )
        }
      >
        {estimateModal && (
          <div className="space-y-3 text-xs">
            <div className="rounded-lg border border-border bg-background/60 p-3 space-y-1.5">
              <div><strong>Tài liệu:</strong> {estimateModal.doc.title} (v{estimateModal.estimate.versionNumber})</div>
              <div><strong>Kho tri thức:</strong> {estimateModal.estimate.knowledgeBaseName || estimateModal.doc.knowledgeBaseName}</div>
              <div><strong>Embedding Model:</strong> {estimateModal.estimate.embeddingModelId}</div>
              <div><strong>Số Chunks dự kiến:</strong> {estimateModal.estimate.estimatedChunks}</div>
              <div><strong>Input Tokens ước tính:</strong> {estimateModal.estimate.estimatedInputTokens.toLocaleString('vi-VN')}</div>
              <div>
                <strong>Chi phí Embedding ước tính:</strong>{' '}
                <span className="font-semibold text-primary">
                  {formatCurrencyVnd(estimateModal.estimate.estimatedCostVnd)} (${estimateModal.estimate.estimatedCostUsd.toFixed(6)})
                </span>
              </div>
              <div><strong>Ngân sách còn lại:</strong> {formatCurrencyVnd(estimateModal.estimate.remainingBudgetVnd)}</div>
            </div>

            <div className="rounded-lg border border-border p-3 space-y-2">
              <div className="font-semibold text-content-primary">Trạng thái phê duyệt Cloud AI:</div>
              <div className="flex items-center justify-between gap-2">
                <span>
                  Tài liệu ({estimateModal.estimate.documentDataClassification || 'INTERNAL'}):
                </span>
                <Badge variant={estimateModal.estimate.documentCloudApproved ? 'success' : 'danger'}>
                  {estimateModal.estimate.documentCloudApproved
                    ? 'Đã phê duyệt'
                    : `Chưa phê duyệt (${estimateModal.estimate.documentCloudApprovalStatus || 'NotApproved'})`}
                </Badge>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>
                  Kho tri thức ({estimateModal.estimate.knowledgeBaseDataClassification || 'INTERNAL'}):
                </span>
                <Badge variant={estimateModal.estimate.knowledgeBaseCloudAllowed ? 'success' : 'danger'}>
                  {estimateModal.estimate.knowledgeBaseCloudAllowed
                    ? 'Đã cho phép Cloud AI'
                    : 'Chưa bật cho phép Cloud AI'}
                </Badge>
              </div>
            </div>

            {estimateModal.estimate.warningMessage && (
              <div
                className={`rounded-md border p-3 text-content-primary ${
                  estimateModal.estimate.cloudApproved
                    ? 'border-amber-500/40 bg-amber-500/10'
                    : 'border-danger/40 bg-danger/10'
                }`}
              >
                <strong>{estimateModal.estimate.cloudApproved ? 'Lưu ý Cloud AI:' : 'Lý do chưa thể lập chỉ mục:'}</strong>{' '}
                {estimateModal.estimate.warningMessage}
              </div>
            )}
          </div>
        )}
      </Modal>

      <DocumentInspectionDrawer
        documentId={inspectingDoc?.id ?? null}
        documentTitle={inspectingDoc?.title}
        onClose={() => setInspectingDoc(null)}
      />

      <BulkImportModal
        open={bulkImportOpen}
        onClose={() => setBulkImportOpen(false)}
        knowledgeBases={kbs?.items ?? []}
        defaultKbId={kbFilter !== 'all' ? kbFilter : effectiveKbId}
        onCompleted={() => {
          qc.invalidateQueries({ queryKey: ['admin-documents'] });
          qc.invalidateQueries({ queryKey: ['admin-kbs'] });
        }}
      />

      <ImportBatchesPanel
        open={batchesOpen}
        onClose={() => setBatchesOpen(false)}
        knowledgeBaseId={kbFilter}
      />

      <RagDebugModal
        open={ragDebugOpen}
        onClose={() => setRagDebugOpen(false)}
        knowledgeBases={kbs?.items ?? []}
      />

      <BulkCloudApprovalModal
        open={Boolean(bulkCloudModal)}
        mode={bulkCloudModal ?? 'approve'}
        scope={currentBulkScope}
        onClose={() => setBulkCloudModal(null)}
        onCompleted={() => {
          qc.invalidateQueries({ queryKey: ['admin-documents'] });
          qc.invalidateQueries({ queryKey: ['admin-kbs'] });
        }}
      />

      <BulkStructureAnalysisModal
        open={bulkStructureOpen}
        scope={currentBulkScope}
        onClose={() => setBulkStructureOpen(false)}
        onInspectDocument={(id, title) => setInspectingDoc({ id, title })}
        onManageImagesBulk={() => {
          setBulkStructureOpen(false);
          setBulkImagesOpen(true);
        }}
      />

      <BulkImagesModal
        open={bulkImagesOpen}
        scope={currentBulkScope}
        onClose={() => setBulkImagesOpen(false)}
        onStartedVisionBatch={(batchId) => {
          setBulkImagesOpen(false);
          setBulkProgressState({ open: true, batchId });
        }}
      />

      <BulkCostEstimateModal
        open={bulkCostOpen}
        scope={currentBulkScope}
        onClose={() => setBulkCostOpen(false)}
        onStartedIndexingBatch={(batchId) => {
          setBulkCostOpen(false);
          setBulkProgressState({ open: true, batchId });
        }}
      />

      <BulkFullProcessingModal
        open={bulkFullOpen}
        scope={currentBulkScope}
        selectedCountLabel={`${effectiveSelectedCount} tài liệu`}
        onClose={() => setBulkFullOpen(false)}
        onStartedBatch={(batchId) => {
          setBulkFullOpen(false);
          setBulkProgressState({ open: true, batchId });
        }}
      />

      <BulkProcessingProgressModal
        open={bulkProgressState.open}
        initialBatchId={bulkProgressState.batchId}
        knowledgeBaseId={kbFilter}
        onClose={() => setBulkProgressState({ open: false, batchId: null })}
        onInspectDocument={(id, title) => setInspectingDoc({ id, title })}
      />

      <ConfirmDialog
        open={Boolean(bulkConfirmAction)}
        onClose={() => setBulkConfirmAction(null)}
        title={bulkConfirmAction === 'archive' ? 'Lưu trữ tài liệu hàng loạt' : 'Xóa tài liệu hàng loạt'}
        description={
          bulkConfirmAction === 'archive'
            ? `Bạn có chắc chắn muốn lưu trữ ${effectiveSelectedCount} tài liệu đã chọn? Các chunks và vector tìm kiếm liên quan sẽ được gỡ khỏi RAG.`
            : `Bạn có chắc chắn muốn XÓA VĨNH VIỄN ${effectiveSelectedCount} tài liệu đã chọn? Các tài liệu ngoài phạm vi sẽ không bị ảnh hưởng.`
        }
        isLoading={bulkArchiveOrDeleteMutation.isPending}
        onConfirm={() => bulkConfirmAction && bulkArchiveOrDeleteMutation.mutate(bulkConfirmAction)}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Xóa tài liệu"
        description={`Bạn có chắc chắn muốn xóa tài liệu "${deleting?.title ?? ''}"?`}
        isLoading={deleteMutation.isPending}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
      />
    </div>
  );
};
