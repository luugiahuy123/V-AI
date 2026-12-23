import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Info, Plus, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  Drawer,
  Input,
  Select,
  Skeleton,
  Textarea,
} from '@/components/ui';
import { ErrorState } from '@/components/common';
import { aiAgentsService } from '@/services/aiAgentsService';
import { aiSystemsDataSourcesService } from '@/services/aiSystemsDataSourcesService';
import {
  aiKnowledgeService,
  getKnowledgeErrorMessage,
  KNOWLEDGE_SCOPE_TYPE_LABELS,
  type BusinessKnowledgeDetailDto,
  type BusinessKnowledgeScopeInputDto,
  type CreateBusinessKnowledgeRequestDto,
} from '@/services/aiKnowledgeService';
import { toast } from '@/stores/toastStore';
import { StringListEditor } from './knowledgeUiHelpers';

export interface KnowledgeEditorDrawerProps {
  open: boolean;
  mode: 'create' | 'edit';
  knowledgePublicId: string | null;
  onClose: () => void;
}

const TYPE_OPTIONS = [
  { value: 'Term', label: 'Thuật ngữ' },
  { value: 'BusinessRule', label: 'Quy tắc nghiệp vụ' },
  { value: 'Formula', label: 'Công thức' },
  { value: 'Condition', label: 'Điều kiện' },
  { value: 'Process', label: 'Quy trình' },
  { value: 'Policy', label: 'Chính sách' },
];

const PRIORITY_OPTIONS = [
  { value: 'Critical', label: 'Rất cao (Critical)' },
  { value: 'High', label: 'Cao (High)' },
  { value: 'Medium', label: 'Trung bình (Medium)' },
  { value: 'Low', label: 'Thấp (Low)' },
];

const VERIFICATION_OPTIONS = [
  { value: 'Unverified', label: 'Chưa xác minh' },
  { value: 'Reviewed', label: 'Đã rà soát' },
  { value: 'Verified', label: 'Đã xác minh' },
];

const SCOPE_TYPE_OPTIONS = [
  { value: 'Global', label: KNOWLEDGE_SCOPE_TYPE_LABELS.Global },
  { value: 'BusinessSystem', label: KNOWLEDGE_SCOPE_TYPE_LABELS.BusinessSystem },
  { value: 'DataSource', label: KNOWLEDGE_SCOPE_TYPE_LABELS.DataSource },
  { value: 'Agent', label: KNOWLEDGE_SCOPE_TYPE_LABELS.Agent },
];

interface EditorFormState {
  knowledgeCode: string;
  module: string;
  title: string;
  knowledgeType: string;
  term: string;
  description: string;
  businessRule: string;
  formula: string;
  applicableConditions: string[];
  exceptions: string[];
  keywords: string[];
  aliases: string[];
  priority: string;
  verificationLevel: string;
  versionLabel: string;
  effectiveFrom: string;
  effectiveTo: string;
  scopes: BusinessKnowledgeScopeInputDto[];
  changeSummary: string;
}

const EMPTY_FORM: EditorFormState = {
  knowledgeCode: '',
  module: '',
  title: '',
  knowledgeType: 'Term',
  term: '',
  description: '',
  businessRule: '',
  formula: '',
  applicableConditions: [],
  exceptions: [],
  keywords: [],
  aliases: [],
  priority: 'Medium',
  verificationLevel: 'Unverified',
  versionLabel: '1.0',
  effectiveFrom: '',
  effectiveTo: '',
  scopes: [{ scopeType: 'Global', targetPublicId: null }],
  changeSummary: '',
};

function mapDetailToForm(detail: BusinessKnowledgeDetailDto): EditorFormState {
  const c = detail.draftContent;
  return {
    knowledgeCode: detail.knowledgeCode ?? c.knowledgeCode ?? '',
    module: c.module ?? '',
    title: c.title ?? '',
    knowledgeType: c.knowledgeType ?? 'Term',
    term: c.term ?? '',
    description: c.description ?? '',
    businessRule: c.businessRule ?? '',
    formula: c.formula ?? '',
    applicableConditions: c.applicableConditions ?? [],
    exceptions: c.exceptions ?? [],
    keywords: c.keywords ?? [],
    aliases: c.aliases ?? [],
    priority: c.priority ?? 'Medium',
    verificationLevel: c.verificationLevel ?? 'Unverified',
    versionLabel: c.versionLabel ?? '1.0',
    effectiveFrom: c.effectiveFrom ?? '',
    effectiveTo: c.effectiveTo ?? '',
    scopes:
      detail.scopes && detail.scopes.length > 0
        ? detail.scopes.map((s) => ({
            scopeType: s.scopeType ?? 'Global',
            targetPublicId: s.targetPublicId ?? null,
          }))
        : [{ scopeType: 'Global', targetPublicId: null }],
    changeSummary: '',
  };
}

