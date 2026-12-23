import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bot,
  CheckCircle2,
  Eye,
  EyeOff,
  Layers,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { authService } from '@/services/authService';
import { toast } from '@/stores/toastStore';

const resetSchema = z
  .object({
    newPassword: z
      .string()
      .min(12, 'Mật khẩu mới cần tối thiểu 12 ký tự')
      .max(128, 'Mật khẩu không được vượt quá 128 ký tự'),
    confirmPassword: z.string().min(1, 'Vui lòng xác nhận mật khẩu mới'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Mật khẩu xác nhận không khớp',
    path: ['confirmPassword'],
  });

type ResetFormValues = z.infer<typeof resetSchema>;

export const ResetPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tokenFromUrl = (searchParams.get('token') ?? '').trim();
  const hasValidTokenParam = tokenFromUrl.length >= 8;

  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetFormValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: {
      newPassword: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values: ResetFormValues) => {
    if (!hasValidTokenParam) {
      toast.error('Liên kết không hợp lệ', 'Vui lòng mở trực tiếp liên kết từ email khôi phục mật khẩu.');
      return;
    }

    try {
      const res = await authService.resetPassword({
        token: tokenFromUrl,
        newPassword: values.newPassword,
      });
      toast.success('Đặt lại mật khẩu thành công', res.message);
      navigate('/login', { replace: true });
    } catch (err) {
      toast.error(
        'Đặt lại mật khẩu thất bại',
        err instanceof Error ? err.message : 'Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.',
      );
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
            Thiết lập mật khẩu
            <br />
            mới an toàn{' '}
            <span className="text-[#38E8FF]">chuẩn nội bộ</span>
          </h1>

          <p className="mt-3 text-[15px] font-normal text-slate-200/90 xl:text-[16px]">
            Bảo vệ tài khoản Vinh Gia AI Hub bằng mật khẩu mạnh tối thiểu 12 ký tự.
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

      {/* RIGHT PANEL: Direct Reset Password Card (No manual token entry required) */}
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
            {!hasValidTokenParam ? (
              <div className="space-y-5 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
                  <AlertTriangle className="h-7 w-7" />
                </div>
                <div>
                  <h2 className="text-[22px] leading-tight font-extrabold tracking-tight text-[#0F172A]">
                    Liên kết đặt lại mật khẩu không hợp lệ
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-500">
                    Vui lòng bấm trực tiếp vào nút <strong>Đặt lại mật khẩu ngay</strong> trong email nội bộ, hoặc yêu cầu gửi lại liên kết mới.
                  </p>
                </div>
                <div className="space-y-2.5 pt-1">
                  <Link
                    to="/forgot-password"
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0E6481] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0B536B]"
                  >
                    <span>Yêu cầu gửi liên kết mới</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/login"
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>Quay lại đăng nhập</span>
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <div className="inline-flex items-center rounded-full bg-[#E6F7F5] px-3.5 py-1 text-[11px] font-bold tracking-wider text-[#0E6481] uppercase">
                  ĐẶT LẠI MẬT KHẨU
                </div>

                <h2 className="mt-4 text-[26px] leading-tight font-extrabold tracking-tight text-[#0F172A]">
                  Thiết lập mật khẩu mới
                </h2>
                <p className="mt-1.5 text-sm text-slate-500">
                  Nhập mật khẩu mới cho tài khoản Vinh Gia AI Hub của bạn (tối thiểu 12 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt).
                </p>

                <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#D4EFEA] bg-[#EFF9F8] px-3.5 py-2.5 text-xs font-medium text-[#0E6481]">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0E6481]" />
                  <span>Liên kết khôi phục hợp lệ — bạn có thể đặt mật khẩu mới ngay.</span>
                </div>

                <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
                  <div>
                    <label
                      htmlFor="vai-reset-new-password"
                      className="mb-1.5 block text-sm font-semibold text-[#0F172A]"
                    >
                      Mật khẩu mới
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="vai-reset-new-password"
                        type={showNewPassword ? 'text' : 'password'}
                        placeholder="Tối thiểu 12 ký tự"
                        autoComplete="new-password"
                        className={`w-full rounded-xl border bg-white py-3 pr-11 pl-10 text-sm text-slate-900 placeholder:text-slate-400 transition focus:outline-none focus:ring-2 ${
                          errors.newPassword
                            ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
                            : 'border-slate-200 focus:border-[#0E6481] focus:ring-[#0E6481]/15'
                        }`}
                        {...register('newPassword')}
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((prev) => !prev)}
                        className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:text-slate-700"
                        aria-label="Hiện hoặc ẩn mật khẩu mới"
                      >
                        {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {errors.newPassword?.message && (
                      <p className="mt-1 text-xs text-red-600">{errors.newPassword.message}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="vai-reset-confirm-password"
                      className="mb-1.5 block text-sm font-semibold text-[#0F172A]"
                    >
                      Xác nhận mật khẩu mới
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="vai-reset-confirm-password"
                        type={showConfirmPassword ? 'text' : 'password'}
                        placeholder="Nhập lại mật khẩu mới"
                        autoComplete="new-password"
                        className={`w-full rounded-xl border bg-white py-3 pr-11 pl-10 text-sm text-slate-900 placeholder:text-slate-400 transition focus:outline-none focus:ring-2 ${
                          errors.confirmPassword
                            ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
                            : 'border-slate-200 focus:border-[#0E6481] focus:ring-[#0E6481]/15'
                        }`}
                        {...register('confirmPassword')}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:text-slate-700"
                        aria-label="Hiện hoặc ẩn mật khẩu xác nhận"
                      >
                        {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {errors.confirmPassword?.message && (
                      <p className="mt-1 text-xs text-red-600">{errors.confirmPassword.message}</p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0E6481] px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0B536B] focus:outline-none focus:ring-2 focus:ring-[#0E6481]/30 disabled:cursor-not-allowed disabled:opacity-65"
                  >
                    <span>{isSubmitting ? 'Đang cập nhật...' : 'Xác nhận đặt lại mật khẩu'}</span>
                    {!isSubmitting && <ArrowRight className="h-4 w-4" />}
                  </button>
                </form>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs">
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-1.5 font-semibold text-slate-600 transition hover:text-[#0E6481]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Quay lại đăng nhập</span>
                  </Link>
                  <Link
                    to="/forgot-password"
                    className="font-semibold text-[#0E6481] transition hover:text-[#0A4E66] hover:underline"
                  >
                    Gửi lại liên kết mới
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          © {new Date().getFullYear()} Vinh Gia. All rights reserved.
        </p>
      </div>
    </div>
  );
};
