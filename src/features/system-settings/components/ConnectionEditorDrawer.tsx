import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Play,
  RefreshCw,
  Save,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { ConfirmDialog } from '@/components/common';
import {
  Badge,
  Button,
  Drawer,
  Input,
  Select,
  Switch,
  Textarea,
} from '@/components/ui';
import {
  ADAPTER_TYPE_OPTIONS,
  AiChatSettingsDto,
  AiCredentialDto,
  AiModelDto,
  AiProviderDto,
  CONNECTION_DEPLOYMENT_OPTIONS,
  DiscoverAiModelsResponseDto,
  INSECURE_SECRET_TRANSPORT_MESSAGE,
  SUPPORTED_PROTOCOL_OPTIONS,
  TestAiConnectionResponseDto,
  TestAiModelResponseDto,
  aiSettingsService,
  generateProviderCode,
  getAiSettingsErrorMessage,
  getConnectionErrorMessage,
  isSecureTransportForSecret,
} from '@/services/aiSettingsService';
import { toast } from '@/stores/toastStore';
import { sameGuid } from '@/utils/uuid';
import { invalidateAllAiDefaultRelatedQueries } from '../utils/invalidateAiSettingsQueries';
import { ModelPickerOption, ModelPickerSelect } from './ModelPickerSelect';

export interface ConnectionEditorDrawerProps {
  open: boolean;
  onClose: () => void;
  provider: AiProviderDto | null;
  credentials: AiCredentialDto[];
  models: AiModelDto[];
  chatSettings?: AiChatSettingsDto;
  initialFocusSection?: 'general' | 'credentials' | 'model';
  onLatencyMeasured?: (providerPublicId: string, latencyMs: number) => void;
  onSaved?: () => void;
}

type PendingConvertAction = 'save-key' | 'test-connection' | 'save-connection';

