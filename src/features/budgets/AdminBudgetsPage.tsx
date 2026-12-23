import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Info, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  Input,
  Modal,
  RadioGroup,
  Select,
  Switch,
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
import { governanceService } from '@/services/governanceService';
import { FinOpsControlCenterPanel } from './components/FinOpsControlCenterPanel';
import { APP_CONFIG } from '@/lib/config';
import { toast } from '@/stores/toastStore';
import { formatCurrencyVnd } from '@/utils/format';
import { cn } from '@/utils/cn';
import type { BudgetOverrunAction, BudgetPeriodType, BudgetPolicy, BudgetPolicyMode, BudgetScope } from '@/types';

const SCOPE_LABELS: Record<BudgetScope, string> = {
  system: 'Toàn hệ thống',
  department: 'Theo phòng ban',
  role: 'Theo vai trò',
  user: 'Theo người dùng',
  agent: 'Theo trợ lý AI',
  application: 'Theo ứng dụng',
};

const ACTION_LABELS: Record<BudgetOverrunAction, string> = {
  notify_only: 'Chỉ gửi cảnh báo quản trị',
  fallback_lite_model: 'Tự động hạ cấp sang mô hình tiết kiệm',
  require_approval: 'Yêu cầu phê duyệt bổ sung',
  block_requests: 'Chặn yêu cầu mới (Hard Block)',
};

const toDateInput = (iso?: string | null): string =>
  iso ? iso.slice(0, 10) : '';

const parseOptionalPositiveNumber = (raw: string): number | null => {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) && num > 0 ? num : null;
};

