import React, { Suspense, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  AppWindow,
  Bell,
  BookOpen,
  Bot,
  Coins,
  Cpu,
  Database,
  FileCode2,
  FileSpreadsheet,
  FileText,
  History,
  LayoutDashboard,
  Mail,
  Menu,
  MessageSquare,
  Moon,
  ScrollText,
  ServerCog,
  Settings,
  ShieldCheck,
  Sun,
  Users,
  Wrench,
} from 'lucide-react';
import { Button, DropdownMenu, Tooltip } from '@/components/ui';
import { BrandLogo, Breadcrumb } from '@/components/common';
import { UserAccountMenu } from '@/layouts/UserAccountMenu';
import { APP_CONFIG } from '@/lib/config';
import { INITIAL_SYSTEM_ALERTS } from '@/mocks/monitoringAndConversationsData';
import { useUIStore } from '@/stores/uiStore';
import { cn } from '@/utils/cn';

interface AdminNavGroup {
  groupLabel: string;
  items: {
    label: string;
    path: string;
    icon: React.ComponentType<{ className?: string }>;
  }[];
}

const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    groupLabel: 'Tổng quan',
    items: [{ label: 'Dashboard', path: '/admin/dashboard', icon: LayoutDashboard }],
  },
  {
    groupLabel: 'Quản lý AI',
    items: [
      { label: 'AI Agents', path: '/admin/agents', icon: Bot },
      { label: 'AI Providers', path: '/admin/providers', icon: ServerCog },
      { label: 'AI Models', path: '/admin/models', icon: Cpu },
      { label: 'Prompt Templates', path: '/admin/prompts', icon: FileCode2 },
    ],
  },
  {
    groupLabel: 'Kho tri thức',
    items: [
      { label: 'Kho tri thức', path: '/admin/knowledge-bases', icon: BookOpen },
      { label: 'Tài liệu', path: '/admin/documents', icon: FileText },
      { label: 'Nguồn dữ liệu', path: '/admin/data-sources', icon: Database },
    ],
  },
  {
    groupLabel: 'Tích hợp hệ thống',
    items: [
      { label: 'Ứng dụng kết nối', path: '/admin/applications', icon: AppWindow },
      { label: 'API Tools', path: '/admin/tools', icon: Wrench },
      { label: 'Nhật ký tích hợp', path: '/admin/integration-logs', icon: Activity },
    ],
  },
  {
    groupLabel: 'Phân tích dữ liệu',
    items: [
      { label: 'Nguồn dữ liệu SQL', path: '/admin/db-sources', icon: Database },
    ],
  },
  {
    groupLabel: 'Giám sát và chi phí',
    items: [
      { label: 'Thống kê sử dụng', path: '/admin/usage', icon: FileSpreadsheet },
      { label: 'Quản lý ngân sách', path: '/admin/budgets', icon: Coins },
      { label: 'Nhật ký AI', path: '/admin/ai-logs', icon: ScrollText },
    ],
  },
  {
    groupLabel: 'Quản trị hệ thống',
    items: [
      { label: 'Người dùng', path: '/admin/users', icon: Users },
      { label: 'Vai trò và phân quyền', path: '/admin/roles', icon: ShieldCheck },
      { label: 'Nhật ký hoạt động', path: '/admin/audit-logs', icon: History },
      { label: 'Cấu hình Email / SMTP', path: '/admin/smtp', icon: Mail },
      { label: 'Cài đặt hệ thống', path: '/admin/settings', icon: Settings },
    ],
  },
];

const ROUTE_TITLES: Record<string, { group: string; label: string }> = {};
ADMIN_NAV_GROUPS.forEach((group) => {
  group.items.forEach((item) => {
    ROUTE_TITLES[item.path] = { group: group.groupLabel, label: item.label };
  });
});

export const AdminLayout: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useUIStore((s) => s.theme);
  const toggleTheme = useUIStore((s) => s.toggleTheme);
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeRouteMeta = ROUTE_TITLES[location.pathname];
  const breadcrumbItems = activeRouteMeta
    ? [{ label: activeRouteMeta.group }, { label: activeRouteMeta.label }]
    : [{ label: 'Cổng Quản trị' }];

  const unresolvedAlerts = APP_CONFIG.useMockApi
    ? INITIAL_SYSTEM_ALERTS.filter((a) => !a.resolved)
    : [];

  const renderSidebarNav = () => (
    <div className="flex h-full flex-col bg-sidebar">
      <div className="flex h-14 items-center justify-between border-b border-border px-4">
        <Link to="/admin/dashboard" onClick={() => setMobileOpen(false)}>
          <BrandLogo subtitle="Enterprise Admin Portal" />
        </Link>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {ADMIN_NAV_GROUPS.map((group) => (
          <div key={group.groupLabel}>
            <div className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-content-secondary">
              {group.groupLabel}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-primary text-white shadow-sm'
                          : 'text-content-primary hover:bg-background',
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="border-t border-border p-3">
        <Button
          variant="secondary"
          className="w-full justify-start"
          leftIcon={<MessageSquare className="h-4 w-4" />}
          onClick={() => {
            setMobileOpen(false);
            navigate('/chat');
          }}
        >
          Chuyển về AI Workspace
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden w-[264px] shrink-0 border-r border-border lg:block">
        {renderSidebarNav()}
      </aside>

      {/* Mobile Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 h-full w-[270px] border-r border-border bg-sidebar shadow-popover">
            {renderSidebarNav()}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-surface px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-md p-1.5 text-content-secondary hover:bg-background lg:hidden"
              aria-label="Mở menu quản trị"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Breadcrumb items={breadcrumbItems} />
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/chat')}
              leftIcon={<MessageSquare className="h-4 w-4 text-primary" />}
              className="hidden sm:inline-flex"
            >
              AI Workspace
            </Button>

            <DropdownMenu
              align="right"
              items={unresolvedAlerts.map((alert) => ({
                key: alert.id,
                label: `[${alert.source}] ${alert.title.slice(0, 52)}...`,
                onClick: () => navigate('/admin/dashboard'),
              }))}
              trigger={
                <button
                  type="button"
                  className="relative rounded-md p-2 text-content-secondary hover:bg-background hover:text-content-primary"
                  aria-label="Thông báo hệ thống"
                >
                  <Bell className="h-4 w-4" />
                  {unresolvedAlerts.length > 0 && (
                    <span className="absolute right-1.5 top-1.5 flex h-2 w-2 rounded-full bg-danger" />
                  )}
                </button>
              }
            />

            <Tooltip content={theme === 'light' ? 'Chế độ tối' : 'Chế độ sáng'} position="bottom">
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleTheme}
                aria-label="Đổi giao diện sáng tối"
              >
                {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              </Button>
            </Tooltip>

            <UserAccountMenu />
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto max-w-[1440px] space-y-6">
            <Suspense
              fallback={
                <div className="py-12 text-center text-xs text-content-secondary">
                  Đang tải phân hệ quản trị...
                </div>
              }
            >
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>
    </div>
  );
};
