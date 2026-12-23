import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Save, ShieldCheck, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Checkbox,
  Input,
  Modal,
  MultiSelect,
  Switch,
  Tabs,
} from '@/components/ui';
import {
  ConfirmDialog,
  ErrorState,
  PageHeader,
} from '@/components/common';
import { governanceService } from '@/services/governanceService';
import { aiManagementService } from '@/services/aiManagementService';
import { knowledgeService } from '@/services/knowledgeService';
import { toast } from '@/stores/toastStore';
import { cn } from '@/utils/cn';
import type { PermissionCode, RoleItem } from '@/types';

export const AdminRolesPage: React.FC = () => {
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<'matrix' | 'catalog'>('matrix');
  const [selectedRoleId, setSelectedRoleId] = useState<string>('role-sys-admin');

  const [draftPermissions, setDraftPermissions] = useState<PermissionCode[]>([]);
  const [draftAgents, setDraftAgents] = useState<string[]>([]);
  const [draftKbs, setDraftKbs] = useState<string[]>([]);
  const [draftAdminAccess, setDraftAdminAccess] = useState(false);

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleCode, setNewRoleCode] = useState('');
  const [newRoleDesc, setNewRoleDesc] = useState('');
  const [deletingRole, setDeletingRole] = useState<RoleItem | null>(null);

  const {
    data: roles = [],
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-roles'],
    queryFn: () => governanceService.getRoles(),
  });

  const { data: permissionsCatalog = [] } = useQuery({
    queryKey: ['permissions-catalog'],
    queryFn: () => governanceService.getPermissionsCatalog(),
  });

  const { data: agentsData } = useQuery({
    queryKey: ['agents-for-roles'],
    queryFn: () => aiManagementService.getAgents({ pageSize: 20 }),
  });

  const { data: kbData } = useQuery({
    queryKey: ['kbs-for-roles'],
    queryFn: () => knowledgeService.getKnowledgeBases({ pageSize: 20 }),
  });

  const activeRole = roles.find((r) => r.id === selectedRoleId) || roles[0];

  useEffect(() => {
    if (activeRole) {
      setDraftPermissions(activeRole.permissions);
      setDraftAgents(activeRole.allowedAgentIds);
      setDraftKbs(activeRole.allowedKnowledgeBaseIds);
      setDraftAdminAccess(activeRole.canAccessAdminPortal);
    }
  }, [activeRole]);

  const updateRoleMutation = useMutation({
    mutationFn: () =>
      governanceService.saveRole({
        id: activeRole.id,
        permissions: draftPermissions,
        allowedAgentIds: draftAgents,
        allowedKnowledgeBaseIds: draftKbs,
        canAccessAdminPortal: draftAdminAccess,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-roles'] });
      toast.success(`Đã lưu phân quyền cho vai trò "${activeRole.name}"`);
    },
  });

  const createRoleMutation = useMutation({
    mutationFn: () =>
      governanceService.saveRole({
        name: newRoleName,
        code: newRoleCode.toUpperCase().replace(/\s+/g, '_'),
        description: newRoleDesc,
        permissions: ['CHAT:USE', 'AGENT:VIEW', 'KNOWLEDGE:VIEW'],
      }),
    onSuccess: (created) => {
      qc.invalidateQueries({ queryKey: ['admin-roles'] });
      setSelectedRoleId(created.id);
      setCreateModalOpen(false);
      setNewRoleName('');
      setNewRoleCode('');
      setNewRoleDesc('');
      toast.success('Đã thêm vai trò mới');
    },
  });

  const deleteRoleMutation = useMutation({
    mutationFn: (id: string) => governanceService.deleteRole(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-roles'] });
      setSelectedRoleId('role-sys-admin');
      setDeletingRole(null);
      toast.success('Đã xóa vai trò');
    },
    onError: (err) => {
      toast.error('Không thể xóa vai trò', err instanceof Error ? err.message : undefined);
      setDeletingRole(null);
    },
  });

  const togglePermission = (code: PermissionCode) => {
    setDraftPermissions((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code],
    );
  };

  if (isError) {
    return (
      <ErrorState
        message={error instanceof Error ? error.message : undefined}
        onRetry={() => refetch()}
      />
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Vai trò & Phân quyền (RBAC)"
        subtitle="Quản lý danh mục quyền chuẩn MODULE:ACTION, quyền sử dụng AI Agent, Kho tri thức và quyền vào Admin Portal."
        actions={
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreateModalOpen(true)}>
            Thêm vai trò mới
          </Button>
        }
      />

      <Tabs
        activeKey={activeTab}
        onChange={(k) => setActiveTab(k as 'matrix' | 'catalog')}
        items={[
          { key: 'matrix', label: 'Quyền theo vai trò', badge: roles.length },
          {
            key: 'catalog',
            label: 'Danh mục quyền (MODULE:ACTION)',
            badge: permissionsCatalog.length,
          },
        ]}
      />

      {activeTab === 'matrix' ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Roles List */}
          <div className="space-y-2 lg:col-span-4">
            {roles.map((role) => {
              const isSelected = activeRole?.id === role.id;
              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => setSelectedRoleId(role.id)}
                  className={cn(
                    'w-full rounded-lg border p-3.5 text-left transition-all',
                    isSelected
                      ? 'border-primary bg-primary-light/50 shadow-sm'
                      : 'border-border bg-surface hover:bg-background',
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-content-primary">{role.name}</span>
                    <Badge variant={role.canAccessAdminPortal ? 'primary' : 'default'}>
                      {role.userCount} nhân sự
                    </Badge>
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-content-secondary">
                    {role.code}
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-xs text-content-secondary">
                    {role.description}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Role Detail & Permissions Editor */}
          <div className="lg:col-span-8">
            {activeRole && (
              <Card className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-5 w-5 text-primary" />
                      <h2 className="text-base font-bold text-content-primary">
                        {activeRole.name}
                      </h2>
                      {activeRole.isSystem && <Badge variant="outline">System Role</Badge>}
                    </div>
                    <p className="mt-1 text-xs text-content-secondary">{activeRole.description}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    {!activeRole.isSystem && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setDeletingRole(activeRole)}
                        leftIcon={<Trash2 className="h-3.5 w-3.5 text-danger" />}
                      >
                        Xóa
                      </Button>
                    )}
                    <Button
                      size="sm"
                      leftIcon={<Save className="h-3.5 w-3.5" />}
                      onClick={() => updateRoleMutation.mutate()}
                      isLoading={updateRoleMutation.isPending}
                    >
                      Lưu phân quyền
                    </Button>
                  </div>
                </div>

                <Switch
                  checked={draftAdminAccess}
                  onCheckedChange={setDraftAdminAccess}
                  label="Quyền truy cập cổng Quản trị (Admin Portal)"
                  description="Cho phép thành viên thuộc vai trò này chuyển sang giao diện quản trị V-AI."
                />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <MultiSelect
                    label="AI Agents mặc định cho vai trò"
                    options={(agentsData?.items ?? []).map((a) => ({
                      value: a.id,
                      label: a.name,
                    }))}
                    value={draftAgents}
                    onChange={setDraftAgents}
                  />
                  <MultiSelect
                    label="Kho tri thức được phép tra cứu"
                    options={(kbData?.items ?? []).map((k) => ({ value: k.id, label: k.name }))}
                    value={draftKbs}
                    onChange={setDraftKbs}
                  />
                </div>

                <div>
                  <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-content-secondary">
                    Ma trận quyền chức năng ({draftPermissions.length} / {permissionsCatalog.length})
                  </h3>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {permissionsCatalog.map((perm) => (
                      <div
                        key={perm.code}
                        className="rounded-md border border-border bg-background/40 p-2.5"
                      >
                        <Checkbox
                          checked={draftPermissions.includes(perm.code)}
                          onChange={() => togglePermission(perm.code)}
                          label={`${perm.code} — ${perm.name}`}
                          description={perm.description}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </Card>
            )}
          </div>
        </div>
      ) : (
        <Card padding="none">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-background/80 text-xs uppercase text-content-secondary">
                <tr>
                  <th className="px-4 py-3">Permission Code</th>
                  <th className="px-4 py-3">Phân hệ</th>
                  <th className="px-4 py-3">Tên quyền</th>
                  <th className="px-4 py-3">Mô tả chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-xs">
                {permissionsCatalog.map((perm) => (
                  <tr key={perm.code}>
                    <td className="px-4 py-3 font-mono font-bold text-primary">{perm.code}</td>
                    <td className="px-4 py-3">
                      <Badge variant="outline">{perm.module}</Badge>
                    </td>
                    <td className="px-4 py-3 font-medium text-content-primary">{perm.name}</td>
                    <td className="px-4 py-3 text-content-secondary">{perm.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Thêm mới Vai trò (Custom Role)"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateModalOpen(false)}>
              Hủy
            </Button>
            <Button
              onClick={() => createRoleMutation.mutate()}
              disabled={!newRoleName.trim() || !newRoleCode.trim()}
              isLoading={createRoleMutation.isPending}
            >
              Tạo vai trò
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="Tên vai trò"
            required
            value={newRoleName}
            onChange={(e) => setNewRoleName(e.target.value)}
            placeholder="vd: Chuyên viên Kiểm soát Nội bộ"
          />
          <Input
            label="Mã vai trò"
            required
            value={newRoleCode}
            onChange={(e) => setNewRoleCode(e.target.value)}
            placeholder="vd: INTERNAL_AUDITOR"
          />
          <Input
            label="Mô tả"
            value={newRoleDesc}
            onChange={(e) => setNewRoleDesc(e.target.value)}
          />
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingRole)}
        onClose={() => setDeletingRole(null)}
        title="Xóa vai trò tùy chỉnh"
        description={`Xác nhận xóa vai trò "${deletingRole?.name ?? ''}"?`}
        isLoading={deleteRoleMutation.isPending}
        onConfirm={() => deletingRole && deleteRoleMutation.mutate(deletingRole.id)}
      />
    </div>
  );
};
