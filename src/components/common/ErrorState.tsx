import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Không thể tải dữ liệu',
  message = 'Đã xảy ra lỗi trong quá trình truy xuất dữ liệu mô phỏng. Vui lòng thử lại.',
  onRetry,
}) => {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-red-200 bg-red-50/40 p-8 text-center dark:border-red-900/60 dark:bg-red-950/20">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-red-100 text-danger dark:bg-red-950">
        <AlertCircle className="h-5 w-5" />
      </div>
      <h4 className="text-sm font-semibold text-content-primary">{title}</h4>
      <p className="mt-1 max-w-md text-xs text-content-secondary">{message}</p>
      {onRetry && (
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="mt-4"
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
        >
          Thử lại
        </Button>
      )}
    </div>
  );
};
