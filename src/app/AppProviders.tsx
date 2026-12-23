import React, { useEffect } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/lib/queryClient';
import { ApiRequestError } from '@/lib/axios';
import { APP_CONFIG } from '@/lib/config';
import { authService } from '@/services/authService';
import { useAuthStore } from '@/stores/authStore';
import { useChatStore } from '@/stores/chatStore';
import { useConversationStore } from '@/stores/conversationStore';
import { toast } from '@/stores/toastStore';
import { ToastContainer } from '@/components/ui/Toast';
import { AppErrorBoundary } from '@/components/common/ErrorBoundary';
import { AppRouter } from '@/routes/AppRouter';

const AuthSessionBootstrap: React.FC = () => {
  const completeAuthLogin = useAuthStore((s) => s.completeAuthLogin);
  const setAuthInitialized = useAuthStore((s) => s.setAuthInitialized);
  const resetUnauthenticated = useAuthStore((s) => s.resetUnauthenticated);
  const resetForLogout = useChatStore((s) => s.resetForLogout);

  useEffect(() => {
    if (APP_CONFIG.useMockApi) {
      setAuthInitialized(true);
      return;
    }

    let cancelled = false;

    const restoreSession = async () => {
      const currentPath = window.location.pathname.toLowerCase();
      const isOnAuthRoute =
        currentPath === '/login' ||
        currentPath.startsWith('/forgot-password') ||
        currentPath.startsWith('/reset-password') ||
        currentPath.startsWith('/verify-otp');
      const hasExplicitLogout = window.sessionStorage.getItem('vai_explicit_logout') === '1';

      // 1. Nếu có transferCode từ luồng chuyển ứng dụng SSO, đổi sang phiên AI rồi xác nhận với V-AI Backend
      try {
        const searchParams = new URLSearchParams(window.location.search);
        const transferCode = searchParams.get('transferCode');
        if (transferCode) {
          searchParams.delete('transferCode');
          const nextQuery = searchParams.toString();
          const cleanedUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`;
          window.history.replaceState({}, '', cleanedUrl);

          await authService.ssoExchangeCode(transferCode);
          const vaiUser = await authService.getVaiMe();
          if (!cancelled) {
            completeAuthLogin({
              user: vaiUser,
              accessToken: null,
              accessTokenExpiresAt: null,
              mustChangePassword: false,
            });
            return;
          }
        }
      } catch {
        // Tiếp tục kiểm tra GET /api/auth/me của V-AI
      }

      // 2. Gọi GET /api/auth/me của V-AI Backend (nếu 401, interceptor tự refresh User Service 1 lần rồi retry 1 lần)
      let hadForbidden = false;
      try {
        const vaiUser = await authService.getVaiMe();
        if (!cancelled) {
          completeAuthLogin({
            user: vaiUser,
            accessToken: null,
            accessTokenExpiresAt: null,
            mustChangePassword: false,
          });
          return;
        }
      } catch (err) {
        if (err instanceof ApiRequestError && err.isNetworkError) {
          if (!cancelled) {
            toast.error('Không thể kết nối đến máy chủ V-AI', err.message);
            setAuthInitialized(true);
          }
          return;
        }

        if (err instanceof ApiRequestError && err.status === 403) {
          // Có thể Cookie đang mang phiên của ứng dụng khác (HRM/Workflow...) -> cho phép thử ssoExchange ở bước 3
          hadForbidden = true;
        }
      }

      // 3. Nếu chưa có phiên riêng của AI (hoặc Cookie đang mang phiên của app khác), thử SSO exchange 1 lần rồi gọi /api/auth/me
      if (!hasExplicitLogout && !isOnAuthRoute) {
        try {
          await authService.ssoExchange();
          const vaiUser = await authService.getVaiMe();
          if (!cancelled) {
            completeAuthLogin({
              user: vaiUser,
              accessToken: null,
              accessTokenExpiresAt: null,
              mustChangePassword: false,
            });
            return;
          }
        } catch (ssoErr) {
          if (ssoErr instanceof ApiRequestError && ssoErr.isNetworkError) {
            if (!cancelled) {
              toast.error('Không thể kết nối đến máy chủ V-AI', ssoErr.message);
              setAuthInitialized(true);
            }
            return;
          }
          if (ssoErr instanceof ApiRequestError && ssoErr.status === 403) {
            hadForbidden = true;
          }
        }
      }

      if (!cancelled) {
        if (hadForbidden) {
          toast.error(
            'Không có quyền truy cập V-AI',
            'Tài khoản hoặc phiên đăng nhập không hợp lệ cho ứng dụng AI.',
          );
        }
        resetUnauthenticated();
      }
    };

    void restoreSession();

    const handleSessionExpired = () => {
      const wasAuthenticated = useAuthStore.getState().isAuthenticated;
      resetUnauthenticated();
      resetForLogout();
      useConversationStore.getState().reset();
      queryClient.clear();
      if (wasAuthenticated) {
        toast.warning('Phiên đăng nhập đã hết hạn', 'Vui lòng đăng nhập lại để tiếp tục.');
      }
    };

    window.addEventListener('vai:session-expired', handleSessionExpired);
    return () => {
      cancelled = true;
      window.removeEventListener('vai:session-expired', handleSessionExpired);
    };
  }, [completeAuthLogin, resetForLogout, resetUnauthenticated, setAuthInitialized]);

  return null;
};

export const AppProviders: React.FC = () => {
  return (
    <AppErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthSessionBootstrap />
        <AppRouter />
        <ToastContainer />
      </QueryClientProvider>
    </AppErrorBoundary>
  );
};
