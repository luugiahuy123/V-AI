import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Save } from 'lucide-react';
import {
  Button,
  Card,
  Input,
  Select,
  Skeleton,
  Switch,
} from '@/components/ui';
import { ErrorState, PageHeader } from '@/components/common';
import { governanceService } from '@/services/governanceService';
import { toast } from '@/stores/toastStore';
import { formatDateTime } from '@/utils/format';
import type { SystemSettingsConfig } from '@/types';

export const AdminSettingsPage: React.FC = () => {
  const qc = useQueryClient();
  const [form, setForm] = useState<SystemSettingsConfig | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-system-settings'],
    queryFn: () => governanceService.getSystemSettings(),
  });

  useEffect(() => {
    if (data) setForm(data);
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: (payload: Partial<SystemSettingsConfig>) =>
      governanceService.updateSystemSettings(payload),
    onSuccess: (updated) => {
      qc.invalidateQueries({ queryKey: ['admin-system-settings'] });
      setForm(updated);
      toast.success('Đã lưu cài đặt hệ thống V-AI');
    },
  });

  if (isError) {
    return (
      <ErrorState
        message={error instanceof Error ? error.message : undefined}
        onRetry={() => refetch()}
      />
    );
  }

  if (isLoading || !form) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cài đặt Hệ thống"
        subtitle="Thiết lập thông tin định danh nền tảng, múi giờ vận hành, chính sách lưu trữ và bảo mật phiên làm việc."
        actions={
          <Button
            leftIcon={<Save className="h-4 w-4" />}
            onClick={() => saveMutation.mutate(form)}
            isLoading={saveMutation.isPending}
          >
            Lưu thay đổi
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="space-y-4">
          <h3 className="border-b border-border pb-2.5 text-sm font-semibold text-content-primary">
            Thông tin chung & Địa phương hóa
          </h3>
          <Input
            label="Tên doanh nghiệp"
            value={form.organizationName}
            onChange={(e) => setForm({ ...form, organizationName: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Tên nền tảng"
              value={form.platformName}
              onChange={(e) => setForm({ ...form, platformName: e.target.value })}
            />
            <Input
              label="Tên viết tắt"
              value={form.shortName}
              onChange={(e) => setForm({ ...form, shortName: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Ngôn ngữ mặc định"
              value={form.defaultLanguage}
              onChange={(v) => setForm({ ...form, defaultLanguage: v })}
              options={[{ value: 'vi-VN', label: 'Tiếng Việt (vi-VN)' }]}
            />
            <Select
              label="Múi giờ chuẩn"
              value={form.timezone}
              onChange={(v) => setForm({ ...form, timezone: v })}
              options={[
                { value: 'Asia/Ho_Chi_Minh', label: 'Asia/Ho_Chi_Minh (GMT+7)' },
              ]}
            />
          </div>
        </Card>

        <Card className="space-y-4">
          <h3 className="border-b border-border pb-2.5 text-sm font-semibold text-content-primary">
            Mặc định AI Workspace & Tệp đính kèm
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Model Selector mặc định"
              value={form.defaultModelSelector}
              onChange={(v) => setForm({ ...form, defaultModelSelector: v })}
              options={[
                { value: 'auto', label: 'Auto — Tự động lựa chọn' },
                { value: 'gemini-flash-lite', label: 'Gemini Flash-Lite' },
                { value: 'gemini-pro', label: 'Gemini Pro' },
                { value: 'openai-gpt', label: 'OpenAI GPT' },
                { value: 'claude', label: 'Claude' },
              ]}
            />
            <Input
              label="Giới hạn tệp đính kèm (MB)"
              type="number"
              value={form.maxAttachmentSizeMb}
              onChange={(e) =>
                setForm({ ...form, maxAttachmentSizeMb: Number(e.target.value) })
              }
            />
          </div>

          <Switch
            checked={form.enableRagCitations}
            onCheckedChange={(v) => setForm({ ...form, enableRagCitations: v })}
            label="Hiển thị trích dẫn nguồn Kho tri thức (Source Citations)"
            description="Đính kèm đoạn trích tài liệu bên dưới phản hồi của Trợ lý AI."
          />

          <Switch
            checked={form.enableFileAttachments}
            onCheckedChange={(v) => setForm({ ...form, enableFileAttachments: v })}
            label="Cho phép đính kèm tệp trong khung hội thoại"
            description="Hỗ trợ chọn tệp PDF, DOCX, XLSX, TXT, PNG, JPG."
          />
        </Card>

        <Card className="space-y-4 lg:col-span-2">
          <h3 className="border-b border-border pb-2.5 text-sm font-semibold text-content-primary">
            Bảo mật, Phiên làm việc & Lưu trữ dữ liệu
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Thời gian chờ phiên đăng nhập (Phút)"
              type="number"
              value={form.sessionTimeoutMinutes}
              onChange={(e) =>
                setForm({ ...form, sessionTimeoutMinutes: Number(e.target.value) })
              }
            />
            <Input
              label="Thời hạn lưu trữ nhật ký hội thoại (Ngày)"
              type="number"
              value={form.retentionDays}
              onChange={(e) => setForm({ ...form, retentionDays: Number(e.target.value) })}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 pt-1 sm:grid-cols-3">
            <Switch
              checked={form.requireOtpOnLogin}
              onCheckedChange={(v) => setForm({ ...form, requireOtpOnLogin: v })}
              label="Bắt buộc OTP khi đăng nhập"
            />
            <Switch
              checked={form.allowFeedbackCollection}
              onCheckedChange={(v) => setForm({ ...form, allowFeedbackCollection: v })}
              label="Thu thập đánh giá Like/Dislike"
            />
            <Switch
              checked={form.maintenanceMode}
              onCheckedChange={(v) => setForm({ ...form, maintenanceMode: v })}
              label="Chế độ bảo trì định kỳ"
            />
          </div>

          <div className="border-t border-border pt-3 text-xs text-content-secondary">
            Lần cập nhật cấu hình gần nhất: {formatDateTime(form.updatedAt)}
          </div>
        </Card>
      </div>
    </div>
  );
};
