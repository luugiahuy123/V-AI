import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  CheckCircle2,
  Layers,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { authService } from '@/services/authService';
import { toast } from '@/stores/toastStore';

const forgotSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, 'Vui lòng nhập email nội bộ hoặc tên đăng nhập hợp lệ'),
});

type ForgotFormValues = z.infer<typeof forgotSchema>;

export const ForgotPasswordPage: React.FC = () => {
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);
  const [submittedIdentifier, setSubmittedIdentifier] = useState<string>('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotFormValues>({
    resolver: zodResolver(forgotSchema),
    defaultValues: {
      identifier: '',
    },
  });

  const onSubmit = async (values: ForgotFormValues) => {
    try {
      const res = await authService.requestPasswordReset(values.identifier);
      setSubmittedIdentifier(values.identifier);
      setSubmittedMessage(
        res.message ||
          'Nếu tài khoản tồn tại trong hệ thống Vinh Gia, hướng dẫn đặt lại mật khẩu đã được gửi tới email nội bộ của bạn.',
      );
      toast.success('Đã gửi yêu cầu khôi phục');
    } catch (err) {
      toast.error('Không thể gửi yêu cầu', err instanceof Error ? err.message : undefined);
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
          {/* Brand Header: V-AI | VINH GIA AI HUB */}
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

          {/* Cyan Accent Line */}
          <div className="mt-5 h-[3px] w-10 rounded-full bg-[#38E8FF]" />

          {/* Main Headline */}
          <h1 className="mt-4 text-[34px] leading-[1.18] font-extrabold tracking-tight text-white xl:text-[42px]">
            Khôi phục truy cập
            <br />
            an toàn và{' '}
            <span className="text-[#38E8FF]">bảo mật cao</span>
          </h1>

          {/* Subtitle */}
          <p className="mt-3 text-[15px] font-normal text-slate-200/90 xl:text-[16px]">
            Xác minh danh tính nội bộ Vinh Gia để cấp lại mật khẩu nhanh chóng.
          </p>

          {/* 3 Glassmorphic Feature Pills */}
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

      {/* RIGHT PANEL: Clean Elevated Recovery Card */}
      <div className="flex flex-col items-center justify-between bg-[#F7F9FB] px-5 py-8 sm:px-10 lg:py-12">
        {/* Mobile-only compact brand header */}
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
            {submittedMessage ? (
              <div className="space-y-5 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E6F7F5] text-[#0E6481]">
                  <CheckCircle2 className="h-7 w-7" />
                </div>

                <div>
                  <div className="inline-flex items-center rounded-full bg-[#E6F7F5] px-3.5 py-1 text-[11px] font-bold tracking-wider text-[#0E6481] uppercase">
                    ĐÃ TIẾP NHẬN YÊU CẦU
                  </div>
                  <h2 className="mt-3 text-[24px] leading-tight font-extrabold tracking-tight text-[#0F172A]">
                    Kiểm tra email nội bộ
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-500">{submittedMessage}</p>
                  {submittedIdentifier && (
                    <p className="mt-2 rounded-lg bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600">
                      Tài khoản yêu cầu: <span className="font-semibold text-[#0F172A]">{submittedIdentifier}</span>
                    </p>
                  )}
                </div>

                <div className="space-y-2.5 pt-1">
                  <Link
                    to="/login"
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0E6481] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0B536B]"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>Quay về Đăng nhập</span>
                  </Link>
                </div>
              </div>
            ) : (
              <>
                {/* Soft Mint Pill Badge */}
                <div className="inline-flex items-center rounded-full bg-[#E6F7F5] px-3.5 py-1 text-[11px] font-bold tracking-wider text-[#0E6481] uppercase">
                  KHÔI PHỤC TÀI KHOẢN
                </div>

                {/* Heading */}
                <h2 className="mt-4 text-[28px] leading-tight font-extrabold tracking-tight text-[#0F172A]">
                  Quên mật khẩu
                </h2>
                <p className="mt-1.5 text-sm text-slate-500">
                  Nhập địa chỉ email nội bộ hoặc tên đăng nhập để nhận hướng dẫn đặt lại mật khẩu.
                </p>

                {/* Recovery Form */}
                <form onSubmit={handleSubmit(onSubmit)} className="mt-7 space-y-5" noValidate>
                  <div>
                    <label
                      htmlFor="vai-forgot-identifier"
                      className="mb-1.5 block text-sm font-semibold text-[#0F172A]"
                    >
                      Email nội bộ hoặc Tên đăng nhập
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="vai-forgot-identifier"
                        type="text"
                        placeholder="vd: admin@vinhgia.vn"
                        autoComplete="username"
                        className={`w-full rounded-xl border bg-white py-3 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 transition focus:outline-none focus:ring-2 ${
                          errors.identifier
                            ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
                            : 'border-slate-200 focus:border-[#0E6481] focus:ring-[#0E6481]/15'
                        }`}
                        {...register('identifier')}
                      />
                    </div>
                    {errors.identifier?.message && (
                      <p className="mt-1 text-xs text-red-600">{errors.identifier.message}</p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0E6481] px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0B536B] focus:outline-none focus:ring-2 focus:ring-[#0E6481]/30 disabled:cursor-not-allowed disabled:opacity-65"
                  >
                    <span>{isSubmitting ? 'Đang gửi yêu cầu...' : 'Gửi yêu cầu khôi phục'}</span>
                    {!isSubmitting && <ArrowRight className="h-4 w-4" />}
                  </button>
                </form>

                {/* Security Notice Box */}
                <div className="mt-5 flex items-center justify-center gap-2 rounded-xl border border-[#D4EFEA] bg-[#EFF9F8] px-3.5 py-2.5 text-xs font-medium text-[#0E6481]">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#0E6481]" />
                  <span>Liên hệ IT nội bộ nếu bạn chưa cấu hình email nhận mã.</span>
                </div>

                {/* Back to Login */}
                <div className="mt-5 flex items-center justify-center border-t border-slate-100 pt-4 text-xs">
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-1.5 font-semibold text-slate-600 transition hover:text-[#0E6481]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Quay lại đăng nhập</span>
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Footer Copyright */}
        <p className="mt-6 text-center text-xs text-slate-400">
          © {new Date().getFullYear()} Vinh Gia. All rights reserved.
        </p>
      </div>
    </div>
  );
};
