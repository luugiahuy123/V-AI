import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Bot,
  Brain,
  ChevronRight,
  Cpu,
  Database,
  FileSearch,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plug,
  ScrollText,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import { BrandLogo, ConfirmDialog } from '@/components/common';
import { Button, Tooltip } from '@/components/ui';
import { UserAccountMenu } from '@/layouts/UserAccountMenu';
import { useUIStore } from '@/stores/uiStore';
import { cn } from '@/utils/cn';

interface SettingsNavItem {
  label: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
}

export interface SystemSettingsOutletContext {
  setHasUnsavedChanges: (dirty: boolean) => void;
}

const AI_SETTINGS_NAV_ITEMS: SettingsNavItem[] = [
  { label: 'Kết nối AI', path: '/settings/ai/connections', icon: Plug },
  { label: 'Chỉ dẫn hệ thống', path: '/settings/ai/system-prompt', icon: ScrollText },
  { label: 'Trí nhớ hội thoại', path: '/settings/ai/memory', icon: Brain },
  { label: 'Cấu hình nâng cao', path: '/settings/ai/advanced', icon: SlidersHorizontal },
];

const AI_AGENTS_NAV_ITEMS: SettingsNavItem[] = [
  { label: 'Quản lý trợ lý AI', path: '/settings/ai/agents', icon: Bot },
  { label: 'Hệ thống & Nguồn dữ liệu', path: '/settings/ai/systems', icon: Database },
];

const AI_KNOWLEDGE_NAV_ITEMS: SettingsNavItem[] = [
  { label: 'Kiến thức nghiệp vụ', path: '/settings/ai/knowledge', icon: BookOpen },
  { label: 'Embedding & Vector Database', path: '/settings/ai/embedding-sync', icon: Cpu },
  { label: 'Nhật ký truy xuất kiến thức', path: '/settings/ai/retrieval-logs', icon: FileSearch },
];

const AI_USAGE_NAV_ITEMS: SettingsNavItem[] = [
  { label: 'Thống kê sử dụng AI', path: '/settings/ai/usage', icon: BarChart3 },
];

const ALL_SETTINGS_NAV_ITEMS: Array<SettingsNavItem & { section: string }> = [
  ...AI_SETTINGS_NAV_ITEMS.map((item) => ({ ...item, section: 'Cấu hình AI' })),
  ...AI_AGENTS_NAV_ITEMS.map((item) => ({ ...item, section: 'Quản lý trợ lý AI' })),
  ...AI_KNOWLEDGE_NAV_ITEMS.map((item) => ({ ...item, section: 'Kiến thức & Vector' })),
  ...AI_USAGE_NAV_ITEMS.map((item) => ({ ...item, section: 'Thống kê sử dụng AI' })),
];

const ROUTE_TITLES: Record<string, string> = {
  '/settings/ai/connections': 'Kết nối AI',
  '/settings/ai/system-prompt': 'Chỉ dẫn hệ thống',
  '/settings/ai/memory': 'Trí nhớ hội thoại',
  '/settings/ai/advanced': 'Cấu hình nâng cao',
  '/settings/ai/agents': 'Quản lý trợ lý AI',
  '/settings/ai/systems': 'Hệ thống & Nguồn dữ liệu',
  '/settings/ai/knowledge': 'Kiến thức nghiệp vụ',
  '/settings/ai/embedding-sync': 'Embedding & Vector Database',
  '/settings/ai/retrieval-logs': 'Nhật ký truy xuất kiến thức',
  '/settings/ai/usage': 'Thống kê sử dụng AI',
};

