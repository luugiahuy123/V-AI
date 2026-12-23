import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Cpu,
  Info,
  Maximize2,
  Minimize2,
  Sparkles,
} from 'lucide-react';
import { Badge, Button, Drawer, Input, Select, Switch, Textarea } from '@/components/ui';
import { ConfirmDialog } from '@/components/common';
import {
  AGENT_CODE_REGEX,
  AGENT_FIELD_LIMITS,
  aiAgentsService,
  getAiAgentErrorCode,
  getAiAgentErrorField,
  getAiAgentErrorMessage,
  type AiAgentDto,
  type AiAgentErrorField,
  type CreateAiAgentRequestDto,
  type SelectableAiModelListResponseDto,
  type UpdateAiAgentRequestDto,
} from '@/services/aiAgentsService';
import { toast } from '@/stores/toastStore';
import { cn } from '@/utils/cn';
import { AgentIconPicker } from './AgentIconPicker';

export interface AgentEditorDrawerProps {
  open: boolean;
  mode: 'create' | 'edit';
  agent: AiAgentDto | null;
  selectableModels?: SelectableAiModelListResponseDto;
  defaultDisplayOrder?: number;
  onClose: () => void;
  onSaved: (agent: AiAgentDto, mode: 'create' | 'edit') => void;
}

interface AgentFormState {
  code: string;
  name: string;
  description: string;
  icon: string;
  displayOrder: string;
  instructions: string;
  supportedScope: string;
  unsupportedScope: string;
  useDefaultModel: boolean;
  modelPublicId: string;
  isEnabled: boolean;
}

type FieldErrors = Partial<Record<AiAgentErrorField, string>>;

function buildInitialForm(
  mode: 'create' | 'edit',
  agent: AiAgentDto | null,
  defaultDisplayOrder: number,
): AgentFormState {
  if (mode === 'edit' && agent) {
    return {
      code: agent.code ?? '',
      name: agent.name ?? '',
      description: agent.description ?? '',
      icon: agent.icon?.trim() || 'bot',
      displayOrder: String(agent.displayOrder ?? 0),
      instructions: agent.instructions ?? '',
      supportedScope: agent.supportedScope ?? '',
      unsupportedScope: agent.unsupportedScope ?? '',
      useDefaultModel: Boolean(agent.useDefaultModel),
      modelPublicId: agent.useDefaultModel ? '' : (agent.modelPublicId ?? ''),
      isEnabled: Boolean(agent.isEnabled),
    };
  }

  return {
    code: '',
    name: '',
    description: '',
    icon: 'bot',
    displayOrder: String(Math.max(0, defaultDisplayOrder)),
    instructions: '',
    supportedScope: '',
    unsupportedScope: '',
    useDefaultModel: true,
    modelPublicId: '',
    isEnabled: false,
  };
}

function normalizeFormSnapshot(form: AgentFormState): string {
  return JSON.stringify({
    code: form.code.trim().toUpperCase(),
    name: form.name.trim(),
    description: form.description.trim(),
    icon: form.icon.trim(),
    displayOrder: form.displayOrder.trim(),
    instructions: form.instructions,
    supportedScope: form.supportedScope,
    unsupportedScope: form.unsupportedScope,
    useDefaultModel: form.useDefaultModel,
    modelPublicId: form.useDefaultModel ? '' : form.modelPublicId,
    isEnabled: form.isEnabled,
  });
}

