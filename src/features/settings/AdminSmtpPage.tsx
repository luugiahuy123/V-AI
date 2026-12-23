import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Save,
  Send,
  Server,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { Badge, Button, Card, Input, Switch } from '@/components/ui';
import { ErrorState, PageHeader } from '@/components/common';
import { smtpService, type TestSmtpResultDto } from '@/services/smtpService';
import { useAuthStore } from '@/stores/authStore';
import { toast } from '@/stores/toastStore';

interface SmtpFormState {
  enabled: boolean;
  host: string;
  port: number;
  useTls: boolean;
  username: string;
  password: string;
  clearPassword: boolean;
  senderName: string;
  senderEmail: string;
  timeoutSeconds: number;
}

const PRESETS = [
  {
    id: 'm365',
    label: 'Microsoft 365 / Outlook',
    host: 'smtp.office365.com',
    port: 587,
    useTls: true,
    note: 'Hỗ trợ STARTTLS cổng 587 cho mail doanh nghiệp Microsoft 365.',
  },
  {
    id: 'gmail',
    label: 'Google Workspace / Gmail',
    host: 'smtp.gmail.com',
    port: 587,
    useTls: true,
    note: 'Yêu cầu bật xác minh 2 bước và dùng App Password (16 ký tự).',
  },
  {
    id: 'custom',
    label: 'SMTP Relay nội bộ',
    host: '',
    port: 587,
    useTls: true,
    note: 'Cấu hình thủ công địa chỉ IP/Domain và cổng máy chủ mail nội bộ.',
  },
] as const;

