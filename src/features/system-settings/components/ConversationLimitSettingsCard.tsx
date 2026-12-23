import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  MessageSquareLock,
  RotateCcw,
  Save,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { ErrorState } from '@/components/common';
import { Badge, Button, Card, Input, Skeleton, Switch } from '@/components/ui';
import {
  aiSettingsService,
  getAiSettingsErrorCode,
  getAiSettingsErrorMessage,
  type AiConversationLimitSettingsDto,
  type UpdateAiConversationLimitSettingsRequestDto,
} from '@/services/aiSettingsService';
import { toast } from '@/stores/toastStore';
import { formatDateTime, formatNumber } from '@/utils/format';
import { useUpdatedByDisplay } from '../hooks/useUpdatedByDisplay';

type LimitNumericFieldKey = 'maxConversationTurns' | 'conversationWarningRemainingTurns';

interface LimitFormState {
  conversationLimitEnabled: boolean;
  maxConversationTurns: string;
  conversationWarningRemainingTurns: string;
}

const DEFAULT_LIMIT_CONFIG: UpdateAiConversationLimitSettingsRequestDto = {
  conversationLimitEnabled: false,
  maxConversationTurns: 50,
  conversationWarningRemainingTurns: 5,
};

const ERROR_CODE_TO_FIELD: Partial<Record<string, LimitNumericFieldKey>> = {
  INVALID_MAX_CONVERSATION_TURNS: 'maxConversationTurns',
  INVALID_CONVERSATION_WARNING_TURNS: 'conversationWarningRemainingTurns',
};

function dtoToFormState(dto: AiConversationLimitSettingsDto): LimitFormState {
  return {
    conversationLimitEnabled: dto.conversationLimitEnabled,
    maxConversationTurns: String(dto.maxConversationTurns),
    conversationWarningRemainingTurns: String(dto.conversationWarningRemainingTurns),
  };
}

function configToFormState(cfg: UpdateAiConversationLimitSettingsRequestDto): LimitFormState {
  return {
    conversationLimitEnabled: cfg.conversationLimitEnabled,
    maxConversationTurns: String(cfg.maxConversationTurns),
    conversationWarningRemainingTurns: String(cfg.conversationWarningRemainingTurns),
  };
}

function parseNonNegativeInteger(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed || !/^\d+$/.test(trimmed)) return null;
  const num = Number(trimmed);
  if (!Number.isSafeInteger(num) || num < 0) return null;
  return num;
}

export interface ConversationLimitSettingsCardProps {
  onDirtyChange?: (dirty: boolean) => void;
}

