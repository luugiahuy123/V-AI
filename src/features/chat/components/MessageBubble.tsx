import React, { useState } from 'react';
import { AlertTriangle, Check, Copy, RefreshCw, Sparkles, Square } from 'lucide-react';
import type { MessageDto } from '@/services/conversationService';
import { MarkdownContent } from './MarkdownContent';
import { toast } from '@/stores/toastStore';
import { cn } from '@/utils/cn';
import { formatMessageTime } from '@/utils/format';

export interface MessageBubbleProps {
  message: MessageDto;
  onRetry?: (assistantMessageId: number) => void;
  isAnyStreaming?: boolean;
  isConversationArchived?: boolean;
  isTurnLimitReached?: boolean;
  isAiReady?: boolean;
}

const WaitingIndicator: React.FC = () => (
  <div className="flex items-center gap-2.5 py-0.5 text-sm text-content-secondary">
    <span className="inline-flex items-center gap-1">
      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.3s]" />
      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.15s]" />
      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary" />
    </span>
    <span className="text-xs font-medium">Đang xử lý...</span>
  </div>
);

export const MessageBubble: React.FC<MessageBubbleProps> = React.memo(
  ({
    message,
    onRetry,
    isAnyStreaming = false,
    isConversationArchived = false,
    isTurnLimitReached = false,
    isAiReady = true,
  }) => {
    const [copied, setCopied] = useState(false);
    const isUser = message.role === 'user';

    const handleCopy = async () => {
      if (!message.content) return;
      try {
        await navigator.clipboard.writeText(message.content);
        setCopied(true);
        toast.success('Đã sao chép nội dung tin nhắn');
        window.setTimeout(() => setCopied(false), 1800);
      } catch {
        toast.error('Không thể sao chép nội dung');
      }
    };

    const timeLabel = formatMessageTime(message.createdAt);

    if (isUser) {
      return (
        <div className="group flex flex-col items-end">
          <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-primary px-4 py-2.5 text-sm leading-relaxed text-white shadow-sm sm:max-w-[75%]">
            <div className="whitespace-pre-wrap break-words">{message.content}</div>
          </div>
          <div className="mt-1 flex items-center gap-2 px-1">
            {timeLabel && <span className="text-[11px] text-content-muted">{timeLabel}</span>}
            <button
              type="button"
              onClick={() => void handleCopy()}
              aria-label="Sao chép tin nhắn"
              className={cn(
                'inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-content-secondary transition-opacity hover:bg-background hover:text-content-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30',
                'opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100',
              )}
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3 text-success" />
                  <span>Đã sao chép</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>Sao chép</span>
                </>
              )}
            </button>
          </div>
        </div>
      );
    }

    const isRetryingWaiting = Boolean(message.isRetrying) && message.uiState === 'waiting';
    const isWaiting = !message.isRetrying && message.uiState === 'waiting' && !message.content;
    const isStreaming =
      message.uiState === 'streaming' || (!message.uiState && message.status === 'Streaming');
    const isCancelled =
      !isRetryingWaiting &&
      !isStreaming &&
      (message.uiState === 'cancelled' || message.status === 'Cancelled');
    const isFailed =
      !isRetryingWaiting &&
      !isStreaming &&
      (message.uiState === 'failed' || message.status === 'Failed');

    const canShowRetryButton = Boolean(
      message.id > 0 &&
        isFailed &&
        message.canRetry === true &&
        !isConversationArchived &&
        !isTurnLimitReached &&
        !isStreaming &&
        !isRetryingWaiting &&
        onRetry,
    );

    const retryDisabled = isAnyStreaming || !isAiReady || Boolean(message.isRetrying);

    const warningTitle = message.isNetworkDisconnected
      ? 'Mất kết nối. Câu trả lời đã bị gián đoạn.'
      : 'Câu trả lời đã bị gián đoạn.';

    const retryButton = canShowRetryButton ? (
      <button
        type="button"
        disabled={retryDisabled}
        onClick={() => onRetry?.(message.id)}
        className="inline-flex min-h-[30px] shrink-0 items-center gap-1.5 rounded-lg border border-amber-300/90 bg-white/90 px-2.5 py-1 text-xs font-medium text-amber-900 transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40 disabled:cursor-not-allowed disabled:opacity-55 dark:border-amber-700/70 dark:bg-amber-900/45 dark:text-amber-100 dark:hover:bg-amber-900/65"
      >
        <RefreshCw className="h-3.5 w-3.5 shrink-0" />
        <span>Hỏi lại</span>
      </button>
    ) : null;

    return (
      <div className="group flex items-start gap-3">
        <div
          className={cn(
            'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary transition-transform',
            (isWaiting || isStreaming || isRetryingWaiting) && 'animate-pulse',
          )}
        >
          <Sparkles className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="max-w-[95%] rounded-2xl rounded-tl-sm border border-border bg-surface px-4 py-3 text-sm leading-relaxed text-content-primary shadow-card sm:max-w-[88%]">
            {isWaiting ? (
              <WaitingIndicator />
            ) : message.content ? (
              <div>
                <MarkdownContent content={message.content} />
                {isStreaming && (
                  <span
                    aria-hidden="true"
                    className="ml-1 inline-block h-4 w-1.5 translate-y-0.5 animate-pulse rounded-sm bg-primary align-baseline"
                  />
                )}
              </div>
            ) : null}

            {isRetryingWaiting && (
              <div
                role="status"
                className={cn(
                  'inline-flex items-center gap-2 rounded-lg border border-border bg-background/80 px-2.5 py-1.5 text-xs font-medium text-content-secondary',
                  message.content && 'mt-2.5',
                )}
              >
                <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin text-primary" />
                <span>Đang yêu cầu V-AI trả lời lại...</span>
              </div>
            )}

            {isCancelled && message.content.trim().length > 0 && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background/80 px-2 py-0.5 text-[11px] font-medium text-content-secondary">
                  <Square className="h-2.5 w-2.5 fill-current" />
                  <span>Đã dừng trả lời</span>
                </div>
              </div>
            )}

            {isFailed && (
              <div
                role="status"
                className={cn(
                  'flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-amber-200/90 bg-amber-50/90 px-3 py-2 text-xs text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/35 dark:text-amber-200',
                  message.content && 'mt-2.5',
                )}
              >
                <div className="flex min-w-0 flex-1 items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <div className="min-w-0 whitespace-normal break-words">
                    <p className="font-medium">{warningTitle}</p>
                    {message.isNetworkDisconnected && (
                      <p className="mt-0.5 text-[11px] opacity-85">
                        Trạng thái sẽ tự động đồng bộ khi có mạng trở lại.
                      </p>
                    )}
                  </div>
                </div>
                {retryButton}
              </div>
            )}
          </div>

          {!isWaiting && !isRetryingWaiting && (
            <div className="mt-1 flex items-center gap-2 px-1">
              {timeLabel && <span className="text-[11px] text-content-muted">{timeLabel}</span>}
              {message.content.length > 0 && !isStreaming && (
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  aria-label="Sao chép toàn bộ câu trả lời"
                  className={cn(
                    'inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-content-secondary transition-opacity hover:bg-background hover:text-content-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30',
                    'opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100',
                  )}
                >
                  {copied ? (
                    <>
                      <Check className="h-3 w-3 text-success" />
                      <span>Đã sao chép</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>Sao chép</span>
                    </>
                  )}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  },
);

MessageBubble.displayName = 'MessageBubble';
