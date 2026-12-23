import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MoreHorizontal, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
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
import { knowledgeService } from '@/services/knowledgeService';
import { toast } from '@/stores/toastStore';
import { formatDateTime } from '@/utils/format';
import type { KnowledgeDataSource } from '@/types';

export const AdminDataSourcesPage: React.FC = () => {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<KnowledgeDataSource | null>(null);
  const [deleting, setDeleting] = useState<KnowledgeDataSource | null>(null);

  const [form, setForm] = useState({
    name: '',
    code: '',
    sourceType: 'InternalPortal' as KnowledgeDataSource['sourceType'],
    knowledgeBaseId: 'kb-sop',
    syncFrequency: 'Hằng đêm (23:00)',
  });

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-data-sources', search],
    queryFn: () => knowledgeService.getDataSources({ search }),
  });

  const { data: kbs } = useQuery({
    queryKey: ['kbs-for-ds'],
    queryFn: () => knowledgeService.getKnowledgeBases({ pageSize: 20 }),
  });

  const openModal = (ds: KnowledgeDataSource | null) => {
    setEditing(ds);
    if (ds) {
      setForm({
        name: ds.name,
        code: ds.code,
        sourceType: ds.sourceType,
        knowledgeBaseId: ds.knowledgeBaseId,
        syncFrequency: ds.syncFrequency,
      });
    } else {
      setForm({
        name: '',
        code: '',
        sourceType: 'InternalPortal',
        knowledgeBaseId: 'kb-sop',
        syncFrequency: 'Hằng đêm (23:00)',
      });
    }
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: () => knowledgeService.saveDataSource({ id: editing?.id, ...form }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-data-sources'] });
      toast.success(editing ? 'Đã cập nhật nguồn dữ liệu' : 'Đã thêm nguồn dữ liệu mới');
      setModalOpen(false);
    },
  });

  const syncMutation = useMutation({
    mutationFn: (id: string) => knowledgeService.syncDataSource(id),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['admin-data-sources'] });
      toast.success('Đồng bộ thành công', res.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => knowledgeService.deleteDataSource(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-data-sources'] });
      toast.success('Đã xóa nguồn dữ liệu');
      setDeleting(null);
    },
  });

  const columns: DataTableColumn<KnowledgeDataSource>[] = [
    {
      key: 'name',
      header: 'Nguồn dữ liệu',
      render: (row) => (
        <div>
          <div className="font-semibold text-content-primary">{row.name}</div>
          <div className="font-mono text-xs text-content-secondary">{row.code}</div>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Loại kết nối',
      render: (row) => <Badge variant="primary">{row.sourceType}</Badge>,
    },
    {
      key: 'kb',
      header: 'Kho tri thức đích',
      render: (row) => <span className="text-xs font-medium">{row.knowledgeBaseName}</span>,
    },
    {
      key: 'schedule',
      header: 'Lịch đồng bộ',
      render: (row) => <span className="text-xs text-content-secondary">{row.syncFrequency}</span>,
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'lastSync',
      header: 'Đồng bộ gần nhất',
      render: (row) => (
        <span className="text-xs text-content-secondary">{formatDateTime(row.lastSyncedAt)}</span>
      ),
    },
    {
      key: 'actions',
      header: 'Thao tác',
      className: 'text-right',
      render: (row) => (
        <div className="flex justify-end">
          <DropdownMenu
            items={[
              {
                key: 'sync',
                label: 'Đồng bộ giả lập ngay',
                icon: <RefreshCw className="h-4 w-4 text-primary" />,
                onClick: () => syncMutation.mutate(row.id),
              },
              {
                key: 'edit',
                label: 'Chỉnh sửa cấu hình',
                icon: <Pencil className="h-4 w-4" />,
                onClick: () => openModal(row),
              },
              {
                key: 'delete',
                label: 'Xóa nguồn dữ liệu',
                icon: <Trash2 className="h-4 w-4" />,
                danger: true,
                onClick: () => setDeleting(row),
              },
            ]}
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
        title="Nguồn dữ liệu (Data Sources)"
        subtitle="Quản lý các kênh thu thập tài liệu định kỳ từ cổng nội bộ, File Server và V-eSign."
        actions={
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => openModal(null)}>
            Thêm nguồn dữ liệu
          </Button>
        }
      />

      <FilterBar onReset={() => setSearch('')}>
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Tìm theo tên nguồn dữ liệu hoặc Kho tri thức..."
          className="w-full sm:w-80"
        />
      </FilterBar>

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
        />
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Cập nhật: ${editing.name}` : 'Thêm Nguồn dữ liệu'}
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Hủy
            </Button>
            <Button
              onClick={() => saveMutation.mutate()}
              disabled={!form.name.trim() || !form.code.trim()}
              isLoading={saveMutation.isPending}
            >
              Lưu cấu hình
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="Tên nguồn dữ liệu"
            required
            value={form.name}
            onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))}
          />
          <Input
            label="Mã định danh"
            required
            value={form.code}
            onChange={(e) => setForm((s) => ({ ...s, code: e.target.value }))}
          />
          <Select
            label="Loại nguồn dữ liệu"
            value={form.sourceType}
            onChange={(v) =>
              setForm((s) => ({ ...s, sourceType: v as KnowledgeDataSource['sourceType'] }))
            }
            options={[
              { value: 'AppConnector', label: 'AppConnector (Phần mềm nội bộ)' },
              { value: 'InternalPortal', label: 'InternalPortal (Cổng thông tin)' },
              { value: 'SharePoint', label: 'SharePoint / Document Portal' },
              { value: 'FileServer', label: 'File Server nội bộ' },
              { value: 'ManualUpload', label: 'Tải lên thủ công' },
            ]}
          />
          <Select
            label="Kho tri thức đích"
            value={form.knowledgeBaseId}
            onChange={(v) => setForm((s) => ({ ...s, knowledgeBaseId: v }))}
            options={(kbs?.items ?? []).map((kb) => ({ value: kb.id, label: kb.name }))}
          />
          <Input
            label="Tần suất đồng bộ"
            value={form.syncFrequency}
            onChange={(e) => setForm((s) => ({ ...s, syncFrequency: e.target.value }))}
          />
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Xóa nguồn dữ liệu"
        description={`Xác nhận xóa cấu hình nguồn dữ liệu "${deleting?.name ?? ''}"?`}
        isLoading={deleteMutation.isPending}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
      />
    </div>
  );
};
