import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  BookOpen,
  Brain,
  Clock,
  HelpCircle,
  Info,
  MessageSquareLock,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { ConfirmDialog, ErrorState } from '@/components/common';
import { Badge, Button, Card, Input, Skeleton, Switch, Tabs, Tooltip, type TabItem } from '@/components/ui';
import { ConversationLimitSettingsCard } from '../components/ConversationLimitSettingsCard';
import { useUpdatedByDisplay } from '../hooks/useUpdatedByDisplay';
import {
  aiSettingsService,
  getAiSettingsErrorCode,
  getAiSettingsErrorMessage,
  type AiMemorySettingsDto,
  type UpdateAiMemorySettingsRequestDto,
} from '@/services/aiSettingsService';
import { toast } from '@/stores/toastStore';
import { formatDateTime, formatNumber } from '@/utils/format';
import type { SystemSettingsOutletContext } from '../SystemSettingsLayout';

type NumericFieldKey =
  | 'summaryTriggerMessageCount'
  | 'summaryBatchSize'
  | 'recentMessageCount'
  | 'summaryMaxOutputTokens';

type MemoryTabKey = 'memory' | 'limit' | 'guide';

const VALID_TABS: MemoryTabKey[] = ['memory', 'limit', 'guide'];

interface MemoryFormState {
  memoryEnabled: boolean;
  summaryTriggerMessageCount: string;
  summaryBatchSize: string;
  recentMessageCount: string;
  summaryMaxOutputTokens: string;
}

const DEFAULT_MEMORY_CONFIG: UpdateAiMemorySettingsRequestDto = {
  memoryEnabled: true,
  summaryTriggerMessageCount: 20,
  summaryBatchSize: 10,
  recentMessageCount: 10,
  summaryMaxOutputTokens: 1000,
};

const ERROR_CODE_TO_FIELD: Partial<Record<string, NumericFieldKey>> = {
  INVALID_MEMORY_TRIGGER: 'summaryTriggerMessageCount',
  INVALID_MEMORY_BATCH_SIZE: 'summaryBatchSize',
  INVALID_MEMORY_RECENT_COUNT: 'recentMessageCount',
  INVALID_MEMORY_RELATION: 'summaryTriggerMessageCount',
  INVALID_MEMORY_MAX_TOKENS: 'summaryMaxOutputTokens',
};

const USAGE_SUMMARY_LOGS_URL = '/settings/ai/usage?tab=logs&operationType=ConversationSummary';

function dtoToFormState(dto: AiMemorySettingsDto): MemoryFormState {
  return {
    memoryEnabled: dto.memoryEnabled,
    summaryTriggerMessageCount: String(dto.summaryTriggerMessageCount),
    summaryBatchSize: String(dto.summaryBatchSize),
    recentMessageCount: String(dto.recentMessageCount),
    summaryMaxOutputTokens: String(dto.summaryMaxOutputTokens),
  };
}

function configToFormState(cfg: UpdateAiMemorySettingsRequestDto): MemoryFormState {
  return {
    memoryEnabled: cfg.memoryEnabled,
    summaryTriggerMessageCount: String(cfg.summaryTriggerMessageCount),
    summaryBatchSize: String(cfg.summaryBatchSize),
    recentMessageCount: String(cfg.recentMessageCount),
    summaryMaxOutputTokens: String(cfg.summaryMaxOutputTokens),
  };
}

function parsePositiveInteger(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed || !/^\d+$/.test(trimmed)) return null;
  const num = Number(trimmed);
  if (!Number.isSafeInteger(num) || num < 1) return null;
  return num;
}

