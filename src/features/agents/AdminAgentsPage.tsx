import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CopyPlus,
  Eye,
  MessageSquarePlus,
  MoreHorizontal,
  Pencil,
  Plus,
  Power,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  DropdownMenu,
  Select,
} from '@/components/ui';
import {
  ConfirmDialog,
  DataTable,
  DynamicIcon,
  ErrorState,
  FilterBar,
  PageHeader,
  SearchInput,
  StatusBadge,
  type DataTableColumn,
} from '@/components/common';
import {
  AgentFormModal,
  type AgentFormValues,
} from './components/AgentFormModal';
import { AgentDetailEnterpriseDrawer } from './components/AgentDetailEnterpriseDrawer';
import { useConversationActions } from '@/features/chat/useConversationActions';
import { aiManagementService } from '@/services/aiManagementService';
import { knowledgeService } from '@/services/knowledgeService';
import { integrationService } from '@/services/integrationService';
import { governanceService } from '@/services/governanceService';
import { toast } from '@/stores/toastStore';
import { formatDateTime } from '@/utils/format';
import type { AIAgent } from '@/types';

export const AdminAgentsPage: React.FC = () => {
  const qc = useQueryClient();
  const { openAgentWorkspace } = useConversationActions();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingAgent, setEditingAgent] = useState<AIAgent | null>(null);
  const [viewingAgent, setViewingAgent] = useState<AIAgent | null>(null);
  const [deletingAgent, setDeletingAgent] = useState<AIAgent | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-agents', search, statusFilter, page],
    queryFn: () =>
      aiManagementService.getAgents({
        search,
        status: statusFilter,
        page,
        pageSize: 8,
      }),
  });

  const { data: modelOptions = [] } = useQuery({
    queryKey: ['model-selector-options'],
    queryFn: () => aiManagementService.getModelSelectorOptions(),
  });

  const { data: kbsData } = useQuery({
    queryKey: ['kbs-select'],
    queryFn: () => knowledgeService.getKnowledgeBases({ pageSize: 20 }),
  });

  const { data: toolsData } = useQuery({
    queryKey: ['tools-select'],
    queryFn: () => integrationService.getTools({ pageSize: 30 }),
  });

  const { data: rolesData = [] } = useQuery({
    queryKey: ['roles-select'],
    queryFn: () => governanceService.getRoles(),
  });

  const saveMutation = useMutation({
    mutationFn: async (values: AgentFormValues) => {
      if (editingAgent) {
        return aiManagementService.updateAgent(editingAgent.id, values);
      }
      return aiManagementService.createAgent({
        ...values,
        avatar: '',
        suggestedPrompts: [],
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-agents'] });
      qc.invalidateQueries({ queryKey: ['workspace-agents'] });
      toast.success(
        editingAgent ? 'Đã cập nhật AI Agent' : 'Đã khởi tạo AI Agent mới',
      );
      setModalOpen(false);
      setEditingAgent(null);
    },
    onError: (err) => {
      toast.error('Không thể lưu Agent', err instanceof Error ? err.message : undefined);
    },
  });

  const cloneMutation = useMutation({
    mutationFn: (id: string) => aiManagementService.cloneAgent(id),
    onSuccess: (cloned) => {
      qc.invalidateQueries({ queryKey: ['admin-agents'] });
      toast.success('Đã nhân bản AI Agent', `Đã tạo bản nháp "${cloned.name}".`);
    },
  });

  const toggleStatusMutation = useMutation({
    mutationFn: (agent: AIAgent) =>
      aiManagementService.updateAgent(agent.id, {
        status: agent.status === 'active' ? 'inactive' : 'active',
      }),
    onSuccess: (updated) => {
      qc.invalidateQueries({ queryKey: ['admin-agents'] });
      qc.invalidateQueries({ queryKey: ['workspace-agents'] });
      toast.success(
        updated.status === 'active' ? 'Đã bật trợ lý AI' : 'Đã tạm ngưng trợ lý AI',
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => aiManagementService.deleteAgent(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-agents'] });
      qc.invalidateQueries({ queryKey: ['workspace-agents'] });
      toast.success('Đã xóa trợ lý AI');
      setDeletingAgent(null);
    },
  });

  const columns: DataTableColumn<AIAgent>[] = [
    {
      key: 'agent',
      header: 'Trợ lý AI',
      render: (row) => (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary">
            <DynamicIcon name={row.icon} className="h-4 w-4" />
          </div>
          <div>
            <div className="font-semibold text-content-primary">{row.name}</div>
            <div className="font-mono text-xs text-content-secondary">{row.code}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'department',
      header: 'Phòng ban',
      render: (row) => <span className="text-xs">{row.department}</span>,
    },
    {
      key: 'model',
      header: 'Model mặc định',
      render: (row) => <Badge variant="outline">{row.defaultModel}</Badge>,
    },
    {
      key: 'resources',
      header: 'Tri thức & Tools',
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <Badge variant="primary">{row.knowledgeBases.length} KB</Badge>
          <Badge variant="default">{row.allowedTools.length} Tools</Badge>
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
                key: 'chat',
                label: 'Mở cuộc trò chuyện',
                icon: <MessageSquarePlus className="h-4 w-4 text-primary" />,
                onClick: () => openAgentWorkspace(row),
              },
              {
                key: 'detail',
                label: 'Xem chi tiết',
                icon: <Eye className="h-4 w-4" />,
                onClick: () => setViewingAgent(row),
              },
              {
                key: 'edit',
                label: 'Chỉnh sửa cấu hình',
                icon: <Pencil className="h-4 w-4" />,
                onClick: () => {
                  setEditingAgent(row);
                  setModalOpen(true);
                },
              },
              {
                key: 'clone',
                label: 'Nhân bản Agent',
                icon: <CopyPlus className="h-4 w-4" />,
                onClick: () => cloneMutation.mutate(row.id),
              },
              {
                key: 'toggle',
                label: row.status === 'active' ? 'Tạm ngưng Agent' : 'Kích hoạt Agent',
                icon: <Power className="h-4 w-4" />,
                onClick: () => toggleStatusMutation.mutate(row),
              },
              {
                key: 'delete',
                label: 'Xóa Agent',
                icon: <Trash2 className="h-4 w-4" />,
                danger: true,
                onClick: () => setDeletingAgent(row),
              },
            ]}
            trigger={
              <Button variant="ghost" size="icon" aria-label="Tùy chọn Agent">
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
        title="Quản lý AI Agents"
        subtitle="Thiết lập trợ lý AI chuyên biệt, System Prompt, phạm vi Kho tri thức và quyền gọi công cụ nghiệp vụ."
        actions={
          <Button
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => {
              setEditingAgent(null);
              setModalOpen(true);
            }}
          >
            Thêm mới Agent
          </Button>
        }
      />

      <FilterBar
        onReset={() => {
          setSearch('');
          setStatusFilter('all');
          setPage(1);
        }}
      >
        <SearchInput
          value={search}
          onChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          placeholder="Tìm theo tên, mã Agent hoặc phòng ban..."
          className="w-full sm:w-80"
        />
        <div className="w-full sm:w-48">
          <Select
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'Tất cả trạng thái' },
              { value: 'active', label: 'Đang hoạt động' },
              { value: 'inactive', label: 'Tạm ngưng' },
              { value: 'draft', label: 'Bản nháp' },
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
          page={data?.page}
          pageSize={data?.pageSize}
          total={data?.total}
          onPageChange={setPage}
        />
      )}

      <AgentFormModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingAgent(null);
        }}
        editingAgent={editingAgent}
        modelOptions={modelOptions}
        knowledgeBases={kbsData?.items ?? []}
        tools={toolsData?.items ?? []}
        roles={rolesData}
        isSubmitting={saveMutation.isPending}
        onSave={(values) => saveMutation.mutate(values)}
      />

      {/* Phase 07 Enterprise 11-Tab Agent Detail, Prompt Versioning & Playground Drawer */}
      <AgentDetailEnterpriseDrawer
        agent={viewingAgent}
        onClose={() => setViewingAgent(null)}
      />

      <ConfirmDialog
        open={Boolean(deletingAgent)}
        onClose={() => setDeletingAgent(null)}
        title="Xóa AI Agent"
        description={`Bạn có chắc chắn muốn xóa trợ lý "${deletingAgent?.name ?? ''}"?`}
        isLoading={deleteMutation.isPending}
        onConfirm={() => deletingAgent && deleteMutation.mutate(deletingAgent.id)}
      />
    </div>
  );
};
