import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Briefcase,
  Building2,
  Info,
  LogOut,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { Avatar, Badge, Button, Card, Skeleton } from '@/components/ui';
import { ConfirmDialog } from '@/components/common';
import { useMyProfile } from '@/hooks/useMyProfile';
import { ApiRequestError } from '@/lib/axios';
import { queryClient } from '@/lib/queryClient';
import { authService } from '@/services/authService';
import { useAuthStore } from '@/stores/authStore';
import { useChatStore } from '@/stores/chatStore';
import { useConversationStore } from '@/stores/conversationStore';
import { toast } from '@/stores/toastStore';
import { formatCompanyName } from '@/features/auth/authLabels';
import { formatDateDdMmYyyy } from '@/utils/format';

const EMPTY_VALUE_TEXT = 'Chưa cập nhật';

interface InfoFieldProps {
  label: string;
  value?: string | null;
  mono?: boolean;
  breakAll?: boolean;
}

const InfoField: React.FC<InfoFieldProps> = ({
  label,
  value,
  mono = false,
  breakAll = false,
}) => {
  const trimmed = value?.trim();
  const isEmpty = !trimmed;

  return (
    <div className="min-w-0 space-y-1 rounded-lg border border-border bg-background/50 px-3.5 py-2.5 transition-colors duration-150">
      <div className="text-xs font-medium text-content-secondary">{label}</div>
      <div
        className={`text-sm whitespace-normal ${
          breakAll ? 'break-all' : 'break-words'
        } ${
          isEmpty
            ? 'font-normal text-content-muted'
            : `font-semibold text-content-primary ${mono ? 'font-mono' : ''}`
        }`}
      >
        {isEmpty ? EMPTY_VALUE_TEXT : trimmed}
      </div>
    </div>
  );
};

interface StatusBannerConfig {
  variant: 'info' | 'warning' | 'danger';
  title: string;
  message: string;
  canRetry: boolean;
}

function getProfileStatusBanner(
  status?: string | null,
  backendMessage?: string | null,
): StatusBannerConfig | null {
  const normalized = (status || 'AVAILABLE').trim().toUpperCase();
  const customMessage = backendMessage?.trim();

  switch (normalized) {
    case 'AVAILABLE':
      return null;
    case 'NOT_FOUND':
      return {
        variant: 'info',
        title: 'Chưa có hồ sơ nhân viên',
        message: customMessage || 'Chưa tìm thấy hồ sơ nhân viên.',
        canRetry: false,
      };
    case 'UNAVAILABLE':
      return {
        variant: 'warning',
        title: 'Hệ thống nhân sự tạm thời không khả dụng',
        message: customMessage || 'Hệ thống nhân sự tạm thời không khả dụng.',
        canRetry: true,
      };
    case 'TIMEOUT':
      return {
        variant: 'warning',
        title: 'Hệ thống nhân sự phản hồi chậm',
        message: customMessage || 'Hệ thống nhân sự phản hồi chậm.',
        canRetry: true,
      };
    case 'INVALID_RESPONSE':
    default:
      return {
        variant: 'warning',
        title: 'Chưa thể tải hồ sơ nhân viên',
        message: customMessage || 'Chưa thể tải hồ sơ nhân viên.',
        canRetry: true,
      };
  }
}

const ProfileSkeleton: React.FC = () => (
  <div className="space-y-6" aria-busy="true" aria-label="Đang tải thông tin cá nhân">
    <Card className="p-6 sm:p-8">
      <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
        <Skeleton className="h-16 w-16 shrink-0 rounded-full sm:h-20 sm:w-20" />
        <div className="w-full flex-1 space-y-3">
          <Skeleton className="mx-auto h-7 w-56 sm:mx-0" />
          <div className="flex flex-wrap justify-center gap-3 sm:justify-start">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-4 w-44" />
            <Skeleton className="h-4 w-48" />
          </div>
        </div>
      </div>
    </Card>

    <Card className="p-5 sm:p-6">
      <Skeleton className="mb-4 h-5 w-44" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Skeleton className="h-16 w-full rounded-lg" />
        <Skeleton className="h-16 w-full rounded-lg" />
      </div>
    </Card>

    <Card className="p-5 sm:p-6">
      <Skeleton className="mb-4 h-5 w-48" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-16 w-full rounded-lg" />
        <Skeleton className="h-16 w-full rounded-lg" />
        <Skeleton className="h-16 w-full rounded-lg" />
        <Skeleton className="h-16 w-full rounded-lg" />
        <Skeleton className="h-16 w-full rounded-lg" />
        <Skeleton className="h-16 w-full rounded-lg" />
      </div>
    </Card>
  </div>
);

