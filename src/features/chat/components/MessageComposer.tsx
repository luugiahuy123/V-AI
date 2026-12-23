import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, Loader2, Square } from 'lucide-react';
import { toast } from '@/stores/toastStore';
import { cn } from '@/utils/cn';

const MAX_CONTENT_LENGTH = 20_000;
const MAX_TEXTAREA_HEIGHT = 180;

export interface MessageComposerSendResult {
  ok: boolean;
  restoreDraft?: boolean;
}

export interface MessageComposerProps {
  isStreaming: boolean;
  isCancelling?: boolean;
  disabled?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
  focusNonce?: number;
  onSend: (content: string) => Promise<MessageComposerSendResult>;
  onStop?: () => void;
}

export const MessageComposer: React.FC<MessageComposerProps> = ({
  isStreaming,
  isCancelling = false,
  disabled = false,
  placeholder = 'Nhập tin nhắn cho V-AI...',
  autoFocus = false,
  focusNonce = 0,
  onSend,
  onStop,
}) => {
  const [value, setValue] = useState('');
  const isComposingRef = useRef(false);
  const submittingRef = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const adjustHeight = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.min(el.scrollHeight, MAX_TEXTAREA_HEIGHT);
    el.style.height = `${Math.max(44, nextHeight)}px`;
  };

  useEffect(() => {
    adjustHeight();
  }, [value]);

  useEffect(() => {
    if ((autoFocus || focusNonce > 0) && !disabled) {
      textareaRef.current?.focus();
    }
  }, [autoFocus, focusNonce, disabled]);

  const trimmed = value.trim();
  const isOverLimit = value.length > MAX_CONTENT_LENGTH;
  const isBusy = isStreaming || isCancelling;
  const canSend = Boolean(trimmed) && !isOverLimit && !isBusy && !disabled;

  const submitMessage = async () => {
    if (submittingRef.current || isBusy || disabled) return;
    const rawDraft = value;
    const textToSend = rawDraft.trim();
    if (!textToSend) return;

    if (rawDraft.length > MAX_CONTENT_LENGTH) {
      toast.warning(
        'Nội dung quá dài',
        `Tin nhắn không được vượt quá ${MAX_CONTENT_LENGTH.toLocaleString('vi-VN')} ký tự.`,
      );
      return;
    }

    submittingRef.current = true;
    // Xóa ngay nội dung ô nhập và giữ bản nháp trong bộ nhớ để khôi phục nếu lỗi trước khi lưu
    setValue('');
    if (textareaRef.current) {
      textareaRef.current.style.height = '44px';
    }

    try {
      const result = await onSend(textToSend);
      if (!result.ok && result.restoreDraft) {
        setValue(rawDraft);
        window.setTimeout(() => textareaRef.current?.focus(), 0);
      }
    } finally {
      submittingRef.current = false;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (isComposingRef.current || e.nativeEvent.isComposing || e.keyCode === 229) {
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (canSend) {
        void submitMessage();
      }
    }
  };

  return (
    <div className="w-full">
      <div
        className={cn(
          'flex items-end gap-2 rounded-2xl border border-border bg-surface p-2 shadow-card transition-all duration-150',
          'focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/15',
          disabled && 'opacity-65',
        )}
      >
        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          disabled={disabled}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          onCompositionStart={() => {
            isComposingRef.current = true;
          }}
          onCompositionEnd={() => {
            isComposingRef.current = false;
          }}
          placeholder={placeholder}
          aria-label="Nội dung tin nhắn"
          className="min-h-[44px] max-h-[180px] w-full flex-1 resize-none overflow-y-auto bg-transparent px-2.5 py-2.5 text-sm leading-relaxed text-content-primary placeholder:text-content-secondary/75 focus:outline-none disabled:cursor-not-allowed"
        />

        {isCancelling ? (
          <button
            type="button"
            disabled
            aria-label="Đang dừng câu trả lời"
            className="inline-flex h-10 shrink-0 cursor-not-allowed items-center gap-1.5 rounded-xl border border-border bg-background px-3 text-xs font-medium text-content-secondary"
          >
            <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
            <span className="hidden sm:inline">Đang dừng...</span>
          </button>
        ) : isStreaming ? (
          <button
            type="button"
            onClick={() => onStop?.()}
            aria-label="Dừng trả lời"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-danger text-white shadow-sm transition-all duration-150 hover:bg-danger/90 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger/40"
          >
            <Square className="h-4 w-4 fill-current" />
          </button>
        ) : (
          <button
            type="button"
            disabled={!canSend}
            onClick={() => void submitMessage()}
            aria-label="Gửi tin nhắn"
            className={cn(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
              canSend
                ? 'bg-primary text-white shadow-sm hover:bg-primary-hover active:scale-95'
                : 'cursor-not-allowed bg-background text-content-muted',
            )}
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        )}
      </div>

      {value.length >= 18_000 && (
        <div
          className={cn(
            'mt-1.5 flex justify-end px-1 text-[11px]',
            isOverLimit ? 'font-medium text-danger' : 'text-content-secondary',
          )}
        >
          {value.length.toLocaleString('vi-VN')} / {MAX_CONTENT_LENGTH.toLocaleString('vi-VN')} ký tự
        </div>
      )}
    </div>
  );
};
