import React from 'react';
import { cn } from '@/utils/cn';

export interface RadioOption {
  value: string;
  label: string;
  description?: string;
}

export interface RadioGroupProps {
  name: string;
  label?: string;
  options: RadioOption[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

export const RadioGroup: React.FC<RadioGroupProps> = ({
  name,
  label,
  options,
  value,
  onChange,
  className,
}) => {
  return (
    <div className={cn('space-y-2', className)} role="radiogroup" aria-label={label}>
      {label && <div className="text-sm font-medium text-content-primary">{label}</div>}
      <div className="space-y-2">
        {options.map((opt) => {
          const isChecked = value === opt.value;
          return (
            <label
              key={opt.value}
              className={cn(
                'flex cursor-pointer items-start gap-2.5 rounded-md border p-2.5 transition-all duration-150',
                isChecked
                  ? 'border-primary/40 bg-primary-light/50'
                  : 'border-border bg-surface hover:bg-background',
              )}
            >
              <input
                type="radio"
                name={name}
                value={opt.value}
                checked={isChecked}
                onChange={() => onChange(opt.value)}
                className="peer sr-only"
              />
              <span
                aria-hidden="true"
                className={cn(
                  'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-all duration-150 peer-focus-visible:ring-2 peer-focus-visible:ring-primary/30',
                  isChecked ? 'border-primary bg-surface' : 'border-border bg-surface',
                )}
              >
                <span
                  className={cn(
                    'h-2 w-2 rounded-full bg-primary transition-transform duration-150',
                    isChecked ? 'scale-100' : 'scale-0',
                  )}
                />
              </span>
              <div className="space-y-0.5">
                <div className="text-sm font-medium text-content-primary">{opt.label}</div>
                {opt.description && (
                  <div className="text-xs text-content-secondary">{opt.description}</div>
                )}
              </div>
            </label>
          );
        })}
      </div>
    </div>
  );
};
