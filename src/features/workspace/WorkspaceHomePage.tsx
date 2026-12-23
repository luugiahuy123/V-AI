import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { Avatar, Badge, Button, Card, Skeleton } from '@/components/ui';
import { healthService } from '@/services/healthService';
import { useAuthStore } from '@/stores/authStore';
import { formatCompanyName } from '@/features/auth/authLabels';

export const WorkspaceHomePage: React.FC = () => {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);

  const {
    data: health,
    isLoading: isCheckingHealth,
    isFetching: isRefetchingHealth,
    error: healthError,
    refetch: refetchHealth,
  } = useQuery({
    queryKey: ['vai-backend-health'],
    queryFn: ({ signal }) => healthService.checkHealth(signal),
    retry: 1,
    staleTime: 30_000,
  });

  const companyDisplay = formatCompanyName(
    user?.activeCompanyCode,
    user?.activeCompanyName,
  );

  return (
    <div className="vai-animate-page w-full space-y-6 px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
      {/* Hero Greeting Card */}
      <Card className="overflow-hidden border-primary/15 bg-gradient-to-br from-surface via-surface to-primary-light/40 p-6 sm:p-8">
        <div className="space-y-2.5">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-primary-light px-3 py-1 text-xs font-semibold text-primary">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Vinh Gia Enterprise AI Hub</span>
          </div>
          <h2 className="text-xl font-bold tracking-tight text-content-primary sm:text-2xl">
            Xin chào{user?.fullName ? `, ${user.fullName}` : ''}
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-content-secondary">
            Bạn đã đăng nhập thành công vào hệ thống V-AI bằng tài khoản nội bộ Vinh Gia. Các
            phân hệ trợ lý AI và kho tri thức sẽ được kích hoạt dần theo tiến độ bàn giao từ đội
            ngũ Backend.
          </p>
        </div>
      </Card>

      {/* Real Account & Backend Connection Cards */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {/* Account Summary */}
        <Card className="flex flex-col justify-between p-5 sm:p-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-content-primary">
                <User className="h-4 w-4 text-primary" />
                <span>Tài khoản đang đăng nhập</span>
              </div>
              <Badge variant="success">Đã xác thực</Badge>
            </div>

            {user ? (
              <div className="flex items-center gap-3.5 rounded-lg border border-border bg-background/60 p-3.5">
                <Avatar name={user.fullName} src={user.avatar} size="lg" />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="text-sm font-semibold text-content-primary whitespace-normal break-words">
                    {user.fullName}
                  </div>
                  {user.employeeCode && (
                    <div className="text-xs text-content-secondary">
                      Mã nhân viên:{' '}
                      <span className="font-mono font-medium text-content-primary">
                        {user.employeeCode}
                      </span>
                    </div>
                  )}
                  {user.email && (
                    <div className="text-xs text-content-secondary whitespace-normal break-all">
                      {user.email}
                    </div>
                  )}
                  {companyDisplay && (
                    <div className="text-xs text-content-secondary">
                      Công ty: <span className="font-medium text-primary">{companyDisplay}</span>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <Skeleton className="h-20 w-full rounded-lg" />
            )}
          </div>

          <div className="mt-4 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/profile')}
              className="w-full sm:w-auto"
            >
              Mở trang Thông tin cá nhân
            </Button>
          </div>
        </Card>

        {/* Backend Connection Status */}
        <Card className="flex flex-col justify-between p-5 sm:p-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-content-primary">
                <ShieldCheck className="h-4 w-4 text-primary" />
                <span>Kết nối máy chủ V-AI</span>
              </div>
              {isCheckingHealth ? (
                <Badge variant="outline">Đang kiểm tra...</Badge>
              ) : health ? (
                <Badge variant="success">Hoạt động</Badge>
              ) : (
                <Badge variant="danger">Mất kết nối</Badge>
              )}
            </div>

            {isCheckingHealth ? (
              <div className="space-y-2 rounded-lg border border-border bg-background/60 p-3.5">
                <Skeleton className="h-4 w-44" />
                <Skeleton className="h-3.5 w-60" />
              </div>
            ) : health ? (
              <div className="flex items-start gap-3 rounded-lg border border-success/25 bg-success/5 p-3.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                <div className="space-y-1 text-xs">
                  <div className="font-semibold text-content-primary">
                    Máy chủ V-AI đang hoạt động ổn định
                  </div>
                  <div className="text-content-secondary">
                    Kết nối nền tảng đã sẵn sàng cho tài khoản của bạn.
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-3 rounded-lg border border-danger/25 bg-danger/5 p-3.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
                <div className="space-y-1 text-xs">
                  <div className="font-semibold text-danger">
                    Không thể kết nối đến máy chủ V-AI
                  </div>
                  <div className="text-content-secondary">
                    {healthError instanceof Error
                      ? healthError.message
                      : 'Vui lòng kiểm tra kết nối mạng nội bộ và thử lại.'}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="mt-4 pt-2">
            <Button
              variant="outline"
              size="sm"
              isLoading={isRefetchingHealth}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void refetchHealth()}
              className="w-full sm:w-auto"
            >
              Kiểm tra lại kết nối
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
};
