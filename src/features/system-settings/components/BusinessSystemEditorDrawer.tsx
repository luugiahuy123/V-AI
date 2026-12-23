import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button, Drawer, Input, Switch, Textarea } from '@/components/ui';
import { ConfirmDialog } from '@/components/common';
import {
  aiSystemsDataSourcesService,
  getSystemsDataSourcesErrorMessage,
  SYSTEM_FIELD_LIMITS,
  validateSystemCode,
  validateWebsiteUrl,
  type BusinessSystemDto,
} from '@/services/aiSystemsDataSourcesService';
import { toast } from '@/stores/toastStore';
import { AgentIconPicker } from './AgentIconPicker';

export interface BusinessSystemEditorDrawerProps {
  open: boolean;
  mode: 'create' | 'edit';
  system: BusinessSystemDto | null;
  defaultDisplayOrder: number;
  onClose: () => void;
  onSaved?: (saved: BusinessSystemDto) => void;
}

interface FormState {
  code: string;
  name: string;
  description: string;
  websiteUrl: string;
  icon: string;
  displayOrder: string;
  isEnabled: boolean;
}

function createInitialForm(
  mode: 'create' | 'edit',
  system: BusinessSystemDto | null,
  defaultDisplayOrder: number,
): FormState {
  if (mode === 'edit' && system) {
    return {
      code: system.code,
      name: system.name,
      description: system.description ?? '',
      websiteUrl: system.websiteUrl ?? '',
      icon: system.icon ?? 'building-2',
      displayOrder: String(system.displayOrder ?? 0),
      isEnabled: system.isEnabled,
    };
  }
  return {
    code: '',
    name: '',
    description: '',
    websiteUrl: '',
    icon: 'building-2',
    displayOrder: String(defaultDisplayOrder),
    isEnabled: false,
  };
}

