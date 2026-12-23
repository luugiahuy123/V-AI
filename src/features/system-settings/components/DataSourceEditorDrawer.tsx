import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Info, ShieldAlert } from 'lucide-react';
import {
  Badge,
  Button,
  Drawer,
  Input,
  RadioGroup,
  Select,
  Skeleton,
  Switch,
  Textarea,
} from '@/components/ui';
import { ConfirmDialog, ErrorState } from '@/components/common';
import {
  aiSystemsDataSourcesService,
  DATA_SOURCE_FIELD_LIMITS,
  DATA_SOURCE_TYPE_LABELS,
  getSystemsDataSourcesErrorMessage,
  REST_AUTH_TYPE_LABELS,
  SQL_AUTH_TYPE_LABELS,
  validateDataSourceCode,
  validateHealthCheckPath,
  validateHttpUrl,
  validateSecretReference,
  type BusinessSystemDto,
  type DataSourceDto,
  type DataSourceType,
  type RestAuthType,
  type SecretStorageType,
  type SqlAuthType,
} from '@/services/aiSystemsDataSourcesService';
import { toast } from '@/stores/toastStore';

export interface DataSourceEditorDrawerProps {
  open: boolean;
  mode: 'create' | 'edit';
  dataSource: DataSourceDto | null;
  systems: BusinessSystemDto[];
  defaultSystemPublicId?: string;
  defaultDisplayOrder: number;
  onClose: () => void;
}

interface FormState {
  systemPublicId: string;
  code: string;
  name: string;
  sourceType: DataSourceType;
  description: string;
  timeoutSeconds: string;
  displayOrder: string;
  isEnabled: boolean;
  // REST API
  baseUrl: string;
  swaggerUrl: string;
  healthCheckPath: string;
  restAuthType: RestAuthType;
  apiKeyHeaderName: string;
  // SQL Server
  serverHost: string;
  port: string;
  instanceName: string;
  databaseName: string;
  sqlAuthType: SqlAuthType;
  username: string;
  encrypt: boolean;
  trustServerCertificate: boolean;
  // DocumentStore
  knowledgeCategoryCode: string;
  collectionName: string;
  notes: string;
  // Secret
  secretStorageType: SecretStorageType;
  secretValue: string;
  secretReference: string;
}

const SOURCE_TYPE_OPTIONS = [
  { value: 'RestApi', label: DATA_SOURCE_TYPE_LABELS.RestApi },
  { value: 'SqlServerReadOnly', label: DATA_SOURCE_TYPE_LABELS.SqlServerReadOnly },
  { value: 'DocumentStore', label: DATA_SOURCE_TYPE_LABELS.DocumentStore },
];

const REST_AUTH_OPTIONS = [
  {
    value: 'NoAuth',
    label: REST_AUTH_TYPE_LABELS.NoAuth,
    description: 'Không gửi thông tin xác thực khi gọi API.',
  },
  {
    value: 'ForwardUserToken',
    label: REST_AUTH_TYPE_LABELS.ForwardUserToken,
    description: 'Chuyển tiếp phiên đăng nhập hiện tại của người dùng.',
  },
  {
    value: 'ApiKey',
    label: REST_AUTH_TYPE_LABELS.ApiKey,
    description: 'Gửi API Key qua HTTP Header (mặc định X-Api-Key).',
  },
  {
    value: 'BearerToken',
    label: REST_AUTH_TYPE_LABELS.BearerToken,
    description: 'Gửi token theo chuẩn Authorization: Bearer.',
  },
];

const SQL_AUTH_OPTIONS = [
  {
    value: 'SqlLogin',
    label: SQL_AUTH_TYPE_LABELS.SqlLogin,
    description: 'Đăng nhập bằng tài khoản SQL Server chỉ đọc.',
  },
  {
    value: 'IntegratedSecurity',
    label: SQL_AUTH_TYPE_LABELS.IntegratedSecurity,
    description: 'Sử dụng xác thực Windows của tiến trình Backend.',
  },
  {
    value: 'SecretReferenceConnectionString',
    label: SQL_AUTH_TYPE_LABELS.SecretReferenceConnectionString,
    description: 'Tham chiếu chuỗi kết nối được cấu hình phía máy chủ Backend.',
  },
];

const SECRET_STORAGE_OPTIONS = [
  {
    value: 'ProtectedSecret',
    label: 'Lưu trữ mã hóa (Protected Secret)',
    description: 'Nhập mật khẩu/khóa bí mật để Backend mã hóa lưu trữ.',
  },
  {
    value: 'SecretReference',
    label: 'Tham chiếu cấu hình (Secret Reference)',
    description: 'Định dạng: DataSources:Secrets:{SystemCode}:{KeyAlias}',
  },
];

