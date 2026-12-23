import React from 'react';
import { cn } from '@/utils/cn';

export type BadgeVariant =
  | 'default'
  | 'primary'
  | 'success'
  | 'warning'
  | 'danger'
  | 'outline';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const badgeStyles: Record<BadgeVariant, string> = {
  default: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  primary: 'bg-primary-light text-primary',
  success: 'bg-emerald-50 text-success dark:bg-emerald-950/60',
  warning: 'bg-amber-50 text-warning dark:bg-amber-950/60',
  danger: 'bg-red-50 text-danger dark:bg-red-950/60',
  outline: 'border border-border bg-transparent text-content-secondary',
};

export const Badge: React.FC<BadgeProps> = ({
  variant = 'default',
  className,
  children,
  ...props
}) => {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-sm px-2 py-0.5 text-xs font-medium',
        badgeStyles[variant],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
};
