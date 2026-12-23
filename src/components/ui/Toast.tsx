import React from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import { useToastStore, type ToastVariant } from '@/stores/toastStore';
import { cn } from '@/utils/cn';

const variantIcons: Record<ToastVariant, React.ReactNode> = {
  success: <CheckCircle2 className="h-4 w-4 text-success shrink-0" />,
  error: <AlertCircle className="h-4 w-4 text-danger shrink-0" />,
  warning: <AlertTriangle className="h-4 w-4 text-warning shrink-0" />,
  info: <Info className="h-4 w-4 text-primary shrink-0" />,
};

export const ToastContainer: React.FC = () => {
  const { toasts, removeToast } = useToastStore();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[70] flex max-w-sm flex-col gap-2.5">
      {toasts.map((item) => (
        <div
          key={item.id}
          className={cn(
            'vai-animate-dropdown flex items-start gap-3 rounded-lg border border-border bg-surface p-3.5 shadow-popover transition-all',
          )}
        >
          <div className="mt-0.5">{variantIcons[item.variant]}</div>
          <div className="flex-1 space-y-0.5">
            <div className="text-sm font-semibold text-content-primary">{item.title}</div>
            {item.description && (
              <div className="text-xs text-content-secondary">{item.description}</div>
            )}
          </div>
          <button
            type="button"
            onClick={() => removeToast(item.id)}
            className="rounded p-0.5 text-content-secondary hover:bg-background hover:text-content-primary"
            aria-label="Đóng thông báo"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};
