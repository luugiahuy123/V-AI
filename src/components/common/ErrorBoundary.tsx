import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Đã xảy ra lỗi hiển thị không mong muốn.',
    };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-background p-6 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-danger dark:bg-red-950/60">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <h1 className="text-lg font-bold text-content-primary">
            Giao diện gặp sự cố gián đoạn tạm thời
          </h1>
          <p className="mt-1.5 max-w-md text-xs text-content-secondary">
            {this.state.errorMessage}
          </p>
          <Button
            className="mt-5"
            leftIcon={<RefreshCw className="h-4 w-4" />}
            onClick={() => {
              this.setState({ hasError: false, errorMessage: '' });
              window.location.assign('/chat');
            }}
          >
            Tải lại ứng dụng
          </Button>
        </div>
      );
    }

    return this.props.children;
  }
}
