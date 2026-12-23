import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  DropdownMenu,
  Input,
  Modal,
  Select,
  Textarea,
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
import { aiManagementService } from '@/services/aiManagementService';
import { toast } from '@/stores/toastStore';
import { formatDateTime } from '@/utils/format';
import type { PromptTemplate } from '@/types';

export const AdminPromptsPage: React.FC = () => {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PromptTemplate | null>(null);
  const [deleting, setDeleting] = useState<PromptTemplate | null>(null);

  const [form, setForm] = useState({
    code: '',
    name: '',
    category: 'Nghiệp vụ chung',
    version: 'v1.0',
    description: '',
    templateContent: '',
    status: 'active' as PromptTemplate['status'],
  });

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-prompts', search, statusFilter],
    queryFn: () => aiManagementService.getPrompts({ search, status: statusFilter }),
  });

  const openModal = (item: PromptTemplate | null) => {
    setEditing(item);
    if (item) {
      setForm({
        code: item.code,
        name: item.name,
        category: item.category,
        version: item.version,
        description: item.description,
        templateContent: item.templateContent,
        status: item.status,
      });
    } else {
      setForm({
        code: '',
        name: '',
        category: 'Văn bản hành chính',
        version: 'v1.0',
        description: '',
        templateContent: 'Hãy xử lý nội dung {{content}} theo tiêu chuẩn {{department}}.',
        status: 'active',
      });
    }
    setModalOpen(true);
  };

  const extractVariables = (tpl: string): string[] => {
    const matches = tpl.match(/\{\{([a-zA-Z0-9_]+)\}\}/g) || [];
    return Array.from(new Set(matches.map((m) => m.replace(/\{|\}/g, ''))));
  };

  const saveMutation = useMutation({
    mutationFn: () =>
      aiManagementService.savePrompt({
        id: editing?.id,
        ...form,
        variables: extractVariables(form.templateContent),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-prompts'] });
      toast.success(editing ? 'Đã cập nhật Prompt Template' : 'Đã tạo Prompt Template mới');
      setModalOpen(false);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => aiManagementService.deletePrompt(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-prompts'] });
      toast.success('Đã xóa Prompt Template');
      setDeleting(null);
    },
  });

  const columns: DataTableColumn<PromptTemplate>[] = [
    {
      key: 'name',
      header: 'Tên mẫu Prompt',
      render: (row) => (
        <div>
          <div className="font-semibold text-content-primary">{row.name}</div>
          <div className="font-mono text-xs text-content-secondary">
            {row.code} • {row.version}
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Danh mục',
      render: (row) => <Badge variant="outline">{row.category}</Badge>,
    },
    {
      key: 'variables',
      header: 'Biến động ({{var}})',
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {row.variables.map((v) => (
            <Badge key={v} variant="primary" className="font-mono">
              {`{{${v}}}`}
            </Badge>
          ))}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'updatedAt',
      header: 'Cập nhật',
      render: (row) => (
        <span className="text-xs text-content-secondary">{formatDateTime(row.updatedAt)}</span>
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
                key: 'edit',
                label: 'Chỉnh sửa mẫu',
                icon: <Pencil className="h-4 w-4" />,
                onClick: () => openModal(row),
              },
              {
                key: 'delete',
                label: 'Xóa mẫu Prompt',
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
        title="Thư viện Prompt Templates"
        subtitle="Quản lý các mẫu câu lệnh hệ thống, khuôn mẫu soạn thảo tờ trình và quy tắc trích dẫn RAG."
        actions={
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => openModal(null)}>
            Tạo mẫu Prompt
          </Button>
        }
      />

      <FilterBar
        onReset={() => {
          setSearch('');
          setStatusFilter('all');
        }}
      >
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Tìm theo tên, mã hoặc danh mục Prompt..."
          className="w-full sm:w-80"
        />
        <div className="w-full sm:w-48">
          <Select
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'all', label: 'Tất cả trạng thái' },
              { value: 'active', label: 'Đang áp dụng' },
              { value: 'draft', label: 'Bản nháp' },
              { value: 'archived', label: 'Lưu trữ' },
            ]}
          />
        </div>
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
        title={editing ? `Chỉnh sửa: ${editing.name}` : 'Thêm mới Prompt Template'}
        size="lg"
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
              Lưu mẫu Prompt
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Tên mẫu Prompt"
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
          <Input
            label="Danh mục"
            value={form.category}
            onChange={(e) => setForm((s) => ({ ...s, category: e.target.value }))}
          />
          <div className="grid grid-cols-2 gap-2">
            <Input
              label="Phiên bản"
              value={form.version}
              onChange={(e) => setForm((s) => ({ ...s, version: e.target.value }))}
            />
            <Select
              label="Trạng thái"
              value={form.status}
              onChange={(v) => setForm((s) => ({ ...s, status: v as PromptTemplate['status'] }))}
              options={[
                { value: 'active', label: 'Hoạt động' },
                { value: 'draft', label: 'Bản nháp' },
                { value: 'archived', label: 'Lưu trữ' },
              ]}
            />
          </div>
          <div className="sm:col-span-2">
            <Input
              label="Mô tả ngắn"
              value={form.description}
              onChange={(e) => setForm((s) => ({ ...s, description: e.target.value }))}
            />
          </div>
          <div className="sm:col-span-2">
            <Textarea
              label="Nội dung Prompt Template (Dùng cú pháp {{ten_bien}})"
              rows={5}
              value={form.templateContent}
              onChange={(e) => setForm((s) => ({ ...s, templateContent: e.target.value }))}
              hint={`Biến tự động nhận diện: ${
                extractVariables(form.templateContent).join(', ') || 'Chưa có biến'
              }`}
            />
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Xóa Prompt Template"
        description={`Xác nhận xóa mẫu "${deleting?.name ?? ''}"?`}
        isLoading={deleteMutation.isPending}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
      />
    </div>
  );
};
