import React, { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Clock, RefreshCw, RotateCcw, Save, UserCheck } from 'lucide-react';
import { ConfirmDialog, ErrorState } from '@/components/common';
import { Badge, Button, Card, Skeleton, Textarea } from '@/components/ui';
import {
  aiSettingsService,
  getAiSettingsErrorMessage,
} from '@/services/aiSettingsService';
import { toast } from '@/stores/toastStore';
import { formatDateTime, formatNumber } from '@/utils/format';
import type { SystemSettingsOutletContext } from '../SystemSettingsLayout';
import { useUpdatedByDisplay } from '../hooks/useUpdatedByDisplay';

const MAX_SYSTEM_PROMPT_LENGTH = 10000;

export const AiSystemPromptPage: React.FC = () => {
  const queryClient = useQueryClient();
  const outletContext = useOutletContext<SystemSettingsOutletContext | undefined>();
  const setHasUnsavedChanges = outletContext?.setHasUnsavedChanges;

  const [draft, setDraft] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmEmptyOpen, setConfirmEmptyOpen] = useState(false);
  const [confirmReloadOpen, setConfirmReloadOpen] = useState(false);

  const promptQuery = useQuery({
    queryKey: ['ai-settings-system-prompt'],
    queryFn: () => aiSettingsService.getSystemPrompt(),
  });

  const updatedByDisplay = useUpdatedByDisplay({
    employeeCode: promptQuery.data?.updatedByEmployeeCode,
    employeeName: promptQuery.data?.updatedByEmployeeName,
  });

  const savedText = promptQuery.data?.systemPrompt ?? '';
  const isDirty = Boolean(promptQuery.data) && draft !== savedText;
  const isOverLimit = draft.length > MAX_SYSTEM_PROMPT_LENGTH;
  const isPromptActive = savedText.trim().length > 0;

  // Sync draft when server data arrives or reloads
  useEffect(() => {
    if (!promptQuery.data) return;
    setDraft(promptQuery.data.systemPrompt ?? '');
  }, [promptQuery.data]);

  // Notify parent layout so navigation links show a ConfirmDialog if dirty
  useEffect(() => {
    setHasUnsavedChanges?.(isDirty);
    return () => {
      setHasUnsavedChanges?.(false);
    };
  }, [isDirty, setHasUnsavedChanges]);

  // Browser reload/close guard when there are unsaved changes
  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const saveMutation = useMutation({
    mutationFn: (systemPrompt: string | null) =>
      aiSettingsService.updateSystemPrompt({ systemPrompt }),
    onSuccess: (updated, submittedValue) => {
      setFormError(null);
      setConfirmEmptyOpen(false);
      queryClient.setQueryData(['ai-settings-system-prompt'], updated);
      setDraft(updated.systemPrompt ?? '');
      toast.success(
        submittedValue === null
          ? 'Đã tắt chỉ dẫn hệ thống thành công'
          : 'Đã lưu chỉ dẫn hệ thống thành công',
      );
    },
    onError: (err) => {
      setConfirmEmptyOpen(false);
      const message = getAiSettingsErrorMessage(
        err,
        'Không thể lưu chỉ dẫn hệ thống. Vui lòng thử lại.',
      );
      setFormError(message);
      toast.error(message);
    },
  });

  const handleSaveClick = () => {
    if (saveMutation.isPending || promptQuery.isFetching || !isDirty || isOverLimit) {
      return;
    }
    setFormError(null);
    if (draft.trim().length === 0) {
      setConfirmEmptyOpen(true);
      return;
    }
    saveMutation.mutate(draft);
  };

  const handleCancelChanges = () => {
    if (!isDirty || saveMutation.isPending) return;
    setDraft(savedText);
    setFormError(null);
  };

  const handleReload = async () => {
    setConfirmReloadOpen(false);
    setFormError(null);
    const result = await promptQuery.refetch();
    if (result.data) {
      setDraft(result.data.systemPrompt ?? '');
      toast.success('Đã tải lại nội dung đã lưu');
    } else if (result.error) {
      const msg = getAiSettingsErrorMessage(
        result.error,
        'Không thể tải lại chỉ dẫn hệ thống.',
      );
      setFormError(msg);
      toast.error(msg);
    }
  };

  const handleReloadClick = () => {
    if (saveMutation.isPending || promptQuery.isFetching) return;
    if (isDirty) {
      setConfirmReloadOpen(true);
      return;
    }
    void handleReload();
  };

  if (promptQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-80 w-full rounded-xl" />
      </div>
    );
  }

  if (promptQuery.isError && !promptQuery.data) {
    return (
      <ErrorState
        message={getAiSettingsErrorMessage(
          promptQuery.error,
          'Không thể tải chỉ dẫn hệ thống.',
        )}
        onRetry={() => void promptQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Header description & status */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-content-primary sm:text-lg">
              Chỉ dẫn hệ thống
            </h2>
            <Badge variant={isPromptActive ? 'success' : 'default'}>
              {isPromptActive ? 'Đang áp dụng' : 'Đang tắt'}
            </Badge>
            {isDirty && <Badge variant="warning">Chưa lưu thay đổi</Badge>}
          </div>
          <p className="text-sm leading-relaxed text-content-secondary whitespace-normal break-words">
            Thiết lập danh tính, phong cách trả lời và các nguyên tắc mà V-AI sẽ áp dụng cho tất cả cuộc trò chuyện.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={handleReloadClick}
          isLoading={promptQuery.isFetching}
          disabled={saveMutation.isPending}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          className="min-h-[40px] shrink-0"
        >
          Tải lại nội dung đã lưu
        </Button>
      </div>

      {/* Last updated metadata */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Card className="p-4">
          <div className="flex items-center gap-2 text-xs text-content-secondary">
            <Clock className="h-3.5 w-3.5 shrink-0" />
            <span>Cập nhật gần nhất</span>
          </div>
          <p className="mt-1.5 text-sm font-semibold text-content-primary tabular-nums whitespace-normal break-words">
            {promptQuery.data?.updatedAt
              ? formatDateTime(promptQuery.data.updatedAt)
              : 'Chưa cập nhật'}
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center gap-2 text-xs text-content-secondary">
            <UserCheck className="h-3.5 w-3.5 shrink-0" />
            <span>Người cập nhật</span>
          </div>
          <p className="mt-1.5 text-sm font-semibold text-content-primary whitespace-normal break-words">
            {updatedByDisplay.displayText}
          </p>
        </Card>
      </div>

      {/* Inline error feedback */}
      {formError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="whitespace-normal break-words">{formError}</span>
        </div>
      )}

      {/* Main editor card */}
      <Card className="space-y-4 p-4 sm:p-6">
        <Textarea
          label="Nội dung chỉ dẫn hệ thống"
          rows={12}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          disabled={saveMutation.isPending || promptQuery.isFetching}
          placeholder="Nhập danh tính, phong cách trả lời và các nguyên tắc mà V-AI sẽ áp dụng cho tất cả cuộc trò chuyện. Để trống và lưu nếu muốn tắt chỉ dẫn hệ thống."
          error={
            isOverLimit
              ? 'Nội dung đã vượt quá giới hạn 10.000 ký tự. Vui lòng rút gọn trước khi lưu.'
              : undefined
          }
          className="min-h-[260px] resize-y text-sm leading-relaxed sm:min-h-[320px]"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-content-secondary">
            Nội dung chỉ được áp dụng sau khi bạn nhấn Lưu thay đổi.
          </span>
          <span
            className={`font-semibold tabular-nums ${
              isOverLimit ? 'text-danger' : 'text-content-secondary'
            }`}
          >
            {formatNumber(draft.length)}/10.000
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 border-t border-border pt-4">
          <Button
            variant="primary"
            onClick={handleSaveClick}
            isLoading={saveMutation.isPending}
            disabled={!isDirty || promptQuery.isFetching || isOverLimit}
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
            onClick={handleReloadClick}
            disabled={saveMutation.isPending || promptQuery.isFetching}
            leftIcon={<RefreshCw className="h-4 w-4" />}
            className="min-h-[42px]"
          >
            Tải lại nội dung đã lưu
          </Button>
        </div>
      </Card>

      {/* Confirm empty save */}
      <ConfirmDialog
        open={confirmEmptyOpen}
        onClose={() => setConfirmEmptyOpen(false)}
        onConfirm={() => saveMutation.mutate(null)}
        title="Lưu nội dung rỗng?"
        description="Lưu nội dung rỗng sẽ tắt chỉ dẫn hệ thống cho tất cả cuộc trò chuyện V-AI. Bạn có chắc muốn tiếp tục?"
        confirmLabel="Xác nhận tắt chỉ dẫn"
        cancelLabel="Hủy bỏ"
        variant="primary"
        isLoading={saveMutation.isPending}
      />

      {/* Confirm reload when dirty */}
      <ConfirmDialog
        open={confirmReloadOpen}
        onClose={() => setConfirmReloadOpen(false)}
        onConfirm={() => void handleReload()}
        title="Tải lại nội dung đã lưu?"
        description="Bạn đang có thay đổi chưa lưu. Nếu tải lại bây giờ, toàn bộ nội dung vừa chỉnh sửa sẽ bị hủy bỏ."
        confirmLabel="Bỏ thay đổi và tải lại"
        cancelLabel="Giữ lại thay đổi"
        variant="danger"
        isLoading={promptQuery.isFetching}
      />
    </div>
  );
};
