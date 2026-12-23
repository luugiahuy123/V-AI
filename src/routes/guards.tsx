import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import type { PermissionCode } from '@/types';
import { ForbiddenPage } from './ForbiddenPage';

const AuthBootLoader: React.FC = () => (
  <div className="flex min-h-screen items-center justify-center bg-background">
    <div className="flex items-center gap-2.5 text-sm text-content-secondary">
      <Loader2 className="h-5 w-5 animate-spin text-primary" />
      <span>Đang xác thực phiên làm việc V-AI...</span>
    </div>
  </div>
);

export const ProtectedRoute: React.FC = () => {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isAuthInitialized = useAuthStore((s) => s.isAuthInitialized);
  const mustChangePassword = useAuthStore((s) => s.mustChangePassword);
  const location = useLocation();

  if (!isAuthInitialized) {
    return <AuthBootLoader />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (mustChangePassword && location.pathname !== '/change-password') {
    return <Navigate to="/change-password" replace />;
  }

  return <Outlet />;
};

export const PublicOnlyRoute: React.FC = () => {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isAuthInitialized = useAuthStore((s) => s.isAuthInitialized);
  const mustChangePassword = useAuthStore((s) => s.mustChangePassword);

  if (!isAuthInitialized) {
    return <AuthBootLoader />;
  }

  if (isAuthenticated) {
    return <Navigate to={mustChangePassword ? '/change-password' : '/chat'} replace />;
  }

  return <Outlet />;
};

export interface PermissionGuardProps {
  requireAdminPortal?: boolean;
  permission?: PermissionCode;
  children?: React.ReactNode;
}

export const PermissionGuard: React.FC<PermissionGuardProps> = ({
  requireAdminPortal = false,
  permission,
  children,
}) => {
  const user = useAuthStore((s) => s.user);

  const hasAdminAccess = Boolean(
    user &&
      (user.canAccessAdminPortal ||
        user.roleCode === 'SYSTEM_ADMIN' ||
        user.permissions.includes('ADMIN:ACCESS')),
  );

  if (requireAdminPortal && !hasAdminAccess) {
    return <ForbiddenPage />;
  }

  if (permission) {
    const allowed = Boolean(
      user && (user.roleCode === 'SYSTEM_ADMIN' || user.permissions.includes(permission)),
    );
    if (!allowed) {
      return <ForbiddenPage />;
    }
  }

  return children ? <>{children}</> : <Outlet />;
};

export interface SystemAdminGuardProps {
  children?: React.ReactNode;
}

export const SystemAdminGuard: React.FC<SystemAdminGuardProps> = ({ children }) => {
  const user = useAuthStore((s) => s.user);
  const isSystemAdmin = Boolean(user?.isSystemAdmin);

  if (!isSystemAdmin) {
    return <ForbiddenPage />;
  }

  return children ? <>{children}</> : <Outlet />;
};
