import React from 'react';
import { Calendar } from 'lucide-react';
import { cn } from '@/utils/cn';

export type DateRangePreset = '7d' | '30d' | '90d' | 'this_month';

export interface DateRangePickerProps {
  value: DateRangePreset;
  onChange: (value: DateRangePreset) => void;
  className?: string;
}

const PRESETS: { value: DateRangePreset; label: string }[] = [
  { value: '7d', label: '7 ngày qua' },
  { value: '30d', label: '30 ngày qua' },
  { value: 'this_month', label: 'Tháng này' },
  { value: '90d', label: '90 ngày qua' },
];

export const DateRangePicker: React.FC<DateRangePickerProps> = ({
  value,
  onChange,
  className,
}) => {
  return (
    <div
      className={cn(
        'inline-flex items-center gap-1 rounded-md border border-border bg-surface p-1',
        className,
      )}
    >
      <Calendar className="ml-2 mr-1 h-3.5 w-3.5 text-content-secondary" />
      {PRESETS.map((preset) => {
        const active = value === preset.value;
        return (
          <button
            key={preset.value}
            type="button"
            onClick={() => onChange(preset.value)}
            className={cn(
              'rounded-sm px-2.5 py-1 text-xs font-medium transition-colors',
              active
                ? 'bg-primary text-white'
                : 'text-content-secondary hover:bg-background hover:text-content-primary',
            )}
          >
            {preset.label}
          </button>
        );
      })}
    </div>
  );
};
