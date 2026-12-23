import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Loader2, Search } from 'lucide-react';
import { cn } from '@/utils/cn';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps {
  id?: string;
  label?: string;
  options: SelectOption[];
  placeholder?: string;
  error?: string;
  hint?: string;
  value?: string;
  onChange?: (value: string) => void;
  disabled?: boolean;
  required?: boolean;
  loading?: boolean;
  searchable?: boolean;
  emptyText?: string;
  className?: string;
  'aria-label'?: string;
}

export const Select = React.forwardRef<HTMLButtonElement, SelectProps>(
  (
    {
      className,
      label,
      options,
      placeholder = 'Chọn...',
      error,
      hint,
      id,
      onChange,
      value,
      disabled = false,
      required = false,
      loading = false,
      searchable,
      emptyText = 'Không có dữ liệu phù hợp',
      'aria-label': ariaLabel,
    },
    ref,
  ) => {
    const generatedId = useId();
    const selectId = id || generatedId;
    const listboxId = `${selectId}-listbox`;

    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState('');
    const [highlightedIndex, setHighlightedIndex] = useState(-1);
    const [coords, setCoords] = useState<{
      top: number;
      left: number;
      width: number;
      openUpward: boolean;
    } | null>(null);

    const triggerRef = useRef<HTMLButtonElement | null>(null);
    const popupRef = useRef<HTMLDivElement>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);

    const showSearch = searchable ?? options.length > 8;

    const selectedOption = useMemo(
      () => options.find((opt) => opt.value === value),
      [options, value],
    );

    const filteredOptions = useMemo(() => {
      const q = search.trim().toLowerCase();
      if (!q) return options;
      return options.filter((opt) => opt.label.toLowerCase().includes(q));
    }, [options, search]);

    const setMergedRef = useCallback(
      (node: HTMLButtonElement | null) => {
        triggerRef.current = node;
        if (typeof ref === 'function') {
          ref(node);
        } else if (ref) {
          ref.current = node;
        }
      },
      [ref],
    );

    const updatePosition = useCallback(() => {
      if (!triggerRef.current) return;
      const rect = triggerRef.current.getBoundingClientRect();
      const estimatedHeight = Math.min(280, filteredOptions.length * 36 + (showSearch ? 48 : 12));
      const spaceBelow = window.innerHeight - rect.bottom - 8;
      const openUpward = spaceBelow < estimatedHeight && rect.top > estimatedHeight;
      const width = Math.max(rect.width, 180);
      const maxLeft = Math.max(8, window.innerWidth - width - 8);
      const left = Math.min(Math.max(8, rect.left), maxLeft);
      const top = openUpward ? Math.max(8, rect.top - 6) : Math.min(window.innerHeight - 8, rect.bottom + 6);
      setCoords({ top, left, width, openUpward });
    }, [filteredOptions.length, showSearch]);

    const closeDropdown = useCallback(() => {
      setOpen(false);
      setSearch('');
      setHighlightedIndex(-1);
    }, []);

    useEffect(() => {
      if (!open) return;
      updatePosition();

      if (showSearch) {
        window.setTimeout(() => searchInputRef.current?.focus(), 0);
      }

      const handleOutside = (event: MouseEvent) => {
        const target = event.target as Node;
        if (
          triggerRef.current &&
          !triggerRef.current.contains(target) &&
          popupRef.current &&
          !popupRef.current.contains(target)
        ) {
          closeDropdown();
        }
      };

      const handleScrollOrResize = (event: Event) => {
        if (popupRef.current && event.target instanceof Node && popupRef.current.contains(event.target)) {
          return;
        }
        closeDropdown();
      };

      document.addEventListener('mousedown', handleOutside);
      window.addEventListener('scroll', handleScrollOrResize, true);
      window.addEventListener('resize', handleScrollOrResize);
      return () => {
        document.removeEventListener('mousedown', handleOutside);
        window.removeEventListener('scroll', handleScrollOrResize, true);
        window.removeEventListener('resize', handleScrollOrResize);
      };
    }, [open, showSearch, updatePosition, closeDropdown]);

    const handleSelect = (opt: SelectOption) => {
      if (opt.disabled) return;
      onChange?.(opt.value);
      closeDropdown();
      triggerRef.current?.focus();
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
      if (disabled) return;

      if (e.key === 'Escape') {
        if (open) {
          e.preventDefault();
          closeDropdown();
          triggerRef.current?.focus();
        }
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (!open) {
          setOpen(true);
          setHighlightedIndex(0);
        } else {
          setHighlightedIndex((prev) =>
            filteredOptions.length === 0 ? -1 : (prev + 1) % filteredOptions.length,
          );
        }
        return;
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (!open) {
          setOpen(true);
          setHighlightedIndex(Math.max(0, filteredOptions.length - 1));
        } else {
          setHighlightedIndex((prev) =>
            filteredOptions.length === 0
              ? -1
              : (prev - 1 + filteredOptions.length) % filteredOptions.length,
          );
        }
        return;
      }

      if (e.key === 'Enter') {
        if (open && highlightedIndex >= 0 && filteredOptions[highlightedIndex]) {
          e.preventDefault();
          handleSelect(filteredOptions[highlightedIndex]);
        } else if (!open) {
          e.preventDefault();
          setOpen(true);
        }
      }
    };

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label htmlFor={selectId} className="block text-sm font-medium text-content-primary">
            {label}
            {required && <span className="ml-0.5 text-danger">*</span>}
          </label>
        )}

        <button
          ref={setMergedRef}
          id={selectId}
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-haspopup="listbox"
          aria-label={ariaLabel || label}
          disabled={disabled}
          onClick={() => !disabled && setOpen((prev) => !prev)}
          onKeyDown={handleKeyDown}
          className={cn(
            'flex h-9 w-full items-center justify-between gap-2 rounded-md border border-border bg-surface px-3 text-left text-sm transition-all duration-150 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-60',
            error && 'border-danger focus:border-danger focus:ring-danger/20',
            className,
          )}
        >
          <span
            className={cn(
              'truncate',
              selectedOption ? 'text-content-primary' : 'text-content-muted',
            )}
          >
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          {loading ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-content-secondary" />
          ) : (
            <ChevronDown
              className={cn(
                'h-4 w-4 shrink-0 text-content-secondary transition-transform duration-200',
                open && 'rotate-180',
              )}
            />
          )}
        </button>

        {open &&
          coords &&
          createPortal(
            <div
              ref={popupRef}
              id={listboxId}
              role="listbox"
              onKeyDown={handleKeyDown}
              style={{
                position: 'fixed',
                top: coords.top,
                left: coords.left,
                width: coords.width,
                transform: coords.openUpward ? 'translateY(-100%)' : 'translateY(0)',
              }}
              className="vai-animate-dropdown z-[9999] overflow-hidden rounded-lg border border-border bg-surface shadow-popover"
            >
              {showSearch && (
                <div className="border-b border-border p-1.5">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-content-muted" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setHighlightedIndex(0);
                      }}
                      placeholder="Tìm kiếm..."
                      className="h-8 w-full rounded-md border border-border bg-background pl-8 pr-2.5 text-xs text-content-primary placeholder:text-content-muted focus:border-primary focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div className="max-h-60 overflow-y-auto p-1">
                {loading ? (
                  <div className="flex items-center justify-center gap-2 py-4 text-xs text-content-secondary">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                    <span>Đang tải...</span>
                  </div>
                ) : filteredOptions.length === 0 ? (
                  <div className="py-4 text-center text-xs text-content-secondary">
                    {emptyText}
                  </div>
                ) : (
                  filteredOptions.map((opt, idx) => {
                    const isSelected = opt.value === value;
                    const isHighlighted = idx === highlightedIndex;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        disabled={opt.disabled}
                        onMouseEnter={() => setHighlightedIndex(idx)}
                        onClick={() => handleSelect(opt)}
                        className={cn(
                          'flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50',
                          isSelected
                            ? 'bg-primary-light font-medium text-primary'
                            : isHighlighted
                              ? 'bg-background text-content-primary'
                              : 'text-content-primary hover:bg-background',
                        )}
                      >
                        <span className="whitespace-normal break-words">{opt.label}</span>
                        {isSelected && <Check className="h-4 w-4 shrink-0 text-primary" />}
                      </button>
                    );
                  })
                )}
              </div>
            </div>,
            document.body,
          )}

        {error ? (
          <p className="text-xs text-danger">{error}</p>
        ) : hint ? (
          <p className="text-xs text-content-secondary">{hint}</p>
        ) : null}
      </div>
    );
  },
);

Select.displayName = 'Select';
