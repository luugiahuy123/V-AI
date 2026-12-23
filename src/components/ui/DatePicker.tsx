import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { cn } from '@/utils/cn';

export interface DatePickerProps {
  id?: string;
  label?: string;
  value?: string | null;
  onChange: (value: string | null) => void;
  placeholder?: string;
  error?: string;
  hint?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
}

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

function parseYyyyMmDd(value?: string | null): Date | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const d = new Date(year, month, day);
  if (d.getFullYear() !== year || d.getMonth() !== month || d.getDate() !== day) {
    return null;
  }
  return d;
}

function formatYyyyMmDd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDdMmYyyy(date: Date): string {
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const y = date.getFullYear();
  return `${d}/${m}/${y}`;
}

export const DatePicker: React.FC<DatePickerProps> = ({
  id,
  label,
  value,
  onChange,
  placeholder = 'Chọn ngày (dd/mm/yyyy)',
  error,
  hint,
  disabled = false,
  required = false,
  className,
}) => {
  const generatedId = useId();
  const pickerId = id || generatedId;
  const selectedDate = useMemo(() => parseYyyyMmDd(value), [value]);

  const [open, setOpen] = useState(false);
  const [viewDate, setViewDate] = useState<Date>(() => selectedDate ?? new Date());
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    openUpward: boolean;
  } | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selectedDate) {
      setViewDate(selectedDate);
    }
  }, [selectedDate]);

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const popupWidth = 288;
    const popupHeight = 320;
    const spaceBelow = window.innerHeight - rect.bottom - 8;
    const openUpward = spaceBelow < popupHeight && rect.top > popupHeight;
    const maxLeft = Math.max(8, window.innerWidth - popupWidth - 8);
    const left = Math.min(Math.max(8, rect.left), maxLeft);
    const top = openUpward
      ? Math.max(8, rect.top - 6)
      : Math.min(window.innerHeight - 8, rect.bottom + 6);
    setCoords({ top, left, openUpward });
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePosition();

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        triggerRef.current &&
        !triggerRef.current.contains(target) &&
        popupRef.current &&
        !popupRef.current.contains(target)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, updatePosition]);

  const calendarDays = useMemo(() => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const firstDayOfMonth = new Date(year, month, 1);
    const startOffset = (firstDayOfMonth.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const cells: Array<{ date: Date; inCurrentMonth: boolean }> = [];
    for (let i = startOffset - 1; i >= 0; i -= 1) {
      cells.push({
        date: new Date(year, month - 1, daysInPrevMonth - i),
        inCurrentMonth: false,
      });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push({
        date: new Date(year, month, d),
        inCurrentMonth: true,
      });
    }
    while (cells.length % 7 !== 0) {
      const nextDay = cells.length - (startOffset + daysInMonth) + 1;
      cells.push({
        date: new Date(year, month + 1, nextDay),
        inCurrentMonth: false,
      });
    }
    return cells;
  }, [viewDate]);

  const todayKey = formatYyyyMmDd(new Date());
  const selectedKey = selectedDate ? formatYyyyMmDd(selectedDate) : null;

  return (
    <div className={cn('w-full', className)}>
      {label && (
        <label
          htmlFor={pickerId}
          className="mb-1.5 block text-xs font-medium text-content-primary"
        >
          {label}
          {required && <span className="ml-0.5 text-danger">*</span>}
        </label>
      )}

      <div className="relative flex items-center">
        <button
          ref={triggerRef}
          id={pickerId}
          type="button"
          disabled={disabled}
          onClick={() => !disabled && setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-haspopup="dialog"
          className={cn(
            'flex min-h-[38px] w-full items-center justify-between gap-2 rounded-md border bg-surface px-3 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-60',
            error ? 'border-danger focus-visible:ring-danger/20' : 'border-border hover:border-primary/50',
            selectedDate ? 'text-content-primary' : 'text-content-muted',
          )}
        >
          <span className="flex items-center gap-2 truncate">
            <Calendar className="h-4 w-4 shrink-0 text-content-secondary" />
            <span>{selectedDate ? formatDdMmYyyy(selectedDate) : placeholder}</span>
          </span>
          {selectedDate && !disabled && (
            <span
              role="button"
              tabIndex={-1}
              aria-label="Xóa ngày đã chọn"
              onClick={(e) => {
                e.stopPropagation();
                onChange(null);
              }}
              className="rounded p-0.5 text-content-secondary hover:bg-background hover:text-content-primary"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          )}
        </button>
      </div>

      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
      {!error && hint && <p className="mt-1 text-xs text-content-secondary">{hint}</p>}

      {open &&
        coords &&
        createPortal(
          <div
            ref={popupRef}
            role="dialog"
            aria-label="Chọn ngày"
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              width: 288,
              zIndex: 9999,
              transform: coords.openUpward ? 'translateY(-100%)' : undefined,
            }}
            className="vai-animate-dropdown rounded-lg border border-border bg-surface p-3 shadow-popover"
          >
            <div className="mb-2.5 flex items-center justify-between">
              <button
                type="button"
                onClick={() =>
                  setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1))
                }
                aria-label="Tháng trước"
                className="flex h-7 w-7 items-center justify-center rounded-md text-content-secondary hover:bg-background hover:text-content-primary"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="text-xs font-semibold text-content-primary">
                Tháng {viewDate.getMonth() + 1} / {viewDate.getFullYear()}
              </div>
              <button
                type="button"
                onClick={() =>
                  setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1))
                }
                aria-label="Tháng sau"
                className="flex h-7 w-7 items-center justify-center rounded-md text-content-secondary hover:bg-background hover:text-content-primary"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-1 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-content-secondary">
              {WEEKDAYS.map((wd) => (
                <div key={wd} className="py-1">
                  {wd}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {calendarDays.map(({ date, inCurrentMonth }) => {
                const key = formatYyyyMmDd(date);
                const isSelected = selectedKey === key;
                const isToday = todayKey === key;

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      onChange(key);
                      setOpen(false);
                    }}
                    className={cn(
                      'flex h-8 w-full items-center justify-center rounded-md text-xs transition-colors',
                      isSelected
                        ? 'bg-primary font-semibold text-white'
                        : isToday
                          ? 'border border-primary/50 font-semibold text-primary hover:bg-primary-light'
                          : inCurrentMonth
                            ? 'text-content-primary hover:bg-background'
                            : 'text-content-muted hover:bg-background',
                    )}
                  >
                    {date.getDate()}
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5 flex items-center justify-between border-t border-border pt-2">
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setViewDate(now);
                  onChange(formatYyyyMmDd(now));
                  setOpen(false);
                }}
                className="text-xs font-medium text-primary hover:underline"
              >
                Hôm nay
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange(null);
                  setOpen(false);
                }}
                className="text-xs font-medium text-content-secondary hover:text-content-primary"
              >
                Xóa chọn
              </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};