export const BusinessSystemEditorDrawer: React.FC<BusinessSystemEditorDrawerProps> = ({
  open,
  mode,
  system,
  defaultDisplayOrder,
  onClose,
  onSaved,
}) => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<FormState>(() =>
    createInitialForm(mode, system, defaultDisplayOrder),
  );
  const [initialSnapshot, setInitialSnapshot] = useState('');
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const init = createInitialForm(mode, system, defaultDisplayOrder);
    setForm(init);
    setInitialSnapshot(JSON.stringify(init));
    setErrors({});
    setConfirmDiscardOpen(false);
  }, [open, mode, system, defaultDisplayOrder]);

  const isDirty = useMemo(
    () => open && initialSnapshot !== '' && JSON.stringify(form) !== initialSnapshot,
    [open, form, initialSnapshot],
  );

  const handleRequestClose = () => {
    if (saveMutation.isPending) return;
    if (isDirty) {
      setConfirmDiscardOpen(true);
      return;
    }
    onClose();
  };

  const validate = (): boolean => {
    const nextErrors: Partial<Record<keyof FormState, string>> = {};
    const codeErr = validateSystemCode(form.code);
    if (codeErr) nextErrors.code = codeErr;

    const trimmedName = form.name.trim();
    if (!trimmedName) {
      nextErrors.name = 'Vui lòng nhập tên hệ thống.';
    } else if (trimmedName.length > SYSTEM_FIELD_LIMITS.name) {
      nextErrors.name = `Tên hệ thống tối đa ${SYSTEM_FIELD_LIMITS.name} ký tự.`;
    }

    if (form.description.length > SYSTEM_FIELD_LIMITS.description) {
      nextErrors.description = `Mô tả tối đa ${SYSTEM_FIELD_LIMITS.description} ký tự.`;
    }

    const urlErr = validateWebsiteUrl(form.websiteUrl);
    if (urlErr) nextErrors.websiteUrl = urlErr;

    if (form.icon.length > SYSTEM_FIELD_LIMITS.icon) {
      nextErrors.icon = `Tên biểu tượng tối đa ${SYSTEM_FIELD_LIMITS.icon} ký tự.`;
    }

    const orderNum = Number(form.displayOrder);
    if (
      form.displayOrder.trim() === '' ||
      !Number.isInteger(orderNum) ||
      orderNum < 0
    ) {
      nextErrors.displayOrder = 'Thứ tự hiển thị phải là số nguyên lớn hơn hoặc bằng 0.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const normalizedCode = form.code.trim().toUpperCase();
      const basePayload = {
        code: normalizedCode,
        name: form.name.trim(),
        description: form.description.trim() || null,
        websiteUrl: form.websiteUrl.trim() || null,
        icon: form.icon.trim() || null,
        displayOrder: Number(form.displayOrder),
      };

      if (mode === 'create') {
        return aiSystemsDataSourcesService.createSystem({
          ...basePayload,
          isEnabled: form.isEnabled,
        });
      }

      if (!system) throw new Error('Không tìm thấy thông tin hệ thống để cập nhật.');
      const updated = await aiSystemsDataSourcesService.updateSystem(system.publicId, basePayload);
      if (form.isEnabled !== system.isEnabled) {
        const statusRes = await aiSystemsDataSourcesService.updateSystemStatus(
          system.publicId,
          form.isEnabled,
        );
        return statusRes ?? { ...updated, isEnabled: form.isEnabled };
      }
      return updated;
    },
    onSuccess: (saved) => {
      toast.success(
        mode === 'create'
          ? `Đã thêm hệ thống nghiệp vụ “${saved.name}”.`
          : `Đã cập nhật hệ thống nghiệp vụ “${saved.name}”.`,
      );
      void queryClient.invalidateQueries({ queryKey: ['ai-systems'] });
      void queryClient.invalidateQueries({ queryKey: ['ai-systems-all'] });
      void queryClient.invalidateQueries({ queryKey: ['ai-data-sources'] });
      onSaved?.(saved);
      onClose();
    },
    onError: (err) => {
      toast.error(
        getSystemsDataSourcesErrorMessage(
          err,
          mode === 'create'
            ? 'Không thể thêm hệ thống nghiệp vụ.'
            : 'Không thể cập nhật hệ thống nghiệp vụ.',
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

  return (
    <>
      <Drawer
        open={open}
        onClose={handleRequestClose}
        title={mode === 'create' ? 'Thêm hệ thống nghiệp vụ' : 'Chỉnh sửa hệ thống nghiệp vụ'}
        description="Quản lý thông tin hệ thống sở hữu các nguồn dữ liệu (API, SQL Server, Kho tài liệu)."
        widthClassName="max-w-2xl"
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
              form="business-system-editor-form"
              isLoading={saveMutation.isPending}
            >
              {mode === 'create' ? 'Thêm hệ thống' : 'Lưu thay đổi'}
            </Button>
          </>
        }
      >
        <form id="business-system-editor-form" onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Mã hệ thống *"
              value={form.code}
              maxLength={SYSTEM_FIELD_LIMITS.code}
              placeholder="VD: HRM, VSALE, VPRODUCTION"
              onChange={(e) => {
                const upper = e.target.value.toUpperCase();
                setForm((prev) => ({ ...prev, code: upper }));
                if (errors.code) setErrors((prev) => ({ ...prev, code: undefined }));
              }}
              error={errors.code}
              hint="Chữ in hoa, số, dấu - hoặc _, tối đa 50 ký tự."
            />

            <Input
              label="Thứ tự hiển thị *"
              type="number"
              min={0}
              step={1}
              value={form.displayOrder}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, displayOrder: e.target.value }));
                if (errors.displayOrder) {
                  setErrors((prev) => ({ ...prev, displayOrder: undefined }));
                }
              }}
              error={errors.displayOrder}
              hint="Số nguyên không âm (>= 0)."
            />
          </div>

          <Input
            label="Tên hệ thống *"
            value={form.name}
            maxLength={SYSTEM_FIELD_LIMITS.name}
            placeholder="VD: Hệ thống Quản trị Nhân sự"
            onChange={(e) => {
              setForm((prev) => ({ ...prev, name: e.target.value }));
              if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
            }}
            error={errors.name}
          />

          <div className="space-y-1">
            <Textarea
              label="Mô tả"
              rows={3}
              value={form.description}
              maxLength={SYSTEM_FIELD_LIMITS.description}
              placeholder="Mô tả ngắn về phạm vi nghiệp vụ của hệ thống..."
              onChange={(e) => {
                setForm((prev) => ({ ...prev, description: e.target.value }));
                if (errors.description) {
                  setErrors((prev) => ({ ...prev, description: undefined }));
                }
              }}
              error={errors.description}
            />
            <div className="text-right text-[11px] text-content-secondary tabular-nums">
              {form.description.length}/{SYSTEM_FIELD_LIMITS.description}
            </div>
          </div>

          <Input
            label="Website ứng dụng"
            value={form.websiteUrl}
            maxLength={SYSTEM_FIELD_LIMITS.websiteUrl}
            placeholder="https://hrm.vinhgia.vn"
            onChange={(e) => {
              setForm((prev) => ({ ...prev, websiteUrl: e.target.value }));
              if (errors.websiteUrl) setErrors((prev) => ({ ...prev, websiteUrl: undefined }));
            }}
            error={errors.websiteUrl}
            hint="URL HTTP/HTTPS hợp lệ, không chứa tham số truy vấn (?query), ký tự neo (#) hoặc userinfo."
          />

          <div className="space-y-2">
            <div className="text-sm font-medium text-content-primary">Biểu tượng hệ thống</div>
            <AgentIconPicker
              value={form.icon}
              onChange={(iconKey) => setForm((prev) => ({ ...prev, icon: iconKey }))}
            />
            {errors.icon && <p className="text-xs text-danger">{errors.icon}</p>}
          </div>

          <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-background/60 p-3.5">
            <div className="space-y-0.5">
              <div className="text-sm font-medium text-content-primary">Trạng thái hoạt động</div>
              <p className="text-xs text-content-secondary">
                {mode === 'create'
                  ? 'Hệ thống mới mặc định tắt để hoàn tất khai báo nguồn dữ liệu trước khi kích hoạt.'
                  : 'Khi tắt hệ thống, toàn bộ nguồn dữ liệu thuộc hệ thống sẽ tạm ngừng hiệu lực khai thác.'}
              </p>
            </div>
            <Switch
              checked={form.isEnabled}
              onCheckedChange={(checked) => setForm((prev) => ({ ...prev, isEnabled: checked }))}
            />
          </div>
        </form>
      </Drawer>

      <ConfirmDialog
        open={confirmDiscardOpen}
        title="Hủy thay đổi chưa lưu?"
        description="Bạn có dữ liệu chưa được lưu. Đóng biểu mẫu sẽ làm mất các thay đổi vừa nhập."
        confirmLabel="Đóng không lưu"
        cancelLabel="Tiếp tục chỉnh sửa"
        variant="danger"
        onClose={() => setConfirmDiscardOpen(false)}
        onConfirm={() => {
          setConfirmDiscardOpen(false);
          onClose();
        }}
      />
    </>
  );
};