export const ProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const resetForLogout = useChatStore((s) => s.resetForLogout);

  const {
    data: profile,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useMyProfile();

  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  if (!user) return null;

  const handleGoBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/chat');
    }
  };

  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    try {
      await authService.logout();
      logout();
      resetForLogout();
      useConversationStore.getState().reset();
      queryClient.clear();
      setConfirmLogoutOpen(false);
      toast.info('Đã đăng xuất khỏi V-AI');
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  const apiError = error instanceof ApiRequestError ? error : null;
  const isForbiddenError = apiError?.status === 403;
  const isServiceInterruptedError = Boolean(
    error &&
      !isForbiddenError &&
      apiError?.status !== 401 &&
      (apiError?.status === 502 ||
        apiError?.status === 503 ||
        apiError?.isNetworkError ||
        !apiError),
  );

  const statusBanner =
    !error && profile
      ? getProfileStatusBanner(profile.employeeProfileStatus, profile.employeeProfileMessage)
      : null;

  const account = profile?.account;
  const normalizedProfileStatus = (profile?.employeeProfileStatus || 'AVAILABLE')
    .trim()
    .toUpperCase();
  const employee =
    normalizedProfileStatus === 'AVAILABLE' ? (profile?.employee ?? null) : null;

  const displayName =
    employee?.fullName?.trim() ||
    account?.displayName?.trim() ||
    user.fullName?.trim() ||
    EMPTY_VALUE_TEXT;

  const employeeCode =
    employee?.employeeCode?.trim() ||
    account?.employeeCode?.trim() ||
    user.employeeCode?.trim() ||
    null;

  const avatarUrl = employee?.avatarUrl?.trim() || undefined;
  const loginEmail = account?.email?.trim() || user.email?.trim() || null;
  const companyEmail = employee?.companyEmail?.trim() || null;

  const loginCompanyName =
    account?.currentCompany?.name?.trim() ||
    formatCompanyName(
      account?.currentCompany?.code ?? user.activeCompanyCode,
      account?.currentCompany?.name ?? user.activeCompanyName,
    ) ||
    null;

  const workCompanyName = employee?.company?.name?.trim() || null;
  const orgUnitName = employee?.currentAssignment?.orgUnit?.name?.trim() || null;
  const jobTitleName = employee?.currentAssignment?.jobTitle?.name?.trim() || null;
  const jobPositionName = employee?.currentAssignment?.jobPosition?.name?.trim() || null;
  const effectiveDateDisplay = formatDateDdMmYyyy(
    employee?.currentAssignment?.effectiveDate,
    EMPTY_VALUE_TEXT,
  );

  const activeBanner: StatusBannerConfig | null = isServiceInterruptedError
    ? {
        variant: 'danger',
        title: 'Dịch vụ tạm thời gián đoạn',
        message:
          apiError?.message ||
          'Không thể kết nối đến hệ thống hồ sơ cá nhân. Vui lòng thử lại sau.',
        canRetry: true,
      }
    : statusBanner;

  return (
    <div className="vai-animate-page w-full space-y-6 px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="outline"
          size="md"
          leftIcon={<ArrowLeft className="h-4 w-4" />}
          onClick={handleGoBack}
          className="min-h-[44px] sm:min-h-0"
        >
          Quay lại
        </Button>

        <Button
          variant="danger"
          size="md"
          leftIcon={<LogOut className="h-4 w-4" />}
          onClick={() => setConfirmLogoutOpen(true)}
          className="min-h-[44px] sm:min-h-0"
        >
          Đăng xuất
        </Button>
      </div>

      {/* Initial Loading Skeleton */}
      {isLoading && !profile && !error ? (
        <ProfileSkeleton />
      ) : isForbiddenError ? (
        <Card className="border-danger/30 bg-danger/5 p-6 sm:p-8">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-danger/10 text-danger">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <h2 className="text-base font-semibold text-danger">
                Không có quyền truy cập thông tin cá nhân
              </h2>
              <p className="text-sm text-content-secondary whitespace-normal break-words">
                {apiError?.message ||
                  'Tài khoản hiện tại không có quyền truy cập vào hồ sơ cá nhân trên ứng dụng V-AI.'}
              </p>
            </div>
          </div>
        </Card>
      ) : (
        <>
          {/* Status / Error Banner */}
          {activeBanner && (
            <Card
              className={`p-4 sm:p-5 transition-all duration-200 ${
                activeBanner.variant === 'danger'
                  ? 'border-danger/30 bg-danger/5'
                  : activeBanner.variant === 'warning'
                    ? 'border-warning/35 bg-warning/10'
                    : 'border-primary/25 bg-primary-light/40'
              }`}
              role="status"
              aria-live="polite"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                  {activeBanner.variant === 'info' ? (
                    <Info className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  ) : (
                    <AlertTriangle
                      className={`mt-0.5 h-5 w-5 shrink-0 ${
                        activeBanner.variant === 'danger' ? 'text-danger' : 'text-warning'
                      }`}
                    />
                  )}
                  <div className="min-w-0 space-y-0.5">
                    <div
                      className={`text-sm font-semibold ${
                        activeBanner.variant === 'danger'
                          ? 'text-danger'
                          : 'text-content-primary'
                      }`}
                    >
                      {activeBanner.title}
                    </div>
                    <p className="text-xs leading-relaxed text-content-secondary whitespace-normal break-words sm:text-sm">
                      {activeBanner.message}
                    </p>
                  </div>
                </div>

                {activeBanner.canRetry && (
                  <Button
                    variant="outline"
                    size="sm"
                    isLoading={isFetching}
                    leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                    onClick={() => void refetch()}
                    className="min-h-[44px] shrink-0 sm:min-h-[36px]"
                  >
                    Thử lại
                  </Button>
                )}
              </div>
            </Card>
          )}

          {/* A. Khu vực thông tin tổng quan */}
          <Card className="p-6 sm:p-8">
            <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:items-center sm:text-left">
              <Avatar name={displayName} src={avatarUrl} size="xl" />

              <div className="min-w-0 flex-1 space-y-2.5">
                <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                  <h2 className="text-xl font-bold text-content-primary sm:text-2xl whitespace-normal break-words">
                    {displayName}
                  </h2>
                  {loginCompanyName && <Badge variant="primary">{loginCompanyName}</Badge>}
                </div>

                <div className="flex flex-col gap-1.5 text-sm text-content-secondary sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-5 sm:gap-y-1.5">
                  <span className="inline-flex items-center justify-center gap-1.5 sm:justify-start">
                    <UserCheck className="h-4 w-4 shrink-0 text-primary" />
                    <span>
                      Mã nhân viên:{' '}
                      <strong
                        className={
                          employeeCode
                            ? 'font-mono text-content-primary'
                            : 'font-normal text-content-muted'
                        }
                      >
                        {employeeCode ?? EMPTY_VALUE_TEXT}
                      </strong>
                    </span>
                  </span>

                  <span className="inline-flex items-center justify-center gap-1.5 sm:justify-start">
                    <Briefcase className="h-4 w-4 shrink-0 text-primary" />
                    <span className="whitespace-normal break-words">
                      Chức danh:{' '}
                      <strong
                        className={
                          jobTitleName
                            ? 'font-semibold text-content-primary'
                            : 'font-normal text-content-muted'
                        }
                      >
                        {jobTitleName ?? EMPTY_VALUE_TEXT}
                      </strong>
                    </span>
                  </span>

                  <span className="inline-flex items-center justify-center gap-1.5 sm:justify-start">
                    <Building2 className="h-4 w-4 shrink-0 text-primary" />
                    <span className="whitespace-normal break-words">
                      Phòng ban:{' '}
                      <strong
                        className={
                          orgUnitName
                            ? 'font-semibold text-content-primary'
                            : 'font-normal text-content-muted'
                        }
                      >
                        {orgUnitName ?? EMPTY_VALUE_TEXT}
                      </strong>
                    </span>
                  </span>
                </div>
              </div>
            </div>
          </Card>

          {/* B. Khu vực thông tin tài khoản */}
          <Card className="p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-2 border-b border-border pb-3">
              <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
              <h3 className="text-base font-semibold text-content-primary">Thông tin tài khoản</h3>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <InfoField label="Email đăng nhập" value={loginEmail} breakAll />
              <InfoField label="Công ty đang đăng nhập" value={loginCompanyName} />
            </div>
          </Card>

          {/* C. Khu vực thông tin công việc */}
          <Card className="p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-2 border-b border-border pb-3">
              <Building2 className="h-4 w-4 shrink-0 text-primary" />
              <h3 className="text-base font-semibold text-content-primary">Thông tin công việc</h3>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <InfoField label="Công ty làm việc" value={workCompanyName} />
              <InfoField label="Email công ty" value={companyEmail} breakAll />
              <InfoField label="Phòng ban" value={orgUnitName} />
              <InfoField label="Chức danh" value={jobTitleName} />
              <InfoField label="Vị trí công việc" value={jobPositionName} />
              <InfoField label="Ngày hiệu lực phân công" value={effectiveDateDisplay} />
            </div>
          </Card>
        </>
      )}

      {/* Confirm Logout Dialog */}
      <ConfirmDialog
        open={confirmLogoutOpen}
        onClose={() => !loggingOut && setConfirmLogoutOpen(false)}
        onConfirm={() => void handleConfirmLogout()}
        title="Đăng xuất khỏi V-AI"
        description="Bạn có chắc chắn muốn đăng xuất phiên làm việc hiện tại?"
        confirmLabel="Đăng xuất"
        cancelLabel="Ở lại"
        variant="danger"
        isLoading={loggingOut}
      />
    </div>
  );
};
