import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Loader2, Search } from 'lucide-react';
import { Badge } from '@/components/ui';
import { cn } from '@/utils/cn';

export interface ModelPickerOption {
  externalModelId: string;
  displayName: string;
  isImported: boolean;
  importedModelPublicId?: string | null;
  isVerified: boolean;
}

export interface ModelPickerSelectProps {
  id?: string;
  label?: string;
  options: ModelPickerOption[];
  value: string;
  onChange: (externalModelId: string) => void;
  placeholder?: string;
  emptyText?: string;
  hint?: string;
  error?: string;
  disabled?: boolean;
  loading?: boolean;
  required?: boolean;
  className?: string;
}

export const ModelPickerSelect: React.FC<ModelPickerSelectProps> = ({
  id,
  label,
  options,
  value,
  onChange,
  placeholder = 'Chọn mô hình AI...',
  emptyText = 'Chưa có mô hình phù hợp',
  hint,
  error,
  disabled = false,
  loading = false,
  required = false,
  className,
}) => {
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

  const selectedOption = useMemo(
    () => options.find((opt) => opt.externalModelId === value),
    [options, value],
  );

  const filteredOptions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.displayName.toLowerCase().includes(q) ||
        opt.externalModelId.toLowerCase().includes(q),
    );
  }, [options, search]);

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const estimatedHeight = Math.min(320, filteredOptions.length * 56 + 56);
    const spaceBelow = window.innerHeight - rect.bottom - 8;
    const openUpward = spaceBelow < estimatedHeight && rect.top > estimatedHeight;
    const width = Math.max(rect.width, 260);
    const maxLeft = Math.max(8, window.innerWidth - width - 8);
    const left = Math.min(Math.max(8, rect.left), maxLeft);
    const top = openUpward
      ? Math.max(8, rect.top - 6)
      : Math.min(window.innerHeight - 8, rect.bottom + 6);
    setCoords({ top, left, width, openUpward });
  }, [filteredOptions.length]);

  const closeDropdown = useCallback(() => {
    setOpen(false);
    setSearch('');
    setHighlightedIndex(-1);
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const timer = window.setTimeout(() => searchInputRef.current?.focus(), 0);
    const handleReposition = () => updatePosition();
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || popupRef.current?.contains(target)) {
        return;
      }
      closeDropdown();
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeDropdown();
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open, closeDropdown]);

  useEffect(() => {
    if (!open) return;
    if (filteredOptions.length === 0) {
      setHighlightedIndex(-1);
      return;
    }
    const idx = filteredOptions.findIndex((o) => o.externalModelId === value);
    setHighlightedIndex(idx >= 0 ? idx : 0);
  }, [open, filteredOptions, value]);

  const handleSelectOption = (opt: ModelPickerOption) => {
    onChange(opt.externalModelId);
    closeDropdown();
    triggerRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled || loading) return;
    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filteredOptions.length === 0) return;
      setHighlightedIndex((prev) => (prev + 1) % filteredOptions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filteredOptions.length === 0) return;
      setHighlightedIndex((prev) => (prev <= 0 ? filteredOptions.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && highlightedIndex >= 0) {
      e.preventDefault();
      const target = filteredOptions[highlightedIndex];
      if (target) handleSelectOption(target);
    }
  };

  return (
    <div className={cn('w-full', className)}>
      {label && (
        <label
          htmlFor={selectId}
          className="mb-1.5 block text-xs font-medium text-content-primary"
        >
          {label}
          {required && <span className="ml-0.5 text-danger">*</span>}
        </label>
      )}

      <button
        ref={triggerRef}
        id={selectId}
        type="button"
        disabled={disabled || loading}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        onClick={() => !disabled && !loading && setOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        className={cn(
          'flex min-h-[42px] w-full items-center justify-between gap-2 rounded-lg border bg-surface px-3 py-2 text-left text-sm transition-all duration-150',
          'focus:outline-none focus:ring-2 focus:ring-primary/25',
          error
            ? 'border-danger focus:border-danger focus:ring-danger/20'
            : 'border-border focus:border-primary',
          disabled || loading
            ? 'cursor-not-allowed bg-background text-content-muted'
            : 'cursor-pointer hover:border-primary/60',
        )}
      >
        <div className="min-w-0 flex-1">
          {selectedOption ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-content-primary whitespace-normal break-words">
                {selectedOption.displayName || selectedOption.externalModelId}
              </span>
              <span className="font-mono text-[11px] text-content-secondary">
                {selectedOption.externalModelId}
              </span>
            </div>
          ) : value ? (
            <span className="font-mono text-xs text-content-primary">{value}</span>
          ) : (
            <span className="text-content-muted">{placeholder}</span>
          )}
        </div>

        <span className="shrink-0 text-content-secondary">
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ChevronDown
              className={cn('h-4 w-4 transition-transform duration-150', open && 'rotate-180')}
            />
          )}
        </span>
      </button>

      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
      {!error && hint && <p className="mt-1 text-xs text-content-secondary">{hint}</p>}

      {open &&
        coords &&
        createPortal(
          <div
            ref={popupRef}
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              width: coords.width,
              transform: coords.openUpward ? 'translateY(-100%)' : undefined,
            }}
            className="vai-animate-dropdown z-[70] overflow-hidden rounded-xl border border-border bg-surface shadow-popover"
            onKeyDown={handleKeyDown}
          >
            <div className="border-b border-border p-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-content-muted" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm theo tên hoặc mã mô hình..."
                  className="h-8 w-full rounded-md border border-border bg-background pl-8 pr-2.5 text-xs text-content-primary placeholder:text-content-muted focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            <div id={listboxId} role="listbox" className="max-h-64 overflow-y-auto p-1.5">
              {filteredOptions.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-content-secondary">
                  {emptyText}
                </div>
              ) : (
                filteredOptions.map((opt, idx) => {
                  const isSelected = opt.externalModelId === value;
                  const isHighlighted = idx === highlightedIndex;

                  return (
                    <button
                      key={opt.externalModelId}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      onClick={() => handleSelectOption(opt)}
                      className={cn(
                        'flex w-full items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors',
                        isSelected
                          ? 'bg-primary-light/80 text-primary'
                          : isHighlighted
                            ? 'bg-background text-content-primary'
                            : 'text-content-primary hover:bg-background',
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-semibold whitespace-normal break-words">
                            {opt.displayName || opt.externalModelId}
                          </span>
                          {opt.isImported && (
                            <Badge variant="primary" className="text-[10px]">
                              Đã lưu vào V-AI
                            </Badge>
                          )}
                          {opt.isVerified && (
                            <Badge variant="success" className="text-[10px]">
                              Đã kiểm tra
                            </Badge>
                          )}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-content-secondary whitespace-normal break-all">
                          {opt.externalModelId}
                        </div>
                      </div>
                      {isSelected && <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />}
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};
