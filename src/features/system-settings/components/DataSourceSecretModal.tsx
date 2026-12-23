import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldAlert, Trash2 } from 'lucide-react';
import { Badge, Button, Input, Modal, RadioGroup, Skeleton } from '@/components/ui';
import { ConfirmDialog } from '@/components/common';
import {
  aiSystemsDataSourcesService,
  DATA_SOURCE_FIELD_LIMITS,
  getSystemsDataSourcesErrorMessage,
  validateSecretReference,
  type DataSourceDto,
  type SecretStorageType,
} from '@/services/aiSystemsDataSourcesService';
import { toast } from '@/stores/toastStore';

export interface DataSourceSecretModalProps {
  open: boolean;
  dataSource: DataSourceDto | null;
  onClose: () => void;
}

const STORAGE_OPTIONS = [
  {
    value: 'ProtectedSecret',
    label: 'Lưu trữ mã hóa (Protected Secret)',
    description: 'Nhập mật khẩu, API Key hoặc Token mới. Backend sẽ mã hóa trước khi lưu trữ.',
  },
  {
    value: 'SecretReference',
    label: 'Tham chiếu cấu hình máy chủ (Secret Reference)',
    description: 'Định dạng: DataSources:Secrets:{SystemCode}:{KeyAlias}',
  },
];