function createInitialForm(
  mode: 'create' | 'edit',
  ds: DataSourceDto | null,
  systems: BusinessSystemDto[],
  defaultSystemPublicId: string | undefined,
  defaultDisplayOrder: number,
): FormState {
  if (mode === 'edit' && ds) {
    return {
      systemPublicId: ds.systemPublicId,
      code: ds.code,
      name: ds.name,
      sourceType: ds.sourceType,
      description: ds.description ?? '',
      timeoutSeconds: String(ds.timeoutSeconds ?? DATA_SOURCE_FIELD_LIMITS.timeoutDefault),
      displayOrder: String(ds.displayOrder ?? 0),
      isEnabled: ds.isEnabled,
      baseUrl: ds.restApiConfig?.baseUrl ?? '',
      swaggerUrl: ds.restApiConfig?.swaggerDocumentUrl ?? '',
      healthCheckPath: ds.restApiConfig?.healthCheckPath ?? '',
      restAuthType: ds.restApiConfig?.authType ?? 'NoAuth',
      apiKeyHeaderName: ds.restApiConfig?.apiKeyHeaderName ?? 'X-Api-Key',
      serverHost: ds.sqlServerConfig?.serverHost ?? '',
      port: ds.sqlServerConfig?.port != null ? String(ds.sqlServerConfig.port) : '',
      instanceName: ds.sqlServerConfig?.instanceName ?? '',
      databaseName: ds.sqlServerConfig?.databaseName ?? '',
      sqlAuthType: ds.sqlServerConfig?.authType ?? 'SqlLogin',
      username: ds.sqlServerConfig?.username ?? '',
      encrypt: ds.sqlServerConfig?.encryptConnection ?? true,
      trustServerCertificate: ds.sqlServerConfig?.trustServerCertificate ?? false,
      knowledgeCategoryCode: ds.documentStoreConfig?.knowledgeCategoryCode ?? '',
      collectionName: ds.documentStoreConfig?.collectionName ?? '',
      notes: ds.documentStoreConfig?.notes ?? '',
      secretStorageType: ds.secretSummary.secretStorageType ?? 'None',
      secretValue: '',
      secretReference: ds.secretSummary.secretReference ?? '',
    };
  }
  return {
    systemPublicId: defaultSystemPublicId || systems[0]?.publicId || '',
    code: '',
    name: '',
    sourceType: 'RestApi',
    description: '',
    timeoutSeconds: String(DATA_SOURCE_FIELD_LIMITS.timeoutDefault),
    displayOrder: String(defaultDisplayOrder),
    isEnabled: false,
    baseUrl: '',
    swaggerUrl: '',
    healthCheckPath: '',
    restAuthType: 'NoAuth',
    apiKeyHeaderName: 'X-Api-Key',
    serverHost: '',
    port: '',
    instanceName: '',
    databaseName: '',
    sqlAuthType: 'SqlLogin',
    username: '',
    encrypt: true,
    trustServerCertificate: false,
    knowledgeCategoryCode: '',
    collectionName: '',
    notes: '',
    secretStorageType: 'None',
    secretValue: '',
    secretReference: '',
  };
}