export const ConversationLimitSettingsCard: React.FC<ConversationLimitSettingsCardProps> = ({
  onDirtyChange,
}) => {
  const queryClient = useQueryClient();

  const [form, setForm] = useState<LimitFormState>(() => configToFormState(DEFAULT_LIMIT_CONFIG));
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldServerErrors, setFieldServerErrors] = useState<
    Partial<Record<LimitNumericFieldKey, string>>
  >({});

  const limitQuery = useQuery({
    queryKey: ['ai-settings-conversation-limit'],
    queryFn: () => aiSettingsService.getConversationLimitSettings(),
  });

  const updatedByDisplay = useUpdatedByDisplay({
    employeeCode: limitQuery.data?.updatedByEmployeeCode,
    employeeName: limitQuery.data?.updatedByEmployeeName,
  });

  useEffect(() => {
    if (!limitQuery.data) return;
    setForm(dtoToFormState(limitQuery.data));
    setFormError(null);
    setFieldServerErrors({});
  }, [limitQuery.data]);

  const parsed = useMemo(() => {
    return {
      maxTurns: parseNonNegativeInteger(form.maxConversationTurns),
      warningTurns: parseNonNegativeInteger(form.conversationWarningRemainingTurns),
    };
  }, [form.maxConversationTurns, form.conversationWarningRemainingTurns]);

  const validationErrors = useMemo(() => {
    const errors: Partial<Record<LimitNumericFieldKey, string>> = {};

    if (parsed.maxTurns === null || parsed.maxTurns < 1 || parsed.maxTurns > 1000) {
      errors.maxConversationTurns = 'Vui lòng nhập số nguyên từ 1 đến 1.000.';
    }

    if (parsed.warningTurns === null) {
      errors.conversationWarningRemainingTurns = 'Vui lòng nhập số nguyên lớn hơn hoặc bằng 0.';
    } else if (parsed.maxTurns !== null && parsed.warningTurns >= parsed.maxTurns) {
      errors.conversationWarningRemainingTurns =
        'Số lượt cảnh báo trước phải nhỏ hơn số lượt trao đổi tối đa.';
    }

    return errors;
  }, [parsed.maxTurns, parsed.warningTurns]);

  const hasClientErrors = Object.keys(validationErrors).length > 0;

  const isDirty = useMemo(() => {
    if (!limitQuery.data) return false;
    const saved = dtoToFormState(limitQuery.data);
    return (
      form.conversationLimitEnabled !== saved.conversationLimitEnabled ||
      form.maxConversationTurns.trim() !== saved.maxConversationTurns ||
      form.conversationWarningRemainingTurns.trim() !== saved.conversationWarningRemainingTurns
    );
  }, [form, limitQuery.data]);

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    return () => {
      onDirtyChange?.(false);
    };
  }, [onDirtyChange]);

  const saveMutation = useMutation({
    mutationFn: (payload: UpdateAiConversationLimitSettingsRequestDto) =>
      aiSettingsService.updateConversationLimitSettings(payload),
    onSuccess: (updated) => {
      setFormError(null);
      setFieldServerErrors({});
      queryClient.setQueryData(['ai-settings-conversation-limit'], updated);
      setForm(dtoToFormState(updated));
      toast.success('Đã lưu cấu hình giới hạn hội thoại thành công');
    },
    onError: (err) => {
      const code = getAiSettingsErrorCode(err);
      const message = getAiSettingsErrorMessage(
        err,
        'Không thể lưu cấu hình giới hạn hội thoại. Vui lòng thử lại.',
      );
      if (code && ERROR_CODE_TO_FIELD[code]) {
        const targetField = ERROR_CODE_TO_FIELD[code] as LimitNumericFieldKey;
        setFieldServerErrors({ [targetField]: message });
      }
      setFormError(message);
      toast.error(message);
    },
  });

  const handleFieldChange = (field: LimitNumericFieldKey, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFormError(null);
    setFieldServerErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleSave = () => {
    if (
      saveMutation.isPending ||
      limitQuery.isFetching ||
      !isDirty ||
      hasClientErrors ||
      parsed.maxTurns === null ||
      parsed.warningTurns === null
    ) {
      return;
    }

    setFormError(null);
    setFieldServerErrors({});
    saveMutation.mutate({
      conversationLimitEnabled: form.conversationLimitEnabled,
      maxConversationTurns: parsed.maxTurns,
      conversationWarningRemainingTurns: parsed.warningTurns,
    });
  };

  const handleCancelChanges = () => {
    if (!limitQuery.data || saveMutation.isPending) return;
    setForm(dtoToFormState(limitQuery.data));
    setFormError(null);
    setFieldServerErrors({});
  };

  const handleRestoreDefaults = () => {
    if (saveMutation.isPending) return;
    setForm(configToFormState(DEFAULT_LIMIT_CONFIG));
    setFormError(null);
    setFieldServerErrors({});
    toast.info('Đã khôi phục thông số mặc định trên biểu mẫu. Nhấn Lưu thay đổi để áp dụng.');
  };

  if (limitQuery.isLoading) {
    return (
      <Card className="space-y-4 p-4 sm:p-6">
        <Skeleton className="h-6 w-48 rounded-lg" />
        <Skeleton className="h-14 w-full rounded-xl" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      </Card>
    );
  }

  if (limitQuery.isError && !limitQuery.data) {
    return (
      <Card className="p-4 sm:p-6">
        <div className="mb-3 flex items-center gap-2">
          <MessageSquareLock className="h-4 w-4 text-primary" />
          <h3 className="text-base font-semibold text-content-primary">Giới hạn hội thoại</h3>
        </div>
        <ErrorState
          message={getAiSettingsErrorMessage(
            limitQuery.error,
            'Không thể tải cấu hình giới hạn hội thoại.',
          )}
          onRetry={() => void limitQuery.refetch()}
        />
      </Card>
    );
  }

  const fieldsDisabled =
    !form.conversationLimitEnabled || saveMutation.isPending || limitQuery.isFetching;

  const getFieldError = (field: LimitNumericFieldKey): string | undefined =>
    fieldServerErrors[field] ?? validationErrors[field];

  const isIllustrationValid =
    parsed.maxTurns !== null &&
    parsed.maxTurns >= 1 &&
    parsed.maxTurns <= 1000 &&
    parsed.warningTurns !== null &&
    parsed.warningTurns >= 0 &&
    parsed.warningTurns < parsed.maxTurns;

  const renderIllustration = () => {
    if (!isIllustrationValid || parsed.maxTurns === null || parsed.warningTurns === null) {
      return (
        <div className="flex items-start gap-2.5 rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-xs text-warning">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Vui lòng nhập <strong>Số lượt trao đổi tối đa</strong> từ 1 đến 1.000 và{' '}
            <strong>Cảnh báo khi còn</strong> từ 0 trở lên (nhỏ hơn số lượt tối đa) để hiển thị
            minh họa chính xác.
          </span>
        </div>
      );
    }

    const M = parsed.maxTurns;
    const W = parsed.warningTurns;

    if (W === 0) {
      return (
        <div
          className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${
            form.conversationLimitEnabled ? '' : 'opacity-65'
          }`}
        >
          <div className="rounded-xl border border-success/30 bg-success/10 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-success">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>Sử dụng bình thường</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-content-secondary">
              {M === 1
                ? 'Lượt 1: sử dụng bình thường (không hiển thị cảnh báo trước).'
                : `Từ lượt 1 đến ${formatNumber(M)}: sử dụng bình thường (không hiển thị cảnh báo trước).`}
            </p>
          </div>

          <div className="rounded-xl border border-danger/30 bg-danger/10 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-danger">
              <MessageSquareLock className="h-3.5 w-3.5 shrink-0" />
              <span>Đạt giới hạn</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-content-secondary">
              Sau lượt {formatNumber(M)}: yêu cầu tạo cuộc trò chuyện mới.
            </p>
          </div>
        </div>
      );
    }

    const warnStart = M - W;
    const warnEnd = M - 1;
    const normalEnd = warnStart - 1;

    return (
      <div
        className={`grid grid-cols-1 gap-3 ${normalEnd >= 1 ? 'md:grid-cols-3' : 'md:grid-cols-2'} ${
          form.conversationLimitEnabled ? '' : 'opacity-65'
        }`}
      >
        {normalEnd >= 1 && (
          <div className="rounded-xl border border-success/30 bg-success/10 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-success">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>Sử dụng bình thường</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-content-secondary">
              {normalEnd === 1
                ? 'Lượt 1: sử dụng bình thường.'
                : `Từ lượt 1 đến ${formatNumber(normalEnd)}: sử dụng bình thường.`}
            </p>
          </div>
        )}

        <div className="rounded-xl border border-amber-300/70 bg-amber-50 p-3.5 dark:border-amber-800/60 dark:bg-amber-950/35">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>Hiển thị cảnh báo</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-amber-900/80 dark:text-amber-100/80">
            {warnStart === warnEnd
              ? `Lượt ${formatNumber(warnStart)}: hiển thị cảnh báo.`
              : `Từ lượt ${formatNumber(warnStart)} đến ${formatNumber(warnEnd)}: hiển thị cảnh báo.`}
          </p>
        </div>

        <div className="rounded-xl border border-danger/30 bg-danger/10 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-danger">
            <MessageSquareLock className="h-3.5 w-3.5 shrink-0" />
            <span>Đạt giới hạn</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-content-secondary">
            Sau lượt {formatNumber(M)}: yêu cầu tạo cuộc trò chuyện mới.
          </p>
        </div>
      </div>
    );
  };

  return (
    <Card className="space-y-4 p-4 sm:p-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <MessageSquareLock className="h-4 w-4 shrink-0 text-primary" />
            <h3 className="text-base font-semibold text-content-primary">Giới hạn hội thoại</h3>
            <Badge variant={form.conversationLimitEnabled ? 'success' : 'default'}>
              {form.conversationLimitEnabled ? 'Đang bật' : 'Đang tắt'}
            </Badge>
            {isDirty && <Badge variant="warning">Chưa lưu thay đổi</Badge>}
          </div>
          <p className="text-sm leading-relaxed text-content-secondary whitespace-normal break-words">
            Thiết lập số lượt trao đổi tối đa trong mỗi cuộc trò chuyện để kiểm soát độ dài hội
            thoại và mức sử dụng tài nguyên AI.
          </p>
        </div>
      </div>

      {/* Compact metadata bar */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-border bg-background/60 px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2">
          <Clock className="h-3.5 w-3.5 shrink-0 text-content-secondary" />
          <span className="text-content-secondary">Cập nhật gần nhất:</span>
          <span className="font-semibold text-content-primary tabular-nums whitespace-normal break-words">
            {limitQuery.data?.updatedAt
              ? formatDateTime(limitQuery.data.updatedAt)
              : 'Chưa cập nhật'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <UserCheck className="h-3.5 w-3.5 shrink-0 text-content-secondary" />
          <span className="text-content-secondary">Người cập nhật:</span>
          <span className="font-semibold text-content-primary whitespace-normal break-words">
            {updatedByDisplay.displayText}
          </span>
        </div>
      </div>

      {/* Inline error */}
      {formError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="whitespace-normal break-words">{formError}</span>
        </div>
      )}

      {/* Switch */}
      <div className="space-y-3 rounded-xl border border-border bg-background/40 p-4">
        <Switch
          checked={form.conversationLimitEnabled}
          disabled={saveMutation.isPending || limitQuery.isFetching}
          onCheckedChange={(checked) => {
            setForm((prev) => ({ ...prev, conversationLimitEnabled: checked }));
            setFormError(null);
          }}
          label="Kích hoạt giới hạn hội thoại"
          description="Áp dụng số lượt trao đổi tối đa cho cả cuộc trò chuyện hiện có và cuộc trò chuyện mới."
        />

        {!form.conversationLimitEnabled && (
          <div className="flex items-start gap-2 rounded-lg border border-border bg-surface px-3.5 py-2.5 text-xs leading-relaxed text-content-secondary">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
            <span>
              Giới hạn hội thoại đang tắt. Các giá trị cấu hình bên dưới vẫn được giữ nguyên để
              bạn dễ dàng bật lại.
            </span>
          </div>
        )}
      </div>

      {/* Numeric fields */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Input
          label="Số lượt trao đổi tối đa"
          type="number"
          inputMode="numeric"
          step={1}
          min={1}
          max={1000}
          value={form.maxConversationTurns}
          onChange={(e) => handleFieldChange('maxConversationTurns', e.target.value)}
          disabled={fieldsDisabled}
          hint="Một câu hỏi và một câu trả lời AI hoàn thành thành công được tính là một lượt trao đổi."
          error={getFieldError('maxConversationTurns')}
        />

        <Input
          label="Cảnh báo khi còn (lượt)"
          type="number"
          inputMode="numeric"
          step={1}
          min={0}
          value={form.conversationWarningRemainingTurns}
          onChange={(e) => handleFieldChange('conversationWarningRemainingTurns', e.target.value)}
          disabled={fieldsDisabled}
          hint="Hiển thị thông báo khi cuộc trò chuyện sắp đạt giới hạn. Nhập 0 để tắt cảnh báo trước."
          error={getFieldError('conversationWarningRemainingTurns')}
        />
      </div>

      {/* Dynamic visual illustration */}
      <div className="space-y-3 rounded-xl border border-border bg-background/40 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-content-primary">Minh họa trực quan</span>
          {!form.conversationLimitEnabled && <Badge variant="default">Đang tạm tắt</Badge>}
        </div>
        {renderIllustration()}
      </div>

      {/* Notes */}
      <div className="space-y-2 rounded-xl border border-primary/20 bg-primary-light/30 p-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-content-primary">
          <Info className="h-4 w-4 shrink-0 text-primary" />
          <span>Thông tin lưu ý</span>
        </div>
        <ul className="list-disc space-y-1 pl-5 text-xs leading-relaxed text-content-secondary">
          <li>
            Khi đạt giới hạn, người dùng vẫn có thể xem lại toàn bộ lịch sử và tạo cuộc trò chuyện
            mới.
          </li>
          <li>
            Khi thay đổi giới hạn, cấu hình được áp dụng cho cả cuộc trò chuyện hiện có và cuộc
            trò chuyện mới.
          </li>
        </ul>
      </div>

      {/* Separate actions */}
      <div className="flex flex-wrap items-center gap-2.5 border-t border-border pt-4">
        <Button
          variant="primary"
          onClick={handleSave}
          isLoading={saveMutation.isPending}
          disabled={!isDirty || limitQuery.isFetching || hasClientErrors}
          leftIcon={<Save className="h-4 w-4" />}
          className="min-h-[42px]"
        >
          Lưu thay đổi
        </Button>

        <Button
          variant="outline"
          onClick={handleCancelChanges}
          disabled={!isDirty || saveMutation.isPending}
          leftIcon={<RotateCcw className="h-4 w-4" />}
          className="min-h-[42px]"
        >
          Hủy thay đổi
        </Button>

        <Button
          variant="outline"
          onClick={handleRestoreDefaults}
          disabled={saveMutation.isPending || limitQuery.isFetching}
          leftIcon={<Sparkles className="h-4 w-4" />}
          className="min-h-[42px]"
        >
          Khôi phục mặc định
        </Button>
      </div>
    </Card>
  );
};