export const KnowledgeEditorDrawer: React.FC<KnowledgeEditorDrawerProps> = ({
  open,
  mode,
  knowledgePublicId,
  onClose,
}) => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<EditorFormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const detailQuery = useQuery({
    queryKey: ['ai-knowledge-detail', knowledgePublicId ?? ''],
    queryFn: ({ signal }) => aiKnowledgeService.getKnowledgeDetail(knowledgePublicId!, signal),
    enabled: open && mode === 'edit' && Boolean(knowledgePublicId),
    staleTime: 0,
  });

  const systemsQuery = useQuery({
    queryKey: ['ai-systems-all'],
    queryFn: ({ signal }) => aiSystemsDataSourcesService.getAllActiveSystems(signal),
    enabled: open,
    staleTime: 30_000,
  });

  const dataSourcesQuery = useQuery({
    queryKey: ['ai-data-sources-all-for-scope'],
    queryFn: ({ signal }) =>
      aiSystemsDataSourcesService.getDataSources({ page: 1, pageSize: 100 }, signal),
    enabled: open,
    staleTime: 30_000,
  });

  const agentsQuery = useQuery({
    queryKey: ['ai-agents-all-for-test'],
    queryFn: () => aiAgentsService.getAllActiveAgentsForReorder(),
    enabled: open,
    staleTime: 30_000,
  });

  useEffect(() => {
    if (!open) return;
    if (mode === 'create') {
      setForm(EMPTY_FORM);
      setErrors({});
    } else if (detailQuery.data) {
      setForm(mapDetailToForm(detailQuery.data));
      setErrors({});
    }
  }, [open, mode, detailQuery.data]);

  const systems = systemsQuery.data ?? [];
  const dataSources = dataSourcesQuery.data?.items ?? [];
  const agents = agentsQuery.data ?? [];

  const getTargetOptions = (scopeType: string) => {
    if (scopeType === 'BusinessSystem') {
      return systems.map((s) => ({ value: s.publicId, label: `${s.name} (${s.code})` }));
    }
    if (scopeType === 'DataSource') {
      return dataSources.map((ds) => ({ value: ds.publicId, label: `${ds.name} (${ds.code})` }));
    }
    if (scopeType === 'Agent') {
      return agents.map((a) => ({ value: a.publicId, label: `${a.name} (${a.code})` }));
    }
    return [];
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload: CreateBusinessKnowledgeRequestDto = {
        knowledgeCode: mode === 'create' ? form.knowledgeCode.trim().toUpperCase() : undefined,
        module: form.module.trim() || null,
        title: form.title.trim(),
        knowledgeType: form.knowledgeType,
        term: form.term.trim() || null,
        description: form.description.trim() || null,
        businessRule: form.businessRule.trim() || null,
        formula: form.formula.trim() || null,
        applicableConditions: form.applicableConditions,
        exceptions: form.exceptions,
        keywords: form.keywords,
        aliases: form.aliases,
        priority: form.priority,
        verificationLevel: form.verificationLevel,
        sourceEvidence: detailQuery.data?.draftContent.sourceEvidence ?? null,
        versionLabel: form.versionLabel.trim() || null,
        effectiveFrom: form.effectiveFrom || null,
        effectiveTo: form.effectiveTo || null,
        scopes: form.scopes.map((s) => ({
          scopeType: s.scopeType,
          targetPublicId: s.scopeType === 'Global' ? null : s.targetPublicId || null,
        })),
        changeSummary: form.changeSummary.trim() || null,
      };
      if (mode === 'create') {
        return aiKnowledgeService.createKnowledge(payload);
      }
      return aiKnowledgeService.updateKnowledge(knowledgePublicId!, {
        module: payload.module,
        title: payload.title,
        knowledgeType: payload.knowledgeType,
        term: payload.term,
        description: payload.description,
        businessRule: payload.businessRule,
        formula: payload.formula,
        applicableConditions: payload.applicableConditions,
        exceptions: payload.exceptions,
        keywords: payload.keywords,
        aliases: payload.aliases,
        priority: payload.priority,
        verificationLevel: payload.verificationLevel,
        sourceEvidence: payload.sourceEvidence,
        versionLabel: payload.versionLabel,
        effectiveFrom: payload.effectiveFrom,
        effectiveTo: payload.effectiveTo,
        scopes: payload.scopes,
        changeSummary: payload.changeSummary,
      });
    },
    onSuccess: (saved) => {
      toast.success(
        mode === 'create'
          ? `Đã tạo bản nháp kiến thức “${saved.draftContent.title || saved.knowledgeCode}”.`
          : `Đã lưu bản nháp kiến thức “${saved.draftContent.title || saved.knowledgeCode}”.`,
      );
      void queryClient.invalidateQueries({ queryKey: ['ai-knowledge-list'] });
      void queryClient.invalidateQueries({ queryKey: ['ai-knowledge-detail'] });
      void queryClient.invalidateQueries({ queryKey: ['knowledge-hub-overview'] });
      onClose();
    },
    onError: (err) => {
      toast.error(getKnowledgeErrorMessage(err, 'Không thể lưu kiến thức nghiệp vụ.'));
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (mode === 'create' && !form.knowledgeCode.trim()) {
      errs.knowledgeCode = 'Vui lòng nhập mã kiến thức.';
    }
    if (!form.title.trim()) errs.title = 'Vui lòng nhập tên kiến thức.';
    if (!form.knowledgeType) errs.knowledgeType = 'Vui lòng chọn loại kiến thức.';
    const invalidScope = form.scopes.some(
      (s) => s.scopeType !== 'Global' && !s.targetPublicId,
    );
    if (invalidScope) {
      errs.scopes = 'Vui lòng chọn đối tượng cụ thể cho các phạm vi khác Toàn hệ thống.';
    }
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    saveMutation.mutate();
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={mode === 'create' ? 'Thêm mới kiến thức nghiệp vụ' : 'Chỉnh sửa bản nháp kiến thức'}
      description="Mọi thay đổi được lưu vào Bản nháp. Cần thực hiện Xuất bản để AI áp dụng nội dung mới."
      widthClassName="max-w-4xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saveMutation.isPending}>
            Hủy
          </Button>
          <Button
            variant="primary"
            type="submit"
            form="knowledge-editor-form"
            isLoading={saveMutation.isPending}
            disabled={mode === 'edit' && (detailQuery.isLoading || detailQuery.isError)}
          >
            {mode === 'create' ? 'Lưu bản nháp' : 'Cập nhật bản nháp'}
          </Button>
        </>
      }
    >
      {mode === 'edit' && detailQuery.isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-48 w-full rounded-xl" />
        </div>
      ) : mode === 'edit' && detailQuery.isError ? (
        <ErrorState
          title="Không thể tải chi tiết kiến thức"
          message={getKnowledgeErrorMessage(detailQuery.error)}
          onRetry={() => void detailQuery.refetch()}
        />
      ) : (
        <form id="knowledge-editor-form" onSubmit={handleSubmit} className="space-y-5">
          <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Chỉnh sửa ở đây chỉ cập nhật <strong>Bản nháp</strong>. AI vẫn đang sử dụng phiên bản{' '}
              <strong>Đã xuất bản</strong> (nếu có) cho đến khi bạn nhấn <strong>Xuất bản</strong>.
            </span>
          </div>

          <section className="space-y-4 rounded-xl border border-border p-4">
            <h4 className="text-sm font-semibold text-content-primary">1. Thông tin định danh</h4>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Input
                label="Mã kiến thức *"
                value={form.knowledgeCode}
                disabled={mode === 'edit'}
                placeholder="VD: HR_OT_RATE_HOLIDAY"
                onChange={(e) =>
                  setForm((p) => ({ ...p, knowledgeCode: e.target.value.toUpperCase() }))
                }
                error={errors.knowledgeCode}
              />
              <Select
                label="Loại kiến thức *"
                options={TYPE_OPTIONS}
                value={form.knowledgeType}
                onChange={(val) => setForm((p) => ({ ...p, knowledgeType: val }))}
                error={errors.knowledgeType}
              />
              <Input
                label="Phân hệ"
                value={form.module}
                placeholder="VD: ATTENDANCE, PAYROLL"
                onChange={(e) => setForm((p) => ({ ...p, module: e.target.value }))}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Tên kiến thức *"
                value={form.title}
                placeholder="VD: Hệ số tính lương làm thêm ngày lễ"
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                error={errors.title}
              />
              <Input
                label="Thuật ngữ chính (Term)"
                value={form.term}
                placeholder="VD: Làm thêm giờ ngày lễ"
                onChange={(e) => setForm((p) => ({ ...p, term: e.target.value }))}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <Select
                label="Mức độ ưu tiên"
                options={PRIORITY_OPTIONS}
                value={form.priority}
                onChange={(val) => setForm((p) => ({ ...p, priority: val }))}
              />
              <Select
                label="Mức độ xác minh"
                options={VERIFICATION_OPTIONS}
                value={form.verificationLevel}
                onChange={(val) => setForm((p) => ({ ...p, verificationLevel: val }))}
              />
              <Input
                label="Nhãn phiên bản"
                value={form.versionLabel}
                placeholder="1.0"
                onChange={(e) => setForm((p) => ({ ...p, versionLabel: e.target.value }))}
              />
              <div className="grid grid-cols-2 gap-2">
                <Input
                  label="Hiệu lực từ"
                  type="date"
                  value={form.effectiveFrom}
                  onChange={(e) => setForm((p) => ({ ...p, effectiveFrom: e.target.value }))}
                />
                <Input
                  label="Đến ngày"
                  type="date"
                  value={form.effectiveTo}
                  onChange={(e) => setForm((p) => ({ ...p, effectiveTo: e.target.value }))}
                />
              </div>
            </div>
          </section>

          <section className="space-y-4 rounded-xl border border-border p-4">
            <h4 className="text-sm font-semibold text-content-primary">2. Nội dung nghiệp vụ</h4>
            <Textarea
              label="Mô tả chi tiết"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            />
            <Textarea
              label="Quy tắc nghiệp vụ"
              rows={3}
              value={form.businessRule}
              onChange={(e) => setForm((p) => ({ ...p, businessRule: e.target.value }))}
            />
            <Textarea
              label="Công thức tính toán"
              rows={2}
              value={form.formula}
              onChange={(e) => setForm((p) => ({ ...p, formula: e.target.value }))}
            />
            <StringListEditor
              label="Điều kiện áp dụng"
              values={form.applicableConditions}
              onChange={(applicableConditions) =>
                setForm((p) => ({ ...p, applicableConditions }))
              }
            />
            <StringListEditor
              label="Ngoại lệ"
              values={form.exceptions}
              onChange={(exceptions) => setForm((p) => ({ ...p, exceptions }))}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <StringListEditor
                label="Từ khóa"
                values={form.keywords}
                onChange={(keywords) => setForm((p) => ({ ...p, keywords }))}
              />
              <StringListEditor
                label="Từ đồng nghĩa / Tên gọi khác"
                values={form.aliases}
                onChange={(aliases) => setForm((p) => ({ ...p, aliases }))}
              />
            </div>
          </section>

          <section className="space-y-3 rounded-xl border border-border p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-content-primary">3. Phạm vi áp dụng</h4>
                <p className="text-xs text-content-secondary">
                  Hỗ trợ Toàn hệ thống, Hệ thống nghiệp vụ, Nguồn dữ liệu hoặc Trợ lý AI.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setForm((p) => ({
                    ...p,
                    scopes: [...p.scopes, { scopeType: 'BusinessSystem', targetPublicId: null }],
                  }))
                }
                leftIcon={<Plus className="h-3.5 w-3.5" />}
              >
                Thêm phạm vi
              </Button>
            </div>

            {errors.scopes && <p className="text-xs text-danger">{errors.scopes}</p>}

            <div className="space-y-2.5">
              {form.scopes.map((scope, idx) => {
                const scopeType = scope.scopeType || 'Global';
                const targetOpts = getTargetOptions(scopeType);
                return (
                  <div
                    key={idx}
                    className="grid grid-cols-1 items-end gap-2.5 rounded-lg border border-border bg-background/50 p-3 sm:grid-cols-12"
                  >
                    <div className="sm:col-span-5">
                      <Select
                        label="Loại phạm vi"
                        options={SCOPE_TYPE_OPTIONS}
                        value={scopeType}
                        onChange={(val) =>
                          setForm((p) => ({
                            ...p,
                            scopes: p.scopes.map((s, i) =>
                              i === idx ? { scopeType: val, targetPublicId: null } : s,
                            ),
                          }))
                        }
                      />
                    </div>
                    <div className="sm:col-span-6">
                      {scopeType === 'Global' ? (
                        <div className="flex h-10 items-center rounded-lg border border-border bg-surface px-3 text-xs text-content-secondary">
                          Áp dụng cho toàn bộ hệ thống V-AI
                        </div>
                      ) : (
                        <Select
                          label="Đối tượng áp dụng"
                          options={targetOpts}
                          value={scope.targetPublicId ?? ''}
                          placeholder="Chọn đối tượng..."
                          onChange={(val) =>
                            setForm((p) => ({
                              ...p,
                              scopes: p.scopes.map((s, i) =>
                                i === idx ? { ...s, targetPublicId: val } : s,
                              ),
                            }))
                          }
                        />
                      )}
                    </div>
                    <div className="flex justify-end sm:col-span-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={form.scopes.length <= 1}
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            scopes: p.scopes.filter((_, i) => i !== idx),
                          }))
                        }
                        aria-label="Xóa phạm vi"
                      >
                        <Trash2 className="h-4 w-4 text-danger" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <Input
            label="Ghi chú thay đổi (Change Summary)"
            value={form.changeSummary}
            placeholder="VD: Bổ sung ngoại lệ cho ca đêm ngày lễ"
            onChange={(e) => setForm((p) => ({ ...p, changeSummary: e.target.value }))}
          />

          {mode === 'edit' && detailQuery.data?.isManuallyEdited && (
            <Badge variant="warning">Kiến thức này đã từng được chỉnh sửa thủ công</Badge>
          )}
        </form>
      )}
    </Drawer>
  );
};
