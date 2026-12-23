import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/utils/cn';
import type { DropdownMenuItem } from './DropdownMenu';

export interface RowContextMenuProps {
  open: boolean;
  x: number;
  y: number;
  title?: string;
  items: DropdownMenuItem[];
  onClose: () => void;
  className?: string;
}

export const RowContextMenu: React.FC<RowContextMenuProps> = ({
  open,
  x,
  y,
  title,
  items,
  onClose,
  className,
}) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: x, top: y });

  useLayoutEffect(() => {
    if (!open) return;
    setFocusedIndex(-1);
    const menuEl = menuRef.current;
    const width = menuEl?.offsetWidth || 240;
    const height = menuEl?.offsetHeight || Math.min(360, items.length * 38 + (title ? 40 : 12));
    const clampedLeft = Math.max(8, Math.min(x, window.innerWidth - width - 8));
    const clampedTop = Math.max(8, Math.min(y, window.innerHeight - height - 8));
    setPos({ left: clampedLeft, top: clampedTop });
  }, [open, x, y, items.length, title]);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onClose();
      }
    };
    const handleScrollOrResize = () => onClose();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      } else if (event.key === 'ArrowDown' && items.length > 0) {
        event.preventDefault();
        setFocusedIndex((prev) => {
          const next = (prev + 1) % items.length;
          itemRefs.current[next]?.focus();
          return next;
        });
      } else if (event.key === 'ArrowUp' && items.length > 0) {
        event.preventDefault();
        setFocusedIndex((prev) => {
          const next = (prev - 1 + items.length) % items.length;
          itemRefs.current[next]?.focus();
          return next;
        });
      }
    };

    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, items.length, onClose]);

  if (!open || items.length === 0) return null;

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      style={{
        position: 'fixed',
        top: pos.top,
        left: pos.left,
      }}
      className={cn(
        'vai-animate-dropdown z-[9999] min-w-[224px] max-w-[calc(100vw-16px)] rounded-xl border border-border bg-surface p-1.5 shadow-popover',
        className,
      )}
    >
      {title && (
        <div className="mb-1 border-b border-border px-2.5 py-1.5 text-[11px] font-semibold text-content-secondary whitespace-normal break-words">
          {title}
        </div>
      )}
      <div className="space-y-0.5">
        {items.map((item, idx) => (
          <button
            key={item.key}
            ref={(el) => {
              itemRefs.current[idx] = el;
            }}
            type="button"
            role="menuitem"
            disabled={item.disabled}
            onClick={(e) => {
              e.stopPropagation();
              onClose();
              item.onClick();
            }}
            className={cn(
              'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-45',
              focusedIndex === idx && 'bg-background',
              item.danger
                ? 'text-danger hover:bg-red-50 dark:hover:bg-red-950/50'
                : 'text-content-primary hover:bg-background',
            )}
          >
            {item.icon && <span className="shrink-0">{item.icon}</span>}
            <span className="whitespace-nowrap">{item.label}</span>
          </button>
        ))}
      </div>
    </div>,
    document.body,
  );
};
