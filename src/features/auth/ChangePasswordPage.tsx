import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Lock, ArrowLeft } from 'lucide-react';
import { Button, Card, Input } from '@/components/ui';
import { APP_CONFIG } from '@/lib/config';
import { authService } from '@/services/authService';
import { useAuthStore } from '@/stores/authStore';
import { toast } from '@/stores/toastStore';

const minPwdLength = APP_CONFIG.useMockApi ? 8 : 12;

const changePwSchema = z
  .object({
    currentPassword: z.string().min(1, 'Vui lòng nhập mật khẩu hiện tại'),
    newPassword: z
      .string()
      .min(minPwdLength, `Mật khẩu mới cần tối thiểu ${minPwdLength} ký tự`)
      .max(128, 'Mật khẩu không được vượt quá 128 ký tự'),
    confirmPassword: z.string().min(1, 'Vui lòng xác nhận mật khẩu mới'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Mật khẩu xác nhận không khớp',
    path: ['confirmPassword'],
  });

type ChangePwValues = z.infer<typeof changePwSchema>;

export const ChangePasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const mustChangePassword = useAuthStore((s) => s.mustChangePassword);
  const completeAuthLogin = useAuthStore((s) => s.completeAuthLogin);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePwValues>({
    resolver: zodResolver(changePwSchema),
  });

  const onSubmit = async (values: ChangePwValues) => {
    try {
      const res = await authService.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });

      if (res.data?.user) {
        completeAuthLogin({
          user: res.data.user,
          accessToken: res.data.accessToken ?? null,
          accessTokenExpiresAt: res.data.accessTokenExpiresAt ?? null,
          mustChangePassword: false,
        });
      }

      toast.success('Cập nhật thành công', res.message);
      reset();
      navigate('/chat', { replace: true });
    } catch (err) {
      toast.error('Đổi mật khẩu thất bại', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-[440px] space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-content-primary">V-AI</h1>
          <p className="mt-0.5 text-sm text-content-secondary">Vinh Gia AI Hub — Bảo mật tài khoản</p>
        </div>

        <Card padding="lg">
          <div className="mb-5">
            <h2 className="text-base font-semibold text-content-primary">
              {mustChangePassword ? 'Đổi mật khẩu bắt buộc' : 'Đổi mật khẩu'}
            </h2>
            <p className="mt-0.5 text-xs text-content-secondary">
              Mật khẩu mới cần tối thiểu {minPwdLength} ký tự (hỗ trợ passphrase dài). Toàn bộ phiên cũ sẽ tự động thu hồi sau khi đổi.
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <Input
              label="Mật khẩu hiện tại"
              type="password"
              leftIcon={<Lock className="h-4 w-4" />}
              error={errors.currentPassword?.message}
              {...register('currentPassword')}
            />
            <Input
              label="Mật khẩu mới"
              type="password"
              leftIcon={<Lock className="h-4 w-4" />}
              error={errors.newPassword?.message}
              {...register('newPassword')}
            />
            <Input
              label="Xác nhận mật khẩu mới"
              type="password"
              leftIcon={<Lock className="h-4 w-4" />}
              error={errors.confirmPassword?.message}
              {...register('confirmPassword')}
            />

            <div className="flex items-center justify-end gap-2 pt-2">
              {!mustChangePassword && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => navigate(-1)}
                  leftIcon={<ArrowLeft className="h-4 w-4" />}
                >
                  Hủy
                </Button>
              )}
              <Button type="submit" isLoading={isSubmitting}>
                Lưu mật khẩu mới
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
};
