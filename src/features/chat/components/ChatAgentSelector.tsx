import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Info, Loader2, Sparkles } from 'lucide-react';
import { AgentIcon } from '@/features/system-settings/components/AgentIconPicker';
import type { MyAvailableAiAgentDto } from '@/services/availableAgentsService';
import type { ConversationDto } from '@/services/conversationService';
import { cn } from '@/utils/cn';
import { sameGuid } from '@/utils/uuid';

export interface ChatAgentSelectorProps {
  agents: MyAvailableAiAgentDto[];
  isLoading?: boolean;
  activeConversation: ConversationDto | null;
  selectedAgentPublicId: string | null;
  selectedAgentSnapshot?: MyAvailableAiAgentDto | null;
  disabled?: boolean;
  compact?: boolean;
  className?: string;
  onSelectAgent: (agent: MyAvailableAiAgentDto | null) => void;
}

interface ResolvedAgentDisplay {
  publicId: string | null;
  name: string;
  code: string | null;
  description: string | null;
  icon: string | null;
  isDefault: boolean;
}

export const ChatAgentSelector: React.FC<ChatAgentSelectorProps> = ({
  agents,
  isLoading = false,
  activeConversation,
  selectedAgentPublicId,
  selectedAgentSnapshot = null,
  disabled = false,
  compact = false,
  className,
  onSelectAgent,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return undefined;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const currentDisplay: ResolvedAgentDisplay = useMemo(() => {
    if (activeConversation) {
      if (!activeConversation.agentPublicId) {
        return {
          publicId: null,
          name: 'V-AI mặc định',
          code: null,
          description: 'Trợ lý AI tổng quát mặc định của hệ thống',
          icon: null,
          isDefault: true,
        };
      }

      const matched = agents.find((a) => sameGuid(a.publicId, activeConversation.agentPublicId));
      return {
        publicId: activeConversation.agentPublicId,
        name:
          matched?.name ||
          activeConversation.agentName ||
          activeConversation.agentCode ||
          'Trợ lý chuyên biệt',
        code: matched?.code ?? activeConversation.agentCode ?? null,
        description: matched?.description ?? null,
        icon: matched?.icon ?? activeConversation.agentIcon ?? 'bot',
        isDefault: false,
      };
    }

    if (!selectedAgentPublicId) {
      return {
        publicId: null,
        name: 'V-AI mặc định',
        code: null,
        description: 'Trợ lý AI tổng quát mặc định của hệ thống',
        icon: null,
        isDefault: true,
      };
    }

    const matched = agents.find((a) => sameGuid(a.publicId, selectedAgentPublicId));
    const fallback =
      selectedAgentSnapshot && sameGuid(selectedAgentSnapshot.publicId, selectedAgentPublicId)
        ? selectedAgentSnapshot
        : null;

    return {
      publicId: selectedAgentPublicId,
      name: matched?.name || fallback?.name || fallback?.code || 'Trợ lý chuyên biệt',
      code: matched?.code ?? fallback?.code ?? null,
      description: matched?.description ?? fallback?.description ?? null,
      icon: matched?.icon ?? fallback?.icon ?? 'bot',
      isDefault: false,
    };
  }, [activeConversation, agents, selectedAgentPublicId, selectedAgentSnapshot]);

  const handleChoose = (agent: MyAvailableAiAgentDto | null) => {
    setOpen(false);
    if (activeConversation) {
      const currentId = activeConversation.agentPublicId ?? null;
      const nextId = agent?.publicId ?? null;
      if (currentId === nextId || (currentId && nextId && sameGuid(currentId, nextId))) {
        return;
      }
    } else if (
      (selectedAgentPublicId ?? null) === (agent?.publicId ?? null) ||
      (selectedAgentPublicId && agent?.publicId && sameGuid(selectedAgentPublicId, agent.publicId))
    ) {
      return;
    }

    onSelectAgent(agent);
  };

  return (
    <div ref={containerRef} className={cn('relative inline-block text-left', className)}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Chọn trợ lý AI"
        className={cn(
          'inline-flex items-center justify-between gap-2 rounded-xl border border-border bg-surface text-left transition-colors duration-150',
          'hover:border-primary/40 hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30',
          'disabled:cursor-not-allowed disabled:opacity-60',
          compact
            ? 'h-9 max-w-[220px] px-2.5 text-xs sm:max-w-[280px] sm:px-3'
            : 'min-h-[42px] w-full px-3.5 py-2 text-sm',
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          <span
            className={cn(
              'flex shrink-0 items-center justify-center rounded-lg',
              compact ? 'h-6 w-6' : 'h-7 w-7',
              currentDisplay.isDefault
                ? 'bg-primary-light text-primary'
                : 'bg-sky-500/10 text-sky-600 dark:bg-sky-400/15 dark:text-sky-300',
            )}
          >
            {currentDisplay.isDefault ? (
              <Sparkles className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
            ) : (
              <AgentIcon name={currentDisplay.icon} className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
            )}
          </span>
          <span className="min-w-0">
            <span className="block truncate font-medium text-content-primary">
              {currentDisplay.name}
            </span>
            {!compact && currentDisplay.code && (
              <span className="block truncate text-[11px] text-content-secondary">
                {currentDisplay.code}
              </span>
            )}
          </span>
        </span>

        <span className="flex shrink-0 items-center gap-1 text-content-secondary">
          {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />}
          <ChevronDown
            className={cn('h-4 w-4 transition-transform duration-150', open && 'rotate-180')}
          />
        </span>
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Danh sách trợ lý AI khả dụng"
          className={cn(
            'vai-animate-dropdown absolute z-50 mt-1.5 overflow-hidden rounded-xl border border-border bg-surface shadow-popover',
            compact ? 'right-0 w-[310px] max-w-[90vw]' : 'left-0 w-full min-w-[300px]',
          )}
        >
          {activeConversation && (
            <div className="flex items-start gap-2 border-b border-border bg-background/70 px-3 py-2 text-[11px] leading-relaxed text-content-secondary">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
              <span>
                Hội thoại đang gắn trợ lý. Chọn trợ lý khác sẽ bắt đầu cuộc trò chuyện mới.
              </span>
            </div>
          )}

          <div className="max-h-[320px] space-y-0.5 overflow-y-auto p-1.5">
            {/* V-AI mặc định */}
            <button
              type="button"
              role="option"
              aria-selected={currentDisplay.isDefault}
              onClick={() => handleChoose(null)}
              className={cn(
                'flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors',
                currentDisplay.isDefault
                  ? 'bg-primary-light/80 text-primary'
                  : 'text-content-primary hover:bg-background',
              )}
            >
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary">
                <Sparkles className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-content-primary">V-AI mặc định</span>
                  {currentDisplay.isDefault && <Check className="h-4 w-4 shrink-0 text-primary" />}
                </span>
                <span className="mt-0.5 block text-xs leading-snug text-content-secondary">
                  Trợ lý AI tổng quát mặc định của hệ thống
                </span>
              </span>
            </button>

            {agents.length > 0 && <div className="my-1 border-t border-border/70" />}

            {isLoading && agents.length === 0 ? (
              <div className="flex items-center justify-center gap-2 px-3 py-4 text-xs text-content-secondary">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                <span>Đang tải danh sách trợ lý...</span>
              </div>
            ) : agents.length === 0 ? (
              <div className="px-3 py-2.5 text-xs text-content-secondary">
                Chưa có trợ lý chuyên biệt nào được cấp quyền cho tài khoản này.
              </div>
            ) : (
              agents.map((agent) => {
                const isSelected = Boolean(
                  currentDisplay.publicId && sameGuid(currentDisplay.publicId, agent.publicId),
                );
                return (
                  <button
                    key={agent.publicId}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleChoose(agent)}
                    className={cn(
                      'flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors',
                      isSelected
                        ? 'bg-primary-light/80 text-primary'
                        : 'text-content-primary hover:bg-background',
                    )}
                  >
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600 dark:bg-sky-400/15 dark:text-sky-300">
                      <AgentIcon name={agent.icon} className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <span className="truncate text-sm font-medium text-content-primary">
                            {agent.name}
                          </span>
                          {agent.code && (
                            <span className="shrink-0 rounded bg-background px-1.5 py-0.5 text-[10px] font-medium text-content-secondary border border-border/70">
                              {agent.code}
                            </span>
                          )}
                        </span>
                        {isSelected && <Check className="h-4 w-4 shrink-0 text-primary" />}
                      </span>
                      {agent.description && (
                        <span className="mt-0.5 block whitespace-normal break-words text-xs leading-snug text-content-secondary">
                          {agent.description}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
