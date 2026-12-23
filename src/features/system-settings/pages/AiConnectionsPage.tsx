import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Cpu,
  Edit3,
  KeyRound,
  MoreVertical,
  Play,
  Plus,
  Power,
  RefreshCw,
  Star,
} from 'lucide-react';
import { ConfirmDialog, EmptyState, ErrorState, SearchInput } from '@/components/common';
import {
  Badge,
  Button,
  Card,
  DropdownMenu,
  Select,
  Skeleton,
} from '@/components/ui';
import {
  AiCredentialDto,
  AiModelDto,
  AiProviderDto,
  aiSettingsService,
  getAiSettingsErrorMessage,
  getConnectionErrorMessage,
  getProtocolFriendlyLabel,
} from '@/services/aiSettingsService';
import { toast } from '@/stores/toastStore';
import { cn } from '@/utils/cn';
import { sameGuid } from '@/utils/uuid';
import { ConnectionEditorDrawer } from '../components/ConnectionEditorDrawer';
import { ProviderBrandIcon } from '../components/ProviderBrandIcon';
import { invalidateAllAiDefaultRelatedQueries } from '../utils/invalidateAiSettingsQueries';

type DrawerSection = 'general' | 'credentials' | 'model';

export const AiConnectionsPage: React.FC = () => {
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'enabled' | 'disabled'>('all');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingProvider, setEditingProvider] = useState<AiProviderDto | null>(null);
  const [drawerFocusSection, setDrawerFocusSection] = useState<DrawerSection>('general');

  const [latencyByProvider, setLatencyByProvider] = useState<Record<string, number>>({});
  const [testingProviderId, setTestingProviderId] = useState<string | null>(null);
  const [confirmToggleProvider, setConfirmToggleProvider] = useState<AiProviderDto | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    provider: AiProviderDto;
    isDefault: boolean;
    x: number;
    y: number;
  } | null>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!contextMenu) return;
    const close = () => setContextMenu(null);
    const handleOutside = (e: MouseEvent) => {
      if (contextMenuRef.current?.contains(e.target as Node)) return;
      close();
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [contextMenu]);

  const providersQuery = useQuery({
    queryKey: ['ai-settings-providers-all'],
    queryFn: () => aiSettingsService.getAllProviders(),
  });

  const credentialsQuery = useQuery({
    queryKey: ['ai-settings-credentials-all'],
    queryFn: () => aiSettingsService.getAllCredentials(),
  });

  const modelsQuery = useQuery({
    queryKey: ['ai-settings-models-all'],
    queryFn: () => aiSettingsService.getAllModels(),
  });

  const chatSettingsQuery = useQuery({
    queryKey: ['ai-settings-chat'],
    queryFn: () => aiSettingsService.getChatSettings(),
  });

  const providers = useMemo(() => providersQuery.data?.items ?? [], [providersQuery.data]);
  const credentials = useMemo(() => credentialsQuery.data?.items ?? [], [credentialsQuery.data]);
  const models = useMemo(() => modelsQuery.data?.items ?? [], [modelsQuery.data]);
  const chatSettings = chatSettingsQuery.data;

  // Xác định duy nhất 1 Provider mặc định dựa trên defaultModelPublicId thực tế từ Backend
  const defaultModel = useMemo(
    () =>
      chatSettings?.defaultModelPublicId
        ? models.find((m) => m.publicId === chatSettings.defaultModelPublicId) ?? null
        : null,
    [chatSettings?.defaultModelPublicId, models],
  );

  const defaultCredential = useMemo(
    () =>
      chatSettings?.defaultCredentialPublicId
        ? credentials.find((c) => c.publicId === chatSettings.defaultCredentialPublicId) ?? null
        : null,
    [chatSettings?.defaultCredentialPublicId, credentials],
  );

  const defaultProviderId = defaultModel?.providerPublicId ?? null;

  const filteredProviders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return providers.filter((p) => {
      if (statusFilter === 'enabled' && !p.isEnabled) return false;
      if (statusFilter === 'disabled' && p.isEnabled) return false;
      if (!q) return true;
      return (
        (p.name || '').toLowerCase().includes(q) ||
        (p.code || '').toLowerCase().includes(q) ||
        (p.baseUrl || '').toLowerCase().includes(q)
      );
    });
  }, [providers, search, statusFilter]);

  const toggleProviderMutation = useMutation({
    mutationFn: ({ publicId, isEnabled }: { publicId: string; isEnabled: boolean }) =>
      aiSettingsService.updateProviderStatus(publicId, isEnabled),
    onSuccess: (updated) => {
      toast.success(
        updated.isEnabled ? 'Đã bật kết nối AI' : 'Đã tắt kết nối AI',
        updated.name || updated.code || undefined,
      );
      setConfirmToggleProvider(null);
      void queryClient.invalidateQueries({ queryKey: ['ai-settings-providers-all'] });
      void queryClient.invalidateQueries({ queryKey: ['ai-settings-readiness'] });
      void queryClient.invalidateQueries({ queryKey: ['chat-readiness'] });
    },
    onError: (err) => {
      toast.error(
        'Không thể cập nhật trạng thái kết nối',
        getAiSettingsErrorMessage(err, 'Vui lòng thử lại.'),
      );
    },
  });

  const setDefaultMutation = useMutation({
    mutationFn: async (provider: AiProviderDto) => {
      const provModels = models.filter(
        (m) => m.providerPublicId === provider.publicId && m.modelType === 'Chat',
      );
      const provCreds = credentials.filter((c) => c.providerPublicId === provider.publicId);

      const chosenModel =
        provModels.find((m) => m.isEnabled) ?? provModels[0] ?? null;
      const chosenCred =
        provCreds.find((c) => c.isEnabled && c.isUsable) ??
        provCreds.find((c) => c.isEnabled) ??
        provCreds[0] ??
        null;

      if (!chosenModel || !chosenCred) {
        throw new Error(
          'Kết nối cần có ít nhất một mô hình Chat và một khóa kết nối trước khi đặt làm mặc định.',
        );
      }

      if (!provider.isEnabled) {
        await aiSettingsService.updateProviderStatus(provider.publicId, true);
      }
      if (!chosenCred.isEnabled && !chosenCred.isExpired) {
        await aiSettingsService.updateCredentialStatus(chosenCred.publicId, true);
      }
      if (!chosenModel.isEnabled) {
        await aiSettingsService.updateModelStatus(chosenModel.publicId, true);
      }

      const latestChatSettings = await aiSettingsService.getChatSettings();

      await aiSettingsService.updateChatSettings({
        defaultModelPublicId: chosenModel.publicId,
        defaultCredentialPublicId: chosenCred.publicId,
        fallbackModelPublicId: latestChatSettings.fallbackModelPublicId ?? null,
        fallbackCredentialPublicId: latestChatSettings.fallbackCredentialPublicId ?? null,
        contextMessageLimit: latestChatSettings.contextMessageLimit,
        maxOutputTokens: latestChatSettings.maxOutputTokens,
        timeoutSeconds: latestChatSettings.timeoutSeconds,
        enableStreaming: latestChatSettings.enableStreaming,
        allowUserModelSelection: latestChatSettings.allowUserModelSelection,
      });

      const verifiedChatSettings = await aiSettingsService.getChatSettings();
      const matched =
        sameGuid(verifiedChatSettings.defaultModelPublicId, chosenModel.publicId) &&
        sameGuid(verifiedChatSettings.defaultCredentialPublicId, chosenCred.publicId);

      if (!matched) {
        throw new Error(
          'Hệ thống đối chiếu sau khi lưu cho thấy mô hình mặc định chưa được cập nhật đúng. Vui lòng kiểm tra lại.',
        );
      }

      return verifiedChatSettings;
    },
    onSuccess: () => {
      toast.success('Đã đặt kết nối làm mặc định');
      void invalidateAllAiDefaultRelatedQueries(queryClient);
    },
    onError: (err) => {
      toast.error(
        'Không thể đặt làm mặc định',
        getAiSettingsErrorMessage(err, 'Vui lòng mở Chỉnh sửa để chọn mô hình và khóa hợp lệ.'),
      );
    },
  });

  const openEditor = (provider: AiProviderDto | null, section: DrawerSection = 'general') => {
    setEditingProvider(provider);
    setDrawerFocusSection(section);
    setDrawerOpen(true);
  };

  const handleQuickTestConnection = async (provider: AiProviderDto) => {
    const provCreds = credentials.filter((c) => c.providerPublicId === provider.publicId);
    const preferredCred =
      (defaultProviderId === provider.publicId && defaultCredential) ||
      provCreds.find((c) => c.isEnabled && c.hasConfiguredValue && !c.isExpired) ||
      provCreds.find((c) => c.hasConfiguredValue && !c.isExpired) ||
      null;

    if (!preferredCred) {
      toast.info(
        'Chưa thể kiểm tra nhanh',
        'Vui lòng chọn hoặc thiết lập khóa kết nối trên máy chủ trước.',
      );
      openEditor(provider, 'credentials');
      return;
    }

    setTestingProviderId(provider.publicId);
    try {
      const res = await aiSettingsService.testConnection({
        providerPublicId: provider.publicId,
        credentialPublicId: preferredCred.publicId,
      });

      if (res.connectionStatus === 'REQUIRES_MODEL_TEST') {
        toast.info('Nhà cung cấp cần kiểm tra trực tiếp bằng một mô hình AI.');
        openEditor(provider, 'model');
      } else if (res.success) {
        toast.success(
          `Kết nối "${provider.name || provider.code}" thành công`,
          `Độ trễ: ${res.latencyMs} ms`,
        );
        setLatencyByProvider((prev) => ({ ...prev, [provider.publicId]: res.latencyMs }));
      } else {
        toast.error(
          `Kiểm tra kết nối "${provider.name || provider.code}" thất bại`,
          getConnectionErrorMessage(res.errorCode, res.message),
        );
      }

      void queryClient.invalidateQueries({ queryKey: ['ai-settings-credentials-all'] });
      void queryClient.invalidateQueries({ queryKey: ['ai-settings-readiness'] });
      void queryClient.invalidateQueries({ queryKey: ['chat-readiness'] });
    } catch (err) {
      toast.error(
        'Không thể kiểm tra kết nối',
        getAiSettingsErrorMessage(err, 'Vui lòng thử lại.'),
      );
    } finally {
      setTestingProviderId(null);
    }
  };

  const handleRequestToggle = (provider: AiProviderDto) => {
    if (!provider.isEnabled && !provider.isAdapterImplemented) {
      toast.warning(
        'Chưa hỗ trợ bộ kết nối',
        'Bộ kết nối của dịch vụ này chưa được triển khai trên máy chủ.',
      );
      return;
    }

    if (provider.isEnabled) {
      setConfirmToggleProvider(provider);
      return;
    }

    toggleProviderMutation.mutate({ publicId: provider.publicId, isEnabled: true });
  };

  const renderKeyStatusBadge = (provCreds: AiCredentialDto[]) => {
    if (provCreds.length === 0) {
      return <Badge variant="outline">Chưa có API Key</Badge>;
    }
    const usable = provCreds.find((c) => c.isUsable);
    if (usable) {
      return (
        <div className="space-y-1">
          <Badge variant="success">Đã thiết lập</Badge>
          {usable.maskedHint && (
            <div className="font-mono text-[11px] text-content-secondary">
              {usable.maskedHint}
            </div>
          )}
        </div>
      );
    }
    const configured = provCreds.find((c) => c.hasConfiguredValue);
    if (configured?.isExpired) {
      return <Badge variant="danger">Đã hết hạn</Badge>;
    }
    if (configured) {
      return <Badge variant="default">Đang tắt</Badge>;
    }
    return <Badge variant="warning">Chưa có API Key</Badge>;
  };

  const renderVerificationBadge = (provCreds: AiCredentialDto[]) => {
    const verified = provCreds.some((c) => c.isLiveConnectionVerified);
    if (verified) {
      return (
        <Badge variant="success" className="gap-1">
          <CheckCircle2 className="h-3 w-3" />
          Đã xác minh
        </Badge>
      );
    }
    return <Badge variant="outline">Chưa kiểm tra</Badge>;
  };

  const renderConfiguredModelSummary = (
    provModels: AiModelDto[],
    isDefault: boolean,
  ) => {
    if (isDefault && defaultModel) {
      return (
        <div className="space-y-0.5">
          <div className="text-xs font-semibold text-content-primary whitespace-normal break-words">
            {defaultModel.displayName || defaultModel.externalModelId}
          </div>
          {defaultModel.externalModelId && (
            <div className="font-mono text-[11px] text-content-secondary whitespace-normal break-all">
              {defaultModel.externalModelId}
            </div>
          )}
        </div>
      );
    }

    const activeModels = provModels.filter((m) => m.isEnabled);
    const primary = activeModels[0] ?? provModels[0];
    if (!primary) {
      return <span className="text-xs text-content-muted">Chưa cấu hình mô hình</span>;
    }

    return (
      <div className="space-y-0.5">
        <div className="text-xs font-medium text-content-primary whitespace-normal break-words">
          {primary.displayName || primary.externalModelId}
          {provModels.length > 1 && (
            <span className="ml-1.5 text-[11px] text-content-secondary">
              (+{provModels.length - 1} khác)
            </span>
          )}
        </div>
        {primary.externalModelId && (
          <div className="font-mono text-[11px] text-content-secondary whitespace-normal break-all">
            {primary.externalModelId}
          </div>
        )}
      </div>
    );
  };

  const buildRowActions = (provider: AiProviderDto, isDefault: boolean) => [
    {
      key: 'edit',
      label: 'Chỉnh sửa',
      icon: <Edit3 className="h-4 w-4 text-primary" />,
      onClick: () => openEditor(provider, 'general'),
    },
    {
      key: 'test',
      label: 'Kiểm tra kết nối',
      icon: <Play className="h-4 w-4 text-primary" />,
      disabled: testingProviderId === provider.publicId,
      onClick: () => void handleQuickTestConnection(provider),
    },
    {
      key: 'model',
      label: 'Thay đổi mô hình',
      icon: <Cpu className="h-4 w-4 text-primary" />,
      onClick: () => openEditor(provider, 'model'),
    },
    {
      key: 'keys',
      label: 'Cập nhật API Key',
      icon: <KeyRound className="h-4 w-4 text-primary" />,
      onClick: () => openEditor(provider, 'credentials'),
    },
    ...(!isDefault
      ? [
          {
            key: 'default',
            label: 'Đặt làm mặc định',
            icon: <Star className="h-4 w-4 text-amber-500" />,
            disabled: !provider.isAdapterImplemented || setDefaultMutation.isPending,
            onClick: () => setDefaultMutation.mutate(provider),
          },
        ]
      : []),
    {
      key: 'toggle',
      label: provider.isEnabled ? 'Tắt kết nối' : 'Bật kết nối',
      icon: <Power className="h-4 w-4" />,
      danger: provider.isEnabled,
      disabled: !provider.isEnabled && !provider.isAdapterImplemented,
      onClick: () => handleRequestToggle(provider),
    },
  ];

  const isLoading =
    providersQuery.isLoading ||
    credentialsQuery.isLoading ||
    modelsQuery.isLoading ||
    chatSettingsQuery.isLoading;

  const isError =
    providersQuery.isError ||
    credentialsQuery.isError ||
    modelsQuery.isError ||
    chatSettingsQuery.isError;

  const refetchAll = () => {
    void providersQuery.refetch();
    void credentialsQuery.refetch();
    void modelsQuery.refetch();
    void chatSettingsQuery.refetch();
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorState
        title="Không thể tải danh sách kết nối AI"
        message={getAiSettingsErrorMessage(
          providersQuery.error || credentialsQuery.error || modelsQuery.error,
        )}
        onRetry={refetchAll}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Header & Primary Action */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-content-primary">Kết nối AI</h2>
          <p className="mt-0.5 text-sm text-content-secondary">
            Quản lý các dịch vụ trí tuệ nhân tạo được sử dụng trong hệ thống V-AI.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={refetchAll}
            leftIcon={<RefreshCw className="h-4 w-4" />}
          >
            Làm mới
          </Button>
          <Button
            variant="primary"
            onClick={() => openEditor(null, 'general')}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Thêm kết nối
          </Button>
        </div>
      </div>

      {/* Default Connection Highlight Banner (chỉ hiện khi Backend đã cấu hình mặc định) */}
      {defaultModel && defaultProviderId && (
        <Card className="border-primary/30 bg-primary-light/30 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
                <Star className="h-5 w-5 fill-current" />
              </div>
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-primary">
                    Kết nối mặc định toàn hệ thống
                  </span>
                  <Badge variant="primary">Mặc định</Badge>
                </div>
                <div className="text-sm font-bold text-content-primary whitespace-normal break-words">
                  {defaultModel.providerName || defaultModel.providerCode} —{' '}
                  {defaultModel.displayName || defaultModel.externalModelId}
                </div>
                <div className="text-xs text-content-secondary whitespace-normal break-words">
                  Khóa đang dùng: {defaultCredential?.name || chatSettings?.defaultCredentialName || '—'}
                </div>
              </div>
            </div>

            {(() => {
              const defProv = providers.find((p) => p.publicId === defaultProviderId);
              if (!defProv) return null;
              return (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openEditor(defProv, 'general')}
                >
                  Cấu hình kết nối này
                </Button>
              );
            })()}
          </div>
        </Card>
      )}

      {/* Search & Status Filters */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex-1">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Tìm theo tên kết nối hoặc địa chỉ API..."
            />
          </div>
          <div className="w-full sm:w-52">
            <Select
              value={statusFilter}
              onChange={(val) => setStatusFilter(val as 'all' | 'enabled' | 'disabled')}
              options={[
                { value: 'all', label: 'Tất cả trạng thái' },
                { value: 'enabled', label: 'Đang hoạt động' },
                { value: 'disabled', label: 'Đang tắt' },
              ]}
            />
          </div>
        </div>
      </Card>

      {/* Connections List */}
      {filteredProviders.length === 0 ? (
        <EmptyState
          title="Chưa có kết nối AI phù hợp"
          description="Nhấn 'Thêm kết nối' để khai báo nhà cung cấp, khóa xác thực và mô hình AI."
          action={
            <Button
              variant="primary"
              onClick={() => openEditor(null, 'general')}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              Thêm kết nối
            </Button>
          }
        />
      ) : (
        <>
          {/* Desktop Table */}
          <Card className="hidden overflow-hidden lg:block">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-background/70 text-xs font-semibold text-content-secondary">
                    <th className="whitespace-nowrap px-4 py-3">Tên kết nối</th>
                    <th className="whitespace-nowrap px-4 py-3">Loại kết nối</th>
                    <th className="whitespace-nowrap px-4 py-3">Địa chỉ API</th>
                    <th className="whitespace-nowrap px-4 py-3">Mô hình cấu hình</th>
                    <th className="whitespace-nowrap px-4 py-3">Trạng thái khóa</th>
                    <th className="whitespace-nowrap px-4 py-3">Xác minh</th>
                    <th className="whitespace-nowrap px-4 py-3 text-center">Kích hoạt</th>
                    <th className="whitespace-nowrap px-4 py-3 text-right">Độ trễ</th>
                    <th className="whitespace-nowrap px-4 py-3 text-center">Mặc định</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredProviders.map((provider) => {
                    const provCreds = credentials.filter(
                      (c) => c.providerPublicId === provider.publicId,
                    );
                    const provModels = models.filter(
                      (m) => m.providerPublicId === provider.publicId,
                    );
                    const isDefault = defaultProviderId === provider.publicId;
                    const latencyMs = latencyByProvider[provider.publicId];
                    const isContextActive = contextMenu?.provider.publicId === provider.publicId;

                    return (
                      <tr
                        key={provider.publicId}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          const menuWidth = 224;
                          const menuHeight = 250;
                          const x = Math.min(
                            e.clientX,
                            Math.max(8, window.innerWidth - menuWidth - 8),
                          );
                          const y = Math.min(
                            e.clientY,
                            Math.max(8, window.innerHeight - menuHeight - 8),
                          );
                          setContextMenu({ provider, isDefault, x, y });
                        }}
                        onDoubleClick={() => openEditor(provider, 'general')}
                        className={cn(
                          'cursor-context-menu transition-colors hover:bg-background/60',
                          isDefault && 'bg-primary-light/15',
                          isContextActive && 'bg-primary-light/30',
                        )}
                      >
                        <td className="px-4 py-3.5 align-top">
                          <div className="flex items-start gap-2.5">
                            <ProviderBrandIcon
                              code={provider.code}
                              adapterType={provider.adapterType}
                            />
                            <div className="min-w-0">
                              <div className="font-semibold text-content-primary whitespace-normal break-words">
                                {provider.name || provider.code}
                              </div>
                              {provider.description && (
                                <div className="mt-0.5 text-xs text-content-secondary whitespace-normal break-words">
                                  {provider.description}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <div className="text-xs font-medium text-content-primary whitespace-normal break-words">
                            {getProtocolFriendlyLabel(provider.adapterType)}
                          </div>
                          <div className="mt-0.5 text-[11px] text-content-secondary">
                            {provider.deploymentType === 'Local'
                              ? 'Máy chủ nội bộ'
                              : 'API bên thứ ba'}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <span className="font-mono text-xs text-content-secondary whitespace-normal break-all">
                            {provider.baseUrl || '—'}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          {renderConfiguredModelSummary(provModels, isDefault)}
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          {renderKeyStatusBadge(provCreds)}
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          {renderVerificationBadge(provCreds)}
                        </td>
                        <td className="px-4 py-3.5 text-center align-top">
                          {!provider.isAdapterImplemented ? (
                            <Badge variant="warning">Chưa hỗ trợ</Badge>
                          ) : provider.isEnabled ? (
                            <Badge variant="success">Đang bật</Badge>
                          ) : (
                            <Badge variant="default">Đang tắt</Badge>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right align-top font-mono text-xs tabular-nums text-content-secondary">
                          {latencyMs !== undefined ? `${latencyMs} ms` : '—'}
                        </td>
                        <td className="px-4 py-3.5 text-center align-top">
                          {isDefault ? (
                            <Badge variant="primary" className="gap-1">
                              <Star className="h-3 w-3 fill-current" />
                              Mặc định
                            </Badge>
                          ) : (
                            <span className="text-xs text-content-muted">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="border-t border-border bg-background/40 px-4 py-2 text-[11px] text-content-secondary">
              Mẹo: Nhấp chuột phải vào một dòng để mở menu thao tác, hoặc nhấp đúp để chỉnh sửa nhanh.
            </div>
          </Card>

          {/* Tablet & Mobile Card List */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:hidden">
            {filteredProviders.map((provider) => {
              const provCreds = credentials.filter(
                (c) => c.providerPublicId === provider.publicId,
              );
              const provModels = models.filter(
                (m) => m.providerPublicId === provider.publicId,
              );
              const isDefault = defaultProviderId === provider.publicId;
              const latencyMs = latencyByProvider[provider.publicId];

              return (
                <Card
                  key={provider.publicId}
                  className={cn('space-y-3 p-4', isDefault && 'border-primary/40 bg-primary-light/15')}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <ProviderBrandIcon
                        code={provider.code}
                        adapterType={provider.adapterType}
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-bold text-content-primary whitespace-normal break-words">
                            {provider.name || provider.code}
                          </span>
                          {isDefault && (
                            <Badge variant="primary" className="gap-1">
                              <Star className="h-3 w-3 fill-current" />
                              Mặc định
                            </Badge>
                          )}
                        </div>
                        <div className="mt-0.5 text-xs text-content-secondary">
                          {getProtocolFriendlyLabel(provider.adapterType)} •{' '}
                          {provider.deploymentType === 'Local'
                            ? 'Máy chủ nội bộ'
                            : 'API bên thứ ba'}
                        </div>
                      </div>
                    </div>

                    <DropdownMenu
                      align="right"
                      items={buildRowActions(provider, isDefault)}
                      trigger={
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-9 w-9 shrink-0"
                          aria-label={`Thao tác cho ${provider.name || provider.code}`}
                        >
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      }
                    />
                  </div>

                  <div className="rounded-lg bg-background/70 px-3 py-2 text-xs">
                    <div className="text-content-secondary">Địa chỉ API</div>
                    <div className="mt-0.5 font-mono text-content-primary whitespace-normal break-all">
                      {provider.baseUrl || '—'}
                    </div>
                  </div>

                  <div className="rounded-lg bg-background/70 px-3 py-2 text-xs">
                    <div className="text-content-secondary">Mô hình cấu hình</div>
                    <div className="mt-0.5">
                      {renderConfiguredModelSummary(provModels, isDefault)}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {renderKeyStatusBadge(provCreds)}
                    {renderVerificationBadge(provCreds)}
                    {!provider.isAdapterImplemented ? (
                      <Badge variant="warning">Chưa hỗ trợ</Badge>
                    ) : provider.isEnabled ? (
                      <Badge variant="success">Đang bật</Badge>
                    ) : (
                      <Badge variant="default">Đang tắt</Badge>
                    )}
                    {latencyMs !== undefined && (
                      <Badge variant="outline" className="font-mono tabular-nums">
                        {latencyMs} ms
                      </Badge>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      )}

      <ConnectionEditorDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        provider={editingProvider}
        credentials={credentials}
        models={models}
        chatSettings={chatSettings}
        initialFocusSection={drawerFocusSection}
        onLatencyMeasured={(provId, ms) =>
          setLatencyByProvider((prev) => ({ ...prev, [provId]: ms }))
        }
      />

      <ConfirmDialog
        open={Boolean(confirmToggleProvider)}
        onClose={() => setConfirmToggleProvider(null)}
        onConfirm={() => {
          if (confirmToggleProvider) {
            toggleProviderMutation.mutate({
              publicId: confirmToggleProvider.publicId,
              isEnabled: false,
            });
          }
        }}
        title="Xác nhận tắt kết nối AI"
        description={
          confirmToggleProvider
            ? `Bạn có chắc chắn muốn tắt kết nối "${confirmToggleProvider.name || confirmToggleProvider.code}"? Các mô hình thuộc kết nối này sẽ tạm ngừng phục vụ.`
            : ''
        }
        confirmLabel="Tắt kết nối"
        cancelLabel="Hủy"
        variant="danger"
        isLoading={toggleProviderMutation.isPending}
      />

      {contextMenu &&
        createPortal(
          <div
            ref={contextMenuRef}
            role="menu"
            aria-label={`Thao tác cho ${contextMenu.provider.name || contextMenu.provider.code}`}
            style={{ top: contextMenu.y, left: contextMenu.x }}
            className="vai-animate-dropdown fixed z-[80] w-56 rounded-xl border border-border bg-surface p-1.5 shadow-popover"
          >
            <div className="border-b border-border px-2.5 py-1.5 text-[11px] font-semibold text-content-secondary whitespace-normal break-words">
              {contextMenu.provider.name || contextMenu.provider.code}
            </div>
            <div className="mt-1 space-y-0.5">
              {buildRowActions(contextMenu.provider, contextMenu.isDefault).map((action) => (
                <button
                  key={action.key}
                  type="button"
                  role="menuitem"
                  disabled={action.disabled}
                  onClick={() => {
                    if (action.disabled) return;
                    setContextMenu(null);
                    action.onClick();
                  }}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors',
                    action.disabled
                      ? 'cursor-not-allowed opacity-45'
                      : action.danger
                        ? 'text-danger hover:bg-danger/10'
                        : 'text-content-primary hover:bg-background',
                  )}
                >
                  {action.icon}
                  <span>{action.label}</span>
                </button>
              ))}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};