export const AdminSmtpPage: React.FC = () => {
  const qc = useQueryClient();
  const currentUser = useAuthStore((s) => s.user);
  const [showPassword, setShowPassword] = useState(false);
  const [testRecipient, setTestRecipient] = useState(currentUser?.email ?? '');
  const [testResult, setTestResult] = useState<TestSmtpResultDto | null>(null);

  const [form, setForm] = useState<SmtpFormState>({
    enabled: true,
    host: '',
    port: 587,
    useTls: true,
    username: '',
    password: '',
    clearPassword: false,
    senderName: 'Vinh Gia AI Hub (V-AI)',
    senderEmail: '',
    timeoutSeconds: 15,
  });

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-smtp-settings'],
    queryFn: () => smtpService.getSettings(),
  });

  useEffect(() => {
    if (data) {
      setForm({
        enabled: data.enabled,
        host: data.host ?? '',
        port: data.port || 587,
        useTls: data.useTls,
        username: data.username ?? '',
        password: '',
        clearPassword: false,
        senderName: data.senderName || 'Vinh Gia AI Hub (V-AI)',
        senderEmail: data.senderEmail ?? '',
        timeoutSeconds: data.timeoutSeconds || 15,
      });
    }
  }, [data]);

  useEffect(() => {
    if (!testRecipient && currentUser?.email) {
      setTestRecipient(currentUser.email);
    }
  }, [currentUser?.email, testRecipient]);

  const saveMutation = useMutation({
    mutationFn: () =>
      smtpService.saveSettings({
        enabled: form.enabled,
        host: form.host.trim(),
        port: Number(form.port) || 587,
        useTls: form.useTls,
        username: form.username.trim(),
        password: form.password ? form.password : undefined,
        clearPassword: form.clearPassword,
        senderName: form.senderName.trim() || 'Vinh Gia AI Hub (V-AI)',
        senderEmail: form.senderEmail.trim(),
        timeoutSeconds: Math.min(60, Math.max(5, Number(form.timeoutSeconds) || 15)),
      }),
    onSuccess: (updated) => {
      qc.setQueryData(['admin-smtp-settings'], updated);
      setForm((prev) => ({ ...prev, password: '', clearPassword: false }));
      toast.success(
        'Đã lưu cấu hình SMTP',
        'Cấu hình gửi email OTP và khôi phục mật khẩu đã có hiệu lực ngay lập tức.',
      );
    },
    onError: (err) => {
      toast.error(
        'Không thể lưu cấu hình SMTP',
        err instanceof Error ? err.message : 'Vui lòng kiểm tra lại thông tin máy chủ SMTP.',
      );
    },
  });

  const testMutation = useMutation({
    mutationFn: () =>
      smtpService.sendTestEmail({
        recipientEmail: testRecipient.trim(),
        recipientName: currentUser?.fullName || testRecipient.trim(),
      }),
    onSuccess: (res) => {
      setTestResult(res);
      if (res.success) {
        toast.success('Gửi email kiểm tra thành công', res.message);
      } else {
        toast.error('Kiểm tra kết nối SMTP thất bại', res.message);
      }
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : 'Không thể gửi email kiểm tra.';
      setTestResult({
        success: false,
        message: msg,
        effectiveHost: form.host,
        effectivePort: form.port,
        effectiveSenderEmail: form.senderEmail,
        activeSource: data?.activeSource ?? 'NotConfigured',
        elapsedMs: 0,
      });
      toast.error('Lỗi gửi email kiểm tra', msg);
    },
  });

  const applyPreset = (presetId: (typeof PRESETS)[number]['id']) => {
    const preset = PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setForm((prev) => ({
      ...prev,
      enabled: true,
      host: preset.host || prev.host,
      port: preset.port,
      useTls: preset.useTls,
    }));
    toast.info(`Đã áp dụng mẫu ${preset.label}`, preset.note);
  };

  if (isError) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Cấu hình Email / SMTP (Gửi mã OTP)"
          subtitle="Thiết lập máy chủ gửi email phục vụ xác thực 2 lớp OTP và khôi phục mật khẩu."
        />
        <ErrorState
          message={error instanceof Error ? error.message : undefined}
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const statusBadge =
    data?.activeSource === 'Database'
      ? { text: 'Đang hoạt động (Cấu hình Cổng Quản trị)', variant: 'success' as const }
      : data?.activeSource === 'AppSettings'
        ? { text: 'Đang dùng cấu hình máy chủ (AppSettings)', variant: 'info' as const }
        : { text: 'Chưa cấu hình SMTP', variant: 'warning' as const };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Cấu hình Email / SMTP"
        subtitle="Thiết lập tài khoản email gửi mã xác thực OTP đăng nhập hai lớp và liên kết khôi phục mật khẩu."
        badgeText={statusBadge.text}
        actions={
          <Button
            leftIcon={<Save className="h-4 w-4" />}
            onClick={() => saveMutation.mutate()}
            isLoading={saveMutation.isPending}
            disabled={isLoading}
          >
            Lưu cấu hình SMTP
          </Button>
        }
      />

      {/* Quick Presets */}
      <Card padding="md">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-content-primary">
              Mẫu cấu hình nhanh nhà cung cấp Email
            </h3>
            <p className="text-xs text-content-secondary">
              Chọn nhanh thông số máy chủ SMTP tiêu chuẩn, sau đó nhập email và mật khẩu ứng dụng của bạn.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((preset) => (
              <Button
                key={preset.id}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => applyPreset(preset.id)}
              >
                {preset.label}
              </Button>
            ))}
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Left 2 Columns: Main SMTP Config Form */}
        <Card padding="lg" className="lg:col-span-2">
          <div className="mb-5 flex items-center justify-between border-b border-border pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Server className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-content-primary">
                  Thông số máy chủ gửi Email (SMTP)
                </h3>
                <p className="text-xs text-content-secondary">
                  Mật khẩu SMTP được mã hóa AES-256-GCM trước khi lưu vào cơ sở dữ liệu VAI_DB.
                </p>
              </div>
            </div>
            <Switch
              checked={form.enabled}
              onCheckedChange={(checked) => setForm((s) => ({ ...s, enabled: checked }))}
              label={form.enabled ? 'Đang bật' : 'Đang tắt'}
            />
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <Input
                  label="Máy chủ SMTP (Host)"
                  required
                  value={form.host}
                  onChange={(e) => setForm((s) => ({ ...s, host: e.target.value }))}
                  placeholder="vd: smtp.office365.com hoặc smtp.gmail.com"
                />
              </div>
              <Input
                label="Cổng (Port)"
                type="number"
                required
                value={String(form.port)}
                onChange={(e) => setForm((s) => ({ ...s, port: Number(e.target.value) || 587 }))}
                placeholder="587"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Email gửi đi (Sender Email)"
                type="email"
                required
                value={form.senderEmail}
                onChange={(e) => setForm((s) => ({ ...s, senderEmail: e.target.value }))}
                placeholder="vd: no-reply@vinhgiapottery.com"
                leftIcon={<Mail className="h-4 w-4" />}
              />
              <Input
                label="Tên hiển thị người gửi (Sender Name)"
                value={form.senderName}
                onChange={(e) => setForm((s) => ({ ...s, senderName: e.target.value }))}
                placeholder="Vinh Gia AI Hub (V-AI)"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Tên đăng nhập SMTP (Username)"
                value={form.username}
                onChange={(e) => setForm((s) => ({ ...s, username: e.target.value }))}
                placeholder="Thường trùng với Email gửi đi"
                autoComplete="off"
              />
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-semibold text-content-primary">
                    Mật khẩu SMTP / App Password
                  </label>
                  {data?.hasPassword && !form.clearPassword && (
                    <Badge variant="success">Đã lưu mật khẩu mã hóa</Badge>
                  )}
                </div>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-content-muted" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={form.password}
                    onChange={(e) =>
                      setForm((s) => ({ ...s, password: e.target.value, clearPassword: false }))
                    }
                    placeholder={
                      data?.hasPassword && !form.clearPassword
                        ? 'Để trống nếu giữ nguyên mật khẩu hiện tại'
                        : 'Nhập mật khẩu hoặc App Password 16 ký tự'
                    }
                    autoComplete="new-password"
                    className="w-full rounded-md border border-border bg-surface py-2 pr-10 pl-9 text-sm text-content-primary placeholder:text-content-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-content-muted hover:text-content-primary"
                    aria-label="Hiện hoặc ẩn mật khẩu SMTP"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {data?.hasPassword && !form.clearPassword && (
                  <button
                    type="button"
                    onClick={() => setForm((s) => ({ ...s, password: '', clearPassword: true }))}
                    className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-danger hover:underline"
                  >
                    <Trash2 className="h-3 w-3" />
                    Xóa mật khẩu đã lưu khi bấm Lưu
                  </button>
                )}
                {form.clearPassword && (
                  <p className="mt-1 text-xs text-warning">
                    Mật khẩu đã lưu sẽ bị xóa khi bạn bấm &quot;Lưu cấu hình SMTP&quot;.
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 items-center gap-4 rounded-lg border border-border bg-surface-subtle/50 p-3.5 sm:grid-cols-2">
              <Switch
                checked={form.useTls}
                onCheckedChange={(checked) => setForm((s) => ({ ...s, useTls: checked }))}
                label="Bật mã hóa SSL / STARTTLS (Khuyến nghị)"
              />
              <Input
                label="Thời gian chờ tối đa (giây)"
                type="number"
                value={String(form.timeoutSeconds)}
                onChange={(e) =>
                  setForm((s) => ({ ...s, timeoutSeconds: Number(e.target.value) || 15 }))
                }
                placeholder="15"
              />
            </div>
          </div>
        </Card>

        {/* Right Column: Live Test Email + Security Tips */}
        <div className="space-y-5">
          <Card padding="lg">
            <div className="mb-4 flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400">
                <Send className="h-4.5 w-4.5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-content-primary">
                  Kiểm tra gửi Email OTP
                </h3>
                <p className="text-xs text-content-secondary">
                  Gửi thử email mẫu chứa mã OTP 6 chữ số để xác minh kết nối SMTP.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <Input
                label="Email nhận thử nghiệm"
                type="email"
                value={testRecipient}
                onChange={(e) => setTestRecipient(e.target.value)}
                placeholder="vd: sonluong@vinhgiapottery.com"
                leftIcon={<Mail className="h-4 w-4" />}
              />
              <Button
                type="button"
                variant="primary"
                className="w-full"
                leftIcon={<Send className="h-4 w-4" />}
                disabled={!testRecipient.trim() || saveMutation.isPending}
                isLoading={testMutation.isPending}
                onClick={() => testMutation.mutate()}
              >
                Gửi email kiểm tra OTP
              </Button>
              <p className="text-[11px] text-content-muted">
                Lưu ý: Hãy bấm <strong>Lưu cấu hình SMTP</strong> trước khi bấm gửi thử nghiệm.
              </p>
            </div>

            {testResult && (
              <div
                className={`mt-4 rounded-lg border p-3 text-xs ${
                  testResult.success
                    ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200'
                    : 'border-red-200 bg-red-50/70 text-red-900 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200'
                }`}
              >
                <div className="flex items-start gap-2">
                  {testResult.success ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  )}
                  <div className="space-y-1">
                    <div className="font-semibold">
                      {testResult.success ? 'Gửi thử nghiệm thành công' : 'Gửi thử nghiệm thất bại'}
                    </div>
                    <p className="leading-relaxed">{testResult.message}</p>
                    {testResult.effectiveHost && (
                      <p className="text-[11px] opacity-80">
                        Máy chủ: {testResult.effectiveHost}:{testResult.effectivePort} • Nguồn:{' '}
                        {testResult.activeSource}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </Card>

          <Card padding="md">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4.5 w-4.5 shrink-0 text-primary" />
              <div className="space-y-1.5 text-xs text-content-secondary">
                <div className="font-semibold text-content-primary">Hướng dẫn bảo mật SMTP</div>
                <ul className="list-disc space-y-1 pl-4">
                  <li>
                    Với <strong>Gmail / Google Workspace</strong>, hãy bật 2-Step Verification và tạo{' '}
                    <strong>App Password</strong> thay vì dùng mật khẩu đăng nhập chính.
                  </li>
                  <li>
                    Với <strong>Microsoft 365</strong>, đảm bảo tài khoản gửi đã được bật{' '}
                    <em>Authenticated SMTP</em> trong Exchange Admin Center.
                  </li>
                  <li>
                    Mọi thao tác lưu hoặc test SMTP đều được ghi nhận vào <strong>Nhật ký hoạt động</strong>{' '}
                    (không lưu mật khẩu).
                  </li>
                </ul>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
