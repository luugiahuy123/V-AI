import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/utils/cn';

export interface DropdownMenuItem {
  key: string;
  label: string;
  icon?: React.ReactNode;
  danger?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

export interface DropdownMenuProps {
  trigger: React.ReactNode;
  header?: React.ReactNode;
  items: DropdownMenuItem[];
  align?: 'left' | 'right';
  className?: string;
  menuClassName?: string;
}

export const DropdownMenu: React.FC<DropdownMenuProps> = ({
  trigger,
  header,
  items,
  align = 'right',
  className,
  menuClassName,
}) => {
  const [open, setOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const [coords, setCoords] = useState<{
    top?: number;
    bottom?: number;
    left?: number;
    right?: number;
  } | null>(null);
  const triggerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const estimatedMenuHeight = Math.min(360, items.length * 40 + (header ? 96 : 16));
    const estimatedWidth = 264;
    const spaceBelow = window.innerHeight - rect.bottom - 8;
    const openUpward = spaceBelow < estimatedMenuHeight && rect.top > estimatedMenuHeight;

    const verticalPos = openUpward
      ? { bottom: Math.max(8, window.innerHeight - rect.top + 6) }
      : { top: Math.min(window.innerHeight - 8, rect.bottom + 6) };

    const horizontalPos =
      align === 'right'
        ? {
            right: Math.min(
              Math.max(8, window.innerWidth - rect.right),
              Math.max(8, window.innerWidth - estimatedWidth - 8),
            ),
          }
        : {
            left: Math.min(
              Math.max(8, rect.left),
              Math.max(8, window.innerWidth - estimatedWidth - 8),
            ),
          };

    setCoords({ ...verticalPos, ...horizontalPos });
  }, [align, header, items.length]);

  useEffect(() => {
    if (!open) return;
    updatePosition();

    const handleOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        triggerRef.current &&
        !triggerRef.current.contains(target) &&
        menuRef.current &&
        !menuRef.current.contains(target)
      ) {
        setOpen(false);
        setFocusedIndex(-1);
      }
    };
    const handleScrollOrResize = () => {
      setOpen(false);
      setFocusedIndex(-1);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        setFocusedIndex(-1);
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        setFocusedIndex((prev) => {
          const next = (prev + 1) % items.length;
          itemRefs.current[next]?.focus();
          return next;
        });
      } else if (event.key === 'ArrowUp') {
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
  }, [open, items.length, updatePosition]);

  return (
    <div ref={triggerRef} className={cn('relative inline-block text-left', className)}>
      <div
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
          setFocusedIndex(-1);
        }}
      >
        {trigger}
      </div>

      {open &&
        coords &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            style={{
              position: 'fixed',
              top: coords.top,
              bottom: coords.bottom,
              left: coords.left,
              right: coords.right,
            }}
            className={cn(
              'vai-animate-dropdown z-[9999] min-w-[250px] max-w-[calc(100vw-16px)] rounded-xl border border-border bg-surface p-1.5 shadow-popover',
              menuClassName,
            )}
          >
            {header && <div className="mb-1.5 border-b border-border px-2.5 py-2">{header}</div>}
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
                    setOpen(false);
                    setFocusedIndex(-1);
                    item.onClick();
                  }}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-50',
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
        )}
    </div>
  );
};