function toNullableText(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

export const AgentEditorDrawer: React.FC<AgentEditorDrawerProps> = ({
  open,
  mode,
  agent,
  selectableModels: initialSelectableModels,
  defaultDisplayOrder = 1,
  onClose,
  onSaved,
}) => {
  const [form, setForm] = useState<AgentFormState>(() =>
    buildInitialForm(mode, agent, defaultDisplayOrder),
  );
  const [currentAgent, setCurrentAgent] = useState<AiAgentDto | null>(agent);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [expandInstructions, setExpandInstructions] = useState(false);
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false);

  const initialSnapshotRef = useRef<string>(
    normalizeFormSnapshot(buildInitialForm(mode, agent, defaultDisplayOrder)),
  );
  const hydratedAgentIdRef = useRef<string | null>(null);

  const modelsQuery = useQuery({
    queryKey: ['ai-agents-selectable-models'],
    queryFn: () => aiAgentsService.getSelectableModels(),
    enabled: open,
    initialData: initialSelectableModels,
    staleTime: 30_000,
  });

  const detailQuery = useQuery({
    queryKey: ['ai-agent-detail', agent?.publicId],
    queryFn: () => aiAgentsService.getAgentById(agent!.publicId),
    enabled: open && mode === 'edit' && Boolean(agent?.publicId),
    staleTime: 0,
  });

  useEffect(() => {
    if (!open) {
      hydratedAgentIdRef.current = null;
      return;
    }

    const nextInitial = buildInitialForm(mode, agent, defaultDisplayOrder);
    setForm(nextInitial);
    setCurrentAgent(mode === 'edit' ? agent : null);
    setFieldErrors({});
    setGeneralError(null);
    setExpandInstructions(false);
    setDiscardConfirmOpen(false);
    initialSnapshotRef.current = normalizeFormSnapshot(nextInitial);
    hydratedAgentIdRef.current = null;
  }, [open, mode, agent, defaultDisplayOrder]);

  useEffect(() => {
    if (!open || mode !== 'edit' || !detailQuery.data) return;
    if (hydratedAgentIdRef.current === detailQuery.data.publicId) return;
    hydratedAgentIdRef.current = detailQuery.data.publicId;

    const currentSnapshot = normalizeFormSnapshot(form);
    if (currentSnapshot === initialSnapshotRef.current) {
      const nextForm = buildInitialForm('edit', detailQuery.data, defaultDisplayOrder);
      setForm(nextForm);
      setCurrentAgent(detailQuery.data);
      initialSnapshotRef.current = normalizeFormSnapshot(nextForm);
    } else {
      setCurrentAgent(detailQuery.data);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode, detailQuery.data, defaultDisplayOrder]);

  const selectableModels = modelsQuery.data ?? initialSelectableModels;

  const modelOptions = useMemo(() => {
    const items = selectableModels?.items ?? [];
    return items.map((m) => {
      const modelName = m.displayName || m.code || m.externalModelId || 'Mô hình AI';
      const providerPart = m.providerName ? ` — ${m.providerName}` : '';
      const defaultTag = m.isDefaultModel ? ' (Mặc định)' : '';
      return {
        value: m.publicId,
        label: `${modelName}${providerPart}${defaultTag}`,
      };
    });
  }, [selectableModels]);

  const isDirty = normalizeFormSnapshot(form) !== initialSnapshotRef.current;

  const isKeepingUnavailableModel = useMemo(() => {
    if (mode !== 'edit' || !currentAgent) return false;
    const hasWarning =
      !currentAgent.isSelectedModelAvailable || Boolean(currentAgent.modelAvailabilityWarning);
    if (!hasWarning) return false;
    if (currentAgent.useDefaultModel && form.useDefaultModel) return true;
    if (
      !currentAgent.useDefaultModel &&
      !form.useDefaultModel &&
      form.modelPublicId === (currentAgent.modelPublicId ?? '')
    ) {
      return true;
    }
    return false;
  }, [mode, currentAgent, form.useDefaultModel, form.modelPublicId]);

  const defaultModelUnavailable =
    form.useDefaultModel &&
    selectableModels !== undefined &&
    !selectableModels.defaultModelPublicId;

  const canEnableInForm = !isKeepingUnavailableModel && !defaultModelUnavailable;

  const updateField = <K extends keyof AgentFormState>(key: K, value: AgentFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      if (key in prev) {
        const next = { ...prev };
        delete next[key as AiAgentErrorField];
        return next;
      }
      return prev;
    });
    if (generalError) setGeneralError(null);
  };

  const handleRequestClose = () => {
    if (isSubmitting) return;
    if (isDirty) {
      setDiscardConfirmOpen(true);
      return;
    }
    onClose();
  };

  const validate = (): boolean => {
    const errors: FieldErrors = {};
    const normalizedCode = form.code.trim().toUpperCase();

    if (!normalizedCode) {
      errors.code = 'Vui lòng nhập mã trợ lý.';
    } else if (normalizedCode.length > AGENT_FIELD_LIMITS.code) {
      errors.code = `Mã trợ lý tối đa ${AGENT_FIELD_LIMITS.code} ký tự.`;
    } else if (!AGENT_CODE_REGEX.test(normalizedCode)) {
      errors.code =
        'Mã chỉ gồm chữ in hoa (A–Z), số (0–9), dấu gạch ngang (-) hoặc gạch dưới (_), bắt đầu bằng chữ hoặc số.';
    }

    const trimmedName = form.name.trim();
    if (!trimmedName) {
      errors.name = 'Vui lòng nhập tên trợ lý.';
    } else if (trimmedName.length > AGENT_FIELD_LIMITS.name) {
      errors.name = `Tên trợ lý tối đa ${AGENT_FIELD_LIMITS.name} ký tự.`;
    }

    if (form.description.trim().length > AGENT_FIELD_LIMITS.description) {
      errors.description = `Mô tả tối đa ${AGENT_FIELD_LIMITS.description} ký tự.`;
    }

    if (form.icon.trim().length > AGENT_FIELD_LIMITS.icon) {
      errors.icon = `Tên biểu tượng tối đa ${AGENT_FIELD_LIMITS.icon} ký tự.`;
    }

    if (form.instructions.length > AGENT_FIELD_LIMITS.instructions) {
      errors.instructions = `Chỉ dẫn riêng tối đa ${AGENT_FIELD_LIMITS.instructions.toLocaleString('vi-VN')} ký tự.`;
    }

    if (form.supportedScope.length > AGENT_FIELD_LIMITS.supportedScope) {
      errors.supportedScope = `Nội dung được phép hỗ trợ tối đa ${AGENT_FIELD_LIMITS.supportedScope.toLocaleString('vi-VN')} ký tự.`;
    }

    if (form.unsupportedScope.length > AGENT_FIELD_LIMITS.unsupportedScope) {
      errors.unsupportedScope = `Nội dung không được hỗ trợ tối đa ${AGENT_FIELD_LIMITS.unsupportedScope.toLocaleString('vi-VN')} ký tự.`;
    }

    const rawOrder = form.displayOrder.trim();
    const parsedOrder = Number(rawOrder);
    if (
      rawOrder === '' ||
      !Number.isInteger(parsedOrder) ||
      parsedOrder < 0
    ) {
      errors.displayOrder = 'Thứ tự hiển thị phải là số nguyên lớn hơn hoặc bằng 0.';
    }

    if (!form.useDefaultModel && !form.modelPublicId.trim()) {
      errors.modelPublicId = 'Vui lòng chọn một mô hình AI hợp lệ.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setGeneralError(null);

    if (!validate()) {
      return;
    }

    const normalizedCode = form.code.trim().toUpperCase();
    const parsedOrder = Number(form.displayOrder.trim());
    const basePayload: UpdateAiAgentRequestDto = {
      code: normalizedCode,
      name: form.name.trim(),
      description: toNullableText(form.description),
      icon: toNullableText(form.icon) ?? 'bot',
      instructions: toNullableText(form.instructions),
      supportedScope: toNullableText(form.supportedScope),
      unsupportedScope: toNullableText(form.unsupportedScope),
      useDefaultModel: form.useDefaultModel,
      modelPublicId: form.useDefaultModel ? null : form.modelPublicId.trim(),
      displayOrder: parsedOrder,
    };

    setIsSubmitting(true);
    try {
      if (mode === 'create') {
        const createPayload: CreateAiAgentRequestDto = {
          ...basePayload,
          isEnabled: form.isEnabled,
        };
        const created = await aiAgentsService.createAgent(createPayload);
        toast.success(`Đã tạo trợ lý “${created.name}”.`);
        initialSnapshotRef.current = normalizeFormSnapshot(form);
        onSaved(created, 'create');
        onClose();
        return;
      }

      if (!currentAgent) return;
      const updated = await aiAgentsService.updateAgent(currentAgent.publicId, basePayload);
      let finalAgent = updated;

      if (form.isEnabled !== currentAgent.isEnabled) {
        try {
          finalAgent = await aiAgentsService.updateAgentStatus(
            currentAgent.publicId,
            form.isEnabled,
          );
        } catch (statusErr) {
          // PUT đã lưu thành công; đồng bộ lại snapshot hiện tại để user không bị mất thay đổi trạng thái
          setCurrentAgent(updated);
          const partialSnapshot = normalizeFormSnapshot({
            ...form,
            isEnabled: updated.isEnabled,
          });
          initialSnapshotRef.current = partialSnapshot;
          const msg = getAiAgentErrorMessage(
            statusErr,
            'Đã lưu thông tin trợ lý nhưng chưa thể cập nhật trạng thái bật/tắt.',
          );
          setGeneralError(msg);
          toast.warning(msg);
          onSaved(updated, 'edit');
          return;
        }
      }

      toast.success(`Đã cập nhật trợ lý “${finalAgent.name}”.`);
      initialSnapshotRef.current = normalizeFormSnapshot(form);
      onSaved(finalAgent, 'edit');
      onClose();
    } catch (err) {
      const code = getAiAgentErrorCode(err);
      const message = getAiAgentErrorMessage(
        err,
        mode === 'create'
          ? 'Không thể tạo trợ lý AI. Vui lòng kiểm tra lại thông tin.'
          : 'Không thể cập nhật trợ lý AI. Vui lòng kiểm tra lại thông tin.',
      );
      const targetField = getAiAgentErrorField(code);
      if (targetField) {
        setFieldErrors((prev) => ({ ...prev, [targetField]: message }));
      } else {
        setGeneralError(message);
      }
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <Drawer
        open={open}
        onClose={handleRequestClose}
        title={mode === 'create' ? 'Thêm trợ lý AI mới' : `Thiết lập trợ lý: ${agent?.name ?? ''}`}
        description={
          mode === 'create'
            ? 'Khai báo thông tin, chỉ dẫn riêng, phạm vi hỗ trợ và mô hình cho trợ lý mới.'
            : 'Cập nhật cấu hình nghiệp vụ, chỉ dẫn riêng và mô hình sử dụng cho trợ lý AI.'
        }
        widthClassName="max-w-3xl"
        footer={
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-content-secondary">
              {isDirty ? (
                <Badge variant="warning">Có thay đổi chưa lưu</Badge>
              ) : (
                <span>Đã đồng bộ với dữ liệu đã lưu</span>
              )}
            </div>
            <div className="flex items-center gap-2.5">
              <Button variant="outline" disabled={isSubmitting} onClick={handleRequestClose}>
                Hủy
              </Button>
              <Button
                type="submit"
                form="ai-agent-editor-form"
                variant="primary"
                isLoading={isSubmitting}
              >
                {mode === 'create' ? 'Tạo trợ lý' : 'Lưu thay đổi'}
              </Button>
            </div>
          </div>
        }
      >
        <form id="ai-agent-editor-form" onSubmit={handleSubmit} className="space-y-5" noValidate>
          {generalError && (
            <div className="flex items-start gap-2.5 rounded-xl border border-danger/30 bg-red-50 p-3.5 text-sm text-danger dark:bg-red-950/30">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="leading-relaxed">{generalError}</span>
            </div>
          )}

          {/* 1. THÔNG TIN CHUNG */}
          <section className="space-y-4 rounded-xl border border-border bg-surface p-4 sm:p-5">
            <div className="border-b border-border pb-3">
              <h4 className="text-sm font-semibold text-content-primary">1. Thông tin chung</h4>
              <p className="mt-0.5 text-xs text-content-secondary">
                Định danh, mô tả ngắn, biểu tượng và vị trí sắp xếp của trợ lý trên hệ thống.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Mã trợ lý"
                required
                value={form.code}
                disabled={isSubmitting}
                maxLength={AGENT_FIELD_LIMITS.code}
                placeholder="VD: KETOAN, HRM, VSALE"
                hint="Tối đa 50 ký tự. Tự chuẩn hóa chữ in hoa (A–Z, 0–9, -, _)."
                error={fieldErrors.code}
                onChange={(e) => updateField('code', e.target.value.toUpperCase())}
              />

              <Input
                label="Thứ tự hiển thị"
                required
                type="number"
                min={0}
                step={1}
                value={form.displayOrder}
                disabled={isSubmitting}
                placeholder="0"
                hint="Số nguyên từ 0 trở lên (số nhỏ hiển thị trước)."
                error={fieldErrors.displayOrder}
                onChange={(e) => updateField('displayOrder', e.target.value)}
              />
            </div>

            <Input
              label="Tên trợ lý"
              required
              value={form.name}
              disabled={isSubmitting}
              maxLength={AGENT_FIELD_LIMITS.name}
              placeholder="VD: Trợ lý Kế toán"
              error={fieldErrors.name}
              onChange={(e) => updateField('name', e.target.value)}
            />

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="agent-description"
                  className="text-xs font-medium text-content-primary"
                >
                  Mô tả ngắn
                </label>
                <span className="text-[11px] tabular-nums text-content-secondary">
                  {form.description.length} / {AGENT_FIELD_LIMITS.description}
                </span>
              </div>
              <Textarea
                id="agent-description"
                rows={3}
                value={form.description}
                disabled={isSubmitting}
                maxLength={AGENT_FIELD_LIMITS.description}
                placeholder="Tóm tắt ngắn gọn chức năng chính của trợ lý..."
                error={fieldErrors.description}
                onChange={(e) => updateField('description', e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-content-primary">Biểu tượng</span>
              <AgentIconPicker
                value={form.icon}
                disabled={isSubmitting}
                error={fieldErrors.icon}
                onChange={(iconKey) => updateField('icon', iconKey)}
              />
            </div>
          </section>

          {/* 2. CHỈ DẪN TRỢ LÝ */}
          <section className="space-y-3 rounded-xl border border-border bg-surface p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-3">
              <div>
                <h4 className="text-sm font-semibold text-content-primary">
                  2. Chỉ dẫn riêng của trợ lý
                </h4>
                <p className="mt-0.5 text-xs text-content-secondary">
                  Thiết lập vai trò, nhiệm vụ và cách trả lời của trợ lý AI trong phạm vi nghiệp
                  vụ được giao.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setExpandInstructions((prev) => !prev)}
                leftIcon={
                  expandInstructions ? (
                    <Minimize2 className="h-3.5 w-3.5" />
                  ) : (
                    <Maximize2 className="h-3.5 w-3.5" />
                  )
                }
              >
                {expandInstructions ? 'Thu gọn' : 'Mở rộng'}
              </Button>
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-border bg-background/60 px-3 py-2 text-xs text-content-secondary">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
              <span>
                Nội dung này là chỉ dẫn riêng của trợ lý, độc lập và{' '}
                <strong>không ghi đè</strong> Chỉ dẫn hệ thống chung của V-AI.
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-end text-[11px] tabular-nums text-content-secondary">
                {form.instructions.length.toLocaleString('vi-VN')} /{' '}
                {AGENT_FIELD_LIMITS.instructions.toLocaleString('vi-VN')} ký tự
              </div>
              <Textarea
                rows={expandInstructions ? 14 : 6}
                value={form.instructions}
                disabled={isSubmitting}
                maxLength={AGENT_FIELD_LIMITS.instructions}
                placeholder="Nhập vai trò, phong cách trả lời, nguyên tắc trích dẫn và lưu ý nghiệp vụ riêng cho trợ lý..."
                error={fieldErrors.instructions}
                onChange={(e) => updateField('instructions', e.target.value)}
                className="leading-relaxed"
              />
            </div>
          </section>

          {/* 3. PHẠM VI HỖ TRỢ */}
          <section className="space-y-4 rounded-xl border border-border bg-surface p-4 sm:p-5">
            <div className="border-b border-border pb-3">
              <h4 className="text-sm font-semibold text-content-primary">3. Phạm vi hỗ trợ</h4>
              <p className="mt-0.5 text-xs text-content-secondary">
                Mô tả phạm vi nghiệp vụ để định hướng sử dụng và vận hành trợ lý.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4">
              <div className="space-y-2 rounded-xl border border-emerald-200/80 bg-emerald-50/45 p-3.5 dark:border-emerald-800/60 dark:bg-emerald-950/20">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="agent-supported-scope"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    A. Nội dung được phép hỗ trợ
                  </label>
                  <span className="text-[11px] tabular-nums text-emerald-700/80 dark:text-emerald-300/80">
                    {form.supportedScope.length.toLocaleString('vi-VN')} /{' '}
                    {AGENT_FIELD_LIMITS.supportedScope.toLocaleString('vi-VN')}
                  </span>
                </div>
                <p className="text-xs text-content-secondary">
                  Những thông tin và nghiệp vụ mà trợ lý được phép tra cứu, tổng hợp và phân tích.
                </p>
                <Textarea
                  id="agent-supported-scope"
                  rows={3}
                  value={form.supportedScope}
                  disabled={isSubmitting}
                  maxLength={AGENT_FIELD_LIMITS.supportedScope}
                  placeholder="VD: Tra cứu công nợ, hóa đơn, báo cáo tài chính theo phạm vi nghiệp vụ..."
                  error={fieldErrors.supportedScope}
                  onChange={(e) => updateField('supportedScope', e.target.value)}
                  className="bg-surface"
                />
              </div>

              <div className="space-y-2 rounded-xl border border-amber-200/80 bg-amber-50/45 p-3.5 dark:border-amber-800/60 dark:bg-amber-950/20">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="agent-unsupported-scope"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300"
                  >
                    <Ban className="h-4 w-4 shrink-0" />
                    B. Nội dung không được hỗ trợ
                  </label>
                  <span className="text-[11px] tabular-nums text-amber-700/80 dark:text-amber-300/80">
                    {form.unsupportedScope.length.toLocaleString('vi-VN')} /{' '}
                    {AGENT_FIELD_LIMITS.unsupportedScope.toLocaleString('vi-VN')}
                  </span>
                </div>
                <p className="text-xs text-content-secondary">
                  Những yêu cầu nằm ngoài phạm vi nhiệm vụ của trợ lý.
                </p>
                <Textarea
                  id="agent-unsupported-scope"
                  rows={3}
                  value={form.unsupportedScope}
                  disabled={isSubmitting}
                  maxLength={AGENT_FIELD_LIMITS.unsupportedScope}
                  placeholder="VD: Không phê duyệt chứng từ hoặc trả lời nội dung ngoài doanh nghiệp..."
                  error={fieldErrors.unsupportedScope}
                  onChange={(e) => updateField('unsupportedScope', e.target.value)}
                  className="bg-surface"
                />
              </div>
            </div>

            <p className="text-[11px] text-content-secondary">
              Lưu ý: Hai mục trên là mô tả phạm vi nghiệp vụ ở giai đoạn cấu hình hiện tại. Việc
              phân quyền dữ liệu theo nhân viên và phòng ban sẽ được áp dụng ở giai đoạn sau.
            </p>
          </section>

          {/* 4. MÔ HÌNH VÀ TRẠNG THÁI */}
          <section className="space-y-4 rounded-xl border border-border bg-surface p-4 sm:p-5">
            <div className="border-b border-border pb-3">
              <h4 className="text-sm font-semibold text-content-primary">
                4. Mô hình và trạng thái
              </h4>
              <p className="mt-0.5 text-xs text-content-secondary">
                Chọn mô hình AI cho trợ lý từ danh sách mô hình hợp lệ đã cấu hình sẵn.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" role="radiogroup">
              <button
                type="button"
                role="radio"
                aria-checked={form.useDefaultModel}
                disabled={isSubmitting}
                onClick={() => {
                  updateField('useDefaultModel', true);
                  updateField('modelPublicId', '');
                }}
                className={cn(
                  'flex flex-col items-start gap-1.5 rounded-xl border p-3.5 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-60',
                  form.useDefaultModel
                    ? 'border-primary bg-primary-light/60 ring-1 ring-primary/25'
                    : 'border-border bg-background/40 hover:border-primary/40',
                )}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-sm font-medium text-content-primary">
                    <Sparkles className="h-4 w-4 text-primary" />
                    Mô hình mặc định
                  </span>
                  <span
                    className={cn(
                      'h-4 w-4 rounded-full border-2 transition-colors',
                      form.useDefaultModel
                        ? 'border-primary bg-primary ring-2 ring-surface ring-inset'
                        : 'border-border bg-surface',
                    )}
                  />
                </div>
                <p className="text-xs text-content-secondary">
                  Tự động dùng mô hình mặc định chung của hệ thống V-AI.
                </p>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={!form.useDefaultModel}
                disabled={isSubmitting}
                onClick={() => updateField('useDefaultModel', false)}
                className={cn(
                  'flex flex-col items-start gap-1.5 rounded-xl border p-3.5 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-60',
                  !form.useDefaultModel
                    ? 'border-primary bg-primary-light/60 ring-1 ring-primary/25'
                    : 'border-border bg-background/40 hover:border-primary/40',
                )}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-sm font-medium text-content-primary">
                    <Cpu className="h-4 w-4 text-primary" />
                    Mô hình riêng
                  </span>
                  <span
                    className={cn(
                      'h-4 w-4 rounded-full border-2 transition-colors',
                      !form.useDefaultModel
                        ? 'border-primary bg-primary ring-2 ring-surface ring-inset'
                        : 'border-border bg-surface',
                    )}
                  />
                </div>
                <p className="text-xs text-content-secondary">
                  Chỉ định một mô hình Hội thoại (Chat) cụ thể cho trợ lý này.
                </p>
              </button>
            </div>

            {form.useDefaultModel ? (
              <div className="rounded-lg border border-border bg-background/50 px-3.5 py-3 text-xs">
                {selectableModels?.defaultModelDisplayName ? (
                  <div className="flex flex-wrap items-center gap-1.5 text-content-primary">
                    <span className="text-content-secondary">Mô hình mặc định hiện tại:</span>
                    <span className="font-semibold">
                      {selectableModels.defaultModelDisplayName}
                    </span>
                    {selectableModels.defaultProviderName && (
                      <Badge variant="default">{selectableModels.defaultProviderName}</Badge>
                    )}
                  </div>
                ) : (
                  <div className="flex items-start gap-2 text-amber-800 dark:text-amber-300">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>
                      Hệ thống hiện chưa thiết lập mô hình mặc định khả dụng. Bạn vẫn có thể lưu ở
                      trạng thái tắt hoặc chọn một mô hình riêng.
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <Select
                label="Chọn mô hình AI"
                required
                searchable
                loading={modelsQuery.isLoading}
                disabled={isSubmitting}
                options={modelOptions}
                value={form.modelPublicId}
                placeholder="Tìm và chọn mô hình Hội thoại..."
                emptyText="Không có mô hình Hội thoại hợp lệ"
                error={fieldErrors.modelPublicId}
                onChange={(val) => updateField('modelPublicId', val)}
              />
            )}

            {isKeepingUnavailableModel && currentAgent && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-300/70 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/35 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <div className="space-y-0.5">
                  <div className="font-medium">Mô hình hiện tại không khả dụng</div>
                  <p className="leading-relaxed">
                    {currentAgent.modelAvailabilityWarning ||
                      'Vui lòng chọn lại một mô hình hợp lệ trước khi kích hoạt trợ lý này.'}
                  </p>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background/40 px-4 py-3">
              <div className="space-y-0.5">
                <div className="text-sm font-medium text-content-primary">Kích hoạt trợ lý</div>
                <p className="text-xs text-content-secondary">
                  {canEnableInForm
                    ? 'Bật để đánh dấu trợ lý sẵn sàng trong cấu hình quản trị. Thao tác này không tự động kết nối dữ liệu nghiệp vụ.'
                    : 'Cần chọn mô hình hợp lệ trước khi kích hoạt trợ lý.'}
                </p>
              </div>
              <Switch
                checked={form.isEnabled}
                disabled={isSubmitting || (!form.isEnabled && !canEnableInForm)}
                onCheckedChange={(checked) => updateField('isEnabled', checked)}
              />
            </div>
          </section>
        </form>
      </Drawer>

      <ConfirmDialog
        open={discardConfirmOpen}
        title="Bỏ thay đổi chưa lưu?"
        description="Bạn đang có thông tin chưa được lưu. Nếu đóng biểu mẫu lúc này, các thay đổi vừa nhập sẽ bị mất."
        confirmLabel="Đóng không lưu"
        cancelLabel="Tiếp tục chỉnh sửa"
        variant="primary"
        onClose={() => setDiscardConfirmOpen(false)}
        onConfirm={() => {
          setDiscardConfirmOpen(false);
          onClose();
        }}
      />
    </>
  );
};
