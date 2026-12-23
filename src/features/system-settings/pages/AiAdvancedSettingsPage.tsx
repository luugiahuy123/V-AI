import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Save, ShieldAlert, XCircle } from 'lucide-react';
import { ErrorState } from '@/components/common';
import { Badge, Button, Card, Input, Select, Skeleton, Switch } from '@/components/ui';
import {
  aiSettingsService,
  getAiSettingsErrorMessage,
  getProtocolFriendlyLabel,
} from '@/services/aiSettingsService';
import { toast } from '@/stores/toastStore';
import { invalidateAllAiDefaultRelatedQueries } from '../utils/invalidateAiSettingsQueries';

export const AiAdvancedSettingsPage: React.FC = () => {
  const queryClient = useQueryClient();

  const [fallbackProviderId, setFallbackProviderId] = useState('');
  const [fallbackModelPublicId, setFallbackModelPublicId] = useState('');
  const [fallbackCredentialPublicId, setFallbackCredentialPublicId] = useState('');

  const [contextMessageLimit, setContextMessageLimit] = useState('20');
  const [maxOutputTokens, setMaxOutputTokens] = useState('4096');
  const [timeoutSeconds, setTimeoutSeconds] = useState('120');
  const [enableStreaming, setEnableStreaming] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  const chatSettingsQuery = useQuery({
    queryKey: ['ai-settings-chat'],
    queryFn: () => aiSettingsService.getChatSettings(),
  });

  const readinessQuery = useQuery({
    queryKey: ['ai-settings-readiness'],
    queryFn: () => aiSettingsService.getReadiness(),
  });

  const providersQuery = useQuery({
    queryKey: ['ai-settings-providers-all'],
    queryFn: () => aiSettingsService.getAllProviders(),
  });

  const modelsQuery = useQuery({
    queryKey: ['ai-settings-models-all'],
    queryFn: () => aiSettingsService.getAllModels(),
  });

  const credentialsQuery = useQuery({
    queryKey: ['ai-settings-credentials-all'],
    queryFn: () => aiSettingsService.getAllCredentials(),
  });

  const providers = useMemo(() => providersQuery.data?.items ?? [], [providersQuery.data]);
  const models = useMemo(() => modelsQuery.data?.items ?? [], [modelsQuery.data]);
  const credentials = useMemo(() => credentialsQuery.data?.items ?? [], [credentialsQuery.data]);

  useEffect(() => {
    const settings = chatSettingsQuery.data;
    if (!settings) return;

    setContextMessageLimit(String(settings.contextMessageLimit ?? 20));
    setMaxOutputTokens(String(settings.maxOutputTokens ?? 4096));
    setTimeoutSeconds(String(settings.timeoutSeconds ?? 120));
    setEnableStreaming(settings.enableStreaming ?? true);

    const fbModel = models.find((m) => m.publicId === settings.fallbackModelPublicId);
    const fbCred = credentials.find((c) => c.publicId === settings.fallbackCredentialPublicId);
    setFallbackProviderId(fbModel?.providerPublicId || fbCred?.providerPublicId || '');
    setFallbackModelPublicId(settings.fallbackModelPublicId || '');
    setFallbackCredentialPublicId(settings.fallbackCredentialPublicId || '');
  }, [chatSettingsQuery.data, models, credentials]);

  const fallbackProviderOptions = useMemo(
    () => [
      { value: '', label: 'Không sử dụng kết nối dự phòng' },
      ...providers.map((p) => ({
        value: p.publicId,
        label: `${p.name || p.code}${p.isEnabled ? '' : ' (Đang tắt)'}`,
      })),
    ],
    [providers],
  );

  const activeFallbackModels = useMemo(
    () =>
      models
        .filter(
          (m) =>
            m.providerPublicId === fallbackProviderId &&
            m.isEnabled &&
            m.modelType === 'Chat',
        )
        .map((m) => ({
          value: m.publicId,
          label: `${m.displayName || m.code} (${m.externalModelId})`,
        })),
    [models, fallbackProviderId],
  );

  const fallbackCredentials = useMemo(
    () =>
      credentials
        .filter((c) => c.providerPublicId === fallbackProviderId && c.isEnabled)
        .map((c) => ({
          value: c.publicId,
          label: `${c.name || 'Khóa chính'}${c.maskedHint ? ` (${c.maskedHint})` : ''}`,
        })),
    [credentials, fallbackProviderId],
  );

  const saveMutation = useMutation({
    mutationFn: () =>
      aiSettingsService.updateChatSettings({
        defaultModelPublicId: chatSettingsQuery.data?.defaultModelPublicId ?? null,
        defaultCredentialPublicId: chatSettingsQuery.data?.defaultCredentialPublicId ?? null,
        fallbackModelPublicId: fallbackProviderId ? fallbackModelPublicId || null : null,
        fallbackCredentialPublicId: fallbackProviderId ? fallbackCredentialPublicId || null : null,
        contextMessageLimit: Number(contextMessageLimit),
        maxOutputTokens: Number(maxOutputTokens),
        timeoutSeconds: Number(timeoutSeconds),
        enableStreaming,
        allowUserModelSelection: chatSettingsQuery.data?.allowUserModelSelection ?? false,
      }),
    onSuccess: () => {
      setFormError(null);
      toast.success('Đã lưu cấu hình nâng cao');
      void invalidateAllAiDefaultRelatedQueries(queryClient);
    },
    onError: (err) => {
      setFormError(getAiSettingsErrorMessage(err, 'Không thể lưu cấu hình nâng cao.'));
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ctxLimit = Number(contextMessageLimit);
    const maxOut = Number(maxOutputTokens);
    const timeout = Number(timeoutSeconds);

    if (!Number.isFinite(ctxLimit) || ctxLimit < 1 || ctxLimit > 100) {
      setFormError('Số tin nhắn ngữ cảnh phải nằm trong khoảng từ 1 đến 100.');
      return;
    }
    if (!Number.isFinite(maxOut) || maxOut < 64 || maxOut > 128000) {
      setFormError('Giới hạn token trả lời phải nằm trong khoảng từ 64 đến 128000.');
      return;
    }
    if (!Number.isFinite(timeout) || timeout < 10 || timeout > 300) {
      setFormError('Thời gian chờ phải nằm trong khoảng từ 10 đến 300 giây.');
      return;
    }

    setFormError(null);
    saveMutation.mutate();
  };

  const isLoading =
    chatSettingsQuery.isLoading ||
    readinessQuery.isLoading ||
    providersQuery.isLoading ||
    modelsQuery.isLoading ||
    credentialsQuery.isLoading;

  const isError =
    chatSettingsQuery.isError ||
    providersQuery.isError ||
    modelsQuery.isError ||
    credentialsQuery.isError;

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-44 w-full rounded-xl" />
        <Skeleton className="h-44 w-full rounded-xl" />
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorState
        title="Không thể tải cấu hình nâng cao"
        message={getAiSettingsErrorMessage(
          chatSettingsQuery.error || providersQuery.error || modelsQuery.error,
        )}
        onRetry={() => {
          void chatSettingsQuery.refetch();
          void readinessQuery.refetch();
          void providersQuery.refetch();
          void modelsQuery.refetch();
          void credentialsQuery.refetch();
        }}
      />
    );
  }

  const readiness = readinessQuery.data;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-content-primary">Cấu hình nâng cao</h2>
        <p className="mt-0.5 text-sm text-content-secondary">
          Thiết lập thông số hội thoại, mô hình dự phòng và theo dõi trạng thái sẵn sàng của hệ thống AI.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {formError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-danger dark:border-red-900/60 dark:bg-red-950/40"
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        {/* Thông số hội thoại */}
        <Card className="p-5">
          <h3 className="text-sm font-bold text-content-primary">Thông số hội thoại mặc định</h3>
          <p className="mb-4 text-xs text-content-secondary">
            Kiểm soát lượng ngữ cảnh, độ dài phản hồi và thời gian chờ tối đa của mỗi yêu cầu.
          </p>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Input
              label="Số tin nhắn ngữ cảnh (1–100)"
              type="number"
              min={1}
              max={100}
              value={contextMessageLimit}
              onChange={(e) => setContextMessageLimit(e.target.value)}
              hint="Số lượng tin nhắn gần nhất được gửi kèm để AI hiểu mạch hội thoại."
            />
            <Input
              label="Giới hạn token trả lời (64–128000)"
              type="number"
              min={64}
              max={128000}
              value={maxOutputTokens}
              onChange={(e) => setMaxOutputTokens(e.target.value)}
              hint="Số token tối đa AI được phép sinh ra trong một câu trả lời."
            />
            <Input
              label="Thời gian chờ (10–300 giây)"
              type="number"
              min={10}
              max={300}
              value={timeoutSeconds}
              onChange={(e) => setTimeoutSeconds(e.target.value)}
              hint="Thời gian tối đa hệ thống chờ phản hồi từ nhà cung cấp AI."
            />
          </div>

          <div className="mt-4 border-t border-border pt-4">
            <Switch
              checked={enableStreaming}
              onCheckedChange={setEnableStreaming}
              label="Trả lời từng phần (Streaming)"
              description="Hiển thị nội dung phản hồi theo thời gian thực khi mô hình AI hỗ trợ."
            />
          </div>
        </Card>

        {/* Mô hình dự phòng */}
        <Card className="p-5">
          <h3 className="text-sm font-bold text-content-primary">Mô hình dự phòng</h3>
          <p className="mb-4 text-xs text-content-secondary">
            Tùy chọn kết nối thay thế khi mô hình chính gặp gián đoạn hoặc quá tải.
          </p>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Select
              label="Kết nối dự phòng"
              value={fallbackProviderId}
              onChange={(val) => {
                setFallbackProviderId(val);
                setFallbackModelPublicId('');
                setFallbackCredentialPublicId('');
              }}
              options={fallbackProviderOptions}
            />
            <Select
              label="Mô hình dự phòng"
              value={fallbackModelPublicId}
              onChange={setFallbackModelPublicId}
              options={activeFallbackModels}
              disabled={!fallbackProviderId}
              emptyText="Không có mô hình Chat đang bật"
              placeholder="Chọn mô hình dự phòng..."
            />
            <Select
              label="Khóa kết nối dự phòng"
              value={fallbackCredentialPublicId}
              onChange={setFallbackCredentialPublicId}
              options={fallbackCredentials}
              disabled={!fallbackProviderId}
              emptyText="Không có khóa kết nối đang bật"
              placeholder="Chọn khóa dự phòng..."
            />
          </div>
        </Card>

        <div className="flex justify-end">
          <Button
            type="submit"
            variant="primary"
            isLoading={saveMutation.isPending}
            leftIcon={<Save className="h-4 w-4" />}
          >
            Lưu cấu hình nâng cao
          </Button>
        </div>
      </form>

      {/* Trạng thái sẵn sàng & Giao thức hỗ trợ */}
      {readiness && (
        <Card className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-content-primary">
                Trạng thái sẵn sàng hệ thống AI
              </h3>
              <p className="text-xs text-content-secondary">
                Kiểm tra tổng hợp từ máy chủ V-AI về kết nối, khóa xác thực và cấu hình mặc định.
              </p>
            </div>
            {readiness.isReadyForChat ? (
              <Badge variant="success">Sẵn sàng sử dụng</Badge>
            ) : (
              <Badge variant="warning">Chưa hoàn tất cấu hình</Badge>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { label: 'Kết nối AI đang bật', ok: readiness.hasEnabledProvider },
              { label: 'Giao thức được hỗ trợ', ok: readiness.hasImplementedAdapter },
              { label: 'Khóa kết nối hợp lệ', ok: readiness.hasValidCredential },
              { label: 'Mô hình Chat đang bật', ok: readiness.hasEnabledChatModel },
              { label: 'Cấu hình mặc định hợp lệ', ok: readiness.isDefaultChatSettingsValid },
              { label: 'Đã kiểm tra kết nối thực tế', ok: readiness.isLiveConnectionVerified },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between rounded-lg border border-border bg-background/60 px-3 py-2 text-xs"
              >
                <span className="text-content-primary">{item.label}</span>
                {item.ok ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <XCircle className="h-4 w-4 shrink-0 text-content-muted" />
                )}
              </div>
            ))}
          </div>

          {readiness.adapterStatuses && readiness.adapterStatuses.length > 0 && (
            <div className="space-y-2 border-t border-border pt-3">
              <div className="text-xs font-semibold text-content-primary">
                Giao thức kết nối trên máy chủ
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {readiness.adapterStatuses.map((st, idx) => (
                  <div
                    key={`${st.adapterType}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-content-primary">
                      {getProtocolFriendlyLabel(st.adapterType)}
                    </span>
                    <Badge variant={st.isImplemented ? 'success' : 'default'}>
                      {st.isImplemented ? 'Đã hỗ trợ' : 'Chưa hỗ trợ'}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
};
