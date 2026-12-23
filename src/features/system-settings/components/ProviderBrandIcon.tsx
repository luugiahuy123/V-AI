import React from 'react';
import { Bot, Cpu, Sparkles, Terminal } from 'lucide-react';
import { cn } from '@/utils/cn';

export interface ProviderBrandIconProps {
  code?: string | null;
  name?: string | null;
  adapterType?: string | null;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'h-8 w-8 text-xs rounded-lg',
  md: 'h-10 w-10 text-sm rounded-xl',
  lg: 'h-12 w-12 text-base rounded-xl',
};

export const ProviderBrandIcon: React.FC<ProviderBrandIconProps> = ({
  code,
  name,
  adapterType,
  size = 'md',
  className,
}) => {
  const key = `${code ?? ''} ${name ?? ''} ${adapterType ?? ''}`.toLowerCase();

  let bgClass = 'bg-primary-light text-primary border-primary/20';
  let content: React.ReactNode = <Cpu className="h-4 w-4" />;

  if (key.includes('openai')) {
    bgClass =
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60';
    content = <Sparkles className="h-4 w-4" />;
  } else if (key.includes('gemini') || key.includes('google')) {
    bgClass =
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/60';
    content = <span className="font-bold tracking-tight">G</span>;
  } else if (key.includes('anthropic') || key.includes('claude')) {
    bgClass =
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60';
    content = <span className="font-bold tracking-tight">A</span>;
  } else if (key.includes('deepseek')) {
    bgClass =
      'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/60';
    content = <Bot className="h-4 w-4" />;
  } else if (key.includes('ollama')) {
    bgClass =
      'bg-slate-100 text-slate-800 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700';
    content = <Terminal className="h-4 w-4" />;
  }

  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center border font-semibold',
        SIZE_CLASSES[size],
        bgClass,
        className,
      )}
      aria-hidden="true"
    >
      {content}
    </div>
  );
};
