import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  KeyRound,
  Layers,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { APP_CONFIG } from '@/lib/config';
import { queryClient } from '@/lib/queryClient';
import { isWebAuthnSupported, runPasskeyLoginAssertion } from '@/lib/webauthn';
import { authService } from '@/services/authService';
import { useAuthStore } from '@/stores/authStore';
import { useChatStore } from '@/stores/chatStore';
import { toast } from '@/stores/toastStore';

const otpSchema = z.object({
  otpCode: z
    .string()
    .trim()
    .length(6, 'Mã OTP gồm đúng 6 chữ số')
    .regex(/^\d{6}$/, 'Mã OTP chỉ bao gồm chữ số'),
});

type OtpFormValues = z.infer<typeof otpSchema>;

export const VerifyOtpPage: React.FC = () => {
  const navigate = useNavigate();
  const pendingOtpSession = useAuthStore((s) => s.pendingOtpSession);
  const setPendingOtpSession = useAuthStore((s) => s.setPendingOtpSession);
  const completeAuthLogin = useAuthStore((s) => s.completeAuthLogin);
  const [resending, setResending] = useState(false);
  const [verifyingPasskey, setVerifyingPasskey] = useState(false);
  const [fallingBackOtp, setFallingBackOtp] = useState(false);

  const isPasskeyMode = pendingOtpSession?.requiredSecondFactor === 'PASSKEY';
  const passkeySupported = isWebAuthnSupported();

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<OtpFormValues>({
    resolver: zodResolver(otpSchema),
    defaultValues: { otpCode: '' },
  });

  if (!pendingOtpSession) {
    return <Navigate to="/login" replace />;
  }

  const onSubmit = async (values: OtpFormValues) => {
    try {
      const verified = await authService.verifyOtp({
        loginSessionId: pendingOtpSession.loginSessionId,
        challengeId: pendingOtpSession.challengeId,
        username: pendingOtpSession.username,
        otpCode: values.otpCode,
      });

      const verifiedUser = APP_CONFIG.useMockApi
        ? verified.user
        : await authService.getVaiMe();

      if (!verifiedUser) {
        throw new Error('Không nhận được thông tin hồ sơ người dùng từ máy chủ.');
      }

      const requiresPwdChange =
        verified.requiresPasswordChange || verified.outcome === 'RequiresPasswordChange';

      useChatStore.getState().resetForLogout();
      queryClient.clear();

      completeAuthLogin({
        user: verifiedUser,
        accessToken: verified.accessToken ?? null,
        accessTokenExpiresAt: verified.accessTokenExpiresAt ?? null,
        mustChangePassword: requiresPwdChange,
      });

      if (requiresPwdChange) {
        toast.warning(
          'Yêu cầu đổi mật khẩu',
          'Vui lòng đổi mật khẩu mới để kích hoạt đầy đủ quyền sử dụng V-AI.',
        );
        navigate('/change-password', { replace: true });
      } else {
        toast.success(
          `Xin chào, ${verifiedUser.fullName}`,
          'Đăng nhập vào Vinh Gia AI Hub thành công.',
        );
        navigate('/chat', { replace: true });
      }
    } catch (err) {
      toast.error(
        'Xác thực OTP thất bại',
        err instanceof Error ? err.message : 'Mã OTP không đúng.',
      );
    }
  };

  const handlePasskeyVerify = async () => {
    const loginSessionId = pendingOtpSession.loginSessionId || pendingOtpSession.challengeId;
    if (!loginSessionId) {
      toast.error('Phiên đăng nhập không hợp lệ', 'Vui lòng quay lại màn hình đăng nhập.');
      return;
    }

    setVerifyingPasskey(true);
    try {
      const options = await authService.getPasskeyLoginOptions(loginSessionId);
      if (!options.publicKey || !options.challengeId) {
        throw new Error(options.message || 'Không lấy được thử thách Passkey từ máy chủ.');
      }

      const credential = await runPasskeyLoginAssertion(options.publicKey);
      const verified = await authService.verifyPasskeyLogin({
        loginSessionId,
        challengeId: options.challengeId,
        credential,
      });

      if (verified.requiresOtp || verified.outcome === 'RequiresOtp') {
        setPendingOtpSession({
          ...pendingOtpSession,
          loginSessionId: verified.loginSessionId ?? loginSessionId,
          challengeId: verified.challengeId ?? loginSessionId,
          requiredSecondFactor: 'OTP',
          message: verified.message ?? undefined,
          requestedAt: new Date().toISOString(),
        });
        toast.info(
          'Chuyển sang xác thực OTP',
          verified.message || 'Vui lòng nhập mã OTP để hoàn tất đăng nhập.',
        );
        return;
      }

      const verifiedUser = await authService.getVaiMe();

      useChatStore.getState().resetForLogout();
      queryClient.clear();

      completeAuthLogin({
        user: verifiedUser,
        accessToken: null,
        accessTokenExpiresAt: null,
        mustChangePassword: false,
      });
      toast.success(
        `Xin chào, ${verifiedUser.fullName}`,
        'Xác thực Passkey thành công.',
      );
      navigate('/chat', { replace: true });
    } catch (err) {
      toast.error(
        'Xác thực Passkey thất bại',
        err instanceof Error ? err.message : 'Không thể xác thực bằng Passkey.',
      );
    } finally {
      setVerifyingPasskey(false);
    }
  };

  const handleFallbackToOtp = async () => {
    const loginSessionId = pendingOtpSession.loginSessionId || pendingOtpSession.challengeId;
    if (!loginSessionId) {
      navigate('/login');
      return;
    }

    setFallingBackOtp(true);
    try {
      const next = await authService.fallbackPasskeyToOtp(loginSessionId);
      setPendingOtpSession({
        ...pendingOtpSession,
        loginSessionId: next.loginSessionId ?? loginSessionId,
        challengeId: next.challengeId ?? loginSessionId,
        requiredSecondFactor: 'OTP',
        message: next.message ?? undefined,
        requestedAt: new Date().toISOString(),
      });
      toast.success(
        'Đã chuyển sang xác thực OTP',
        next.message || 'Mã OTP đã được gửi tới email đăng ký của bạn.',
      );
    } catch (err) {
      toast.error(
        'Không thể chuyển sang OTP',
        err instanceof Error ? err.message : 'Vui lòng thử lại sau ít giây.',
      );
    } finally {
      setFallingBackOtp(false);
    }
  };

  const handleResend = async () => {
    if (APP_CONFIG.useMockApi) {
      toast.info('Đã gửi lại mã OTP', 'Mã xác thực mô phỏng mới đã được tạo.');
      return;
    }

    if (!pendingOtpSession.challengeId) return;
    setResending(true);
    try {
      const next = await authService.resendOtp(pendingOtpSession.challengeId);
      setPendingOtpSession({
        ...pendingOtpSession,
        challengeId: next.challengeId,
        expiresAt: next.expiresAt,
        resendAvailableAt: next.resendAvailableAt,
        maskedDestination: next.maskedDestination,
        requestedAt: new Date().toISOString(),
      });
      toast.success('Đã gửi lại mã OTP', `Mã OTP mới đã được gửi tới ${next.maskedDestination}.`);
    } catch (err) {
      toast.error(
        'Không thể gửi lại OTP',
        err instanceof Error ? err.message : 'Vui lòng thử lại sau ít giây.',
      );
    } finally {
      setResending(false);
    }
  };

  return (
    <div
      className="grid min-h-screen w-full grid-cols-1 lg:grid-cols-[55%_45%]"
      style={{ fontFamily: "'Be Vietnam Pro', system-ui, -apple-system, sans-serif" }}
    >
      {/* LEFT PANEL: Synchronized with LoginPage Enterprise AI Globe Hero */}
      <div className="relative hidden overflow-hidden bg-[#031126] text-white lg:flex lg:flex-col lg:justify-start">
        <img
          src="/images/vai-login-bg.jpg"
          alt="V-AI Enterprise AI Globe"
          className="pointer-events-none absolute inset-0 h-full w-full translate-y-[7%] scale-[1.03] object-cover object-center select-none"
        />

        <div className="relative z-10 mx-auto w-full max-w-[660px] px-10 pt-8 xl:px-14 xl:pt-10">
          <div className="flex items-center gap-3.5">
            <span className="text-[30px] leading-none font-extrabold tracking-tight">
              <span className="text-white">V-</span>
              <span className="text-[#38E8FF]">AI</span>
            </span>
            <span className="h-5 w-px bg-white/25" />
            <span className="text-[12px] font-semibold tracking-[0.22em] text-slate-100/90 uppercase">
              VINH GIA AI HUB
            </span>
          </div>

          <div className="mt-5 h-[3px] w-10 rounded-full bg-[#38E8FF]" />

          <h1 className="mt-4 text-[34px] leading-[1.18] font-extrabold tracking-tight text-white xl:text-[42px]">
            Xác thực hai lớp
            <br />
            bảo vệ tài khoản{' '}
            <span className="text-[#38E8FF]">tuyệt đối</span>
          </h1>

          <p className="mt-3 text-[15px] font-normal text-slate-200/90 xl:text-[16px]">
            Mã OTP một lần qua email nội bộ giúp ngăn chặn truy cập trái phép.
          </p>

          <div className="mt-5 grid max-w-[560px] grid-cols-3 gap-3">
            <div className="flex items-center justify-center gap-2 rounded-xl border border-cyan-300/25 bg-[#0A2540]/55 px-3 py-2.5 backdrop-blur-md">
              <ShieldCheck className="h-4.5 w-4.5 shrink-0 text-[#38E8FF]" />
              <span className="truncate text-[13px] font-semibold text-white">Bảo mật nội bộ</span>
            </div>
            <div className="flex items-center justify-center gap-2 rounded-xl border border-cyan-300/25 bg-[#0A2540]/55 px-3 py-2.5 backdrop-blur-md">
              <Bot className="h-4.5 w-4.5 shrink-0 text-[#38E8FF]" />
              <span className="truncate text-[13px] font-semibold text-white">Trợ lý AI</span>
            </div>
            <div className="flex items-center justify-center gap-2 rounded-xl border border-cyan-300/25 bg-[#0A2540]/55 px-3 py-2.5 backdrop-blur-md">
              <Layers className="h-4.5 w-4.5 shrink-0 text-[#38E8FF]" />
              <span className="truncate text-[13px] font-semibold text-white">Tối ưu quy trình</span>
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT PANEL: Clean Elevated OTP Verification Card */}
      <div className="flex flex-col items-center justify-between bg-[#F7F9FB] px-5 py-8 sm:px-10 lg:py-12">
        <div className="flex w-full max-w-[430px] items-center justify-center gap-3 pb-4 lg:hidden">
          <span className="text-2xl font-extrabold tracking-tight text-[#0F172A]">
            V-<span className="text-[#0E6481]">AI</span>
          </span>
          <span className="h-5 w-px bg-slate-300" />
          <span className="text-xs font-semibold tracking-[0.18em] text-slate-500 uppercase">
            VINH GIA AI HUB
          </span>
        </div>

        <div className="flex w-full flex-1 items-center justify-center">
          <div className="w-full max-w-[430px] rounded-2xl border border-slate-200/80 bg-white p-7 shadow-[0_14px_40px_rgba(15,23,42,0.06)] sm:p-9">
            <div className="inline-flex items-center rounded-full bg-[#E6F7F5] px-3.5 py-1 text-[11px] font-bold tracking-wider text-[#0E6481] uppercase">
              {isPasskeyMode ? 'XÁC THỰC PASSKEY' : 'XÁC THỰC HAI LỚP (OTP)'}
            </div>

            <h2 className="mt-4 text-[26px] leading-tight font-extrabold tracking-tight text-[#0F172A]">
              {isPasskeyMode ? 'Xác thực bằng Passkey' : 'Nhập mã xác thực OTP'}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
              {isPasskeyMode ? (
                <>
                  {pendingOtpSession.message ||
                    `Tài khoản ${pendingOtpSession.username} yêu cầu xác thực bằng Passkey trên thiết bị này.`}
                </>
              ) : pendingOtpSession.user ? (
                <>
                  Phiên đăng nhập của{' '}
                  <strong className="text-[#0F172A]">{pendingOtpSession.user.fullName}</strong> (
                  {pendingOtpSession.username}). Nhập mã OTP 6 chữ số đã gửi tới email của bạn.
                </>
              ) : (
                <>
                  {pendingOtpSession.message || (
                    <>
                      Mã xác thực 6 chữ số đã được gửi tới{' '}
                      <strong className="text-[#0F172A]">
                        {pendingOtpSession.maskedDestination || 'email nội bộ của bạn'}
                      </strong>
                      .
                    </>
                  )}
                </>
              )}
            </p>

            {isPasskeyMode ? (
              <div className="mt-6 space-y-4">
                {!passkeySupported && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
                    WebAuthn Passkey yêu cầu truy cập qua HTTPS hoặc localhost. Bạn có thể chuyển sang xác thực bằng mã OTP bên dưới.
                  </div>
                )}

                <button
                  type="button"
                  disabled={verifyingPasskey || !passkeySupported}
                  onClick={handlePasskeyVerify}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0E6481] px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0B536B] focus:outline-none focus:ring-2 focus:ring-[#0E6481]/30 disabled:cursor-not-allowed disabled:opacity-65"
                >
                  <span>{verifyingPasskey ? 'Đang xác thực Passkey...' : 'Xác thực bằng Passkey'}</span>
                  {!verifyingPasskey && <ArrowRight className="h-4 w-4" />}
                </button>

                <button
                  type="button"
                  disabled={fallingBackOtp}
                  onClick={handleFallbackToOtp}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-60"
                >
                  <span>{fallingBackOtp ? 'Đang chuyển sang OTP...' : 'Chuyển sang xác thực bằng OTP'}</span>
                </button>
              </div>
            ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-5" noValidate>
              <div>
                <label
                  htmlFor="vai-otp-code"
                  className="mb-1.5 block text-sm font-semibold text-[#0F172A]"
                >
                  Mã xác thực 6 chữ số
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="vai-otp-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    autoComplete="one-time-code"
                    placeholder="• • • • • •"
                    className={`w-full rounded-xl border bg-white py-3.5 pr-4 pl-10 text-center font-mono text-xl font-bold tracking-[0.5em] text-[#0E6481] placeholder:tracking-[0.35em] placeholder:text-slate-300 transition focus:outline-none focus:ring-2 ${
                      errors.otpCode
                        ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
                        : 'border-slate-200 focus:border-[#0E6481] focus:ring-[#0E6481]/15'
                    }`}
                    {...register('otpCode')}
                  />
                </div>
                {errors.otpCode?.message ? (
                  <p className="mt-1.5 text-xs text-red-600">{errors.otpCode.message}</p>
                ) : (
                  <p className="mt-1.5 text-xs text-slate-400">
                    {APP_CONFIG.useMockApi
                      ? 'Môi trường phát triển Mock sử dụng mã thử nghiệm: 123456'
                      : 'Mã OTP có hiệu lực trong 5 phút và chỉ sử dụng một lần.'}
                  </p>
                )}
              </div>

              {APP_CONFIG.useMockApi && (
                <button
                  type="button"
                  onClick={() => setValue('otpCode', '123456', { shouldValidate: true })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                >
                  Điền nhanh mã thử nghiệm (123456)
                </button>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0E6481] px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0B536B] focus:outline-none focus:ring-2 focus:ring-[#0E6481]/30 disabled:cursor-not-allowed disabled:opacity-65"
              >
                <span>{isSubmitting ? 'Đang xác thực...' : 'Xác nhận & Đăng nhập'}</span>
                {!isSubmitting && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>
            )}

            <div className="mt-5 flex items-center justify-center gap-2 rounded-xl border border-[#D4EFEA] bg-[#EFF9F8] px-3.5 py-2.5 text-xs font-medium text-[#0E6481]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#0E6481]" />
              <span>Không chia sẻ mã OTP cho bất kỳ ai.</span>
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs">
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="inline-flex items-center gap-1.5 font-semibold text-slate-600 transition hover:text-[#0E6481]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Quay lại đăng nhập</span>
              </button>
              {!isPasskeyMode && APP_CONFIG.useMockApi && (
                <button
                  type="button"
                  disabled={resending}
                  onClick={handleResend}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#0E6481] transition hover:text-[#0A4E66] hover:underline disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${resending ? 'animate-spin' : ''}`} />
                  <span>{resending ? 'Đang gửi lại...' : 'Gửi lại mã OTP'}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          © {new Date().getFullYear()} Vinh Gia. All rights reserved.
        </p>
      </div>
    </div>
  );
};