export const AdminBudgetsPage: React.FC = () => {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [scopeFilter, setScopeFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BudgetPolicy | null>(null);
  const [deleting, setDeleting] = useState<BudgetPolicy | null>(null);

  const [form, setForm] = useState<{
    name: string;
    scope: BudgetScope;
    targetIdentifier: string;
    targetName: string;
    periodType: BudgetPeriodType;
    policyMode: BudgetPolicyMode;
    monthlyLimitVnd: number;
    softLimitVnd: string;
    dailyRequestQuota: string;
    dailyTokenQuota: string;
    maxCostPerTurnVnd: string;
    warningThresholdPercent: number;
    hardLimitPercent: number;
    effectiveFrom: string;
    effectiveTo: string;
    overrunAction: BudgetOverrunAction;
    allowUserCostVisibility: boolean;
    enabled: boolean;
  }>({
    name: '',
    scope: 'department',
    targetIdentifier: '',
    targetName: '',
    periodType: 'Monthly',
    policyMode: 'FixedBudget',
    monthlyLimitVnd: APP_CONFIG.defaultMonthlyBudgetVnd,
    softLimitVnd: '',
    dailyRequestQuota: '',
    dailyTokenQuota: '',
    maxCostPerTurnVnd: '',
    warningThresholdPercent: 80,
    hardLimitPercent: 100,
    effectiveFrom: '',
    effectiveTo: '',
    overrunAction: 'block_requests',
    allowUserCostVisibility: false,
    enabled: true,
  });

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-budgets', search, scopeFilter],
    queryFn: () =>
      governanceService.getBudgets({ search, category: scopeFilter }),
  });

  const openModal = (item: BudgetPolicy | null) => {
    setEditing(item);
    if (item) {
      setForm({
        name: item.name,
        scope: item.scope,
        targetIdentifier: item.targetIdentifier ?? '',
        targetName: item.targetName,
        periodType: item.periodType ?? 'Monthly',
        policyMode: item.policyMode ?? 'FixedBudget',
        monthlyLimitVnd: item.monthlyLimitVnd,
        softLimitVnd: item.softLimitVnd != null ? String(item.softLimitVnd) : '',
        dailyRequestQuota: item.dailyRequestQuota != null ? String(item.dailyRequestQuota) : '',
        dailyTokenQuota: item.dailyTokenQuota != null ? String(item.dailyTokenQuota) : '',
        maxCostPerTurnVnd: item.maxCostPerTurnVnd != null ? String(item.maxCostPerTurnVnd) : '',
        warningThresholdPercent: item.warningThresholdPercent,
        hardLimitPercent: item.hardLimitPercent,
        effectiveFrom: toDateInput(item.effectiveFrom),
        effectiveTo: toDateInput(item.effectiveTo),
        overrunAction: item.overrunAction,
        allowUserCostVisibility: Boolean(item.allowUserCostVisibility),
        enabled: item.enabled,
      });
    } else {
      setForm({
        name: '',
        scope: 'department',
        targetIdentifier: '',
        targetName: '',
        periodType: 'Monthly',
        policyMode: 'FixedBudget',
        monthlyLimitVnd: APP_CONFIG.defaultMonthlyBudgetVnd,
        softLimitVnd: '',
        dailyRequestQuota: '',
        dailyTokenQuota: '',
        maxCostPerTurnVnd: '',
        warningThresholdPercent: 80,
        hardLimitPercent: 100,
        effectiveFrom: '',
        effectiveTo: '',
        overrunAction: 'block_requests',
        allowUserCostVisibility: false,
        enabled: true,
      });
    }
    setModalOpen(true);
  };

  const validationError =
    form.warningThresholdPercent > form.hardLimitPercent
      ? 'Ngưỡng cảnh báo (%) không được lớn hơn ngưỡng chặn (%).'
      : form.effectiveFrom && form.effectiveTo && form.effectiveFrom > form.effectiveTo
        ? 'Ngày bắt đầu hiệu lực không được sau ngày kết thúc.'
        : null;

  const saveMutation = useMutation({
    mutationFn: () =>
      governanceService.saveBudget({
        id: editing?.id,
        name: form.name.trim(),
        scope: form.scope,
        targetIdentifier: form.targetIdentifier.trim() || form.targetName.trim(),
        targetName: form.targetName.trim(),
        periodType: form.periodType,
        policyMode: form.policyMode,
        monthlyLimitVnd: Math.max(1, form.monthlyLimitVnd),
        softLimitVnd: parseOptionalPositiveNumber(form.softLimitVnd),
        dailyRequestQuota: parseOptionalPositiveNumber(form.dailyRequestQuota),
        dailyTokenQuota: parseOptionalPositiveNumber(form.dailyTokenQuota),
        maxCostPerTurnVnd: parseOptionalPositiveNumber(form.maxCostPerTurnVnd),
        warningThresholdPercent: form.warningThresholdPercent,
        hardLimitPercent: form.hardLimitPercent,
        effectiveFrom: form.effectiveFrom ? `${form.effectiveFrom}T00:00:00+07:00` : null,
        effectiveTo: form.effectiveTo ? `${form.effectiveTo}T23:59:59+07:00` : null,
        overrunAction: form.overrunAction,
        allowUserCostVisibility: form.scope === 'user' ? form.allowUserCostVisibility : false,
        enabled: form.enabled,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-budgets'] });
      qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
      qc.invalidateQueries({ queryKey: ['finops-hierarchy'] });
      qc.invalidateQueries({ queryKey: ['finops-dashboard'] });
      toast.success(
        editing ? 'Đã cập nhật chính sách ngân sách' : 'Đã tạo chính sách ngân sách mới',
      );
      setModalOpen(false);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => governanceService.deleteBudget(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-budgets'] });
      qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
      qc.invalidateQueries({ queryKey: ['finops-hierarchy'] });
      qc.invalidateQueries({ queryKey: ['finops-dashboard'] });
      toast.success('Đã xóa chính sách ngân sách');
      setDeleting(null);
    },
    onError: (err) => {
      toast.error(
        'Không thể xóa chính sách ngân sách',
        err instanceof Error ? err.message : 'Vui lòng thử lại sau.',
      );
    },
  });

  const columns: DataTableColumn<BudgetPolicy>[] = [
    {
      key: 'name',
      header: 'Chính sách ngân sách',
      render: (row) => (
        <div>
          <div className="font-semibold text-content-primary">{row.name}</div>
          <div className="text-xs text-content-secondary">
            {SCOPE_LABELS[row.scope]} • {row.targetName}
          </div>
        </div>
      ),
    },
    {
      key: 'usage',
      header: 'Tiến độ sử dụng tháng',
      render: (row) => {
        const pct = Math.min(
          100,
          Math.round((row.usedAmountVnd / Math.max(1, row.monthlyLimitVnd)) * 100),
        );
        return (
          <div className="w-56 space-y-1">
            <div className="flex justify-between text-xs">
              <span className="font-semibold">{formatCurrencyVnd(row.usedAmountVnd)}</span>
              <span className="text-content-secondary">
                / {formatCurrencyVnd(row.monthlyLimitVnd)}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className={cn(
                  'h-full rounded-full transition-all',
                  row.status === 'exceeded'
                    ? 'bg-danger'
                    : row.status === 'warning'
                      ? 'bg-warning'
                      : 'bg-primary',
                )}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: 'threshold',
      header: 'Ngưỡng cảnh báo',
      render: (row) => <Badge variant="outline">{row.warningThresholdPercent}%</Badge>,
    },
    {
      key: 'action',
      header: 'Hành động vượt hạn mức',
      render: (row) => (
        <span className="text-xs text-content-secondary">
          {ACTION_LABELS[row.overrunAction]}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      header: 'Thao tác',
      className: 'text-right',
      render: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<Pencil className="h-3.5 w-3.5" />}
            onClick={() => openModal(row)}
            title="Chỉnh sửa hạn mức"
          >
            Sửa
          </Button>
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<Trash2 className="h-3.5 w-3.5" />}
            onClick={() => setDeleting(row)}
            className="text-danger hover:bg-danger/10 hover:text-danger"
            title="Xóa chính sách ngân sách này"
          >
            Xóa
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Quản lý Ngân sách AI"
        subtitle="Thiết lập hạn mức sử dụng, ngưỡng cảnh báo và hành động tự động khi vượt ngân sách."
        badgeText={`Mặc định: ${formatCurrencyVnd(APP_CONFIG.defaultMonthlyBudgetVnd)}/tháng`}
        actions={
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => openModal(null)}>
            Tạo chính sách ngân sách
          </Button>
        }
      />

      <div className="flex items-center gap-2 rounded-md border border-border bg-surface px-3.5 py-2.5 text-xs text-content-secondary">
        <Info className="h-4 w-4 shrink-0 text-primary" />
        <span>
          {APP_CONFIG.useMockApi
            ? 'Giao diện chỉ mô phỏng cấu hình kiểm soát ngân sách ở Frontend. Việc chặn hạn mức hoặc hạ cấp model theo thời gian thực sẽ do tầng Backend Gateway đảm nhiệm.'
            : 'Chính sách ngân sách được thực thi thời gian thực tại Backend thông qua cơ chế đặt chỗ nguyên tử (Atomic Budget Reservation) cho cả Chat và Embedding.'}
        </span>
      </div>

      <FinOpsControlCenterPanel />

      <FilterBar
        onReset={() => {
          setSearch('');
          setScopeFilter('all');
        }}
      >
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Tìm theo tên chính sách hoặc phòng ban/ứng dụng..."
          className="w-full sm:w-80"
        />
        <div className="w-full sm:w-52">
          <Select
            value={scopeFilter}
            onChange={setScopeFilter}
            options={[
              { value: 'all', label: 'Tất cả phạm vi' },
              { value: 'system', label: 'Toàn hệ thống' },
              { value: 'department', label: 'Theo phòng ban' },
              { value: 'application', label: 'Theo ứng dụng' },
              { value: 'user', label: 'Theo người dùng' },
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
        title={editing ? `Cập nhật: ${editing.name}` : 'Thiết lập Chính sách Ngân sách'}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Hủy
            </Button>
            <Button
              onClick={() => saveMutation.mutate()}
              disabled={!form.name.trim() || !form.targetName.trim() || Boolean(validationError)}
              isLoading={saveMutation.isPending}
            >
              Lưu ngân sách
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {validationError && (
            <div className="rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger">
              {validationError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Tên chính sách"
              required
              value={form.name}
              onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))}
              placeholder="vd: Hạn mức Phòng Kế toán"
            />
            <Select
              label="Phạm vi áp dụng"
              value={form.scope}
              onChange={(v) => setForm((s) => ({ ...s, scope: v as BudgetScope }))}
              options={[
                { value: 'system', label: 'Ngân sách toàn hệ thống (Enterprise)' },
                { value: 'department', label: 'Ngân sách theo phòng ban' },
                { value: 'role', label: 'Ngân sách theo vai trò (Role)' },
                { value: 'user', label: 'Ngân sách theo người dùng (User)' },
                { value: 'agent', label: 'Ngân sách theo trợ lý AI (Agent)' },
                { value: 'application', label: 'Ngân sách theo ứng dụng' },
              ]}
            />
            <Input
              label="Tên đối tượng áp dụng"
              required
              value={form.targetName}
              onChange={(e) => setForm((s) => ({ ...s, targetName: e.target.value }))}
              placeholder="vd: Phòng Tài chính Kế toán"
            />
            <Input
              label="Mã định danh đối tượng (TargetIdentifier)"
              value={form.targetIdentifier}
              onChange={(e) => setForm((s) => ({ ...s, targetIdentifier: e.target.value }))}
              placeholder="Mã phòng ban / RoleCode / UserId / AgentId"
            />
            <Select
              label="Chế độ chính sách (PolicyMode)"
              value={form.policyMode}
              onChange={(v) => setForm((s) => ({ ...s, policyMode: v as BudgetPolicyMode }))}
              options={[
                { value: 'FixedBudget', label: 'Hạn mức riêng (Áp dụng trần chi phí riêng)' },
                { value: 'NoAdditionalLimit', label: 'Không giới hạn bổ sung (Kế thừa trần công ty)' },
              ]}
            />
            <Select
              label="Chu kỳ áp dụng (PeriodType)"
              value={form.periodType}
              onChange={(v) => setForm((s) => ({ ...s, periodType: v as BudgetPeriodType }))}
              options={[
                { value: 'Monthly', label: 'Theo tháng (Asia/Ho_Chi_Minh)' },
                { value: 'Daily', label: 'Theo ngày (Reset 00:00 mỗi ngày)' },
              ]}
            />
            <Input
              label="Hạn mức trần (VNĐ)"
              type="number"
              min={1}
              value={form.monthlyLimitVnd}
              onChange={(e) =>
                setForm((s) => ({ ...s, monthlyLimitVnd: Number(e.target.value) }))
              }
            />
            <Input
              label="Ngưỡng cảnh báo mềm — SoftLimit (VNĐ, để trống = theo %)"
              type="number"
              min={1}
              value={form.softLimitVnd}
              onChange={(e) => setForm((s) => ({ ...s, softLimitVnd: e.target.value }))}
              placeholder="Để trống nếu dùng Ngưỡng cảnh báo (%)"
            />
            <Input
              label="Hạn mức lượt gọi/ngày (DailyRequestQuota — trống = không giới hạn)"
              type="number"
              min={1}
              value={form.dailyRequestQuota}
              onChange={(e) => setForm((s) => ({ ...s, dailyRequestQuota: e.target.value }))}
              placeholder="vd: 50"
            />
            <Input
              label="Hạn mức Token/ngày (DailyTokenQuota — trống = không giới hạn)"
              type="number"
              min={1}
              value={form.dailyTokenQuota}
              onChange={(e) => setForm((s) => ({ ...s, dailyTokenQuota: e.target.value }))}
              placeholder="vd: 100000"
            />
            <Input
              label="Chi phí tối đa mỗi lượt hỏi (MaxCostPerTurn VNĐ — trống = không giới hạn)"
              type="number"
              min={1}
              value={form.maxCostPerTurnVnd}
              onChange={(e) => setForm((s) => ({ ...s, maxCostPerTurnVnd: e.target.value }))}
              placeholder="vd: 200"
            />
            <div className="grid grid-cols-2 gap-2">
              <Input
                label="Cảnh báo (%)"
                type="number"
                min={1}
                max={100}
                value={form.warningThresholdPercent}
                onChange={(e) =>
                  setForm((s) => ({
                    ...s,
                    warningThresholdPercent: Number(e.target.value),
                  }))
                }
              />
              <Input
                label="Chặn cứng (%)"
                type="number"
                min={1}
                max={100}
                value={form.hardLimitPercent}
                onChange={(e) =>
                  setForm((s) => ({
                    ...s,
                    hardLimitPercent: Number(e.target.value),
                  }))
                }
              />
            </div>
            <Input
              label="Hiệu lực từ ngày (EffectiveFrom — tùy chọn)"
              type="date"
              value={form.effectiveFrom}
              onChange={(e) => setForm((s) => ({ ...s, effectiveFrom: e.target.value }))}
            />
            <Input
              label="Hiệu lực đến ngày (EffectiveTo — tùy chọn)"
              type="date"
              value={form.effectiveTo}
              onChange={(e) => setForm((s) => ({ ...s, effectiveTo: e.target.value }))}
            />
          </div>

          <RadioGroup
            name="overrunAction"
            label="Hành động khi vượt ngân sách (OverrunAction)"
            value={form.overrunAction}
            onChange={(v) =>
              setForm((s) => ({ ...s, overrunAction: v as BudgetOverrunAction }))
            }
            options={[
              {
                value: 'block_requests',
                label: 'Chặn yêu cầu mới khi vượt ngưỡng chặn (Hard Block)',
                description: 'Từ chối ngay trước khi gọi OpenAI, bảo vệ tuyệt đối trần ngân sách.',
              },
              {
                value: 'notify_only',
                label: 'Chỉ gửi cảnh báo cho Quản trị viên (Soft Warning)',
                description: 'Ghi nhận nhật ký và gửi cảnh báo đã khử trùng lặp khi chạm ngưỡng.',
              },
              {
                value: 'fallback_lite_model',
                label: 'Tự động chuyển sang mô hình tiết kiệm',
                description: 'Ưu tiên giữ hoạt động liên tục với chi phí thấp hơn.',
              },
              {
                value: 'require_approval',
                label: 'Yêu cầu phê duyệt hạn mức bổ sung',
                description: 'Cần Quản trị viên duyệt trước khi tiếp tục.',
              },
            ]}
          />

          <div className="flex flex-wrap gap-6 pt-1">
            <Switch
              checked={form.enabled}
              onCheckedChange={(v) => setForm((s) => ({ ...s, enabled: v }))}
              label="Kích hoạt chính sách ngân sách"
            />
            {form.scope === 'user' && (
              <Switch
                checked={form.allowUserCostVisibility}
                onCheckedChange={(v) => setForm((s) => ({ ...s, allowUserCostVisibility: v }))}
                label="Cho phép nhân viên xem chi phí VNĐ cá nhân"
              />
            )}
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Xóa chính sách ngân sách"
        description={`Xác nhận xóa chính sách "${deleting?.name ?? ''}"?`}
        isLoading={deleteMutation.isPending}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
      />
    </div>
  );
};
