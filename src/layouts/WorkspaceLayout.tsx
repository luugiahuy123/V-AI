import React, { Suspense, useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Menu, Moon, Sun } from 'lucide-react';
import { Button, Tooltip } from '@/components/ui';
import { ChatAgentSelector } from '@/features/chat/components/ChatAgentSelector';
import { ConversationSidebar } from '@/features/chat/components/ConversationSidebar';
import { useAvailableAgents } from '@/features/chat/useAvailableAgents';
import type { MyAvailableAiAgentDto } from '@/services/availableAgentsService';
import { useConversationStore } from '@/stores/conversationStore';
import { toast } from '@/stores/toastStore';
import { useUIStore } from '@/stores/uiStore';
import { cn } from '@/utils/cn';
import { isValidGuid } from '@/utils/uuid';

export const WorkspaceLayout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const collapsed = useUIStore((s) => s.workspaceSidebarCollapsed);
  const toggleWorkspaceSidebar = useUIStore((s) => s.toggleWorkspaceSidebar);
  const theme = useUIStore((s) => s.theme);
  const toggleTheme = useUIStore((s) => s.toggleTheme);

  const currentConversation = useConversationStore((s) => s.currentConversation);
  const selectedAgentPublicId = useConversationStore((s) => s.selectedAgentPublicId);
  const selectedAgentSnapshot = useConversationStore((s) => s.selectedAgentSnapshot);
  const isStreaming = useConversationStore((s) => s.isStreaming);
  const isCancelling = useConversationStore((s) => s.isCancelling);
  const selectAgentForNewChat = useConversationStore((s) => s.selectAgentForNewChat);
  const startNewChat = useConversationStore((s) => s.startNewChat);

  const { agents, isLoading: isLoadingAgents } = useAvailableAgents();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [mobileMenuOpen]);

  const isProfileRoute = location.pathname.startsWith('/profile');
  const chatRouteMatch = /^\/chat\/([^/]+)$/.exec(location.pathname);
  const isChatDetailRoute = Boolean(chatRouteMatch && isValidGuid(chatRouteMatch[1]));

  const pageTitle = isProfileRoute
    ? 'Thông tin cá nhân'
    : isChatDetailRoute && currentConversation
      ? currentConversation.title
      : 'V-AI';

  const handleSelectAgentFromHeader = (agent: MyAvailableAiAgentDto | null) => {
    if (currentConversation) {
      startNewChat({ agent });
      navigate('/chat');
      toast.info(
        agent ? `Đã tạo cuộc trò chuyện mới với ${agent.name}` : 'Đã chuyển sang V-AI mặc định cho cuộc trò chuyện mới',
      );
      return;
    }

    selectAgentForNewChat(agent);
  };

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-background">
      {/* Desktop & Tablet Sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 border-r border-border transition-all duration-200 lg:block',
          collapsed ? 'w-[68px]' : 'w-[280px]',
        )}
      >
        <ConversationSidebar
          collapsed={collapsed}
          onToggleCollapse={toggleWorkspaceSidebar}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />
      </aside>

      {/* Mobile Drawer Sidebar */}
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
            aria-label="Danh sách cuộc trò chuyện"
            className="vai-animate-drawer-left relative z-10 h-full w-[290px] max-w-[85vw] border-r border-border bg-sidebar shadow-popover"
          >
            <ConversationSidebar
              collapsed={false}
              isMobile
              onToggleCollapse={toggleWorkspaceSidebar}
              onCloseMobile={() => setMobileMenuOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border bg-surface px-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileMenuOpen(true)}
              className="h-11 w-11 shrink-0 lg:hidden"
              aria-label="Mở danh sách cuộc trò chuyện"
            >
              <Menu className="h-5 w-5" />
            </Button>

            <h1 className="text-sm font-semibold text-content-primary whitespace-normal break-words line-clamp-1 sm:text-base">
              {pageTitle}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {!isProfileRoute && (
              <ChatAgentSelector
                compact
                agents={agents}
                isLoading={isLoadingAgents}
                activeConversation={currentConversation}
                selectedAgentPublicId={selectedAgentPublicId}
                selectedAgentSnapshot={selectedAgentSnapshot}
                disabled={isStreaming || isCancelling}
                onSelectAgent={handleSelectAgentFromHeader}
              />
            )}
            <Tooltip content={theme === 'light' ? 'Chế độ tối' : 'Chế độ sáng'} position="bottom">
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleTheme}
                className="h-11 w-11 sm:h-9 sm:w-9"
                aria-label={theme === 'light' ? 'Chuyển sang chế độ tối' : 'Chuyển sang chế độ sáng'}
              >
                {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              </Button>
            </Tooltip>
          </div>
        </header>

        <main
          className={cn(
            'flex min-h-0 flex-1 flex-col overflow-x-hidden',
            isProfileRoute ? 'overflow-y-auto' : 'overflow-hidden',
          )}
        >
          <Suspense
            fallback={
              <div className="flex h-full items-center justify-center text-xs text-content-secondary">
                Đang tải không gian làm việc...
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
};
