import React, { useState, useRef, useEffect } from 'react';
import { Check, ChevronDown, X } from 'lucide-react';
import { cn } from '@/utils/cn';
import type { SelectOption } from './Select';

export interface MultiSelectProps {
  label?: string;
  options: SelectOption[];
  value: string[];
  onChange: (nextValues: string[]) => void;
  placeholder?: string;
  error?: string;
  className?: string;
}

export const MultiSelect: React.FC<MultiSelectProps> = ({
  label,
  options,
  value,
  onChange,
  placeholder = 'Chọn một hoặc nhiều mục...',
  error,
  className,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const toggleOption = (optValue: string) => {
    if (value.includes(optValue)) {
      onChange(value.filter((v) => v !== optValue));
    } else {
      onChange([...value, optValue]);
    }
  };

  const selectedLabels = options.filter((o) => value.includes(o.value));

  return (
    <div ref={containerRef} className={cn('relative w-full space-y-1.5', className)}>
      {label && <label className="block text-sm font-medium text-content-primary">{label}</label>}
      <div
        role="button"
        tabIndex={0}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setOpen((prev) => !prev);
          }
        }}
        className={cn(
          'flex min-h-[36px] w-full cursor-pointer flex-wrap items-center justify-between gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm transition-colors focus:border-primary focus:outline-none',
          error && 'border-danger',
        )}
      >
        <div className="flex flex-wrap items-center gap-1">
          {selectedLabels.length === 0 ? (
            <span className="px-0.5 text-content-secondary/80">{placeholder}</span>
          ) : (
            selectedLabels.map((item) => (
              <span
                key={item.value}
                className="inline-flex items-center gap-1 rounded-sm bg-primary-light px-2 py-0.5 text-xs font-medium text-primary"
              >
                {item.label}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleOption(item.value);
                  }}
                  className="hover:opacity-75"
                  aria-label={`Bỏ chọn ${item.label}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))
          )}
        </div>
        <ChevronDown className="h-4 w-4 shrink-0 text-content-secondary" />
      </div>

      {open && (
        <div className="absolute z-40 mt-1 max-h-56 w-full overflow-y-auto rounded-md border border-border bg-surface p-1 shadow-popover">
          {options.length === 0 ? (
            <div className="px-3 py-2 text-xs text-content-secondary">Không có dữ liệu</div>
          ) : (
            options.map((opt) => {
              const checked = value.includes(opt.value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => toggleOption(opt.value)}
                  className={cn(
                    'flex w-full items-center justify-between rounded-sm px-2.5 py-1.5 text-left text-sm transition-colors hover:bg-background',
                    checked && 'bg-primary-light/60 font-medium text-primary',
                  )}
                >
                  <span>{opt.label}</span>
                  {checked && <Check className="h-4 w-4 text-primary" />}
                </button>
              );
            })
          )}
        </div>
      )}

      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
};
