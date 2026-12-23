import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Eye,
  MoreHorizontal,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  Badge,
  Button,
  Drawer,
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
import { APP_CONFIG } from '@/lib/config';
import { knowledgeService } from '@/services/knowledgeService';
import { toast } from '@/stores/toastStore';
import { formatDateTime, formatNumber } from '@/utils/format';
import type { KnowledgeAccessScope, KnowledgeBase } from '@/types';

export const AdminKnowledgeBasesPage: React.FC = () => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<KnowledgeBase | null>(null);
  const [viewing, setViewing] = useState<KnowledgeBase | null>(null);
  const [deleting, setDeleting] = useState<KnowledgeBase | null>(null);
  const [cloudPolicyKb, setCloudPolicyKb] = useState<KnowledgeBase | null>(null);
  const [cloudPolicyForm, setCloudPolicyForm] = useState({
    dataClassification: 'INTERNAL',
    cloudProcessingAllowed: false,
  });

  const [form, setForm] = useState({
    name: '',
    code: '',
    department: 'Toàn công ty',
    owner: 'Nguyễn Minh Quản Trị',
    accessScope: 'company' as KnowledgeAccessScope,
    description: '',
    status: 'active' as KnowledgeBase['status'],
  });

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-kbs', search, statusFilter],
    queryFn: () => knowledgeService.getKnowledgeBases({ search, status: statusFilter }),
  });

  const openModal = (kb: KnowledgeBase | null) => {
    setEditing(kb);
    if (kb) {
      setForm({
        name: kb.name,
        code: kb.code,
        department: kb.department,
        owner: kb.owner,
        accessScope: kb.accessScope,
        description: kb.description,
        status: kb.status,
      });
    } else {
      setForm({
        name: '',
        code: '',
        department: 'Toàn công ty',
        owner: 'Nguyễn Minh Quản Trị',
        accessScope: 'company',
        description: '',
        status: 'active',
      });
    }
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: () => knowledgeService.saveKnowledgeBase({ id: editing?.id, ...form }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-kbs'] });
      toast.success(editing ? 'Đã cập nhật Kho tri thức' : 'Đã khởi tạo Kho tri thức mới');
      setModalOpen(false);
    },
  });

  const toggleStatusMutation = useMutation({
    mutationFn: (kb: KnowledgeBase) => {
      const nextStatus: KnowledgeBase['status'] = kb.status === 'active' ? 'inactive' : 'active';
      return knowledgeService.saveKnowledgeBase({
        id: kb.id,
        name: kb.name,
        code: kb.code,
        department: kb.department,
        owner: kb.owner,
        accessScope: kb.accessScope,
        description: kb.description,
        status: nextStatus,
      });
    },
    onSuccess: (updated) => {
      qc.invalidateQueries({ queryKey: ['admin-kbs'] });
      qc.invalidateQueries({ queryKey: ['admin-documents'] });
      toast.success(
        updated.status === 'active' ? 'Đã kích hoạt Kho tri thức' : 'Đã tạm ngưng Kho tri thức',
        `${updated.name} (${updated.code}) hiện ở trạng thái ${updated.status === 'active' ? 'Hoạt động' : 'Tạm ngưng'}.`,
      );
    },
    onError: (err: Error) => toast.error('Không thể đổi trạng thái Kho tri thức', err.message),
  });

  const reindexMutation = useMutation({
    mutationFn: (id: string) => knowledgeService.triggerReindexKnowledgeBase(id),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['admin-kbs'] });
      toast.success('Lập chỉ mục giả lập hoàn tất', res.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => knowledgeService.deleteKnowledgeBase(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-kbs'] });
      toast.success('Đã xóa Kho tri thức');
      setDeleting(null);
    },
  });

  const cloudPolicyMutation = useMutation({
    mutationFn: () => {
      if (!cloudPolicyKb) throw new Error('Chưa chọn Kho tri thức');
      return knowledgeService.updateKnowledgeBaseCloudPolicy(cloudPolicyKb.id, cloudPolicyForm);
    },
    onSuccess: (updated) => {
      qc.invalidateQueries({ queryKey: ['admin-kbs'] });
      qc.invalidateQueries({ queryKey: ['admin-documents'] });
      toast.success(
        'Đã cập nhật chính sách Cloud AI',
        `${updated.name}: ${updated.cloudProcessingAllowed ? 'Cho phép xử lý Cloud' : 'Tắt xử lý Cloud'} (${updated.dataClassification ?? cloudPolicyForm.dataClassification}).`,
      );
      setCloudPolicyKb(null);
    },
    onError: (err: Error) => toast.error('Không thể cập nhật chính sách Cloud', err.message),
  });

  const openCloudPolicyModal = (kb: KnowledgeBase) => {
    setCloudPolicyKb(kb);
    setCloudPolicyForm({
      dataClassification: (kb.dataClassification || 'INTERNAL').toUpperCase(),
      cloudProcessingAllowed: Boolean(kb.cloudProcessingAllowed),
    });
  };

  const scopeLabels: Record<KnowledgeAccessScope, string> = {
    company: 'Toàn công ty',
    department: 'Theo phòng ban',
    restricted: 'Giới hạn vai trò',
  };

  const columns: DataTableColumn<KnowledgeBase>[] = [
    {
      key: 'name',
      header: 'Kho tri thức',
      render: (row) => (
        <div>
          <div className="font-semibold text-content-primary">{row.name}</div>
          <div className="font-mono text-xs text-content-secondary">{row.code}</div>
        </div>
      ),
    },
    {
      key: 'department',
      header: 'Phòng ban / Chủ sở hữu',
      render: (row) => (
        <div className="text-xs">
          <div className="font-medium text-content-primary">{row.department}</div>
          <div className="text-content-secondary">{row.owner}</div>
        </div>
      ),
    },
    {
      key: 'scope',
      header: 'Phạm vi truy cập',
      render: (row) => <Badge variant="outline">{scopeLabels[row.accessScope]}</Badge>,
    },
    {
      key: 'stats',
      header: 'Tài liệu / Chunks',
      render: (row) => (
        <div className="text-xs">
          <div>
            <strong>{row.documentCount}</strong> tài liệu
          </div>
          <div className="text-content-secondary">{formatNumber(row.chunkCount)} chunks</div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'cloudPolicy',
      header: 'Chính sách Cloud AI',
      render: (row) => (
        <div className="space-y-1 text-xs">
          <Badge variant={row.cloudProcessingAllowed ? 'success' : 'warning'}>
            {row.cloudProcessingAllowed ? 'Cho phép Cloud' : 'Chưa bật Cloud'}
          </Badge>
          <div className="font-mono text-[11px] text-content-secondary">
            {(row.dataClassification || 'INTERNAL').toUpperCase()}
          </div>
        </div>
      ),
    },
    {
      key: 'lastIndexedAt',
      header: 'Chỉ mục gần nhất',
      render: (row) => (
        <span className="text-xs text-content-secondary">
          {formatDateTime(row.lastIndexedAt)}
        </span>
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
                key: 'toggle-status',
                label:
                  row.status === 'active'
                    ? 'Tạm ngưng hoạt động'
                    : 'Kích hoạt (Hoạt động)',
                icon:
                  row.status === 'active' ? (
                    <PauseCircle className="h-4 w-4 text-warning" />
                  ) : (
                    <PlayCircle className="h-4 w-4 text-success" />
                  ),
                onClick: () => toggleStatusMutation.mutate(row),
              },
              {
                key: 'detail',
                label: 'Xem chi tiết',
                icon: <Eye className="h-4 w-4" />,
                onClick: () => setViewing(row),
              },
              ...(!APP_CONFIG.useMockApi
                ? [
                    {
                      key: 'cloud-policy',
                      label: row.cloudProcessingAllowed
                        ? 'Cấu hình / Tắt xử lý Cloud AI'
                        : 'Phê duyệt xử lý Cloud AI',
                      icon: <ShieldCheck className="h-4 w-4 text-primary" />,
                      onClick: () => openCloudPolicyModal(row),
                    },
                  ]
                : [
                    {
                      key: 'reindex',
                      label: 'Lập chỉ mục giả lập',
                      icon: <RefreshCw className="h-4 w-4" />,
                      onClick: () => reindexMutation.mutate(row.id),
                    },
                  ]),
              {
                key: 'docs',
                label: 'Quản lý & Tải tài liệu',
                icon: <Upload className="h-4 w-4 text-primary" />,
                onClick: () => navigate('/admin/documents'),
              },
              {
                key: 'edit',
                label: 'Chỉnh sửa thông tin',
                icon: <Pencil className="h-4 w-4" />,
                onClick: () => openModal(row),
              },
              {
                key: 'delete',
                label: 'Xóa Kho tri thức',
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
        title="Quản lý Kho tri thức (Knowledge Bases)"
        subtitle="Tổ chức kho tri thức nội bộ phục vụ truy xuất ngữ cảnh RAG theo từng phòng ban nghiệp vụ."
        actions={
          <div className="flex gap-2">
            <Button
              variant="outline"
              leftIcon={<Upload className="h-4 w-4" />}
              onClick={() => navigate('/admin/documents')}
            >
              Tải tài liệu
            </Button>
            <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => openModal(null)}>
              Thêm Kho tri thức
            </Button>
          </div>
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
          placeholder="Tìm theo tên kho, mã hoặc phòng ban..."
          className="w-full sm:w-80"
        />
        <div className="w-full sm:w-48">
          <Select
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'all', label: 'Tất cả trạng thái' },
              { value: 'active', label: 'Hoạt động' },
              { value: 'indexing', label: 'Đang lập chỉ mục' },
              { value: 'inactive', label: 'Tạm ngưng' },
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
        title={editing ? `Chỉnh sửa: ${editing.name}` : 'Thêm mới Kho tri thức'}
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
              Lưu Kho tri thức
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Tên Kho tri thức"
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
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Phòng ban quản lý"
              value={form.department}
              onChange={(e) => setForm((s) => ({ ...s, department: e.target.value }))}
            />
            <Input
              label="Người phụ trách (Owner)"
              value={form.owner}
              onChange={(e) => setForm((s) => ({ ...s, owner: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Phạm vi truy cập (Access Scope)"
              value={form.accessScope}
              onChange={(v) => setForm((s) => ({ ...s, accessScope: v as KnowledgeAccessScope }))}
              options={[
                { value: 'company', label: 'Toàn công ty' },
                { value: 'department', label: 'Theo phòng ban' },
                { value: 'restricted', label: 'Giới hạn theo vai trò' },
              ]}
            />
            <Select
              label="Trạng thái hoạt động"
              value={form.status === 'inactive' ? 'inactive' : 'active'}
              onChange={(v) => setForm((s) => ({ ...s, status: v as KnowledgeBase['status'] }))}
              options={[
                { value: 'active', label: 'Hoạt động (Active)' },
                { value: 'inactive', label: 'Tạm ngưng (Inactive)' },
              ]}
            />
          </div>
          <Textarea
            label="Mô tả nội dung kho dữ liệu"
            rows={3}
            value={form.description}
            onChange={(e) => setForm((s) => ({ ...s, description: e.target.value }))}
          />
        </div>
      </Modal>

      <Drawer
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing?.name || 'Chi tiết Kho tri thức'}
        description={viewing?.code}
        footer={
          viewing && (
            <>
              <Button variant="outline" onClick={() => setViewing(null)}>
                Đóng
              </Button>
              <Button onClick={() => reindexMutation.mutate(viewing.id)}>
                Lập chỉ mục giả lập
              </Button>
            </>
          )
        }
      >
        {viewing && (
          <div className="space-y-4 text-sm">
            <p className="text-content-primary">{viewing.description}</p>
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-background/60 p-3.5 text-xs">
              <div>
                <div className="text-content-secondary">Số tài liệu</div>
                <div className="mt-0.5 text-base font-bold">{viewing.documentCount}</div>
              </div>
              <div>
                <div className="text-content-secondary">
                  {APP_CONFIG.useMockApi ? 'Tổng Chunks mô phỏng' : 'Tổng Chunks đã lập chỉ mục'}
                </div>
                <div className="mt-0.5 text-base font-bold">{formatNumber(viewing.chunkCount)}</div>
              </div>
              <div>
                <div className="text-content-secondary">Chủ sở hữu</div>
                <div className="mt-0.5 font-semibold">{viewing.owner}</div>
              </div>
              <div>
                <div className="text-content-secondary">Phạm vi</div>
                <div className="mt-0.5 font-semibold">{scopeLabels[viewing.accessScope]}</div>
              </div>
              {!APP_CONFIG.useMockApi && (
                <>
                  <div>
                    <div className="text-content-secondary">Phân loại dữ liệu</div>
                    <div className="mt-0.5 font-semibold">{viewing.dataClassification ?? 'INTERNAL'}</div>
                  </div>
                  <div>
                    <div className="text-content-secondary">Chính sách Cloud AI</div>
                    <div className="mt-0.5 font-semibold">
                      {viewing.cloudProcessingAllowed ? 'Đã phê duyệt Cloud' : 'Chưa cho phép Cloud'}
                    </div>
                  </div>
                </>
              )}
            </div>
            <p className="text-xs text-content-secondary">
              {APP_CONFIG.useMockApi
                ? 'Lưu ý: Giai đoạn Phase 01 mô phỏng quy trình quản lý tài liệu và trạng thái chỉ mục; việc băm văn bản (Chunking) & sinh Vector Embedding thật trên Qdrant sẽ được thực thi ở Backend.'
                : 'Kho tri thức chỉ tham gia tìm kiếm RAG và gửi tới OpenAI Embeddings sau khi được phê duyệt chính sách Cloud và tài liệu được lập chỉ mục hợp lệ.'}
            </p>
          </div>
        )}
      </Drawer>

      <Modal
        open={Boolean(cloudPolicyKb)}
        onClose={() => setCloudPolicyKb(null)}
        title={`Chính sách xử lý Cloud AI — ${cloudPolicyKb?.name ?? ''}`}
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setCloudPolicyKb(null)}>
              Hủy
            </Button>
            <Button
              isLoading={cloudPolicyMutation.isPending}
              disabled={
                cloudPolicyForm.dataClassification === 'RESTRICTED' &&
                cloudPolicyForm.cloudProcessingAllowed
              }
              onClick={() => cloudPolicyMutation.mutate()}
            >
              Lưu chính sách Cloud
            </Button>
          </>
        }
      >
        <div className="space-y-4 text-xs">
          <p className="text-content-secondary">
            Cấu hình phân loại dữ liệu và quyền gửi nội dung thuộc Kho tri thức này tới OpenAI Embeddings / RAG Chat.
          </p>
          <Select
            label="Phân loại dữ liệu (Data Classification)"
            value={cloudPolicyForm.dataClassification}
            onChange={(val) =>
              setCloudPolicyForm((prev) => ({
                dataClassification: val,
                cloudProcessingAllowed: val === 'RESTRICTED' ? false : prev.cloudProcessingAllowed,
              }))
            }
            options={[
              { value: 'PUBLIC', label: 'PUBLIC — Công khai' },
              { value: 'INTERNAL', label: 'INTERNAL — Nội bộ' },
              { value: 'CONFIDENTIAL', label: 'CONFIDENTIAL — Mật (cần duyệt riêng từng tài liệu)' },
              { value: 'RESTRICTED', label: 'RESTRICTED — Tuyệt mật (chặn cứng Cloud AI)' },
            ]}
          />
          <label className="flex items-start gap-2.5 rounded-lg border border-border bg-background/60 p-3">
            <input
              type="checkbox"
              className="mt-0.5"
              disabled={cloudPolicyForm.dataClassification === 'RESTRICTED'}
              checked={cloudPolicyForm.cloudProcessingAllowed}
              onChange={(e) =>
                setCloudPolicyForm((prev) => ({
                  ...prev,
                  cloudProcessingAllowed: e.target.checked,
                }))
              }
            />
            <span>
              <strong className="block text-content-primary">
                Cho phép xử lý Cloud AI (CloudProcessingAllowed)
              </strong>
              <span className="text-content-secondary">
                Khi bật, các tài liệu đã được phê duyệt riêng trong kho này sẽ được phép lập chỉ mục qua OpenAI Embeddings và truy xuất RAG.
              </span>
            </span>
          </label>
          {cloudPolicyForm.dataClassification === 'RESTRICTED' && (
            <div className="rounded-md border border-danger/40 bg-danger/10 p-2.5 text-danger">
              Kho tri thức phân loại RESTRICTED không bao giờ được phép bật xử lý Cloud AI.
            </div>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Xóa Kho tri thức"
        description={`Xác nhận xóa kho tri thức "${deleting?.name ?? ''}" và toàn bộ tài liệu bên trong?`}
        isLoading={deleteMutation.isPending}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
      />
    </div>
  );
};
