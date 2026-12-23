import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Check,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Trash2,
  X,
} from 'lucide-react';
import { DropdownMenu, Tooltip, type DropdownMenuItem } from '@/components/ui';
import { AgentIcon } from '@/features/system-settings/components/AgentIconPicker';
import type { ConversationDto } from '@/services/conversationService';
import { toast } from '@/stores/toastStore';
import { cn } from '@/utils/cn';

export interface ConversationSidebarItemProps {
  conversation: ConversationDto;
  isActive: boolean;
  onSelect: (conversation: ConversationDto) => void;
  onRename: (publicId: string, title: string) => Promise<void>;
  onTogglePin: (publicId: string, nextPinned: boolean) => Promise<void>;
  onToggleArchive: (publicId: string, nextArchived: boolean) => Promise<void>;
  onRequestDelete: (conversation: ConversationDto) => void;
}

export const ConversationSidebarItem: React.FC<ConversationSidebarItemProps> = ({
  conversation,
  isActive,
  onSelect,
  onRename,
  onTogglePin,
  onToggleArchive,
  onRequestDelete,
}) => {
  const [isRenaming, setIsRenaming] = useState(false);
  const [draftTitle, setDraftTitle] = useState(conversation.title);
  const [isSubmittingRename, setIsSubmittingRename] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isRenaming) {
      setDraftTitle(conversation.title);
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 20);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [isRenaming, conversation.title]);

  const handleConfirmRename = async () => {
    if (isSubmittingRename) return;
    const trimmed = draftTitle.trim();
    if (!trimmed) {
      toast.warning('Tiêu đề không hợp lệ', 'Tiêu đề cuộc trò chuyện không được để trống.');
      inputRef.current?.focus();
      return;
    }
    if (trimmed === conversation.title) {
      setIsRenaming(false);
      return;
    }

    setIsSubmittingRename(true);
    try {
      await onRename(conversation.publicId, trimmed);
      setIsRenaming(false);
    } finally {
      setIsSubmittingRename(false);
    }
  };

  const handleCancelRename = () => {
    setDraftTitle(conversation.title);
    setIsRenaming(false);
  };

  const menuItems: DropdownMenuItem[] = [
    {
      key: 'rename',
      label: 'Đổi tên',
      icon: <Pencil className="h-4 w-4 text-content-secondary" />,
      onClick: () => setIsRenaming(true),
    },
    {
      key: 'pin',
      label: conversation.isPinned ? 'Bỏ ghim' : 'Ghim',
      icon: conversation.isPinned ? (
        <PinOff className="h-4 w-4 text-content-secondary" />
      ) : (
        <Pin className="h-4 w-4 text-primary" />
      ),
      onClick: () => {
        void onTogglePin(conversation.publicId, !conversation.isPinned);
      },
    },
    {
      key: 'archive',
      label: conversation.isArchived ? 'Khôi phục' : 'Lưu trữ',
      icon: conversation.isArchived ? (
        <ArchiveRestore className="h-4 w-4 text-primary" />
      ) : (
        <Archive className="h-4 w-4 text-content-secondary" />
      ),
      onClick: () => {
        void onToggleArchive(conversation.publicId, !conversation.isArchived);
      },
    },
    {
      key: 'delete',
      label: 'Xóa',
      icon: <Trash2 className="h-4 w-4" />,
      danger: true,
      onClick: () => onRequestDelete(conversation),
    },
  ];

  if (isRenaming) {
    return (
      <div className="flex min-h-[44px] items-center gap-1 rounded-lg border border-primary/40 bg-surface px-2 py-1 lg:min-h-[38px]">
        <input
          ref={inputRef}
          type="text"
          value={draftTitle}
          maxLength={255}
          disabled={isSubmittingRename}
          onChange={(e) => setDraftTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void handleConfirmRename();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              handleCancelRename();
            }
          }}
          aria-label="Đổi tên cuộc trò chuyện"
          className="min-w-0 flex-1 bg-transparent px-1 text-sm text-content-primary focus:outline-none"
        />
        <button
          type="button"
          disabled={isSubmittingRename}
          onClick={() => void handleConfirmRename()}
          aria-label="Lưu tên mới"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-primary hover:bg-primary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
        >
          <Check className="h-4 w-4" />
        </button>
        <button
          type="button"
          disabled={isSubmittingRename}
          onClick={handleCancelRename}
          aria-label="Hủy đổi tên"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-content-secondary hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'group relative flex min-h-[44px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition-colors duration-150 lg:min-h-[38px]',
        isActive
          ? 'bg-primary-light text-primary'
          : 'text-content-secondary hover:bg-background hover:text-content-primary',
      )}
    >
      <button
        type="button"
        onClick={() => onSelect(conversation)}
        className="flex min-w-0 flex-1 items-center gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 rounded-md py-0.5"
      >
        {conversation.isPinned && (
          <Pin
            className={cn(
              'h-3.5 w-3.5 shrink-0',
              isActive ? 'text-primary' : 'text-primary/80',
            )}
            aria-label="Đã ghim"
          />
        )}
        <Tooltip content={conversation.title || 'Cuộc trò chuyện mới'} position="right" className="min-w-0 flex-1">
          <span className="block w-full min-w-0">
            <span
              className={cn(
                'block w-full truncate text-sm',
                isActive ? 'font-semibold text-primary' : 'font-normal text-content-primary',
              )}
            >
              {conversation.title || 'Cuộc trò chuyện mới'}
            </span>
            {(conversation.agentName || conversation.agentCode) && (
              <span className="mt-0.5 flex items-center gap-1 text-[11px] text-content-secondary">
                <AgentIcon name={conversation.agentIcon} className="h-3 w-3 shrink-0" />
                <span className="truncate">
                  {conversation.agentName || conversation.agentCode}
                </span>
              </span>
            )}
          </span>
        </Tooltip>
      </button>

      <div
        className={cn(
          'shrink-0 transition-opacity duration-150',
          isActive
            ? 'opacity-100'
            : 'opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100',
        )}
      >
        <DropdownMenu
          align="right"
          menuClassName="min-w-[188px]"
          items={menuItems}
          trigger={
            <button
              type="button"
              aria-label={`Tùy chọn cho ${conversation.title}`}
              className="flex h-8 w-8 items-center justify-center rounded-md text-content-secondary transition-colors hover:bg-surface hover:text-content-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          }
        />
      </div>
    </div>
  );
};