export const DataSourceEditorDrawer: React.FC<DataSourceEditorDrawerProps> = ({
  open,
  mode,
  dataSource,
  systems,
  defaultSystemPublicId,
  defaultDisplayOrder,
  onClose,
}) => {
  const queryClient = useQueryClient();
  const editId = mode === 'edit' ? dataSource?.publicId ?? '' : '';

  const detailQuery = useQuery({
    queryKey: ['ai-data-source-detail', editId],
    queryFn: ({ signal }) => aiSystemsDataSourcesService.getDataSourceDetail(editId, signal),
    enabled: open && mode === 'edit' && Boolean(editId),
    staleTime: 0,
  });

  const activeDetail = mode === 'edit' ? (detailQuery.data ?? null) : null;

  const [form, setForm] = useState<FormState>(() =>
    createInitialForm(mode, activeDetail, systems, defaultSystemPublicId, defaultDisplayOrder),
  );
  const [initialSnapshot, setInitialSnapshot] = useState('');
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);

  const wipeSecretFromForm = () => {
    setForm((prev) => ({ ...prev, secretValue: '' }));
  };

  useEffect(() => {
    if (!open) {
      wipeSecretFromForm();
      setInitialSnapshot('');
      return;
    }
    if (mode === 'edit') {
      if (!activeDetail) return;
      const init = createInitialForm(
        'edit',
        activeDetail,
        systems,
        defaultSystemPublicId,
        defaultDisplayOrder,
      );
      setForm(init);
      setInitialSnapshot(JSON.stringify(init));
      setErrors({});
      setConfirmDiscardOpen(false);
      return;
    }
    const init = createInitialForm(
      'create',
      null,
      systems,
      defaultSystemPublicId,
      defaultDisplayOrder,
    );
    setForm(init);
    setInitialSnapshot(JSON.stringify(init));
    setErrors({});
    setConfirmDiscardOpen(false);
  }, [open, mode, activeDetail, systems, defaultSystemPublicId, defaultDisplayOrder]);

  const isDirty = useMemo(
    () => open && initialSnapshot !== '' && JSON.stringify(form) !== initialSnapshot,
    [open, form, initialSnapshot],
  );

  const selectedSystem = useMemo(
    () => systems.find((s) => s.publicId === form.systemPublicId) ?? null,
    [systems, form.systemPublicId],
  );

  const needsRestSecret =
    form.sourceType === 'RestApi' &&
    (form.restAuthType === 'ApiKey' || form.restAuthType === 'BearerToken');

  const needsSqlSecret =
    form.sourceType === 'SqlServerReadOnly' &&
    (form.sqlAuthType === 'SqlLogin' ||
      form.sqlAuthType === 'SecretReferenceConnectionString');

  const effectiveSecretStorageType: SecretStorageType = useMemo(() => {
    if (form.sourceType === 'DocumentStore') return 'None';
    if (form.sourceType === 'RestApi') {
      if (form.restAuthType === 'NoAuth' || form.restAuthType === 'ForwardUserToken') return 'None';
      return form.secretStorageType === 'SecretReference' ? 'SecretReference' : 'ProtectedSecret';
    }
    if (form.sqlAuthType === 'IntegratedSecurity') return 'None';
    if (form.sqlAuthType === 'SecretReferenceConnectionString') return 'SecretReference';
    return form.secretStorageType === 'SecretReference' ? 'SecretReference' : 'ProtectedSecret';
  }, [form.sourceType, form.restAuthType, form.sqlAuthType, form.secretStorageType]);

  const clearError = (field: keyof FormState) => {
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleRequestClose = () => {
    if (saveMutation.isPending) return;
    if (isDirty) {
      setConfirmDiscardOpen(true);
      return;
    }
    wipeSecretFromForm();
    onClose();
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof FormState, string>> = {};

    if (!form.systemPublicId) next.systemPublicId = 'Vui lòng chọn hệ thống nghiệp vụ.';
    const codeErr = validateDataSourceCode(form.code);
    if (codeErr) next.code = codeErr;

    const trimmedName = form.name.trim();
    if (!trimmedName) {
      next.name = 'Vui lòng nhập tên nguồn dữ liệu.';
    } else if (trimmedName.length > DATA_SOURCE_FIELD_LIMITS.name) {
      next.name = `Tên nguồn dữ liệu tối đa ${DATA_SOURCE_FIELD_LIMITS.name} ký tự.`;
    }

    if (form.description.length > DATA_SOURCE_FIELD_LIMITS.description) {
      next.description = `Mô tả tối đa ${DATA_SOURCE_FIELD_LIMITS.description} ký tự.`;
    }

    const timeoutNum = Number(form.timeoutSeconds);
    if (
      !form.timeoutSeconds.trim() ||
      !Number.isInteger(timeoutNum) ||
      timeoutNum < DATA_SOURCE_FIELD_LIMITS.timeoutMin ||
      timeoutNum > DATA_SOURCE_FIELD_LIMITS.timeoutMax
    ) {
      next.timeoutSeconds = `Thời gian chờ phải là số nguyên từ ${DATA_SOURCE_FIELD_LIMITS.timeoutMin} đến ${DATA_SOURCE_FIELD_LIMITS.timeoutMax} giây.`;
    }

    const orderNum = Number(form.displayOrder);
    if (form.displayOrder.trim() === '' || !Number.isInteger(orderNum) || orderNum < 0) {
      next.displayOrder = 'Thứ tự hiển thị phải là số nguyên không âm (>= 0).';
    }

    if (form.sourceType === 'RestApi') {
      const baseErr = validateHttpUrl(form.baseUrl, 'Base URL', true);
      if (baseErr) next.baseUrl = baseErr;
      const healthErr = validateHealthCheckPath(form.healthCheckPath);
      if (healthErr) next.healthCheckPath = healthErr;
      if (form.restAuthType === 'ApiKey' && !form.apiKeyHeaderName.trim()) {
        next.apiKeyHeaderName = 'Vui lòng nhập tên Header cho API Key (mặc định X-Api-Key).';
      }
    }

    if (form.sourceType === 'SqlServerReadOnly') {
      if (!form.serverHost.trim()) next.serverHost = 'Vui lòng nhập Server Host.';
      if (!form.databaseName.trim()) next.databaseName = 'Vui lòng nhập Database Name.';
      if (form.port.trim() !== '') {
        const portNum = Number(form.port);
        if (
          !Number.isInteger(portNum) ||
          portNum < DATA_SOURCE_FIELD_LIMITS.portMin ||
          portNum > DATA_SOURCE_FIELD_LIMITS.portMax
        ) {
          next.port = `Port phải là số nguyên từ ${DATA_SOURCE_FIELD_LIMITS.portMin} đến ${DATA_SOURCE_FIELD_LIMITS.portMax}.`;
        }
      }
      if (form.sqlAuthType === 'SqlLogin' && !form.username.trim()) {
        next.username = 'Vui lòng nhập Username tài khoản SQL chỉ đọc.';
      }
    }

    if (effectiveSecretStorageType === 'SecretReference') {
      const refErr = validateSecretReference(form.secretReference);
      if (refErr) next.secretReference = refErr;
    } else if (effectiveSecretStorageType === 'ProtectedSecret') {
      const alreadyHasSecret =
        mode === 'edit' && Boolean(activeDetail?.secretSummary.hasSecret);
      if (!alreadyHasSecret && !form.secretValue.trim()) {
        next.secretValue = 'Vui lòng nhập thông tin xác thực hoặc chuyển sang Secret Reference.';
      }
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const common = {
        systemPublicId: form.systemPublicId,
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        description: form.description.trim() || null,
        timeoutSeconds: Number(form.timeoutSeconds),
        displayOrder: Number(form.displayOrder),
      };

      const secretValueToSend =
        effectiveSecretStorageType === 'ProtectedSecret' && form.secretValue.trim()
          ? form.secretValue.trim()
          : null;
      const secretReferenceToSend =
        effectiveSecretStorageType === 'SecretReference'
          ? form.secretReference.trim() || null
          : null;

      const restApiConfig =
        form.sourceType === 'RestApi'
          ? {
              baseUrl: form.baseUrl.trim(),
              swaggerDocumentUrl:
                mode === 'edit' ? (activeDetail?.restApiConfig?.swaggerDocumentUrl ?? null) : null,
              healthCheckPath: form.healthCheckPath.trim() || null,
              authType: form.restAuthType,
              apiKeyHeaderName:
                form.restAuthType === 'ApiKey'
                  ? form.apiKeyHeaderName.trim() || 'X-Api-Key'
                  : null,
              secretStorageType: effectiveSecretStorageType,
              secretValue: secretValueToSend,
              secretReference: secretReferenceToSend,
            }
          : null;

      const sqlServerConfig =
        form.sourceType === 'SqlServerReadOnly'
          ? {
              serverHost: form.serverHost.trim(),
              port: form.port.trim() ? Number(form.port) : null,
              instanceName: form.instanceName.trim() || null,
              databaseName: form.databaseName.trim(),
              authType: form.sqlAuthType,
              username: form.sqlAuthType === 'SqlLogin' ? form.username.trim() : null,
              secretStorageType: effectiveSecretStorageType,
              secretValue: secretValueToSend,
              secretReference: secretReferenceToSend,
              encryptConnection: form.encrypt,
              trustServerCertificate: form.trustServerCertificate,
            }
          : null;

      const documentStoreConfig =
        form.sourceType === 'DocumentStore'
          ? {
              knowledgeCategoryCode: form.knowledgeCategoryCode.trim() || null,
              collectionName: form.collectionName.trim() || null,
              notes: form.notes.trim() || null,
              storageMode: 'PlannedStage08' as const,
            }
          : null;

      if (mode === 'create') {
        return aiSystemsDataSourcesService.createDataSource({
          ...common,
          sourceType: form.sourceType,
          isEnabled: form.isEnabled,
          restApiConfig,
          sqlServerConfig,
          documentStoreConfig,
        });
      }

      if (!activeDetail) throw new Error('Không tìm thấy thông tin chi tiết nguồn dữ liệu.');
      return aiSystemsDataSourcesService.updateDataSource(activeDetail.publicId, {
        ...common,
        isEnabled: form.isEnabled,
        restApiConfig,
        sqlServerConfig,
        documentStoreConfig,
      });
    },
    onSuccess: (saved) => {
      toast.success(
        mode === 'create'
          ? `Đã thêm nguồn dữ liệu “${saved.name}”.`
          : `Đã cập nhật nguồn dữ liệu “${saved.name}”.`,
      );
      wipeSecretFromForm();
      void queryClient.invalidateQueries({ queryKey: ['ai-data-sources'] });
      void queryClient.invalidateQueries({ queryKey: ['ai-data-source-detail'] });
      void queryClient.invalidateQueries({ queryKey: ['ai-systems'] });
      onClose();
    },
    onError: (err) => {
      toast.error(
        getSystemsDataSourcesErrorMessage(
          err,
          mode === 'create'
            ? 'Không thể thêm nguồn dữ liệu.'
            : 'Không thể cập nhật nguồn dữ liệu.',
        ),
      );
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (saveMutation.isPending) return;
    if (!validate()) return;
    saveMutation.mutate();
  };

  const systemOptions = systems.map((s) => ({
    value: s.publicId,
    label: `${s.name} (${s.code})`,
  }));

  return (
    <>
      <Drawer
        open={open}
        onClose={handleRequestClose}
        title={mode === 'create' ? 'Thêm nguồn dữ liệu' : 'Chỉnh sửa nguồn dữ liệu'}
        description="Cấu hình thông minh theo từng loại nguồn: REST API, SQL Server chỉ đọc hoặc Kho tài liệu."
        widthClassName="max-w-3xl"
        footer={
          <>
            <Button
              variant="outline"
              onClick={handleRequestClose}
              disabled={saveMutation.isPending}
            >
              Hủy
            </Button>
            <Button
              variant="primary"
              type="submit"
              form="data-source-editor-form"
              disabled={mode === 'edit' && (detailQuery.isLoading || detailQuery.isError)}
              isLoading={saveMutation.isPending}
            >
              {mode === 'create' ? 'Thêm nguồn dữ liệu' : 'Lưu thay đổi'}
            </Button>
          </>
        }
      >
        {mode === 'edit' && detailQuery.isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-32 w-full rounded-xl" />
            <Skeleton className="h-48 w-full rounded-xl" />
          </div>
        ) : mode === 'edit' && detailQuery.isError ? (
          <ErrorState
            title="Không thể tải chi tiết nguồn dữ liệu"
            message={getSystemsDataSourcesErrorMessage(detailQuery.error)}
            onRetry={() => void detailQuery.refetch()}
          />
        ) : (
        <form id="data-source-editor-form" onSubmit={handleSubmit} className="space-y-6">
          {/* GROUP A: GENERAL */}
          <section className="space-y-4 rounded-xl border border-border bg-surface p-4">
            <h4 className="text-sm font-semibold text-content-primary">A. Thông tin chung</h4>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                label="Hệ thống nghiệp vụ *"
                options={systemOptions}
                value={form.systemPublicId}
                placeholder="Chọn hệ thống sở hữu..."
                error={errors.systemPublicId}
                onChange={(val) => {
                  setForm((prev) => ({ ...prev, systemPublicId: val }));
                  clearError('systemPublicId');
                }}
              />

              <Select
                label="Loại nguồn dữ liệu *"
                options={SOURCE_TYPE_OPTIONS}
                value={form.sourceType}
                disabled={mode === 'edit'}
                onChange={(val) => {
                  const nextType = val as DataSourceType;
                  setForm((prev) => ({
                    ...prev,
                    sourceType: nextType,
                    secretValue: '',
                    secretStorageType: nextType === 'DocumentStore' ? 'None' : 'None',
                  }));
                  setErrors({});
                }}
              />
            </div>

            {mode === 'edit' && (
              <p className="text-[11px] text-content-secondary">
                Loại nguồn dữ liệu không thể thay đổi sau khi tạo để bảo toàn cấu hình kết nối.
              </p>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Mã nguồn dữ liệu *"
                value={form.code}
                maxLength={DATA_SOURCE_FIELD_LIMITS.code}
                placeholder="VD: HRM_API, VSALE_DB_READ"
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, code: e.target.value.toUpperCase() }));
                  clearError('code');
                }}
                error={errors.code}
                hint="Duy nhất trong phạm vi hệ thống sở hữu."
              />

              <Input
                label="Tên nguồn dữ liệu *"
                value={form.name}
                maxLength={DATA_SOURCE_FIELD_LIMITS.name}
                placeholder="VD: API Nhân sự nội bộ"
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, name: e.target.value }));
                  clearError('name');
                }}
                error={errors.name}
              />
            </div>

            <div className="space-y-1">
              <Textarea
                label="Mô tả"
                rows={2}
                value={form.description}
                maxLength={DATA_SOURCE_FIELD_LIMITS.description}
                placeholder="Mô tả mục đích và phạm vi dữ liệu của nguồn..."
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, description: e.target.value }));
                  clearError('description');
                }}
                error={errors.description}
              />
              <div className="text-right text-[11px] text-content-secondary tabular-nums">
                {form.description.length}/{DATA_SOURCE_FIELD_LIMITS.description}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Thời gian chờ kết nối (giây) *"
                type="number"
                min={DATA_SOURCE_FIELD_LIMITS.timeoutMin}
                max={DATA_SOURCE_FIELD_LIMITS.timeoutMax}
                value={form.timeoutSeconds}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, timeoutSeconds: e.target.value }));
                  clearError('timeoutSeconds');
                }}
                error={errors.timeoutSeconds}
                hint="Từ 1 đến 300 giây (mặc định 30)."
              />
              <Input
                label="Thứ tự hiển thị *"
                type="number"
                min={0}
                step={1}
                value={form.displayOrder}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, displayOrder: e.target.value }));
                  clearError('displayOrder');
                }}
                error={errors.displayOrder}
              />
            </div>

            <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-background/60 p-3">
              <div className="space-y-0.5">
                <div className="text-sm font-medium text-content-primary">Trạng thái hoạt động</div>
                <p className="text-xs text-content-secondary">
                  {mode === 'create'
                    ? 'Nguồn mới mặc định tắt để kiểm tra kết nối trước khi đưa vào sử dụng.'
                    : 'Chỉ có hiệu lực khi cả hệ thống, nguồn dữ liệu và trợ lý đều đang bật.'}
                </p>
              </div>
              <Switch
                checked={form.isEnabled}
                onCheckedChange={(checked) => setForm((prev) => ({ ...prev, isEnabled: checked }))}
              />
            </div>
          </section>

          {/* GROUP B: REST API */}
          {form.sourceType === 'RestApi' && (
            <section className="space-y-4 rounded-xl border border-sky-500/25 bg-sky-500/5 p-4">
              <h4 className="text-sm font-semibold text-content-primary">B. Cấu hình REST API</h4>

              <Input
                label="Base URL *"
                value={form.baseUrl}
                maxLength={DATA_SOURCE_FIELD_LIMITS.baseUrl}
                placeholder="https://api.vinhgia.vn"
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, baseUrl: e.target.value }));
                  clearError('baseUrl');
                }}
                error={errors.baseUrl}
                hint="Địa chỉ gốc của Backend REST API (độc lập với Website hệ thống)."
              />

              <Input
                label="Đường dẫn kiểm tra kết nối (tùy chọn)"
                value={form.healthCheckPath}
                maxLength={DATA_SOURCE_FIELD_LIMITS.healthCheckPath}
                placeholder="VD: /health (để trống nếu chưa có)"
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, healthCheckPath: e.target.value }));
                  clearError('healthCheckPath');
                }}
                error={errors.healthCheckPath}
                hint='Tùy chọn. Nếu nhập, phải bắt đầu bằng dấu "/", không chứa "://" hoặc "#".'
              />

              <RadioGroup
                name="rest-auth-type"
                label="Phương thức xác thực"
                options={REST_AUTH_OPTIONS}
                value={form.restAuthType}
                onChange={(val) => {
                  const nextAuth = val as RestAuthType;
                  setForm((prev) => ({
                    ...prev,
                    restAuthType: nextAuth,
                    secretValue: '',
                    secretStorageType:
                      nextAuth === 'NoAuth' || nextAuth === 'ForwardUserToken'
                        ? 'None'
                        : prev.secretStorageType === 'SecretReference'
                          ? 'SecretReference'
                          : 'ProtectedSecret',
                  }));
                  clearError('secretValue');
                  clearError('secretReference');
                  clearError('apiKeyHeaderName');
                }}
              />

              {form.restAuthType === 'ApiKey' && (
                <Input
                  label="Tên HTTP Header *"
                  value={form.apiKeyHeaderName}
                  maxLength={DATA_SOURCE_FIELD_LIMITS.apiKeyHeaderName}
                  placeholder="X-Api-Key"
                  onChange={(e) => {
                    setForm((prev) => ({ ...prev, apiKeyHeaderName: e.target.value }));
                    clearError('apiKeyHeaderName');
                  }}
                  error={errors.apiKeyHeaderName}
                />
              )}

              {needsRestSecret && (
                <div className="space-y-4 rounded-lg border border-border bg-surface p-3.5">
                  {mode === 'edit' && activeDetail?.secretSummary.hasSecret && (
                    <div className="flex flex-wrap items-center gap-2 text-xs text-content-secondary">
                      <Badge variant="success">Đã cấu hình thông tin xác thực</Badge>
                      {activeDetail.secretSummary.maskedHint && (
                        <code className="rounded bg-background px-1.5 py-0.5 font-mono text-content-primary">
                          {activeDetail.secretSummary.maskedHint}
                        </code>
                      )}
                      <span>• Để trống nếu muốn giữ nguyên thông tin cũ.</span>
                    </div>
                  )}

                  <RadioGroup
                    name="rest-secret-storage"
                    label="Phương thức lưu thông tin xác thực"
                    options={SECRET_STORAGE_OPTIONS}
                    value={effectiveSecretStorageType}
                    onChange={(val) => {
                      setForm((prev) => ({
                        ...prev,
                        secretStorageType: val as SecretStorageType,
                        secretValue: '',
                      }));
                      clearError('secretValue');
                      clearError('secretReference');
                    }}
                  />

                  {effectiveSecretStorageType === 'ProtectedSecret' ? (
                    <Input
                      label={
                        form.restAuthType === 'ApiKey'
                          ? mode === 'edit' && activeDetail?.secretSummary.hasSecret
                            ? 'API Key mới (để trống để giữ nguyên)'
                            : 'API Key *'
                          : mode === 'edit' && activeDetail?.secretSummary.hasSecret
                            ? 'Bearer Token mới (để trống để giữ nguyên)'
                            : 'Bearer Token *'
                      }
                      type="password"
                      autoComplete="new-password"
                      value={form.secretValue}
                      onChange={(e) => {
                        setForm((prev) => ({ ...prev, secretValue: e.target.value }));
                        clearError('secretValue');
                      }}
                      placeholder="Không hiển thị lại sau khi lưu"
                      error={errors.secretValue}
                    />
                  ) : (
                    <Input
                      label="Secret Reference *"
                      value={form.secretReference}
                      maxLength={DATA_SOURCE_FIELD_LIMITS.secretReference}
                      placeholder={`DataSources:Secrets:${selectedSystem?.code || 'SYSTEM'}:KEY_ALIAS`}
                      onChange={(e) => {
                        setForm((prev) => ({ ...prev, secretReference: e.target.value }));
                        clearError('secretReference');
                      }}
                      error={errors.secretReference}
                      hint="Định dạng: DataSources:Secrets:{SystemCode}:{KeyAlias}"
                    />
                  )}
                </div>
              )}
            </section>
          )}

          {/* GROUP C: SQL SERVER READ ONLY */}
          {form.sourceType === 'SqlServerReadOnly' && (
            <section className="space-y-4 rounded-xl border border-amber-500/25 bg-amber-500/5 p-4">
              <h4 className="text-sm font-semibold text-content-primary">
                C. Cấu hình SQL Server (chỉ đọc)
              </h4>

              <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Chỉ sử dụng tài khoản SQL Server được cấp quyền đọc dữ liệu. Không sử dụng tài
                  khoản quản trị hoặc tài khoản có quyền ghi.
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Server Host *"
                  value={form.serverHost}
                  maxLength={DATA_SOURCE_FIELD_LIMITS.serverHost}
                  placeholder="VD: 172.23.13.54 hoặc sql.vinhgia.local"
                  onChange={(e) => {
                    setForm((prev) => ({ ...prev, serverHost: e.target.value }));
                    clearError('serverHost');
                  }}
                  error={errors.serverHost}
                />

                <Input
                  label="Database Name *"
                  value={form.databaseName}
                  maxLength={DATA_SOURCE_FIELD_LIMITS.databaseName}
                  placeholder="VD: VinhGia_ReadOnly"
                  onChange={(e) => {
                    setForm((prev) => ({ ...prev, databaseName: e.target.value }));
                    clearError('databaseName');
                  }}
                  error={errors.databaseName}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Port"
                  type="number"
                  min={DATA_SOURCE_FIELD_LIMITS.portMin}
                  max={DATA_SOURCE_FIELD_LIMITS.portMax}
                  value={form.port}
                  placeholder="1433"
                  onChange={(e) => {
                    setForm((prev) => ({ ...prev, port: e.target.value }));
                    clearError('port');
                  }}
                  error={errors.port}
                  hint="Từ 1–65535. Nếu nhập Port, Backend sẽ ưu tiên Port và bỏ qua Instance Name."
                />

                <Input
                  label="Instance Name"
                  value={form.instanceName}
                  maxLength={DATA_SOURCE_FIELD_LIMITS.instanceName}
                  placeholder="VD: SQLEXPRESS"
                  onChange={(e) => {
                    setForm((prev) => ({ ...prev, instanceName: e.target.value }));
                    clearError('instanceName');
                  }}
                  hint={
                    form.port.trim()
                      ? 'Đang có giá trị Port nên Instance Name sẽ bị Backend bỏ qua.'
                      : 'Chỉ dùng khi không chỉ định Port.'
                  }
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface p-3">
                  <div>
                    <div className="text-xs font-medium text-content-primary">Mã hóa kết nối</div>
                    <div className="text-[11px] text-content-secondary">Encrypt connection (TLS)</div>
                  </div>
                  <Switch
                    checked={form.encrypt}
                    onCheckedChange={(checked) => setForm((prev) => ({ ...prev, encrypt: checked }))}
                  />
                </div>
                <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface p-3">
                  <div>
                    <div className="text-xs font-medium text-content-primary">
                      Tin cậy chứng chỉ máy chủ
                    </div>
                    <div className="text-[11px] text-content-secondary">
                      Mặc định tắt để đảm bảo xác minh chứng chỉ.
                    </div>
                  </div>
                  <Switch
                    checked={form.trustServerCertificate}
                    onCheckedChange={(checked) =>
                      setForm((prev) => ({ ...prev, trustServerCertificate: checked }))
                    }
                  />
                </div>
              </div>

              <RadioGroup
                name="sql-auth-type"
                label="Phương thức xác thực SQL Server"
                options={SQL_AUTH_OPTIONS}
                value={form.sqlAuthType}
                onChange={(val) => {
                  const nextAuth = val as SqlAuthType;
                  setForm((prev) => ({
                    ...prev,
                    sqlAuthType: nextAuth,
                    secretValue: '',
                    secretStorageType:
                      nextAuth === 'IntegratedSecurity'
                        ? 'None'
                        : nextAuth === 'SecretReferenceConnectionString'
                          ? 'SecretReference'
                          : prev.secretStorageType === 'SecretReference'
                            ? 'SecretReference'
                            : 'ProtectedSecret',
                  }));
                  clearError('username');
                  clearError('secretValue');
                  clearError('secretReference');
                }}
              />

              {form.sqlAuthType === 'SqlLogin' && (
                <Input
                  label="Username *"
                  value={form.username}
                  maxLength={DATA_SOURCE_FIELD_LIMITS.username}
                  placeholder="VD: vai_readonly"
                  onChange={(e) => {
                    setForm((prev) => ({ ...prev, username: e.target.value }));
                    clearError('username');
                  }}
                  error={errors.username}
                />
              )}

              {needsSqlSecret && (
                <div className="space-y-4 rounded-lg border border-border bg-surface p-3.5">
                  {mode === 'edit' && activeDetail?.secretSummary.hasSecret && (
                    <div className="flex flex-wrap items-center gap-2 text-xs text-content-secondary">
                      <Badge variant="success">Đã cấu hình thông tin xác thực</Badge>
                      {activeDetail.secretSummary.maskedHint && (
                        <code className="rounded bg-background px-1.5 py-0.5 font-mono text-content-primary">
                          {activeDetail.secretSummary.maskedHint}
                        </code>
                      )}
                      <span>• Để trống nếu muốn giữ nguyên mật khẩu cũ.</span>
                    </div>
                  )}

                  {form.sqlAuthType === 'SqlLogin' && (
                    <RadioGroup
                      name="sql-secret-storage"
                      label="Phương thức lưu mật khẩu"
                      options={SECRET_STORAGE_OPTIONS}
                      value={effectiveSecretStorageType}
                      onChange={(val) => {
                        setForm((prev) => ({
                          ...prev,
                          secretStorageType: val as SecretStorageType,
                          secretValue: '',
                        }));
                        clearError('secretValue');
                        clearError('secretReference');
                      }}
                    />
                  )}

                  {form.sqlAuthType === 'SecretReferenceConnectionString' ? (
                    <Input
                      label="Mã tham chiếu chuỗi kết nối (Secret Reference) *"
                      value={form.secretReference}
                      maxLength={DATA_SOURCE_FIELD_LIMITS.secretReference}
                      placeholder={`DataSources:Secrets:${selectedSystem?.code || 'SYSTEM'}:CONN_READ`}
                      onChange={(e) => {
                        setForm((prev) => ({ ...prev, secretReference: e.target.value }));
                        clearError('secretReference');
                      }}
                      error={errors.secretReference}
                      hint="Không nhập connection string chứa mật khẩu trực tiếp."
                    />
                  ) : effectiveSecretStorageType === 'ProtectedSecret' ? (
                    <Input
                      label={
                        mode === 'edit' && activeDetail?.secretSummary.hasSecret
                          ? 'Mật khẩu mới (để trống để giữ nguyên)'
                          : 'Mật khẩu *'
                      }
                      type="password"
                      autoComplete="new-password"
                      value={form.secretValue}
                      onChange={(e) => {
                        setForm((prev) => ({ ...prev, secretValue: e.target.value }));
                        clearError('secretValue');
                      }}
                      placeholder="Không hiển thị lại sau khi lưu"
                      error={errors.secretValue}
                    />
                  ) : (
                    <Input
                      label="Secret Reference *"
                      value={form.secretReference}
                      maxLength={DATA_SOURCE_FIELD_LIMITS.secretReference}
                      placeholder={`DataSources:Secrets:${selectedSystem?.code || 'SYSTEM'}:SQL_PWD`}
                      onChange={(e) => {
                        setForm((prev) => ({ ...prev, secretReference: e.target.value }));
                        clearError('secretReference');
                      }}
                      error={errors.secretReference}
                      hint="Định dạng: DataSources:Secrets:{SystemCode}:{KeyAlias}"
                    />
                  )}
                </div>
              )}
            </section>
          )}

          {/* GROUP D: DOCUMENT STORE */}
          {form.sourceType === 'DocumentStore' && (
            <section className="space-y-4 rounded-xl border border-violet-500/25 bg-violet-500/5 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-content-primary">
                  D. Cấu hình Kho tài liệu
                </h4>
                <Badge variant="outline">storageMode: PlannedStage08</Badge>
              </div>

              <div className="flex items-start gap-2.5 rounded-lg border border-violet-500/30 bg-violet-500/10 p-3 text-xs text-violet-800 dark:text-violet-300">
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Nguồn tài liệu sẽ được khai thác khi triển khai chức năng Kho kiến thức ở Giai
                  đoạn 08.
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Mã danh mục kiến thức"
                  value={form.knowledgeCategoryCode}
                  maxLength={DATA_SOURCE_FIELD_LIMITS.knowledgeCategoryCode}
                  placeholder="VD: HR_POLICY"
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, knowledgeCategoryCode: e.target.value }))
                  }
                />
                <Input
                  label="Tên Collection"
                  value={form.collectionName}
                  maxLength={DATA_SOURCE_FIELD_LIMITS.collectionName}
                  placeholder="VD: vinhgia_hr_docs"
                  onChange={(e) => setForm((prev) => ({ ...prev, collectionName: e.target.value }))}
                />
              </div>

              <div className="space-y-1">
                <Textarea
                  label="Ghi chú"
                  rows={3}
                  value={form.notes}
                  maxLength={DATA_SOURCE_FIELD_LIMITS.notes}
                  placeholder="Ghi chú định hướng tài liệu sẽ nạp ở Giai đoạn 08..."
                  onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
                />
                <div className="text-right text-[11px] text-content-secondary tabular-nums">
                  {form.notes.length}/{DATA_SOURCE_FIELD_LIMITS.notes}
                </div>
              </div>
            </section>
          )}

          {(needsRestSecret || needsSqlSecret) && (
            <div className="flex items-start gap-2 rounded-lg border border-border bg-background/60 p-3 text-xs text-content-secondary">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>
                Dữ liệu nhạy cảm (API Key, Token, mật khẩu) không được lưu vào bộ nhớ trình duyệt hay
                ghi log và sẽ được xóa khỏi biểu mẫu ngay khi đóng ngăn trượt.
              </span>
            </div>
          )}
        </form>
        )}
      </Drawer>

      <ConfirmDialog
        open={confirmDiscardOpen}
        title="Hủy thay đổi chưa lưu?"
        description="Bạn có dữ liệu chưa được lưu. Đóng biểu mẫu sẽ xóa toàn bộ thay đổi vừa nhập (bao gồm thông tin xác thực)."
        confirmLabel="Đóng không lưu"
        cancelLabel="Tiếp tục chỉnh sửa"
        variant="danger"
        onClose={() => setConfirmDiscardOpen(false)}
        onConfirm={() => {
          setConfirmDiscardOpen(false);
          wipeSecretFromForm();
          onClose();
        }}
      />
    </>
  );
};
