import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Info,
  Loader2,
  Lock,
  Mail,
} from 'lucide-react';
import { Button } from '@/components/ui';
import { queryClient } from '@/lib/queryClient';
import { authService } from '@/services/authService';
import { useAuthStore } from '@/stores/authStore';
import { useChatStore } from '@/stores/chatStore';
import { toast } from '@/stores/toastStore';
import { APP_CONFIG } from '@/lib/config';
import { AIOrb } from './components/AIOrb';
import { BrandExperience } from './components/BrandExperience';
import { BrandMark } from './components/BrandMark';

const REMEMBERED_USERNAME_KEY = 'vai_remembered_username';

const loginSchema = z.object({
  username: z.string().min(1, 'Vui lòng nhập tên đăng nhập, mã nhân viên hoặc email'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const setPendingOtpSession = useAuthStore((s) => s.setPendingOtpSession);
  const completeAuthLogin = useAuthStore((s) => s.completeAuthLogin);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: '',
      password: '',
    },
  });

  useEffect(() => {
    try {
      const savedUsername = window.localStorage.getItem(REMEMBERED_USERNAME_KEY);
      if (savedUsername && savedUsername.trim()) {
        setValue('username', savedUsername.trim(), { shouldValidate: false });
        setRememberMe(true);
      }
    } catch {
      // Ignore storage errors in restricted browser contexts
    }
  }, [setValue]);

  const persistRememberedUsername = (username: string, shouldRemember: boolean) => {
    try {
      if (shouldRemember && username.trim()) {
        window.localStorage.setItem(REMEMBERED_USERNAME_KEY, username.trim());
      } else {
        window.localStorage.removeItem(REMEMBERED_USERNAME_KEY);
      }
    } catch {
      // Ignore storage errors in restricted browser contexts
    }
  };

  const onSubmit = async (values: LoginFormValues) => {
    persistRememberedUsername(values.username, rememberMe);

    try {
      const result = await authService.login(values);

      if (result.requiresPasskey || result.outcome === 'RequiresPasskey') {
        setPendingOtpSession({
          loginSessionId: result.loginSessionId ?? result.challengeId ?? undefined,
          challengeId: result.challengeId ?? result.loginSessionId ?? undefined,
          requiredSecondFactor: 'PASSKEY',
          maskedDestination: result.maskedDestination ?? undefined,
          message: result.message ?? undefined,
          expiresAt: result.challengeExpiresAt ?? undefined,
          resendAvailableAt: result.resendAvailableAt ?? undefined,
          user: result.user ?? undefined,
          username: result.user?.username ?? values.username.trim(),
          requestedAt: new Date().toISOString(),
        });
        toast.info(
          'Yêu cầu xác thực Passkey',
          result.message || 'Vui lòng xác thực bằng Passkey hoặc chuyển sang mã OTP.',
        );
        navigate('/verify-otp');
        return;
      }

      if (result.requiresOtp || result.outcome === 'RequiresOtp') {
        setPendingOtpSession({
          loginSessionId: result.loginSessionId ?? result.challengeId ?? undefined,
          challengeId: result.challengeId ?? result.loginSessionId ?? undefined,
          requiredSecondFactor: 'OTP',
          maskedDestination: result.maskedDestination ?? undefined,
          message: result.message ?? undefined,
          expiresAt: result.challengeExpiresAt ?? undefined,
          resendAvailableAt: result.resendAvailableAt ?? undefined,
          user: result.user ?? undefined,
          username: result.user?.username ?? values.username.trim(),
          requestedAt: new Date().toISOString(),
        });
        toast.info(
          'Yêu cầu xác thực OTP',
          result.message || 'Vui lòng nhập mã OTP 6 chữ số để hoàn tất đăng nhập.',
        );
        navigate('/verify-otp');
        return;
      }

      if (result.user || !APP_CONFIG.useMockApi) {
        const verifiedUser = APP_CONFIG.useMockApi
          ? result.user!
          : await authService.getVaiMe();

        useChatStore.getState().resetForLogout();
        queryClient.clear();

        completeAuthLogin({
          user: verifiedUser,
          accessToken: result.accessToken ?? null,
          accessTokenExpiresAt: result.accessTokenExpiresAt ?? null,
          mustChangePassword:
            result.requiresPasswordChange || result.outcome === 'RequiresPasswordChange',
        });

        if (result.requiresPasswordChange || result.outcome === 'RequiresPasswordChange') {
          toast.warning(
            'Yêu cầu đổi mật khẩu',
            'Tài khoản cần thiết lập mật khẩu mới trước khi sử dụng hệ thống.',
          );
          navigate('/change-password', { replace: true });
        } else {
          toast.success(
            `Xin chào, ${verifiedUser.fullName}`,
            'Đăng nhập vào Vinh Gia AI Hub thành công.',
          );
          navigate('/chat', { replace: true });
        }
      }
    } catch (err) {
      toast.error(
        'Đăng nhập không thành công',
        err instanceof Error ? err.message : 'Vui lòng kiểm tra lại thông tin.',
      );
    }
  };

  const fillDevAccount = (role: 'admin' | 'employee') => {
    const opts = { shouldValidate: true, shouldDirty: true, shouldTouch: true };
    if (role === 'admin') {
      setValue('username', 'admin', opts);
      setValue('password', ['Admin', '123'].join('@'), opts);
    } else {
      setValue('username', 'employee', opts);
      setValue('password', ['Employee', '123'].join('@'), opts);
    }
  };

  return (
    <main
      className="grid min-h-screen w-full grid-cols-1 bg-[#F7FAFC] lg:grid-cols-[minmax(0,1.34fr)_minmax(440px,1fr)] xl:grid-cols-[minmax(0,1.4fr)_minmax(500px,1fr)]"
      style={{ fontFamily: "'Be Vietnam Pro', system-ui, -apple-system, sans-serif" }}
    >
      {/* Left Panel — Full AI Brand Experience (desktop & laptop split-screen) */}
      <div className="hidden lg:flex lg:min-h-screen lg:flex-col">
        <BrandExperience />
      </div>

      {/* Mobile & Tablet Compact Ambient Brand Header */}
      <div className="relative overflow-hidden border-b border-[#E1EBF2] bg-gradient-to-br from-[#F4F9FC] via-[#E9F3F8] to-[#DFEDF4] px-6 py-5 sm:px-10 sm:py-6 lg:hidden">
        <div
          className="tech-grid-surface pointer-events-none absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_85%_85%_at_80%_50%,black_25%,transparent_90%)]"
          aria-hidden="true"
        />
        <div
          className="surface-grain pointer-events-none absolute inset-0 opacity-[0.03]"
          aria-hidden="true"
        />

        <div className="relative z-10 mx-auto flex max-w-[540px] items-center justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2.5">
              <BrandMark size="sm" />
              <div className="flex flex-col leading-tight">
                <span className="text-[13.5px] font-bold tracking-[0.04em] text-[#102A3A] whitespace-nowrap">
                  AI HUB VINH GIA
                </span>
                <span className="text-[10px] font-semibold tracking-[0.14em] text-[#0E6481] uppercase whitespace-nowrap">
                  Intelligence Platform
                </span>
              </div>
            </div>
            <p className="mt-1.5 text-[13px] font-medium leading-snug text-[#3F5A6E]">
              Không gian trí tuệ dành cho doanh nghiệp
            </p>
          </div>

          <div className="shrink-0">
            <div className="hidden sm:block">
              <AIOrb size={108} interactive={false} />
            </div>
            <div className="block sm:hidden">
              <AIOrb size={80} interactive={false} />
            </div>
          </div>
        </div>
      </div>

      {/* Right Panel — Login Experience */}
      <section
        aria-label="Biểu mẫu đăng nhập"
        className="relative flex flex-1 flex-col justify-between bg-white px-6 py-8 sm:px-10 sm:py-10 lg:min-h-screen lg:border-l lg:border-[#DCE6EE] lg:px-12 lg:py-11 xl:px-16 xl:py-12"
      >
        {/* Whisper-quiet top-right radial sheen */}
        <div
          className="pointer-events-none absolute top-0 right-0 h-72 w-72 rounded-bl-full bg-gradient-to-bl from-[#22B8CF]/[0.045] via-[#0E6481]/[0.015] to-transparent"
          aria-hidden="true"
        />

        {/* Quiet top editorial utility line (desktop) */}
        <div className="relative z-10 hidden items-center justify-between text-[12px] text-[#7A8E9E] lg:flex">
          <span className="font-medium text-[#5B7386]">Trung tâm Trí tuệ Nhân tạo Vinh Gia</span>
          <span className="text-[11.5px] font-medium text-[#8A9CAC]">V-AI Enterprise</span>
        </div>

        {/* Main Form Stage — optically centered */}
        <div className="vai-login-enter relative z-10 my-auto py-2 sm:py-6">
          <div className="mx-auto w-full max-w-[408px]">
            {/* Editorial Form Header */}
            <header className="mb-8">
              <div className="mb-6 flex items-center gap-3">
                <BrandMark size="sm" />
                <span className="h-3.5 w-px bg-[#DCE6EE]" aria-hidden="true" />
                <span className="text-[11px] font-semibold tracking-[0.14em] text-[#0E6481] uppercase">
                  Cổng truy cập nội bộ
                </span>
              </div>

              <h2 className="text-[clamp(1.75rem,2.4vw,2.05rem)] font-semibold leading-[1.18] tracking-[-0.032em] text-[#102A3A]">
                Chào mừng trở lại
              </h2>
              <p className="mt-2 text-[14.5px] leading-[1.6] tracking-[-0.005em] text-[#64748B]">
                Đăng nhập để tiếp tục làm việc cùng AI Hub Vinh Gia
              </p>
            </header>

            {/* Login Form */}
            <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-5">
              {/* Username / Email Field */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="vai-login-username"
                  className="text-[13px] font-medium tracking-[-0.008em] text-[#162B3A]"
                >
                  Tài khoản / Email công ty
                </label>

                <div className="group relative flex items-center">
                  <span
                    className={`pointer-events-none absolute left-3.5 flex items-center justify-center transition-colors duration-200 ${
                      errors.username
                        ? 'text-red-500'
                        : 'text-[#8C9EAD] group-hover:text-[#5B7386] group-focus-within:text-[#0E6481]'
                    }`}
                    aria-hidden="true"
                  >
                    <Mail className="h-[17px] w-[17px]" strokeWidth={1.7} />
                  </span>

                  <input
                    id="vai-login-username"
                    type="text"
                    autoComplete="username"
                    inputMode="email"
                    placeholder="VD: VGNV00035 hoặc email công ty"
                    aria-invalid={Boolean(errors.username)}
                    aria-describedby={errors.username ? 'vai-login-username-error' : undefined}
                    disabled={isSubmitting}
                    className={[
                      'input-enterprise h-[48px] w-full rounded-[11px] border bg-white pl-[42px] pr-3.5 text-[14px] tracking-[-0.005em] text-[#102A3A] placeholder:text-[#98A9B8] outline-none',
                      errors.username
                        ? 'border-red-300 bg-red-50/[0.22] focus:border-red-500 focus:shadow-[0_0_0_3.5px_rgba(239,68,68,0.12)]'
                        : 'border-[#D5E0E8] hover:border-[#A9BFCE] focus:border-[#0E6481]',
                      isSubmitting ? 'cursor-not-allowed bg-[#F6F9FB] text-[#94A3B8] opacity-80' : '',
                    ].join(' ')}
                    {...register('username')}
                  />
                </div>

                {errors.username?.message && (
                  <p
                    id="vai-login-username-error"
                    role="alert"
                    className="mt-0.5 flex items-start gap-1.5 text-[12px] font-medium leading-snug text-red-600"
                  >
                    <AlertCircle className="mt-[1.5px] h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                    <span>{errors.username.message}</span>
                  </p>
                )}
              </div>

              {/* Password Field */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="vai-login-password"
                  className="text-[13px] font-medium tracking-[-0.008em] text-[#162B3A]"
                >
                  Mật khẩu
                </label>

                <div className="group relative flex items-center">
                  <span
                    className={`pointer-events-none absolute left-3.5 flex items-center justify-center transition-colors duration-200 ${
                      errors.password
                        ? 'text-red-500'
                        : 'text-[#8C9EAD] group-hover:text-[#5B7386] group-focus-within:text-[#0E6481]'
                    }`}
                    aria-hidden="true"
                  >
                    <Lock className="h-[17px] w-[17px]" strokeWidth={1.7} />
                  </span>

                  <input
                    id="vai-login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Nhập mật khẩu"
                    aria-invalid={Boolean(errors.password)}
                    aria-describedby={errors.password ? 'vai-login-password-error' : undefined}
                    disabled={isSubmitting}
                    className={[
                      'input-enterprise h-[48px] w-full rounded-[11px] border bg-white pl-[42px] pr-11 text-[14px] tracking-[-0.005em] text-[#102A3A] placeholder:text-[#98A9B8] outline-none',
                      errors.password
                        ? 'border-red-300 bg-red-50/[0.22] focus:border-red-500 focus:shadow-[0_0_0_3.5px_rgba(239,68,68,0.12)]'
                        : 'border-[#D5E0E8] hover:border-[#A9BFCE] focus:border-[#0E6481]',
                      isSubmitting ? 'cursor-not-allowed bg-[#F6F9FB] text-[#94A3B8] opacity-80' : '',
                    ].join(' ')}
                    {...register('password')}
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    disabled={isSubmitting}
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    aria-pressed={showPassword}
                    className="absolute right-2 flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#7A8E9E] transition-colors duration-150 hover:bg-[#F1F6F9] hover:text-[#102A3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E6481]/35 disabled:pointer-events-none"
                  >
                    {showPassword ? (
                      <EyeOff className="h-[16.5px] w-[16.5px]" strokeWidth={1.75} />
                    ) : (
                      <Eye className="h-[16.5px] w-[16.5px]" strokeWidth={1.75} />
                    )}
                  </button>
                </div>

                {errors.password?.message && (
                  <p
                    id="vai-login-password-error"
                    role="alert"
                    className="mt-0.5 flex items-start gap-1.5 text-[12px] font-medium leading-snug text-red-600"
                  >
                    <AlertCircle className="mt-[1.5px] h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                    <span>{errors.password.message}</span>
                  </p>
                )}
              </div>

              {/* Remember me & Forgot password */}
              <div className="flex items-center justify-between gap-4 pt-0.5">
                <label className="group inline-flex cursor-pointer items-center gap-2.5 select-none">
                  <span className="relative flex h-[17px] w-[17px] shrink-0 items-center justify-center">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      disabled={isSubmitting}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="peer sr-only"
                    />
                    <span
                      className={[
                        'flex h-[17px] w-[17px] items-center justify-center rounded-[5px] border transition-all duration-150',
                        'peer-focus-visible:ring-[3px] peer-focus-visible:ring-[#0E6481]/25 peer-focus-visible:ring-offset-1',
                        rememberMe
                          ? 'border-[#0E6481] bg-[#0E6481] shadow-[0_2px_6px_-2px_rgba(14,100,129,0.5)]'
                          : 'border-[#C4D3DE] bg-white group-hover:border-[#0E6481]/60',
                        isSubmitting ? 'opacity-60' : '',
                      ].join(' ')}
                    >
                      <svg
                        viewBox="0 0 12 10"
                        fill="none"
                        className={`h-[10px] w-[10px] transition-opacity duration-150 ${
                          rememberMe ? 'opacity-100' : 'opacity-0'
                        }`}
                        aria-hidden="true"
                      >
                        <path
                          d="M1.5 5.2L4.4 8.1L10.5 1.9"
                          stroke="#FFFFFF"
                          strokeWidth="1.9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </span>
                  </span>
                  <span className="text-[13px] font-medium text-[#4A6376] transition-colors group-hover:text-[#102A3A]">
                    Ghi nhớ đăng nhập
                  </span>
                </label>

                <Link
                  to="/forgot-password"
                  className="rounded text-[13px] font-medium text-[#0E6481] underline-offset-4 transition-colors duration-150 hover:text-[#102A3A] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E6481]/35 whitespace-nowrap"
                >
                  Quên mật khẩu?
                </Link>
              </div>

              {/* Primary Submit Button */}
              <div className="mt-2.5 flex flex-col gap-3">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn-brand-primary group flex h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-[11px] px-5 text-[14.5px] font-semibold tracking-[-0.008em] text-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#0E6481]/25 disabled:cursor-not-allowed disabled:opacity-65 whitespace-nowrap"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-[17px] w-[17px] animate-spin" strokeWidth={2} />
                      <span>Đang đăng nhập...</span>
                    </>
                  ) : (
                    <>
                      <span>Đăng nhập</span>
                      <ArrowRight
                        className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                        strokeWidth={2}
                      />
                    </>
                  )}
                </button>
              </div>
            </form>

            {APP_CONFIG.useMockApi && (
              <div className="mt-6 rounded-xl border border-primary/20 bg-primary-light/60 p-3 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-primary">
                  <Info className="h-3.5 w-3.5 shrink-0" />
                  <span>Tài khoản thử nghiệm (Dev Mock Auth)</span>
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fillDevAccount('admin')}
                  >
                    Điền Admin
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fillDevAccount('employee')}
                  >
                    Điền Employee
                  </Button>
                </div>
              </div>
            )}

            {/* Quiet brand footer */}
            <footer className="mt-8 border-t border-[#EEF3F7] pt-5 text-center">
              <p className="text-[12.5px] font-medium text-[#5B7386]">
                Được phát triển dành riêng cho hệ sinh thái Vinh Gia.
              </p>
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#8C9EAD]">
                Chỉ dành cho nhân sự được cấp quyền truy cập.
              </p>
            </footer>
          </div>
        </div>

        {/* Quiet footer line */}
        <div className="relative z-10 mt-6 flex flex-col items-center gap-1 border-t border-[#EEF3F7] pt-5 text-center lg:mt-0 lg:flex-row lg:justify-between lg:border-t-0 lg:pt-0 lg:text-left">
          <p className="text-[12px] text-[#7A8E9E]">Trí tuệ kết nối. Hiệu suất vượt trội.</p>
          <p className="text-[11.5px] text-[#94A3B8]">
            © {new Date().getFullYear()} Vinh Gia
          </p>
        </div>
      </section>
    </main>
  );
};