export const DataSourceSecretModal: React.FC<DataSourceSecretModalProps> = ({
  open,
  dataSource,
  onClose,
}) => {
  const queryClient = useQueryClient();
  const [storageType, setStorageType] = useState<SecretStorageType>('ProtectedSecret');
  const [secretValue, setSecretValue] = useState('');
  const [secretReference, setSecretReference] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const detailQuery = useQuery({
    queryKey: ['ai-data-source-detail', dataSource?.publicId ?? ''],
    queryFn: ({ signal }) =>
      aiSystemsDataSourcesService.getDataSourceDetail(dataSource!.publicId, signal),
    enabled: open && Boolean(dataSource?.publicId),
    staleTime: 0,
  });

  const activeDetail = detailQuery.data ?? dataSource;

  const clearSensitiveState = () => {
    setSecretValue('');
    setSecretReference('');
    setError(null);
  };

  useEffect(() => {
    if (!open || !activeDetail) {
      clearSensitiveState();
      return;
    }
    const existingType = activeDetail.secretSummary.secretStorageType;
    setStorageType(existingType === 'SecretReference' ? 'SecretReference' : 'ProtectedSecret');
    setSecretValue('');
    setSecretReference(activeDetail.secretSummary.secretReference ?? '');
    setError(null);
  }, [open, activeDetail]);

  const handleClose = () => {
    if (updateMutation.isPending || clearMutation.isPending) return;
    clearSensitiveState();
    onClose();
  };

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!dataSource) throw new Error('Không tìm thấy nguồn dữ liệu.');
      await aiSystemsDataSourcesService.updateDataSourceSecret(dataSource.publicId, {
        secretStorageType: storageType,
        secretValue: storageType === 'ProtectedSecret' ? secretValue.trim() : null,
        secretReference: storageType === 'SecretReference' ? secretReference.trim() : null,
      });
    },
    onSuccess: () => {
      toast.success('Đã cập nhật thông tin xác thực cho nguồn dữ liệu.');
      clearSensitiveState();
      void queryClient.invalidateQueries({ queryKey: ['ai-data-sources'] });
      void queryClient.invalidateQueries({ queryKey: ['ai-data-source-detail'] });
      onClose();
    },
    onError: (err) => {
      toast.error(
        getSystemsDataSourcesErrorMessage(err, 'Không thể cập nhật thông tin xác thực.'),
      );
    },
  });

  const clearMutation = useMutation({
    mutationFn: async () => {
      if (!dataSource) throw new Error('Không tìm thấy nguồn dữ liệu.');
      await aiSystemsDataSourcesService.updateDataSourceSecret(dataSource.publicId, {
        secretStorageType: 'None',
        secretValue: null,
        secretReference: null,
        clearSecret: true,
      });
    },
    onSuccess: () => {
      toast.success('Đã xóa thông tin xác thực của nguồn dữ liệu.');
      setConfirmClearOpen(false);
      clearSensitiveState();
      void queryClient.invalidateQueries({ queryKey: ['ai-data-sources'] });
      void queryClient.invalidateQueries({ queryKey: ['ai-data-source-detail'] });
      onClose();
    },
    onError: (err) => {
      toast.error(getSystemsDataSourcesErrorMessage(err, 'Không thể xóa thông tin xác thực.'));
    },
  });

  if (!dataSource || !activeDetail) return null;

  const isConnectionStringRef =
    activeDetail.sourceType === 'SqlServerReadOnly' &&
    activeDetail.sqlServerConfig?.authType === 'SecretReferenceConnectionString';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (updateMutation.isPending) return;
    setError(null);

    if (storageType === 'ProtectedSecret') {
      if (!secretValue.trim()) {
        setError('Vui lòng nhập giá trị thông tin xác thực mới.');
        return;
      }
    } else if (storageType === 'SecretReference') {
      const refErr = validateSecretReference(secretReference);
      if (refErr) {
        setError(refErr);
        return;
      }
    }

    updateMutation.mutate();
  };

  return (
    <>
      <Modal
        open={open}
        onClose={handleClose}
        title={`Thông tin xác thực – ${dataSource.name}`}
        description={`Mã nguồn: ${dataSource.code} • Hệ thống: ${dataSource.systemCode}`}
        size="md"
        footer={
          <div className="flex w-full items-center justify-between gap-2">
            <div>
              {activeDetail.secretSummary.hasSecret && (
                <Button
                  variant="ghost"
                  className="text-danger hover:bg-danger/10 hover:text-danger"
                  leftIcon={<Trash2 className="h-4 w-4" />}
                  disabled={updateMutation.isPending || clearMutation.isPending}
                  onClick={() => setConfirmClearOpen(true)}
                >
                  Xóa thông tin xác thực
                </Button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={handleClose}
                disabled={updateMutation.isPending || clearMutation.isPending}
              >
                Hủy
              </Button>
              <Button
                variant="primary"
                type="submit"
                form="data-source-secret-form"
                isLoading={updateMutation.isPending}
              >
                Cập nhật
              </Button>
            </div>
          </div>
        }
      >
        {detailQuery.isLoading && !detailQuery.data ? (
          <div className="space-y-3">
            <Skeleton className="h-16 w-full rounded-lg" />
            <Skeleton className="h-24 w-full rounded-lg" />
          </div>
        ) : (
        <form id="data-source-secret-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="rounded-lg border border-border bg-background/60 p-3 text-xs space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-content-secondary">Trạng thái hiện tại:</span>
              {activeDetail.secretSummary.hasSecret ? (
                <Badge variant="success">Đã cấu hình</Badge>
              ) : (
                <Badge variant="default">Chưa cấu hình</Badge>
              )}
            </div>
            {activeDetail.secretSummary.maskedHint && (
              <div className="text-content-secondary">
                Gợi ý nhận diện:{' '}
                <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-content-primary">
                  {activeDetail.secretSummary.maskedHint}
                </code>
              </div>
            )}
          </div>

          <RadioGroup
            name="data-source-secret-storage-type"
            label="Phương thức lưu trữ"
            options={
              isConnectionStringRef
                ? STORAGE_OPTIONS.filter((o) => o.value === 'SecretReference')
                : STORAGE_OPTIONS
            }
            value={storageType}
            onChange={(val) => {
              setStorageType(val as SecretStorageType);
              setSecretValue('');
              setError(null);
            }}
          />

          {storageType === 'ProtectedSecret' ? (
            <Input
              label="Giá trị mật khẩu / API Key / Token mới *"
              type="password"
              autoComplete="new-password"
              value={secretValue}
              onChange={(e) => {
                setSecretValue(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Nhập giá trị mới (không hiển thị lại sau khi lưu)"
              error={error ?? undefined}
            />
          ) : (
            <Input
              label="Mã tham chiếu Secret Reference *"
              value={secretReference}
              maxLength={DATA_SOURCE_FIELD_LIMITS.secretReference}
              onChange={(e) => {
                setSecretReference(e.target.value);
                if (error) setError(null);
              }}
              placeholder={`DataSources:Secrets:${dataSource.systemCode || 'SYSTEM'}:KEY_ALIAS`}
              error={error ?? undefined}
              hint="Định dạng bắt buộc: DataSources:Secrets:{SystemCode}:{KeyAlias}"
            />
          )}

          <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Thông tin xác thực không bao giờ được hiển thị lại hoặc lưu trên trình duyệt. Đóng hộp
              thoại sẽ tự động xóa dữ liệu vừa nhập khỏi biểu mẫu.
            </span>
          </div>
        </form>
        )}
      </Modal>

      <ConfirmDialog
        open={confirmClearOpen}
        title="Xóa thông tin xác thực?"
        description={`Bạn có chắc chắn muốn xóa thông tin xác thực của nguồn “${dataSource.name}”? Thao tác này có thể làm kết nối đến nguồn bị lỗi xác thực.`}
        confirmLabel="Xóa xác thực"
        cancelLabel="Hủy"
        variant="danger"
        isLoading={clearMutation.isPending}
        onClose={() => {
          if (!clearMutation.isPending) setConfirmClearOpen(false);
        }}
        onConfirm={() => clearMutation.mutate()}
      />
    </>
  );
};
