import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Plus, Shield, Trash2 } from 'lucide-react';
import { Badge, Button, Input, Modal, Select, Switch } from '@/components/ui';
import { dbIntelligenceService } from '@/services/dbIntelligenceService';
import { toast } from '@/stores/toastStore';

export const DataPoliciesTab: React.FC = () => {
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);

  // Default-Deny initial state: nothing selected, RowScope = None, IsEnabled = false
  const [datasetId, setDatasetId] = useState('');
  const [principalType, setPrincipalType] = useState('Role');
  const [principalId, setPrincipalId] = useState('');
  const [allowedMetricsCsv, setAllowedMetricsCsv] = useState('');
  const [allowedDimsCsv, setAllowedDimsCsv] = useState('');
  const [approvedColsCsv, setApprovedColsCsv] = useState('');
  const [deniedColsCsv, setDeniedColsCsv] = useState('');
  const [rowScopeMode, setRowScopeMode] = useState('None');
  const [cloudPolicy, setCloudPolicy] = useState('INTERNAL_ONLY');
  const [isEnabled, setIsEnabled] = useState(false);

  const { data: datasets = [] } = useQuery({
    queryKey: ['db-semantic-datasets-all'],
    queryFn: () => dbIntelligenceService.getDatasets(),
  });

  const { data: policies = [], isLoading } = useQuery({
    queryKey: ['db-access-policies'],
    queryFn: () => dbIntelligenceService.getAccessPolicies(),
  });

  const { data: agentMappings = [] } = useQuery({
    queryKey: ['db-agent-mappings'],
    queryFn: () => dbIntelligenceService.getAgentMappings(),
  });

  const createPolicyMutation = useMutation({
    mutationFn: () =>
      dbIntelligenceService.createAccessPolicy({
        datasetId,
        principalType,
        principalId: principalId.trim(),
        allowedMetrics: allowedMetricsCsv.split(',').map((s) => s.trim()).filter(Boolean),
        allowedDimensions: allowedDimsCsv.split(',').map((s) => s.trim()).filter(Boolean),
        approvedColumns: approvedColsCsv.split(',').map((s) => s.trim()).filter(Boolean),
        deniedColumns: deniedColsCsv.split(',').map((s) => s.trim()).filter(Boolean),
        rowScopeMode,
        cloudPolicy,
        allowCloudSynthesis: false,
        isEnabled,
      }),
    onSuccess: () => {
      toast.success('Đã tạo Data Access Policy (Default-Deny).');
      setModalOpen(false);
      qc.invalidateQueries({ queryKey: ['db-access-policies'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deletePolicyMutation = useMutation({
    mutationFn: (id: string) => dbIntelligenceService.deleteAccessPolicy(id),
    onSuccess: () => {
      toast.success('Đã xóa chính sách phân quyền dữ liệu.');
      qc.invalidateQueries({ queryKey: ['db-access-policies'] });
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3 text-xs">
        <div className="flex items-center gap-2 text-content-secondary">
          <Shield className="h-4 w-4 text-primary" />
          <span>
            <strong>Nguyên tắc Default-Deny:</strong> Mọi chính sách mới mặc định không cấp Metric/Column nào, <code>RowScope = None</code>, cấm wildcard <code>["*"]</code> và <code>Deny Overrides Allow</code>.
          </span>
        </div>
        <Button size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setModalOpen(true)}>
          Thêm Data Access Policy
        </Button>
      </div>

      {/* Access Policies Table */}
      <div className="overflow-x-auto rounded-xl border border-border bg-surface">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-surface-muted/60 text-content-secondary">
            <tr>
              <th className="px-4 py-3 font-semibold">Dataset</th>
              <th className="px-4 py-3 font-semibold">Đối tượng (Role / User / Dept)</th>
              <th className="px-4 py-3 font-semibold">Metrics / Dims / Columns</th>
              <th className="px-4 py-3 font-semibold">Row Scope & Cloud</th>
              <th className="px-4 py-3 font-semibold">Trạng thái / Cảnh báo</th>
              <th className="px-4 py-3 text-right font-semibold">Xóa</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading ? (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-content-secondary">Đang tải chính sách phân quyền...</td></tr>
            ) : policies.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-content-secondary">Chưa có Data Access Policy nào (mặc định từ chối toàn bộ truy cập dữ liệu).</td></tr>
            ) : (
              policies.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-mono font-semibold text-primary">{p.datasetCode}</td>
                  <td className="px-4 py-3">
                    <Badge variant="outline">{p.principalType}</Badge> <span className="font-semibold">{p.principalId}</span>
                  </td>
                  <td className="px-4 py-3">
                    <div>Metrics: {p.allowedMetrics.length} • Dims: {p.allowedDimensions.length} • Cols: {p.approvedColumns.length}</div>
                    {p.deniedColumns.length > 0 && (
                      <div className="text-[11px] text-danger">Cấm tuyệt đối: {p.deniedColumns.join(', ')}</div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={p.rowScopeMode === 'None' ? 'danger' : 'success'}>{p.rowScopeMode}</Badge>
                    <div className="mt-0.5 font-mono text-[10px] text-content-secondary">{p.cloudPolicy} • {p.permissionVersion}</div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={p.isEnabled ? 'success' : 'outline'}>{p.status}</Badge>
                    {p.policyWarnings.map((w, i) => (
                      <div key={i} className="mt-1 flex items-center gap-1 text-[11px] text-amber-600">
                        <AlertTriangle className="h-3 w-3 shrink-0" /> {w}
                      </div>
                    ))}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button size="sm" variant="outline" onClick={() => deletePolicyMutation.mutate(p.id)}>
                      <Trash2 className="h-3.5 w-3.5 text-danger" />
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Agent Dataset Mappings */}
      <div className="rounded-xl border border-border bg-surface p-4 text-xs">
        <div className="mb-2 font-semibold text-content-primary">Ánh xạ AI Agent ↔ Semantic Dataset ({agentMappings.length})</div>
        <p className="mb-3 text-content-secondary">
          Agent Mapping không thay thế quyền người dùng; quyền hiệu lực luôn là giao giữa User Policy, Agent Mapping và RowScope.
        </p>
        {agentMappings.length === 0 ? (
          <div className="text-content-secondary">Chưa có Agent nào được gán Dataset.</div>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {agentMappings.map((m) => (
              <div key={m.id} className="flex items-center justify-between rounded-lg border border-border p-2.5">
                <div>
                  <span className="font-semibold">{m.agentName}</span> ({m.agentCode}) → <span className="font-mono text-primary">{m.datasetCode}</span>
                </div>
                <Badge variant={m.isEnabled ? 'success' : 'outline'}>{m.isEnabled ? 'Đang bật' : 'Tắt'}</Badge>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Policy Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Thêm Data Access Policy (Default-Deny)">
        <div className="space-y-3 text-xs">
          <Select
            label="Semantic Dataset"
            value={datasetId}
            onChange={setDatasetId}
            options={datasets.map((d) => ({ value: d.id, label: `${d.datasetCode} — ${d.datasetName}` }))}
          />
          <div className="grid grid-cols-2 gap-2">
            <Select
              label="Loại đối tượng"
              value={principalType}
              onChange={setPrincipalType}
              options={['Role', 'User', 'Department'].map((x) => ({ value: x, label: x }))}
            />
            <Input label="Mã đối tượng (PrincipalId)" value={principalId} onChange={(e) => setPrincipalId(e.target.value)} placeholder="VD: DEPARTMENT_MANAGER" />
          </div>
          <Input label="Allowed Metrics (phân tách dấu phẩy, cấm *)" value={allowedMetricsCsv} onChange={(e) => setAllowedMetricsCsv(e.target.value)} placeholder="NetSoldQuantity, NetRevenue" />
          <Input label="Allowed Dimensions (phân tách dấu phẩy, cấm *)" value={allowedDimsCsv} onChange={(e) => setAllowedDimsCsv(e.target.value)} placeholder="ProductCode, Year, Month" />
          <Input label="Approved Columns (phân tách dấu phẩy, cấm *)" value={approvedColsCsv} onChange={(e) => setApprovedColsCsv(e.target.value)} placeholder="ProductCode, Quantity, InvoiceDate" />
          <Input label="Denied Columns (Deny Overrides Allow)" value={deniedColsCsv} onChange={(e) => setDeniedColsCsv(e.target.value)} placeholder="CostPrice, Margin" />
          <div className="grid grid-cols-2 gap-2">
            <Select
              label="RowScope (Mặc định None = Từ chối)"
              value={rowScopeMode}
              onChange={setRowScopeMode}
              options={['None', 'Company', 'Branch', 'Department', 'Warehouse', 'AssignedCustomer', 'Self', 'ExplicitEntitySet'].map((x) => ({ value: x, label: x }))}
            />
            <Select
              label="Cloud Policy"
              value={cloudPolicy}
              onChange={setCloudPolicy}
              options={['INTERNAL_ONLY', 'AGGREGATE_ONLY', 'CLOUD_APPROVED', 'RESTRICTED'].map((x) => ({ value: x, label: x }))}
            />
          </div>
          <div className="flex items-center justify-between pt-1">
            <span>Kích hoạt ngay (chỉ cho phép khi RowScope ≠ None)</span>
            <Switch checked={isEnabled} onCheckedChange={setIsEnabled} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>Hủy</Button>
            <Button onClick={() => createPolicyMutation.mutate()} disabled={!datasetId || !principalId}>
              Lưu Chính sách
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