export const SystemSettingsLayout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const collapsed = useUIStore((s) => s.settingsSidebarCollapsed);
  const toggleSettingsSidebar = useUIStore((s) => s.toggleSettingsSidebar);
  const theme = useUIStore((s) => s.theme);
  const toggleTheme = useUIStore((s) => s.toggleTheme);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [pendingPath, setPendingPath] = useState<string | null>(null);

  const requestNavigate = (targetPath: string, closeDrawer = false) => {
    if (targetPath === location.pathname) {
      if (closeDrawer) setMobileMenuOpen(false);
      return;
    }
    if (hasUnsavedChanges) {
      setPendingPath(targetPath);
      if (closeDrawer) setMobileMenuOpen(false);
      return;
    }
    if (closeDrawer) setMobileMenuOpen(false);
    navigate(targetPath);
  };

  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    targetPath: string,
    closeDrawer = false,
  ) => {
    if (hasUnsavedChanges && targetPath !== location.pathname) {
      e.preventDefault();
      setPendingPath(targetPath);
    }
    if (closeDrawer) setMobileMenuOpen(false);
  };

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [mobileMenuOpen]);

  const currentNavItem = useMemo(
    () =>
      ALL_SETTINGS_NAV_ITEMS.find((item) => location.pathname.startsWith(item.path)) ??
      ALL_SETTINGS_NAV_ITEMS[0],
    [location.pathname],
  );

  const pageTitle = ROUTE_TITLES[location.pathname] ?? currentNavItem.label;

  const renderNavContent = (isMobileDrawer = false) => {
    const isCollapsed = !isMobileDrawer && collapsed;

    return (
      <div className="flex h-full flex-col bg-sidebar">
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-3">
          <Link
            to="/settings/ai/connections"
            onClick={(e) => handleLinkClick(e, '/settings/ai/connections', isMobileDrawer)}
            className="flex items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
          >
            <BrandLogo collapsed={isCollapsed} />
          </Link>

          {isMobileDrawer ? (
            <Button
              variant="ghost"
              size="icon"
              className="h-10 w-10"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Đóng menu cài đặt"
            >
              <X className="h-4 w-4" />
            </Button>
          ) : (
            <Tooltip
              content={isCollapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
              position="right"
            >
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleSettingsSidebar}
                className="hidden lg:inline-flex"
                aria-label={isCollapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
              >
                {isCollapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </Button>
            </Tooltip>
          )}
        </div>

        <nav
          aria-label="Điều hướng cài đặt hệ thống"
          className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4"
        >
          <div>
            {!isCollapsed && (
              <div className="mb-2 px-2.5 text-[11px] font-bold uppercase tracking-wider text-content-secondary">
                CẤU HÌNH AI
              </div>
            )}
            <div className="space-y-1">
              {AI_SETTINGS_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const linkElement = (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={(e) => handleLinkClick(e, item.path, isMobileDrawer)}
                    className={({ isActive }) =>
                      cn(
                        'flex min-h-[40px] items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30',
                        isCollapsed ? 'justify-center' : '',
                        isActive
                          ? 'bg-primary-light text-primary shadow-xs'
                          : 'text-content-secondary hover:bg-background hover:text-content-primary',
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!isCollapsed && (
                      <span className="whitespace-normal break-words">{item.label}</span>
                    )}
                  </NavLink>
                );

                return isCollapsed ? (
                  <Tooltip key={item.path} content={item.label} position="right" className="w-full">
                    {linkElement}
                  </Tooltip>
                ) : (
                  linkElement
                );
              })}
            </div>
          </div>

          <div>
            {!isCollapsed && (
              <div className="mb-2 px-2.5 text-[11px] font-bold uppercase tracking-wider text-content-secondary">
                QUẢN LÝ TRỢ LÝ AI
              </div>
            )}
            <div className="space-y-1">
              {AI_AGENTS_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const linkElement = (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={(e) => handleLinkClick(e, item.path, isMobileDrawer)}
                    className={({ isActive }) =>
                      cn(
                        'flex min-h-[40px] items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30',
                        isCollapsed ? 'justify-center' : '',
                        isActive
                          ? 'bg-primary-light text-primary shadow-xs'
                          : 'text-content-secondary hover:bg-background hover:text-content-primary',
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!isCollapsed && (
                      <span className="whitespace-normal break-words">{item.label}</span>
                    )}
                  </NavLink>
                );

                return isCollapsed ? (
                  <Tooltip key={item.path} content={item.label} position="right" className="w-full">
                    {linkElement}
                  </Tooltip>
                ) : (
                  linkElement
                );
              })}
            </div>
          </div>

          <div>
            {!isCollapsed && (
              <div className="mb-2 px-2.5 text-[11px] font-bold uppercase tracking-wider text-content-secondary">
                KIẾN THỨC & VECTOR
              </div>
            )}
            <div className="space-y-1">
              {AI_KNOWLEDGE_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const linkElement = (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={(e) => handleLinkClick(e, item.path, isMobileDrawer)}
                    className={({ isActive }) =>
                      cn(
                        'flex min-h-[40px] items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30',
                        isCollapsed ? 'justify-center' : '',
                        isActive
                          ? 'bg-primary-light text-primary shadow-xs'
                          : 'text-content-secondary hover:bg-background hover:text-content-primary',
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!isCollapsed && (
                      <span className="whitespace-normal break-words">{item.label}</span>
                    )}
                  </NavLink>
                );

                return isCollapsed ? (
                  <Tooltip key={item.path} content={item.label} position="right" className="w-full">
                    {linkElement}
                  </Tooltip>
                ) : (
                  linkElement
                );
              })}
            </div>
          </div>

          <div>
            {!isCollapsed && (
              <div className="mb-2 px-2.5 text-[11px] font-bold uppercase tracking-wider text-content-secondary">
                THỐNG KÊ SỬ DỤNG AI
              </div>
            )}
            <div className="space-y-1">
              {AI_USAGE_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const linkElement = (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={(e) => handleLinkClick(e, item.path, isMobileDrawer)}
                    className={({ isActive }) =>
                      cn(
                        'flex min-h-[40px] items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30',
                        isCollapsed ? 'justify-center' : '',
                        isActive
                          ? 'bg-primary-light text-primary shadow-xs'
                          : 'text-content-secondary hover:bg-background hover:text-content-primary',
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!isCollapsed && (
                      <span className="whitespace-normal break-words">{item.label}</span>
                    )}
                  </NavLink>
                );

                return isCollapsed ? (
                  <Tooltip key={item.path} content={item.label} position="right" className="w-full">
                    {linkElement}
                  </Tooltip>
                ) : (
                  linkElement
                );
              })}
            </div>
          </div>
        </nav>

        <div className="shrink-0 border-t border-border p-2.5">
          {isCollapsed ? (
            <Tooltip content="Quay lại Chat" position="right" className="w-full justify-center">
              <Button
                variant="outline"
                size="icon"
                onClick={() => requestNavigate('/chat')}
                className="h-10 w-full"
                aria-label="Quay lại Chat"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Tooltip>
          ) : (
            <Button
              variant="outline"
              onClick={() => requestNavigate('/chat', isMobileDrawer)}
              leftIcon={<ArrowLeft className="h-4 w-4" />}
              className="min-h-[40px] w-full justify-start"
            >
              Quay lại Chat
            </Button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-background">
      {/* Desktop & Tablet Sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 border-r border-border transition-all duration-200 lg:block',
          collapsed ? 'w-[68px]' : 'w-[260px]',
        )}
      >
        {renderNavContent(false)}
      </aside>

      {/* Mobile / Tablet Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="vai-animate-fade fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menu Cài đặt hệ thống"
            className="vai-animate-drawer-left relative z-10 h-full w-[280px] max-w-[85vw] border-r border-border bg-sidebar shadow-popover"
          >
            {renderNavContent(true)}
          </div>
        </div>
      )}

      {/* Right Content Area */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex min-h-[56px] shrink-0 items-center justify-between gap-3 border-b border-border bg-surface px-3 py-2 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileMenuOpen(true)}
              className="h-11 w-11 shrink-0 lg:hidden"
              aria-label="Mở menu cài đặt"
            >
              <Menu className="h-5 w-5" />
            </Button>

            <div className="min-w-0">
              <nav
                aria-label="Breadcrumb"
                className="flex flex-wrap items-center gap-1 text-xs text-content-secondary"
              >
                <Link
                  to="/settings/ai/connections"
                  onClick={(e) => handleLinkClick(e, '/settings/ai/connections')}
                  className="hover:text-primary transition-colors"
                >
                  Cài đặt hệ thống
                </Link>
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-content-secondary/60" />
                {currentNavItem.section !== currentNavItem.label ? (
                  <>
                    <span>{currentNavItem.section}</span>
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-content-secondary/60" />
                  </>
                ) : null}
                <span className="font-medium text-content-primary">{currentNavItem.label}</span>
              </nav>
              <h1 className="text-sm font-bold text-content-primary whitespace-normal break-words sm:text-base">
                {pageTitle}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Tooltip content={theme === 'light' ? 'Chế độ tối' : 'Chế độ sáng'} position="bottom">
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleTheme}
                className="h-10 w-10 sm:h-9 sm:w-9"
                aria-label={theme === 'light' ? 'Chuyển sang chế độ tối' : 'Chuyển sang chế độ sáng'}
              >
                {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              </Button>
            </Tooltip>

            <UserAccountMenu />
          </div>
        </header>

        <main className="flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-6">
          <div key={location.pathname} className="vai-animate-page w-full">
            <Suspense
              fallback={
                <div className="flex min-h-[40vh] items-center justify-center text-sm text-content-secondary">
                  Đang tải cấu hình AI...
                </div>
              }
            >
              <Outlet context={{ setHasUnsavedChanges } satisfies SystemSettingsOutletContext} />
            </Suspense>
          </div>
        </main>
      </div>

      <ConfirmDialog
        open={Boolean(pendingPath)}
        onClose={() => setPendingPath(null)}
        onConfirm={() => {
          const target = pendingPath;
          setPendingPath(null);
          setHasUnsavedChanges(false);
          if (target) navigate(target);
        }}
        title="Rời khỏi trang khi chưa lưu?"
        description="Bạn có thay đổi chưa lưu trong Chỉ dẫn hệ thống. Nếu rời khỏi trang lúc này, các nội dung vừa chỉnh sửa sẽ bị mất."
        confirmLabel="Rời trang"
        cancelLabel="Ở lại tiếp tục chỉnh sửa"
        variant="danger"
      />
    </div>
  );
};