export const AiMemorySettingsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const outletContext = useOutletContext<SystemSettingsOutletContext | undefined>();
  const setHasUnsavedChanges = outletContext?.setHasUnsavedChanges;

  const rawTab = searchParams.get('tab') as MemoryTabKey | null;
  const activeTab: MemoryTabKey =
    rawTab && VALID_TABS.includes(rawTab) ? rawTab : 'memory';

  const handleTabChange = useCallback(
    (key: string) => {
      const next: MemoryTabKey = VALID_TABS.includes(key as MemoryTabKey)
        ? (key as MemoryTabKey)
        : 'memory';
      const params = new URLSearchParams(searchParams);
      params.set('tab', next);
      setSearchParams(params, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const [form, setForm] = useState<MemoryFormState>(() =>
    configToFormState(DEFAULT_MEMORY_CONFIG),
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldServerErrors, setFieldServerErrors] = useState<
    Partial<Record<NumericFieldKey, string>>
  >({});
  const [confirmReloadOpen, setConfirmReloadOpen] = useState(false);
  const [confirmNavigateOpen, setConfirmNavigateOpen] = useState(false);
  const [isLimitDirty, setIsLimitDirty] = useState(false);

  const memoryQuery = useQuery({
    queryKey: ['ai-settings-memory'],
    queryFn: () => aiSettingsService.getMemorySettings(),
  });

  const updatedByDisplay = useUpdatedByDisplay({
    employeeCode: memoryQuery.data?.updatedByEmployeeCode,
    employeeName: memoryQuery.data?.updatedByEmployeeName,
  });

  const chatSettingsQuery = useQuery({
    queryKey: ['ai-settings-chat'],
    queryFn: () => aiSettingsService.getChatSettings(),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const modelsQuery = useQuery({
    queryKey: ['ai-settings-models-all'],
    queryFn: () => aiSettingsService.getAllModels(),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (!memoryQuery.data) return;
    setForm(dtoToFormState(memoryQuery.data));
    setFieldServerErrors({});
    setFormError(null);
  }, [memoryQuery.data]);

  const defaultModel = useMemo(() => {
    const defaultId = chatSettingsQuery.data?.defaultModelPublicId;
    if (!defaultId) return null;
    return (modelsQuery.data?.items ?? []).find((m) => m.publicId === defaultId) ?? null;
  }, [chatSettingsQuery.data, modelsQuery.data]);

  const defaultModelMaxOutputTokens =
    defaultModel?.maxOutputTokens && defaultModel.maxOutputTokens > 0
      ? defaultModel.maxOutputTokens
      : null;

  const parsed = useMemo(() => {
    return {
      trigger: parsePositiveInteger(form.summaryTriggerMessageCount),
      batch: parsePositiveInteger(form.summaryBatchSize),
      recent: parsePositiveInteger(form.recentMessageCount),
      maxTokens: parsePositiveInteger(form.summaryMaxOutputTokens),
    };
  }, [form]);

  const validationErrors = useMemo(() => {
    const errors: Partial<Record<NumericFieldKey, string>> = {};

    if (parsed.trigger === null) {
      errors.summaryTriggerMessageCount = 'Vui lòng nhập số nguyên dương hợp lệ.';
    }
    if (parsed.batch === null) {
      errors.summaryBatchSize = 'Vui lòng nhập số nguyên dương hợp lệ.';
    }
    if (parsed.recent === null) {
      errors.recentMessageCount = 'Vui lòng nhập số nguyên dương hợp lệ.';
    }
    if (parsed.maxTokens === null) {
      errors.summaryMaxOutputTokens = 'Vui lòng nhập số nguyên dương hợp lệ.';
    } else if (
      defaultModelMaxOutputTokens !== null &&
      parsed.maxTokens > defaultModelMaxOutputTokens
    ) {
      errors.summaryMaxOutputTokens = `Giới hạn Token bản tóm tắt không được vượt quá giới hạn tối đa của mô hình mặc định (${formatNumber(defaultModelMaxOutputTokens)} Token).`;
    }

    if (
      parsed.trigger !== null &&
      parsed.batch !== null &&
      parsed.recent !== null &&
      parsed.trigger < parsed.recent + parsed.batch
    ) {
      errors.summaryTriggerMessageCount = `Ngưỡng kích hoạt tóm tắt (${formatNumber(parsed.trigger)}) phải lớn hơn hoặc bằng tổng số tin nhắn gần nhất (${formatNumber(parsed.recent)}) và số tin nhắn mỗi lần tóm tắt (${formatNumber(parsed.batch)}), tức tối thiểu ${formatNumber(parsed.recent + parsed.batch)}.`;
    }

    return errors;
  }, [parsed, defaultModelMaxOutputTokens]);

  const hasClientErrors = Object.keys(validationErrors).length > 0;
  const isDirty = useMemo(() => {
    if (!memoryQuery.data) return false;
    const saved = dtoToFormState(memoryQuery.data);
    return (
      form.memoryEnabled !== saved.memoryEnabled ||
      form.summaryTriggerMessageCount.trim() !== saved.summaryTriggerMessageCount ||
      form.summaryBatchSize.trim() !== saved.summaryBatchSize ||
      form.recentMessageCount.trim() !== saved.recentMessageCount ||
      form.summaryMaxOutputTokens.trim() !== saved.summaryMaxOutputTokens
    );
  }, [form, memoryQuery.data]);

  const isDiagramValid =
    parsed.trigger !== null &&
    parsed.batch !== null &&
    parsed.recent !== null &&
    parsed.trigger >= parsed.recent + parsed.batch;

  const remainingBufferCount = isDiagramValid
    ? (parsed.trigger as number) - (parsed.batch as number) - (parsed.recent as number)
    : 0;

  const hasAnyUnsavedChanges = isDirty || isLimitDirty;

  useEffect(() => {
    setHasUnsavedChanges?.(hasAnyUnsavedChanges);
    return () => {
      setHasUnsavedChanges?.(false);
    };
  }, [hasAnyUnsavedChanges, setHasUnsavedChanges]);

  useEffect(() => {
    if (!hasAnyUnsavedChanges) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasAnyUnsavedChanges]);

  const saveMutation = useMutation({
    mutationFn: (payload: UpdateAiMemorySettingsRequestDto) =>
      aiSettingsService.updateMemorySettings(payload),
    onSuccess: (updated) => {
      setFormError(null);
      setFieldServerErrors({});
      queryClient.setQueryData(['ai-settings-memory'], updated);
      setForm(dtoToFormState(updated));
      toast.success('Đã lưu cấu hình trí nhớ hội thoại thành công');
    },
    onError: (err) => {
      const code = getAiSettingsErrorCode(err);
      const message = getAiSettingsErrorMessage(
        err,
        'Không thể lưu cấu hình trí nhớ hội thoại. Vui lòng thử lại.',
      );
      if (code && ERROR_CODE_TO_FIELD[code]) {
        const targetField = ERROR_CODE_TO_FIELD[code] as NumericFieldKey;
        setFieldServerErrors({ [targetField]: message });
      }
      setFormError(message);
      toast.error(message);
    },
  });

  const handleFieldChange = (field: NumericFieldKey, value: string) => {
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
      memoryQuery.isFetching ||
      !isDirty ||
      hasClientErrors ||
      parsed.trigger === null ||
      parsed.batch === null ||
      parsed.recent === null ||
      parsed.maxTokens === null
    ) {
      return;
    }

    setFormError(null);
    setFieldServerErrors({});
    saveMutation.mutate({
      memoryEnabled: form.memoryEnabled,
      summaryTriggerMessageCount: parsed.trigger,
      summaryBatchSize: parsed.batch,
      recentMessageCount: parsed.recent,
      summaryMaxOutputTokens: parsed.maxTokens,
    });
  };

  const handleCancelChanges = () => {
    if (!memoryQuery.data || saveMutation.isPending) return;
    setForm(dtoToFormState(memoryQuery.data));
    setFormError(null);
    setFieldServerErrors({});
  };

  const handleRestoreDefaults = () => {
    if (saveMutation.isPending) return;
    setForm(configToFormState(DEFAULT_MEMORY_CONFIG));
    setFormError(null);
    setFieldServerErrors({});
    toast.info('Đã khôi phục thông số mặc định trên biểu mẫu. Nhấn Lưu thay đổi để áp dụng.');
  };

  const handleReload = async () => {
    setConfirmReloadOpen(false);
    setFormError(null);
    setFieldServerErrors({});
    const result = await memoryQuery.refetch();
    if (result.data) {
      setForm(dtoToFormState(result.data));
      toast.success('Đã tải lại cấu hình đã lưu');
    } else if (result.error) {
      const msg = getAiSettingsErrorMessage(
        result.error,
        'Không thể tải lại cấu hình trí nhớ hội thoại.',
      );
      setFormError(msg);
      toast.error(msg);
    }
  };

  const handleReloadClick = () => {
    if (saveMutation.isPending || memoryQuery.isFetching) return;
    if (isDirty) {
      setConfirmReloadOpen(true);
      return;
    }
    void handleReload();
  };

  const handleOpenUsageLogs = () => {
    if (hasAnyUnsavedChanges) {
      setConfirmNavigateOpen(true);
      return;
    }
    navigate(USAGE_SUMMARY_LOGS_URL);
  };

  const tabItems: TabItem[] = useMemo(
    () => [
      {
        key: 'memory',
        label: 'Cấu hình trí nhớ',
        icon: <Brain className="h-4 w-4" />,
        badge: isDirty ? 'Chưa lưu' : undefined,
      },
      {
        key: 'limit',
        label: 'Giới hạn hội thoại',
        icon: <MessageSquareLock className="h-4 w-4" />,
        badge: isLimitDirty ? 'Chưa lưu' : undefined,
      },
      {
        key: 'guide',
        label: 'Minh họa & Lưu ý',
        icon: <BookOpen className="h-4 w-4" />,
      },
    ],
    [isDirty, isLimitDirty],
  );

  if (memoryQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (memoryQuery.isError && !memoryQuery.data) {
    return (
      <ErrorState
        message={getAiSettingsErrorMessage(
          memoryQuery.error,
          'Không thể tải cấu hình trí nhớ hội thoại.',
        )}
        onRetry={() => void memoryQuery.refetch()}
      />
    );
  }

  const fieldsDisabled =
    !form.memoryEnabled || saveMutation.isPending || memoryQuery.isFetching;

  const getFieldError = (field: NumericFieldKey): string | undefined =>
    fieldServerErrors[field] ?? validationErrors[field];

  return (
    <div className="space-y-4">
      {/* Header & quick action */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-content-primary sm:text-lg">
              Trí nhớ hội thoại
            </h2>
            <Badge variant={form.memoryEnabled ? 'success' : 'default'}>
              {form.memoryEnabled ? 'Đang bật' : 'Đang tắt'}
            </Badge>
            {hasAnyUnsavedChanges && <Badge variant="warning">Chưa lưu thay đổi</Badge>}
          </div>
          <p className="text-sm leading-relaxed text-content-secondary whitespace-normal break-words">
            Quản lý khả năng ghi nhớ và duy trì ngữ cảnh trong các cuộc trò chuyện dài của V-AI.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={handleOpenUsageLogs}
          leftIcon={<BarChart3 className="h-4 w-4" />}
          className="min-h-[40px] shrink-0"
        >
          Xem thống kê Token tóm tắt
        </Button>
      </div>

      {/* Navigation tabs */}
      <Tabs items={tabItems} activeKey={activeTab} onChange={handleTabChange} />

      {/* Tab 1: Cấu hình trí nhớ */}
      <div className={activeTab === 'memory' ? 'space-y-4' : 'hidden'}>
        {/* Compact metadata bar */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-border bg-surface px-4 py-3 text-xs">
          <div className="flex items-center gap-2">
            <Clock className="h-3.5 w-3.5 shrink-0 text-content-secondary" />
            <span className="text-content-secondary">Cập nhật gần nhất:</span>
            <span className="font-semibold text-content-primary tabular-nums whitespace-normal break-words">
              {memoryQuery.data?.updatedAt
                ? formatDateTime(memoryQuery.data.updatedAt)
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

        {/* Inline banner error */}
        {formError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="whitespace-normal break-words">{formError}</span>
          </div>
        )}

        {/* Unified configuration card */}
        <Card className="space-y-5 p-4 sm:p-6">
          {/* Switch trạng thái */}
          <div className="space-y-3">
            <Switch
              checked={form.memoryEnabled}
              disabled={saveMutation.isPending || memoryQuery.isFetching}
              onCheckedChange={(checked) => {
                setForm((prev) => ({ ...prev, memoryEnabled: checked }));
                setFormError(null);
              }}
              label="Kích hoạt trí nhớ hội thoại nâng cao"
              description="V-AI sẽ tự động tóm tắt những nội dung cũ và kết hợp với các tin nhắn gần nhất để duy trì ngữ cảnh trong cuộc trò chuyện dài."
            />

            {!form.memoryEnabled && (
              <div className="flex items-start gap-2.5 rounded-lg border border-border bg-background/70 px-4 py-3 text-xs leading-relaxed text-content-secondary">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>
                  Trí nhớ hội thoại nâng cao đang tắt. AI sẽ sử dụng cơ chế lịch sử hội thoại thông
                  thường. Các thông số cấu hình bên dưới vẫn được giữ nguyên để bạn dễ dàng bật lại.
                </span>
              </div>
            )}
          </div>

          {/* Thông số tóm tắt */}
          <div className="space-y-4 border-t border-border pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-content-primary">Thông số tóm tắt</h3>
                <Tooltip
                  content="Một câu hỏi của người dùng và một câu trả lời của AI được tính là hai tin nhắn."
                  position="top"
                >
                  <button
                    type="button"
                    aria-label="Giải thích cách tính tin nhắn"
                    className="inline-flex text-content-secondary hover:text-primary"
                  >
                    <HelpCircle className="h-4 w-4" />
                  </button>
                </Tooltip>
              </div>
              <span className="text-xs text-content-secondary">
                Điều kiện: Ngưỡng kích hoạt ≥ Tin nhắn gần nhất + Mỗi lần tóm tắt
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Input
                label="Ngưỡng kích hoạt tóm tắt"
                type="number"
                inputMode="numeric"
                step={1}
                min={1}
                value={form.summaryTriggerMessageCount}
                onChange={(e) => handleFieldChange('summaryTriggerMessageCount', e.target.value)}
                disabled={fieldsDisabled}
                hint="Khi số tin nhắn hoàn thành chưa được tóm tắt đạt ngưỡng này, hệ thống sẽ bắt đầu xử lý."
                error={getFieldError('summaryTriggerMessageCount')}
              />

              <Input
                label="Số tin nhắn mỗi lần tóm tắt"
                type="number"
                inputMode="numeric"
                step={1}
                min={1}
                value={form.summaryBatchSize}
                onChange={(e) => handleFieldChange('summaryBatchSize', e.target.value)}
                disabled={fieldsDisabled}
                hint="Số tin nhắn cũ được đưa vào mỗi lần cập nhật bản tóm tắt."
                error={getFieldError('summaryBatchSize')}
              />

              <Input
                label="Số tin nhắn gần nhất được giữ nguyên"
                type="number"
                inputMode="numeric"
                step={1}
                min={1}
                value={form.recentMessageCount}
                onChange={(e) => handleFieldChange('recentMessageCount', e.target.value)}
                disabled={fieldsDisabled}
                hint="Số tin nhắn gần nhất tối thiểu được giữ nguyên để AI hiểu nội dung trao đổi hiện tại."
                error={getFieldError('recentMessageCount')}
              />

              <Input
                label="Giới hạn Token bản tóm tắt"
                type="number"
                inputMode="numeric"
                step={1}
                min={1}
                value={form.summaryMaxOutputTokens}
                onChange={(e) => handleFieldChange('summaryMaxOutputTokens', e.target.value)}
                disabled={fieldsDisabled}
                hint={
                  defaultModelMaxOutputTokens !== null
                    ? `Giới hạn độ dài tối đa của bản tóm tắt. Giá trị lớn hơn có thể giữ được nhiều chi tiết hơn nhưng có thể tiêu tốn thêm Token. Mô hình mặc định tối đa ${formatNumber(defaultModelMaxOutputTokens)} Token.`
                    : 'Giới hạn độ dài tối đa của bản tóm tắt. Giá trị lớn hơn có thể giữ được nhiều chi tiết hơn nhưng có thể tiêu tốn thêm Token.'
                }
                error={getFieldError('summaryMaxOutputTokens')}
              />
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap items-center gap-2.5 border-t border-border pt-4">
            <Button
              variant="primary"
              onClick={handleSave}
              isLoading={saveMutation.isPending}
              disabled={!isDirty || memoryQuery.isFetching || hasClientErrors}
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
              disabled={saveMutation.isPending || memoryQuery.isFetching}
              leftIcon={<Sparkles className="h-4 w-4" />}
              className="min-h-[42px]"
            >
              Khôi phục thông số mặc định
            </Button>

            <Button
              variant="outline"
              onClick={handleReloadClick}
              isLoading={memoryQuery.isFetching}
              disabled={saveMutation.isPending}
              leftIcon={<RefreshCw className="h-4 w-4" />}
              className="min-h-[42px]"
            >
              Tải lại cấu hình đã lưu
            </Button>
          </div>
        </Card>
      </div>

      {/* Tab 2: Giới hạn hội thoại (giữ mount để không mất dữ liệu đang sửa dở) */}
      <div className={activeTab === 'limit' ? 'block' : 'hidden'}>
        <ConversationLimitSettingsCard onDirtyChange={setIsLimitDirty} />
      </div>

      {/* Tab 3: Minh họa & Lưu ý */}
      <div className={activeTab === 'guide' ? 'space-y-4' : 'hidden'}>
        {/* Minh họa cơ chế ghi nhớ */}
        <Card className="space-y-4 p-4 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Brain className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-semibold text-content-primary">
                  Minh họa cơ chế ghi nhớ
                </h3>
              </div>
              <p className="text-xs text-content-secondary">
                Sơ đồ tự động cập nhật theo thông số bạn đang nhập. Chỉ minh họa nguyên lý hoạt
                động, không sử dụng dữ liệu thật và không gọi AI.
              </p>
            </div>
            {!form.memoryEnabled && <Badge variant="default">Đang tạm tắt</Badge>}
          </div>

          {!isDiagramValid ? (
            <div className="flex items-start gap-2.5 rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-xs text-warning">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Vui lòng nhập các số nguyên dương hợp lệ và đảm bảo{' '}
                <strong>Ngưỡng kích hoạt tóm tắt</strong> lớn hơn hoặc bằng{' '}
                <strong>Số tin nhắn gần nhất được giữ nguyên + Số tin nhắn mỗi lần tóm tắt</strong>{' '}
                để hiển thị sơ đồ minh họa chính xác.
              </span>
            </div>
          ) : (
            <div
              className={`grid grid-cols-1 gap-4 lg:grid-cols-2 ${
                form.memoryEnabled ? '' : 'opacity-65'
              }`}
            >
              {/* Giai đoạn 1 */}
              <div className="space-y-3 rounded-xl border border-border bg-background/60 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-content-primary">
                    Giai đoạn 1: Đạt {formatNumber(parsed.trigger as number)} tin nhắn ban đầu
                  </span>
                  <Badge variant="primary">Khởi tạo</Badge>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
                  <div className="flex-1 rounded-lg border border-primary/30 bg-primary-light/60 p-3">
                    <div className="text-[11px] font-semibold text-primary">
                      {formatNumber(parsed.batch as number)} tin nhắn cũ
                    </div>
                    <div className="mt-1 text-xs text-content-secondary">
                      Được tóm tắt thành bản ghi nhớ ban đầu
                      {parsed.maxTokens !== null
                        ? ` (tối đa ${formatNumber(parsed.maxTokens)} Token)`
                        : ''}
                      .
                    </div>
                  </div>

                  {remainingBufferCount > 0 && (
                    <div className="flex-1 rounded-lg border border-dashed border-border bg-surface p-3">
                      <div className="text-[11px] font-semibold text-content-secondary">
                        {formatNumber(remainingBufferCount)} tin nhắn trung gian
                      </div>
                      <div className="mt-1 text-xs text-content-secondary">
                        Giữ tạm để chờ gộp ở lượt tóm tắt tiếp theo.
                      </div>
                    </div>
                  )}

                  <div className="flex-1 rounded-lg border border-success/30 bg-success/10 p-3">
                    <div className="text-[11px] font-semibold text-success">
                      {formatNumber(parsed.recent as number)} tin nhắn gần nhất
                    </div>
                    <div className="mt-1 text-xs text-content-secondary">
                      Được giữ nguyên vẹn cho cuộc trò chuyện.
                    </div>
                  </div>
                </div>
              </div>

              {/* Giai đoạn 2 */}
              <div className="space-y-3 rounded-xl border border-border bg-background/60 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-content-primary">
                    Giai đoạn 2: Khi tiếp tục trò chuyện
                  </span>
                  <Badge variant="outline">Cập nhật cuốn chiếu</Badge>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <div className="rounded-lg border border-border bg-surface px-3 py-2 font-medium text-content-primary">
                    Bản tóm tắt trước đó
                  </div>
                  <span className="font-semibold text-content-secondary">+</span>
                  <div className="rounded-lg border border-primary/30 bg-primary-light/60 px-3 py-2 font-medium text-primary">
                    {formatNumber(parsed.batch as number)} tin nhắn cũ tiếp theo
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-content-secondary" />
                  <div className="inline-flex items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-3 py-2 font-semibold text-primary">
                    <Sparkles className="h-3.5 w-3.5 shrink-0" />
                    <span>Bản tóm tắt cập nhật</span>
                  </div>
                </div>

                <div className="rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-xs text-content-primary">
                  Kết hợp cùng{' '}
                  <strong className="text-success">
                    {formatNumber(parsed.recent as number)} tin nhắn gần nhất được giữ nguyên
                  </strong>{' '}
                  để V-AI tiếp tục hiểu đúng mạch hội thoại.
                </div>
              </div>
            </div>
          )}
        </Card>

        {/* Thông tin lưu ý */}
        <Card className="space-y-4 border-primary/20 bg-primary-light/30 p-4 sm:p-6">
          <div className="flex items-center gap-2">
            <Info className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold text-content-primary">Thông tin lưu ý</h3>
          </div>

          <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-content-secondary sm:text-sm">
            <li>Trí nhớ chỉ áp dụng trong từng cuộc hội thoại.</li>
            <li>Các cuộc hội thoại khác nhau có trí nhớ độc lập.</li>
            <li>Tin nhắn gốc vẫn được lưu đầy đủ.</li>
            <li>Quá trình tóm tắt được thực hiện ngầm.</li>
            <li>Tóm tắt có phát sinh Token sử dụng AI.</li>
            <li>Bản tóm tắt có thể lược bỏ một số chi tiết.</li>
          </ul>

          <div className="pt-1">
            <Button
              variant="outline"
              size="sm"
              onClick={handleOpenUsageLogs}
              leftIcon={<BarChart3 className="h-4 w-4" />}
              className="min-h-[40px]"
            >
              Xem thống kê Token tóm tắt
            </Button>
          </div>
        </Card>
      </div>

      {/* Confirm reload when dirty */}
      <ConfirmDialog
        open={confirmReloadOpen}
        onClose={() => setConfirmReloadOpen(false)}
        onConfirm={() => void handleReload()}
        title="Tải lại cấu hình đã lưu?"
        description="Bạn đang có thay đổi chưa lưu. Nếu tải lại bây giờ, các chỉnh sửa trên biểu mẫu sẽ bị hủy bỏ."
        confirmLabel="Bỏ thay đổi và tải lại"
        cancelLabel="Giữ lại thay đổi"
        variant="danger"
        isLoading={memoryQuery.isFetching}
      />

      {/* Confirm leave to usage dashboard when dirty */}
      <ConfirmDialog
        open={confirmNavigateOpen}
        onClose={() => setConfirmNavigateOpen(false)}
        onConfirm={() => {
          setConfirmNavigateOpen(false);
          navigate(USAGE_SUMMARY_LOGS_URL);
        }}
        title="Rời khỏi trang khi chưa lưu?"
        description="Bạn đang có thay đổi chưa lưu trong cấu hình trí nhớ hội thoại. Nếu chuyển sang Thống kê sử dụng AI ngay bây giờ, các thay đổi sẽ bị hủy."
        confirmLabel="Rời trang"
        cancelLabel="Ở lại chỉnh sửa"
        variant="danger"
      />
    </div>
  );
};