export const ConnectionEditorDrawer: React.FC<ConnectionEditorDrawerProps> = ({
  open,
  onClose,
  provider,
  credentials,
  models,
  chatSettings,
  initialFocusSection = 'general',
  onLatencyMeasured,
  onSaved,
}) => {
  const queryClient = useQueryClient();

  const credentialsSectionRef = useRef<HTMLDivElement>(null);
  const modelSectionRef = useRef<HTMLDivElement>(null);
  const initializedSessionKeyRef = useRef<string | null>(null);

  const isSecureTransport = isSecureTransportForSecret();

  // Saved IDs để chống tạo trùng khi thử lại hoặc lưu sau khi test
  const [savedProviderId, setSavedProviderId] = useState<string | null>(null);
  const [savedModelId, setSavedModelId] = useState<string | null>(null);

  // Thông tin kết nối chính
  const [name, setName] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [adapterType, setAdapterType] = useState('AnthropicMessages');

  // API Key (ProtectedApiKey mặc định, chỉ lưu tạm trong state và xóa ngay sau khi lưu / đóng)
  const [localCredentials, setLocalCredentials] = useState<AiCredentialDto[]>([]);
  const [selectedCredentialId, setSelectedCredentialId] = useState('');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [isEditingApiKey, setIsEditingApiKey] = useState(false);
  const [isSavingKey, setIsSavingKey] = useState(false);
  const [isEnablingKey, setIsEnablingKey] = useState(false);
  const [isRefreshingCreds, setIsRefreshingCreds] = useState(false);
  const [pendingConvertAction, setPendingConvertAction] =
    useState<PendingConvertAction | null>(null);

  // Kiểm tra kết nối & Lấy Model
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [connectionTestResult, setConnectionTestResult] =
    useState<TestAiConnectionResponseDto | null>(null);

  const [isDiscoveringModels, setIsDiscoveringModels] = useState(false);
  const [discoveryResult, setDiscoveryResult] =
    useState<DiscoverAiModelsResponseDto | null>(null);
  const [manualDiscoveryUnsupported, setManualDiscoveryUnsupported] = useState(false);
  const [selectedExternalModelId, setSelectedExternalModelId] = useState('');
  const [manualExternalModelId, setManualExternalModelId] = useState('');

  // Kiểm tra mô hình
  const [isTestingModel, setIsTestingModel] = useState(false);
  const [modelTestResult, setModelTestResult] = useState<TestAiModelResponseDto | null>(null);

  // Kích hoạt & Mặc định
  const [enableConnection, setEnableConnection] = useState(true);
  const [setAsDefault, setSetAsDefault] = useState(false);

  // Cấu hình nâng cao (mặc định thu gọn)
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [deploymentType, setDeploymentType] = useState('Cloud');
  const [providerCode, setProviderCode] = useState('');
  const [codeManuallyEdited, setCodeManuallyEdited] = useState(false);
  const [description, setDescription] = useState('');
  const [contextMessageLimit, setContextMessageLimit] = useState('20');
  const [maxOutputTokens, setMaxOutputTokens] = useState('4096');
  const [timeoutSeconds, setTimeoutSeconds] = useState('120');
  const [enableStreaming, setEnableStreaming] = useState(true);
  const [advancedChatSettingsDirty, setAdvancedChatSettingsDirty] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const isEditMode = Boolean(provider);

  const clearApiKeyState = () => {
    setApiKeyInput('');
    setShowApiKey(false);
  };

  const clearVerificationResults = () => {
    setConnectionTestResult(null);
    setModelTestResult(null);
  };

  // Xóa giá trị API Key khỏi state ngay khi đóng cửa sổ
  useEffect(() => {
    if (!open) {
      clearApiKeyState();
      setPendingConvertAction(null);
    }
  }, [open]);

  // Khởi tạo dữ liệu đúng 1 lần cho mỗi phiên mở Drawer.
  // Tránh reset mô hình đang chọn khi credentials/models/chatSettings refetch nền (VD: sau khi Kiểm tra mô hình).
  useEffect(() => {
    if (!open) {
      initializedSessionKeyRef.current = null;
      return;
    }

    const sessionKey = provider?.publicId ?? 'new';
    if (initializedSessionKeyRef.current === sessionKey) {
      return;
    }
    initializedSessionKeyRef.current = sessionKey;

    setFormError(null);
    setConnectionTestResult(null);
    setModelTestResult(null);
    setDiscoveryResult(null);
    setManualDiscoveryUnsupported(false);
    setShowAdvanced(false);
    clearApiKeyState();
    setPendingConvertAction(null);

    setContextMessageLimit(String(chatSettings?.contextMessageLimit ?? 20));
    setMaxOutputTokens(String(chatSettings?.maxOutputTokens ?? 4096));
    setTimeoutSeconds(String(chatSettings?.timeoutSeconds ?? 120));
    setEnableStreaming(chatSettings?.enableStreaming ?? true);
    setAdvancedChatSettingsDirty(false);

    if (provider) {
      setSavedProviderId(provider.publicId);
      setName(provider.name ?? '');
      setProviderCode(provider.code ?? '');
      setCodeManuallyEdited(true);
      setDeploymentType(provider.deploymentType || 'Cloud');
      setBaseUrl(provider.baseUrl ?? '');
      setAdapterType(provider.adapterType || 'AnthropicMessages');
      setDescription(provider.description ?? '');
      setEnableConnection(provider.isEnabled);

      const provCreds = credentials.filter((c) => c.providerPublicId === provider.publicId);
      setLocalCredentials(provCreds);

      const provModels = models.filter((m) => m.providerPublicId === provider.publicId);
      const isDefaultProvider =
        Boolean(chatSettings?.defaultModelPublicId) &&
        provModels.some((m) => sameGuid(m.publicId, chatSettings?.defaultModelPublicId));

      setSetAsDefault(isDefaultProvider);

      const defaultCred =
        (isDefaultProvider &&
          provCreds.find((c) => sameGuid(c.publicId, chatSettings?.defaultCredentialPublicId))) ||
        provCreds.find((c) => c.isEnabled && c.isUsable) ||
        provCreds.find((c) => c.isEnabled) ||
        provCreds[0];

      setSelectedCredentialId(defaultCred?.publicId ?? '');
      setIsEditingApiKey(!defaultCred?.hasConfiguredValue);

      const defaultModel =
        (isDefaultProvider &&
          provModels.find((m) => sameGuid(m.publicId, chatSettings?.defaultModelPublicId))) ||
        provModels.find((m) => m.isEnabled && m.modelType === 'Chat') ||
        provModels[0];

      setSavedModelId(defaultModel?.publicId ?? null);
      setSelectedExternalModelId(defaultModel?.externalModelId ?? '');
      setManualExternalModelId(defaultModel?.externalModelId ?? '');
    } else {
      setSavedProviderId(null);
      setSavedModelId(null);
      setName('');
      setProviderCode('');
      setCodeManuallyEdited(false);
      setDeploymentType('Cloud');
      setBaseUrl('');
      setAdapterType('AnthropicMessages');
      setDescription('');

      setLocalCredentials([]);
      setSelectedCredentialId('');
      setIsEditingApiKey(true);

      setSelectedExternalModelId('');
      setManualExternalModelId('');
      setEnableConnection(true);
      setSetAsDefault(false);
    }
  }, [open, provider, credentials, models, chatSettings]);

  // Cuộn tới vùng được chọn từ menu thao tác
  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      if (initialFocusSection === 'credentials') {
        credentialsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (initialFocusSection === 'model') {
        modelSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, [open, initialFocusSection]);

  const activeProviderId = savedProviderId ?? provider?.publicId ?? null;

  const providerModels = useMemo(() => {
    if (!activeProviderId) return [];
    return models.filter((m) => m.providerPublicId === activeProviderId);
  }, [models, activeProviderId]);

  const selectedCredential = useMemo(
    () => localCredentials.find((c) => c.publicId === selectedCredentialId) ?? null,
    [localCredentials, selectedCredentialId],
  );

  // Giữ nguyên protocol gốc nếu là provider cũ có adapterType ngoài 2 protocol chính
  const protocolOptions = useMemo(() => {
    const exists = SUPPORTED_PROTOCOL_OPTIONS.some((o) => o.value === adapterType);
    if (exists || !adapterType) return SUPPORTED_PROTOCOL_OPTIONS;
    const legacy = ADAPTER_TYPE_OPTIONS.find((o) => o.value === adapterType);
    return [
      ...SUPPORTED_PROTOCOL_OPTIONS,
      {
        value: adapterType,
        label: legacy ? `${legacy.label} (Hiện tại)` : `${adapterType} (Hiện tại)`,
      },
    ];
  }, [adapterType]);

  // Tổng hợp danh sách Model cho ModelPickerSelect
  const modelPickerOptions = useMemo<ModelPickerOption[]>(() => {
    const map = new Map<string, ModelPickerOption>();

    for (const m of discoveryResult?.models ?? []) {
      const extId = m.externalModelId?.trim();
      if (!extId) continue;
      map.set(extId, {
        externalModelId: extId,
        displayName: m.displayName?.trim() || extId,
        isImported: m.isImported,
        importedModelPublicId: m.importedModelPublicId,
        isVerified: m.isVerified,
      });
    }

    for (const existing of providerModels) {
      const extId = existing.externalModelId?.trim();
      if (!extId) continue;
      if (!map.has(extId)) {
        map.set(extId, {
          externalModelId: extId,
          displayName: existing.displayName?.trim() || extId,
          isImported: true,
          importedModelPublicId: existing.publicId,
          isVerified: false,
        });
      } else {
        const cur = map.get(extId)!;
        if (!cur.isImported) {
          map.set(extId, {
            ...cur,
            isImported: true,
            importedModelPublicId: existing.publicId,
          });
        }
      }
    }

    return Array.from(map.values());
  }, [discoveryResult, providerModels]);

  const effectiveExternalModelId = manualDiscoveryUnsupported
    ? manualExternalModelId.trim()
    : selectedExternalModelId.trim() || manualExternalModelId.trim();

  const validateProviderFields = (): string | null => {
    if (!name.trim()) return 'Vui lòng nhập tên kết nối AI.';
    if (!baseUrl.trim()) return 'Vui lòng nhập địa chỉ API (URL).';
    if (!/^https?:\/\//i.test(baseUrl.trim())) {
      return 'Địa chỉ API phải bắt đầu bằng http:// hoặc https://.';
    }
    const finalCode = (providerCode.trim() || generateProviderCode(name)).toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9_-]*$/.test(finalCode)) {
      return 'Mã kết nối trong Cấu hình nâng cao chỉ gồm chữ hoa (A-Z), số (0-9), dấu gạch ngang (-) và gạch dưới (_).';
    }
    return null;
  };

  const ensureProviderSaved = async (): Promise<string> => {
    const errMsg = validateProviderFields();
    if (errMsg) {
      throw new Error(errMsg);
    }

    const trimmedName = name.trim();
    const trimmedUrl = baseUrl.trim().replace(/\/+$/, '');
    const trimmedDesc = description.trim() || null;

    if (savedProviderId) {
      const updated = await aiSettingsService.updateProvider(savedProviderId, {
        name: trimmedName,
        adapterType,
        deploymentType,
        baseUrl: trimmedUrl,
        description: trimmedDesc,
      });
      setSavedProviderId(updated.publicId);
      return updated.publicId;
    }

    const finalCode = (providerCode.trim() || generateProviderCode(trimmedName)).toUpperCase();
    setProviderCode(finalCode);

    const created = await aiSettingsService.createProvider({
      code: finalCode,
      name: trimmedName,
      adapterType,
      deploymentType,
      baseUrl: trimmedUrl,
      description: trimmedDesc,
    });
    setSavedProviderId(created.publicId);
    toast.info('Đã lưu thông tin kết nối', 'Hệ thống giữ lại mã kết nối để tránh tạo trùng.');
    void queryClient.invalidateQueries({ queryKey: ['ai-settings-providers-all'] });
    return created.publicId;
  };

  const refreshCredentialsForProvider = async (provId: string, preferredCredId?: string) => {
    setIsRefreshingCreds(true);
    try {
      const res = await aiSettingsService.getAllCredentials(provId);
      const items = res.items ?? [];
      setLocalCredentials(items);
      if (preferredCredId && items.some((c) => c.publicId === preferredCredId)) {
        setSelectedCredentialId(preferredCredId);
      } else if (
        selectedCredentialId &&
        items.some((c) => c.publicId === selectedCredentialId)
      ) {
        // giữ nguyên khóa đang chọn
      } else if (items.length > 0) {
        setSelectedCredentialId(items[0].publicId);
      }
      void queryClient.invalidateQueries({ queryKey: ['ai-settings-credentials-all'] });
    } catch (err) {
      toast.error(
        'Không thể làm mới trạng thái khóa',
        getAiSettingsErrorMessage(err, 'Vui lòng thử lại.'),
      );
    } finally {
      setIsRefreshingCreds(false);
    }
  };

  const upsertCredentialInLocalList = (updatedCred: AiCredentialDto) => {
    setLocalCredentials((prev) => {
      const exists = prev.some((c) => c.publicId === updatedCred.publicId);
      if (exists) {
        return prev.map((c) => (c.publicId === updatedCred.publicId ? updatedCred : c));
      }
      return [updatedCred, ...prev];
    });
    setSelectedCredentialId(updatedCred.publicId);
    void queryClient.invalidateQueries({ queryKey: ['ai-settings-credentials-all'] });
  };

  /**
   * Tạo Credential ProtectedApiKey mặc định (nếu chưa có) và lưu API Key qua /secret.
   * Không tự động chuyển đổi từ SecretReference khi người dùng chưa xác nhận.
   */
  const ensureCredentialAndSaveSecret = async (
    provId: string,
    options: { allowConvertFromSecretReference: boolean },
  ): Promise<AiCredentialDto> => {
    const trimmedKey = apiKeyInput.trim();
    let currentCred = localCredentials.find((c) => c.publicId === selectedCredentialId) ?? null;

    if (!currentCred) {
      const autoName = name.trim() ? `Khóa chính - ${name.trim()}` : 'Khóa chính';
      currentCred = await aiSettingsService.createCredential({
        providerPublicId: provId,
        name: autoName,
        credentialType: 'ProtectedApiKey',
        isEnabled: true,
        expiresAt: null,
      });
      upsertCredentialInLocalList(currentCred);
    }

    if (trimmedKey) {
      if (!isSecureTransport) {
        throw new Error(INSECURE_SECRET_TRANSPORT_MESSAGE);
      }

      const isFromSecretRef = currentCred.credentialType === 'SecretReference';
      if (isFromSecretRef && !options.allowConvertFromSecretReference) {
        throw new Error('CONVERT_CONFIRMATION_REQUIRED');
      }

      const savedCred = await aiSettingsService.updateCredentialSecret(
        currentCred.publicId,
        trimmedKey,
        isFromSecretRef,
      );
      clearApiKeyState();
      setIsEditingApiKey(false);
      upsertCredentialInLocalList(savedCred);
      return savedCred;
    }

    return currentCred;
  };

  const requiresConvertConfirmation = (): boolean =>
    Boolean(
      apiKeyInput.trim() &&
        isSecureTransport &&
        selectedCredential?.credentialType === 'SecretReference',
    );

  const handleEnableSelectedCredential = async () => {
    if (!selectedCredential) return;
    setFormError(null);
    setIsEnablingKey(true);
    try {
      const updated = await aiSettingsService.updateCredentialStatus(
        selectedCredential.publicId,
        true,
      );
      upsertCredentialInLocalList(updated);
      toast.success('Đã kích hoạt khóa kết nối');
    } catch (err) {
      setFormError(getAiSettingsErrorMessage(err, 'Không thể kích hoạt khóa kết nối.'));
    } finally {
      setIsEnablingKey(false);
    }
  };

  const handleSaveApiKeyOnly = async (allowConvertFromSecretReference = false) => {
    setFormError(null);
    if (!isSecureTransport) {
      setFormError(INSECURE_SECRET_TRANSPORT_MESSAGE);
      return;
    }
    if (!apiKeyInput.trim()) {
      setFormError('Vui lòng nhập hoặc dán API Key trước khi lưu.');
      return;
    }

    if (!allowConvertFromSecretReference && requiresConvertConfirmation()) {
      setPendingConvertAction('save-key');
      return;
    }

    setIsSavingKey(true);
    try {
      const provId = await ensureProviderSaved();
      await ensureCredentialAndSaveSecret(provId, {
        allowConvertFromSecretReference,
      });
      clearVerificationResults();
      toast.success('Đã lưu API Key an toàn');
    } catch (err) {
      setFormError(getAiSettingsErrorMessage(err, 'Không thể lưu API Key.'));
    } finally {
      setIsSavingKey(false);
    }
  };

  const ensureProviderAndCredential = async (
    allowConvertFromSecretReference = false,
  ): Promise<{
    provId: string;
    cred: AiCredentialDto;
  }> => {
    const provId = await ensureProviderSaved();
    const cred = await ensureCredentialAndSaveSecret(provId, {
      allowConvertFromSecretReference,
    });
    return { provId, cred };
  };

  const handleDiscoverModels = async (provIdOverride?: string, credIdOverride?: string) => {
    setFormError(null);
    setIsDiscoveringModels(true);
    try {
      let provId = provIdOverride;
      let credId = credIdOverride;

      if (!provId || !credId) {
        if (requiresConvertConfirmation()) {
          setPendingConvertAction('test-connection');
          return;
        }
        const ensured = await ensureProviderAndCredential(false);
        provId = ensured.provId;
        credId = ensured.cred.publicId;
        if (
          ensured.cred.credentialType !== 'NoAuth' &&
          !ensured.cred.hasConfiguredValue
        ) {
          setFormError('Vui lòng nhập và lưu API Key trước khi lấy danh sách mô hình.');
          return;
        }
      }

      const res = await aiSettingsService.discoverModels({
        providerPublicId: provId,
        credentialPublicId: credId,
      });
      setDiscoveryResult(res);

      if (!res.supportsModelDiscovery || res.errorCode === 'MODEL_DISCOVERY_NOT_SUPPORTED') {
        setManualDiscoveryUnsupported(true);
        toast.info(
          'Cần nhập mã mô hình thủ công',
          getConnectionErrorMessage(res.errorCode, res.message),
        );
      } else {
        setManualDiscoveryUnsupported(false);
        const list = res.models ?? [];
        if (list.length === 0) {
          toast.info('Không tìm thấy mô hình nào từ nhà cung cấp');
        } else {
          toast.success(`Đã tải ${list.length} mô hình từ nhà cung cấp`);
          if (!selectedExternalModelId && list[0]?.externalModelId) {
            setSelectedExternalModelId(list[0].externalModelId);
          }
        }
      }
    } catch (err) {
      setFormError(getAiSettingsErrorMessage(err, 'Không thể lấy danh sách mô hình AI.'));
    } finally {
      setIsDiscoveringModels(false);
    }
  };

  const handleTestConnection = async (allowConvertFromSecretReference = false) => {
    setFormError(null);

    if (!allowConvertFromSecretReference && requiresConvertConfirmation()) {
      setPendingConvertAction('test-connection');
      return;
    }

    setIsTestingConnection(true);
    setConnectionTestResult(null);

    try {
      const { provId, cred } = await ensureProviderAndCredential(allowConvertFromSecretReference);

      if (cred.credentialType !== 'NoAuth' && !cred.hasConfiguredValue) {
        setFormError('Vui lòng nhập và lưu API Key trước khi kiểm tra kết nối.');
        return;
      }

      const res = await aiSettingsService.testConnection({
        providerPublicId: provId,
        credentialPublicId: cred.publicId,
      });

      setConnectionTestResult(res);

      if (res.connectionStatus === 'REQUIRES_MODEL_TEST') {
        toast.info('Nhà cung cấp cần kiểm tra trực tiếp bằng một mô hình AI.');
      } else if (res.success) {
        toast.success('Kiểm tra kết nối thành công', `Độ trễ: ${res.latencyMs} ms`);
        onLatencyMeasured?.(provId, res.latencyMs);
      } else {
        toast.error(
          'Kiểm tra kết nối thất bại',
          getConnectionErrorMessage(res.errorCode, res.message),
        );
      }

      if (res.supportsModelDiscovery) {
        void handleDiscoverModels(provId, cred.publicId);
      } else if (res.errorCode === 'MODEL_DISCOVERY_NOT_SUPPORTED') {
        setManualDiscoveryUnsupported(true);
      }

      void refreshCredentialsForProvider(provId, cred.publicId);
    } catch (err) {
      setFormError(getAiSettingsErrorMessage(err, 'Không thể kiểm tra kết nối.'));
    } finally {
      setIsTestingConnection(false);
    }
  };

  const handleTestModel = async () => {
    setFormError(null);
    if (!effectiveExternalModelId) {
      setFormError('Vui lòng chọn hoặc nhập mã mô hình trước khi kiểm tra.');
      return;
    }

    if (requiresConvertConfirmation()) {
      setFormError('Vui lòng lưu chuyển đổi API Key trước khi kiểm tra mô hình.');
      return;
    }

    setIsTestingModel(true);
    setModelTestResult(null);

    try {
      const { provId, cred } = await ensureProviderAndCredential(false);

      if (cred.credentialType !== 'NoAuth' && !cred.hasConfiguredValue) {
        setFormError('Vui lòng nhập và lưu API Key trước khi kiểm tra mô hình.');
        return;
      }

      const res = await aiSettingsService.testModel({
        providerPublicId: provId,
        credentialPublicId: cred.publicId,
        externalModelId: effectiveExternalModelId,
      });
      setModelTestResult(res);

      if (res.success) {
        toast.success('Kiểm tra mô hình thành công', `Độ trễ: ${res.latencyMs} ms`);
        onLatencyMeasured?.(provId, res.latencyMs);
      } else {
        toast.error(
          'Kiểm tra mô hình thất bại',
          getConnectionErrorMessage(res.errorCode, res.message),
        );
      }
      void refreshCredentialsForProvider(provId, cred.publicId);
    } catch (err) {
      setFormError(getAiSettingsErrorMessage(err, 'Không thể kiểm tra mô hình AI.'));
    } finally {
      setIsTestingModel(false);
    }
  };

  const executeSaveConnection = async (allowConvertFromSecretReference: boolean) => {
    setFormError(null);

    const ctxLimit = Number(contextMessageLimit);
    const maxOut = Number(maxOutputTokens);
    const timeout = Number(timeoutSeconds);

    if (!Number.isFinite(ctxLimit) || ctxLimit < 1 || ctxLimit > 100) {
      setFormError('Số tin nhắn ngữ cảnh trong Cấu hình nâng cao phải từ 1 đến 100.');
      setShowAdvanced(true);
      return;
    }
    if (!Number.isFinite(maxOut) || maxOut < 64 || maxOut > 128000) {
      setFormError('Giới hạn token trả lời trong Cấu hình nâng cao phải từ 64 đến 128000.');
      setShowAdvanced(true);
      return;
    }
    if (!Number.isFinite(timeout) || timeout < 10 || timeout > 300) {
      setFormError('Thời gian chờ trong Cấu hình nâng cao phải từ 10 đến 300 giây.');
      setShowAdvanced(true);
      return;
    }

    if (!allowConvertFromSecretReference && requiresConvertConfirmation()) {
      setPendingConvertAction('save-connection');
      return;
    }

    setIsSaving(true);
    let currentStep = 'Lưu thông tin kết nối';
    let providerAndModelSaved = false;
    let defaultUpdated = false;

    try {
      // Bước 1: Lưu Provider
      currentStep = 'Bước 1 (Lưu thông tin kết nối)';
      const provId = await ensureProviderSaved();

      // Bước 2: Lưu Credential ProtectedApiKey và API Key (chỉ gọi /secret khi người dùng có nhập Key mới)
      currentStep = 'Bước 2 (Lưu thông tin khóa & API Key)';
      const cred = await ensureCredentialAndSaveSecret(provId, {
        allowConvertFromSecretReference,
      });

      // Bước 3: Xác định & lưu Model được chọn để có PublicId hợp lệ trong Backend
      let targetModelId: string | null = null;
      if (effectiveExternalModelId) {
        currentStep = 'Bước 3 (Lưu mô hình AI)';
        const discoveredMatch = discoveryResult?.models?.find(
          (m) => m.externalModelId?.trim() === effectiveExternalModelId,
        );
        let existingModel = providerModels.find(
          (m) => m.externalModelId?.trim() === effectiveExternalModelId,
        );

        if (discoveredMatch?.isImported && discoveredMatch.importedModelPublicId) {
          targetModelId = discoveredMatch.importedModelPublicId;
        } else if (existingModel) {
          targetModelId = existingModel.publicId;
        } else {
          // Làm mới danh sách model từ Backend để tránh tạo trùng do cache cũ
          const latestModelsRes = await aiSettingsService.getAllModels();
          existingModel = (latestModelsRes.items ?? []).find(
            (m) =>
              m.providerPublicId === provId &&
              m.externalModelId?.trim() === effectiveExternalModelId,
          );
          if (existingModel) {
            targetModelId = existingModel.publicId;
          } else {
            const createdModel = await aiSettingsService.createModel({
              providerPublicId: provId,
              displayName: discoveredMatch?.displayName?.trim() || effectiveExternalModelId,
              externalModelId: effectiveExternalModelId,
              modelType: 'Chat',
              description: null,
              contextWindow: null,
              maxOutputTokens: null,
              supportsStreaming: true,
              supportsVision: false,
              supportsTools: false,
              isEnabled: false,
            });
            targetModelId = createdModel.publicId;
          }
        }
        setSavedModelId(targetModelId);
      } else {
        targetModelId = savedModelId;
      }

      // Bước 4: Kích hoạt Provider TRƯỚC khi kích hoạt Model
      currentStep = 'Bước 4 (Cập nhật trạng thái kích hoạt kết nối)';
      await aiSettingsService.updateProviderStatus(provId, enableConnection);

      // Bước 5: Kích hoạt Credential & Model hợp lệ
      if (enableConnection) {
        currentStep = 'Bước 5 (Kích hoạt khóa kết nối và mô hình)';
        if (!cred.isEnabled && !cred.isExpired) {
          await aiSettingsService.updateCredentialStatus(cred.publicId, true);
        }
        if (targetModelId) {
          await aiSettingsService.updateModelStatus(targetModelId, true);
        }
      }

      providerAndModelSaved = true;

      // Bước 6: Cập nhật mặc định (CHỈ khi người quản trị chọn Đặt làm mặc định)
      if (setAsDefault) {
        if (!targetModelId) {
          throw new Error('Vui lòng chọn hoặc nhập một mô hình AI trước khi đặt làm mặc định.');
        }

        currentStep = 'Bước 6 (Đọc cấu hình Chat hiện tại)';
        const latestChatSettings = await aiSettingsService.getChatSettings();

        const defaultChanged =
          !sameGuid(latestChatSettings.defaultModelPublicId, targetModelId) ||
          !sameGuid(latestChatSettings.defaultCredentialPublicId, cred.publicId);

        if (defaultChanged || advancedChatSettingsDirty) {
          currentStep = 'Bước 6 (Cập nhật mô hình mặc định hệ thống)';
          await aiSettingsService.updateChatSettings({
            defaultModelPublicId: targetModelId,
            defaultCredentialPublicId: cred.publicId,
            fallbackModelPublicId: latestChatSettings.fallbackModelPublicId ?? null,
            fallbackCredentialPublicId: latestChatSettings.fallbackCredentialPublicId ?? null,
            contextMessageLimit: advancedChatSettingsDirty
              ? ctxLimit
              : latestChatSettings.contextMessageLimit,
            maxOutputTokens: advancedChatSettingsDirty
              ? maxOut
              : latestChatSettings.maxOutputTokens,
            timeoutSeconds: advancedChatSettingsDirty
              ? timeout
              : latestChatSettings.timeoutSeconds,
            enableStreaming: advancedChatSettingsDirty
              ? enableStreaming
              : latestChatSettings.enableStreaming,
            allowUserModelSelection: latestChatSettings.allowUserModelSelection,
          });

          currentStep = 'Bước 6 (Đối chiếu mô hình mặc định sau khi lưu)';
          const verifiedChatSettings = await aiSettingsService.getChatSettings();
          const isMatched =
            sameGuid(verifiedChatSettings.defaultModelPublicId, targetModelId) &&
            sameGuid(verifiedChatSettings.defaultCredentialPublicId, cred.publicId);

          if (!isMatched) {
            setFormError(
              'Đã lưu thông tin kết nối và mô hình, nhưng hệ thống đối chiếu sau khi lưu cho thấy mô hình mặc định chưa được cập nhật đúng với lựa chọn của bạn. Vui lòng kiểm tra lại.',
            );
            toast.error(
              'Chưa cập nhật được mô hình mặc định',
              'Thông tin kết nối đã được lưu, nhưng mô hình mặc định trên máy chủ chưa khớp với lựa chọn mới.',
            );
            await invalidateAllAiDefaultRelatedQueries(queryClient);
            return;
          }

          defaultUpdated = true;
        }
      }

      // Bước 7: Đồng bộ lại toàn bộ dữ liệu liên quan (Kết nối AI, Cấu hình nâng cao, Trạng thái sẵn sàng, Quản lý trợ lý AI)
      await invalidateAllAiDefaultRelatedQueries(queryClient);

      clearApiKeyState();
      setAdvancedChatSettingsDirty(false);
      toast.success(
        isEditMode ? 'Đã cập nhật kết nối AI' : 'Đã lưu kết nối AI mới',
        setAsDefault
          ? defaultUpdated
            ? 'Đã cập nhật và xác nhận mô hình mặc định cho toàn hệ thống.'
            : 'Kết nối này đang được sử dụng làm mặc định của hệ thống.'
          : undefined,
      );
      onSaved?.();
      onClose();
    } catch (err) {
      const msg = getAiSettingsErrorMessage(err, 'Thao tác lưu bị gián đoạn.');
      if (providerAndModelSaved && setAsDefault) {
        setFormError(
          `Thông tin kết nối và mô hình đã được lưu thành công, nhưng cập nhật mô hình mặc định chưa thành công (${currentStep}): ${msg}`,
        );
        toast.warning(
          'Cập nhật mô hình mặc định thất bại',
          'Kết nối và mô hình đã lưu, nhưng mô hình mặc định chưa được thay đổi.',
        );
        await invalidateAllAiDefaultRelatedQueries(queryClient);
      } else {
        setFormError(`Thất bại tại ${currentStep}: ${msg}`);
        void Promise.all([
          queryClient.invalidateQueries({ queryKey: ['ai-settings-providers-all'] }),
          queryClient.invalidateQueries({ queryKey: ['ai-settings-credentials-all'] }),
          queryClient.invalidateQueries({ queryKey: ['ai-settings-models-all'] }),
        ]);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveConnection = (e: React.FormEvent) => {
    e.preventDefault();
    void executeSaveConnection(false);
  };

  const handleConfirmConvertSecret = () => {
    const action = pendingConvertAction;
    setPendingConvertAction(null);
    if (action === 'save-key') {
      void handleSaveApiKeyOnly(true);
    } else if (action === 'test-connection') {
      void handleTestConnection(true);
    } else if (action === 'save-connection') {
      void executeSaveConnection(true);
    }
  };

  const hasSavedKey = Boolean(selectedCredential?.hasConfiguredValue);
  const canRunRemoteCheck = Boolean(
    selectedCredential?.credentialType === 'NoAuth' ||
      hasSavedKey ||
      (apiKeyInput.trim() && isSecureTransport),
  );

  return (
    <>
      <Drawer
        open={open}
        onClose={() => !isSaving && !isSavingKey && onClose()}
        title={
          isEditMode
            ? `Chỉnh sửa kết nối: ${provider?.name || provider?.code}`
            : 'Thêm kết nối AI mới'
        }
        description="Nhập thông tin kết nối, API Key và chọn mô hình AI sử dụng trong hệ thống."
        widthClassName="max-w-3xl"
        footer={
          <>
            <Button
              variant="outline"
              onClick={onClose}
              disabled={isSaving || isSavingKey}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              form="connection-editor-form"
              variant="primary"
              isLoading={isSaving}
              disabled={isSavingKey}
              leftIcon={<Save className="h-4 w-4" />}
            >
              Lưu kết nối
            </Button>
          </>
        }
      >
        <form id="connection-editor-form" onSubmit={handleSaveConnection} className="space-y-6">
          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-danger dark:border-red-900/60 dark:bg-red-950/40"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="whitespace-normal break-words">{formError}</span>
            </div>
          )}

          {/* 1. THÔNG TIN KẾT NỐI */}
          <section className="space-y-4 rounded-xl border border-border bg-background/50 p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-content-primary">1. Thông tin kết nối</h3>
                <p className="text-xs text-content-secondary">
                  Khai báo tên hiển thị, địa chỉ API và giao thức kết nối của dịch vụ AI.
                </p>
              </div>
              {provider && !provider.isAdapterImplemented && (
                <Badge variant="warning">Chưa hỗ trợ bộ kết nối</Badge>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Tên kết nối"
                required
                value={name}
                onChange={(e) => {
                  const nextName = e.target.value;
                  setName(nextName);
                  if (!isEditMode && !codeManuallyEdited) {
                    setProviderCode(generateProviderCode(nextName));
                  }
                }}
                placeholder="Ví dụ: Claude Nghimmo, OpenAI Công ty"
              />
              <Select
                label="Giao thức kết nối"
                value={adapterType}
                onChange={(val) => {
                  setAdapterType(val);
                  clearVerificationResults();
                }}
                options={protocolOptions}
                hint="Ví dụ: CLAUDE NGHIMMO sử dụng Tương thích Claude."
              />
            </div>

            <Input
              label="Địa chỉ API"
              required
              value={baseUrl}
              onChange={(e) => {
                setBaseUrl(e.target.value);
                clearVerificationResults();
              }}
              placeholder="https://api.nghimmo.com"
              hint="Địa chỉ gốc do nhà cung cấp AI cung cấp."
            />
          </section>

          {/* 2. API KEY & KIỂM TRA KẾT NỐI */}
          <section
            ref={credentialsSectionRef}
            className="space-y-4 rounded-xl border border-border bg-background/50 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-content-primary">
                  <KeyRound className="h-4 w-4 text-primary" />
                  <span>2. API Key</span>
                </h3>
                <p className="text-xs text-content-secondary">
                  API Key được mã hóa và lưu trực tiếp trong hệ thống V-AI.
                </p>
              </div>

              {activeProviderId && localCredentials.length > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  isLoading={isRefreshingCreds}
                  onClick={() => void refreshCredentialsForProvider(activeProviderId)}
                  leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                >
                  Làm mới
                </Button>
              )}
            </div>

            {/* Chỉ hiển thị danh sách chọn nếu Provider có từ 2 khóa trở lên */}
            {localCredentials.length > 1 && (
              <Select
                label="Khóa đang sử dụng"
                value={selectedCredentialId}
                onChange={(val) => {
                  setSelectedCredentialId(val);
                  const found = localCredentials.find((c) => c.publicId === val);
                  setIsEditingApiKey(!found?.hasConfiguredValue);
                  clearApiKeyState();
                  clearVerificationResults();
                }}
                options={localCredentials.map((c) => ({
                  value: c.publicId,
                  label: `${c.name || 'Khóa chính'}${c.maskedHint ? ` (${c.maskedHint})` : ''}`,
                }))}
              />
            )}

            {/* Cảnh báo khi đang chạy HTTP LAN không an toàn cho truyền secret */}
            {!isSecureTransport && (
              <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
                <Lock className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="space-y-0.5">
                  <p className="font-semibold">{INSECURE_SECRET_TRANSPORT_MESSAGE}</p>
                  <p className="text-[11px] opacity-90">
                    Môi trường hiện tại đang sử dụng HTTP nội bộ nên thao tác nhập và gửi API Key
                    được tạm khóa để đảm bảo an toàn.
                  </p>
                </div>
              </div>
            )}

            {/* Trạng thái đã có API Key (hiển thị maskedHint + nút Thay đổi API Key) */}
            {selectedCredential && hasSavedKey && !isEditingApiKey ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface px-3.5 py-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="success">Đã thiết lập API Key</Badge>
                    {selectedCredential.isUsable && (
                      <Badge variant="primary">Sẵn sàng sử dụng</Badge>
                    )}
                    {selectedCredential.isExpired && <Badge variant="danger">Đã hết hạn</Badge>}
                    {!selectedCredential.isEnabled && <Badge variant="default">Đang tắt</Badge>}
                    {selectedCredential.isLiveConnectionVerified && (
                      <Badge variant="success">Đã xác minh kết nối</Badge>
                    )}
                  </div>
                  <div className="text-xs text-content-secondary">
                    Mã nhận diện:{' '}
                    <span className="font-mono font-semibold text-content-primary">
                      {selectedCredential.maskedHint || '••••••••'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!selectedCredential.isEnabled && !selectedCredential.isExpired && (
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      isLoading={isEnablingKey}
                      disabled={isSaving || isSavingKey}
                      onClick={() => void handleEnableSelectedCredential()}
                    >
                      Kích hoạt khóa
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!isSecureTransport || isEnablingKey}
                    onClick={() => {
                      clearApiKeyState();
                      setIsEditingApiKey(true);
                    }}
                  >
                    Thay đổi API Key
                  </Button>
                </div>
              </div>
            ) : (
              /* Ô nhập API Key trực tiếp */
              <div className="space-y-2.5">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                  <div className="flex-1">
                    <Input
                      label={hasSavedKey ? 'Nhập API Key mới' : 'API Key'}
                      type={showApiKey ? 'text' : 'password'}
                      autoComplete="new-password"
                      spellCheck={false}
                      disabled={!isSecureTransport || isSavingKey || isSaving}
                      value={apiKeyInput}
                      onChange={(e) => {
                        setApiKeyInput(e.target.value);
                        clearVerificationResults();
                      }}
                      placeholder={
                        isSecureTransport
                          ? 'Dán API Key vào đây (ví dụ: sk-...)'
                          : 'Cần HTTPS để nhập API Key'
                      }
                      rightElement={
                        <button
                          type="button"
                          disabled={!isSecureTransport}
                          onClick={() => setShowApiKey((prev) => !prev)}
                          aria-label={showApiKey ? 'Ẩn API Key' : 'Hiện API Key'}
                          className="rounded p-1 text-content-secondary hover:bg-background hover:text-content-primary disabled:opacity-40"
                        >
                          {showApiKey ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      }
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    {hasSavedKey && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isSavingKey || isSaving}
                        onClick={() => {
                          clearApiKeyState();
                          setIsEditingApiKey(false);
                        }}
                      >
                        Hủy đổi
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      isLoading={isSavingKey}
                      disabled={!isSecureTransport || !apiKeyInput.trim() || isSaving}
                      onClick={() => void handleSaveApiKeyOnly(false)}
                    >
                      Lưu API Key
                    </Button>
                  </div>
                </div>

                {selectedCredential?.credentialType === 'SecretReference' && (
                  <p className="text-[11px] text-content-secondary">
                    Khóa hiện tại đang dùng tham chiếu cấu hình cũ. Nhập API Key mới nếu bạn muốn
                    chuyển sang lưu mã hóa trực tiếp trong V-AI.
                  </p>
                )}
              </div>
            )}

            {/* Nút Kiểm tra kết nối */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
              <div className="text-xs text-content-secondary">
                Kiểm tra kết nối sẽ tự động lưu thông tin kết nối hiện tại nếu chưa lưu.
              </div>
              <Button
                type="button"
                variant="outline"
                isLoading={isTestingConnection}
                disabled={isTestingConnection || isSaving || isSavingKey || !canRunRemoteCheck}
                onClick={() => void handleTestConnection(false)}
                leftIcon={<Play className="h-4 w-4 text-primary" />}
              >
                Kiểm tra kết nối
              </Button>
            </div>

            {connectionTestResult && (
              <div
                className={
                  connectionTestResult.connectionStatus === 'REQUIRES_MODEL_TEST'
                    ? 'rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200'
                    : connectionTestResult.success
                      ? 'rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-200'
                      : 'rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-danger dark:border-red-900/60 dark:bg-red-950/40'
                }
              >
                <div className="flex items-start gap-2">
                  {connectionTestResult.connectionStatus === 'REQUIRES_MODEL_TEST' ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : connectionTestResult.success ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <div className="space-y-1">
                    <div className="font-semibold">
                      {connectionTestResult.connectionStatus === 'REQUIRES_MODEL_TEST'
                        ? 'Nhà cung cấp cần kiểm tra trực tiếp bằng một mô hình AI.'
                        : connectionTestResult.success
                          ? `Kết nối thành công (${connectionTestResult.latencyMs} ms)`
                          : getConnectionErrorMessage(
                              connectionTestResult.errorCode,
                              connectionTestResult.message,
                            )}
                    </div>
                    {connectionTestResult.message &&
                      connectionTestResult.connectionStatus !== 'REQUIRES_MODEL_TEST' && (
                        <div className="opacity-90">{connectionTestResult.message}</div>
                      )}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* 3. MÔ HÌNH SỬ DỤNG & KIỂM TRA MÔ HÌNH */}
          <section
            ref={modelSectionRef}
            className="space-y-4 rounded-xl border border-border bg-background/50 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-content-primary">
                  <Cpu className="h-4 w-4 text-primary" />
                  <span>3. Mô hình sử dụng</span>
                </h3>
                <p className="text-xs text-content-secondary">
                  Lấy danh sách mô hình từ nhà cung cấp hoặc chọn mô hình đã lưu.
                </p>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                isLoading={isDiscoveringModels}
                disabled={isDiscoveringModels || isSaving || isSavingKey || !canRunRemoteCheck}
                onClick={() => void handleDiscoverModels()}
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              >
                {discoveryResult ? 'Làm mới danh sách' : 'Lấy danh sách mô hình'}
              </Button>
            </div>

            {!manualDiscoveryUnsupported ? (
              <ModelPickerSelect
                label="Chọn mô hình AI"
                options={modelPickerOptions}
                value={selectedExternalModelId}
                onChange={(extId) => {
                  setSelectedExternalModelId(extId);
                  setManualExternalModelId(extId);
                  setModelTestResult(null);
                }}
                loading={isDiscoveringModels}
                placeholder="Chọn mô hình hoặc bấm 'Lấy danh sách mô hình'..."
                emptyText="Chưa có danh sách mô hình. Hãy bấm 'Lấy danh sách mô hình'."
              />
            ) : (
              <Input
                label="Mã mô hình do nhà cung cấp cung cấp"
                value={manualExternalModelId}
                onChange={(e) => {
                  setManualExternalModelId(e.target.value);
                  setModelTestResult(null);
                }}
                placeholder="Ví dụ: claude-3-7-sonnet-20250219 hoặc gpt-4o-mini"
                hint="Nhà cung cấp này không hỗ trợ tự động liệt kê mô hình. Vui lòng nhập chính xác mã mô hình."
              />
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
              <div className="text-[11px] text-content-secondary">
                Thao tác này có thể sử dụng một lượng nhỏ token.
              </div>
              <Button
                type="button"
                variant="outline"
                isLoading={isTestingModel}
                disabled={
                  isTestingModel ||
                  isSaving ||
                  isSavingKey ||
                  !effectiveExternalModelId ||
                  !canRunRemoteCheck
                }
                onClick={() => void handleTestModel()}
                leftIcon={<Sparkles className="h-4 w-4 text-primary" />}
              >
                Kiểm tra mô hình
              </Button>
            </div>

            {modelTestResult && (
              <div
                className={
                  modelTestResult.success
                    ? 'rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-200'
                    : 'rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-danger dark:border-red-900/60 dark:bg-red-950/40'
                }
              >
                <div className="flex items-start gap-2">
                  {modelTestResult.success ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="font-semibold">
                      {modelTestResult.success
                        ? `Mô hình hoạt động tốt (${modelTestResult.latencyMs} ms)`
                        : getConnectionErrorMessage(
                            modelTestResult.errorCode,
                            modelTestResult.message,
                          )}
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] opacity-90">
                      <span>
                        Mô hình:{' '}
                        <strong className="font-mono">
                          {modelTestResult.externalModelId || effectiveExternalModelId}
                        </strong>
                      </span>
                      {modelTestResult.inputTokens !== null &&
                        modelTestResult.inputTokens !== undefined && (
                          <span>Token đầu vào: {modelTestResult.inputTokens}</span>
                        )}
                      {modelTestResult.outputTokens !== null &&
                        modelTestResult.outputTokens !== undefined && (
                          <span>Token đầu ra: {modelTestResult.outputTokens}</span>
                        )}
                    </div>
                    {!modelTestResult.success && modelTestResult.message && (
                      <div className="text-[11px] opacity-90">{modelTestResult.message}</div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* 4. KÍCH HOẠT & MẶC ĐỊNH */}
          <section className="space-y-4 rounded-xl border border-border bg-background/50 p-4">
            <h3 className="text-sm font-bold text-content-primary">4. Trạng thái sử dụng</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Switch
                checked={enableConnection}
                onCheckedChange={setEnableConnection}
                disabled={Boolean(provider && !provider.isAdapterImplemented)}
                label="Kích hoạt"
                description="Cho phép hệ thống V-AI sử dụng kết nối này."
              />
              <Switch
                checked={setAsDefault}
                onCheckedChange={setSetAsDefault}
                label="Đặt làm mặc định"
                description="Sử dụng mô hình và khóa của kết nối này cho Chat toàn hệ thống."
              />
            </div>
          </section>

          {/* 5. CẤU HÌNH NÂNG CAO (MẶC ĐỊNH THU GỌN) */}
          <section className="rounded-xl border border-border bg-background/50">
            <button
              type="button"
              onClick={() => setShowAdvanced((prev) => !prev)}
              className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-content-primary hover:bg-surface/60"
            >
              <span>Cấu hình nâng cao (Hình thức triển khai, Mã nội bộ, Thông số hội thoại)</span>
              {showAdvanced ? (
                <ChevronUp className="h-4 w-4 text-content-secondary" />
              ) : (
                <ChevronDown className="h-4 w-4 text-content-secondary" />
              )}
            </button>

            {showAdvanced && (
              <div className="space-y-4 border-t border-border p-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Select
                    label="Hình thức kết nối"
                    value={deploymentType}
                    onChange={setDeploymentType}
                    options={CONNECTION_DEPLOYMENT_OPTIONS}
                  />
                  <Input
                    label="Mã kết nối nội bộ"
                    value={providerCode}
                    disabled={isEditMode || Boolean(savedProviderId)}
                    onChange={(e) => {
                      setCodeManuallyEdited(true);
                      setProviderCode(e.target.value.toUpperCase());
                    }}
                    hint={
                      isEditMode || savedProviderId
                        ? 'Không thể thay đổi mã của kết nối đã tồn tại.'
                        : 'Tự động sinh từ tên kết nối; chỉ chỉnh sửa khi cần.'
                    }
                  />
                </div>

                <Switch
                  checked={enableStreaming}
                  onCheckedChange={(checked) => {
                    setEnableStreaming(checked);
                    setAdvancedChatSettingsDirty(true);
                  }}
                  label="Trả lời từng phần (Streaming)"
                  description="Hiển thị câu trả lời theo thời gian thực nếu mô hình hỗ trợ."
                />

                <Textarea
                  label="Mô tả kết nối"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ghi chú nội bộ về mục đích sử dụng kết nối này..."
                />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <Input
                    label="Số tin nhắn ngữ cảnh (1–100)"
                    type="number"
                    min={1}
                    max={100}
                    value={contextMessageLimit}
                    onChange={(e) => {
                      setContextMessageLimit(e.target.value);
                      setAdvancedChatSettingsDirty(true);
                    }}
                  />
                  <Input
                    label="Giới hạn token trả lời (64–128000)"
                    type="number"
                    min={64}
                    max={128000}
                    value={maxOutputTokens}
                    onChange={(e) => {
                      setMaxOutputTokens(e.target.value);
                      setAdvancedChatSettingsDirty(true);
                    }}
                  />
                  <Input
                    label="Thời gian chờ (10–300 giây)"
                    type="number"
                    min={10}
                    max={300}
                    value={timeoutSeconds}
                    onChange={(e) => {
                      setTimeoutSeconds(e.target.value);
                      setAdvancedChatSettingsDirty(true);
                    }}
                  />
                </div>
              </div>
            )}
          </section>
        </form>
      </Drawer>

      <ConfirmDialog
        open={Boolean(pendingConvertAction)}
        onClose={() => setPendingConvertAction(null)}
        onConfirm={handleConfirmConvertSecret}
        title="Xác nhận chuyển đổi hình thức khóa"
        description="Bạn muốn chuyển sang sử dụng khóa API được mã hóa và lưu trong hệ thống V-AI?"
        confirmLabel="Xác nhận chuyển đổi"
        cancelLabel="Hủy"
        variant="primary"
        isLoading={isSavingKey || isTestingConnection || isSaving}
      />
    </>
  );
};
