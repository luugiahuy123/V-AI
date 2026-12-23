import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, Settings, User } from 'lucide-react';
import { Avatar, DropdownMenu } from '@/components/ui';
import { useMyProfile } from '@/hooks/useMyProfile';
import { queryClient } from '@/lib/queryClient';
import { authService } from '@/services/authService';
import { useAuthStore } from '@/stores/authStore';
import { useChatStore } from '@/stores/chatStore';
import { useConversationStore } from '@/stores/conversationStore';
import { toast } from '@/stores/toastStore';
import { formatCompanyName } from '@/features/auth/authLabels';

export const UserAccountMenu: React.FC = () => {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const resetForLogout = useChatStore((s) => s.resetForLogout);

  // Tải và đồng bộ hồ sơ cá nhân dùng chung 1 lần trên toàn ứng dụng
  useMyProfile();

  if (!user) return null;

  const companyDisplay = formatCompanyName(user.activeCompanyCode, user.activeCompanyName);

  const handleLogout = async () => {
    await authService.logout();
    logout();
    resetForLogout();
    useConversationStore.getState().reset();
    queryClient.clear();
    toast.info('Đã đăng xuất khỏi V-AI');
    navigate('/login', { replace: true });
  };

  const menuItems = [
    {
      key: 'profile',
      label: 'Thông tin cá nhân',
      icon: <User className="h-4 w-4 text-primary" />,
      onClick: () => navigate('/profile'),
    },
    ...(user.isSystemAdmin
      ? [
          {
            key: 'system-settings',
            label: 'Cài đặt hệ thống',
            icon: <Settings className="h-4 w-4 text-primary" />,
            onClick: () => navigate('/settings/ai/connections'),
          },
        ]
      : []),
    {
      key: 'logout',
      label: 'Đăng xuất',
      icon: <LogOut className="h-4 w-4" />,
      danger: true,
      onClick: () => {
        void handleLogout();
      },
    },
  ];

  return (
    <DropdownMenu
      align="right"
      header={
        <div className="flex items-start gap-3">
          <Avatar name={user.fullName} src={user.avatar} size="md" />
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="text-sm font-semibold text-content-primary whitespace-normal break-words">
              {user.fullName}
            </div>
            {user.employeeCode && (
              <div className="text-xs text-content-secondary">
                Mã NV: <span className="font-mono font-medium text-content-primary">{user.employeeCode}</span>
              </div>
            )}
            {user.email && (
              <div className="text-xs text-content-secondary whitespace-normal break-all">
                {user.email}
              </div>
            )}
            {companyDisplay && (
              <div className="pt-0.5">
                <span className="inline-flex items-center rounded-md bg-primary-light px-2 py-0.5 text-[11px] font-medium text-primary">
                  Công ty: {companyDisplay}
                </span>
              </div>
            )}
          </div>
        </div>
      }
      items={menuItems}
      trigger={
        <button
          type="button"
          aria-label="Mở menu tài khoản"
          className="flex min-h-[44px] items-center gap-2.5 rounded-lg border border-transparent px-2 py-1 text-left transition-all duration-150 hover:border-border hover:bg-background active:scale-[0.98] sm:min-h-[36px]"
        >
          <Avatar name={user.fullName} src={user.avatar} size="sm" />
          <div className="hidden leading-tight md:block">
            <div className="text-xs font-semibold text-content-primary">{user.fullName}</div>
            {user.employeeCode && (
              <div className="font-mono text-[11px] text-content-secondary">
                {user.employeeCode}
              </div>
            )}
          </div>
          <ChevronDown className="hidden h-3.5 w-3.5 text-content-secondary md:block" />
        </button>
      }
    />
  );
};
