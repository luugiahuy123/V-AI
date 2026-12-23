import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldAlert, ArrowLeft, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export const ForbiddenPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-red-50 text-danger dark:bg-red-950/50">
        <ShieldAlert className="h-8 w-8" />
      </div>
      <div className="text-xs font-bold uppercase tracking-widest text-danger">Mã lỗi 403</div>
      <h1 className="mt-1.5 text-2xl font-bold text-content-primary">
        Bạn không có quyền truy cập khu vực này
      </h1>
      <p className="mt-2 max-w-md text-sm text-content-secondary">
        Tài khoản hiện tại không có quyền truy cập trang quản trị hoặc chức năng được yêu cầu. Vui
        lòng liên hệ Quản trị viên V-AI nếu cần cấp quyền bổ sung.
      </p>
      <div className="mt-6 flex items-center gap-3">
        <Button
          variant="outline"
          onClick={() => navigate(-1)}
          leftIcon={<ArrowLeft className="h-4 w-4" />}
        >
          Quay lại
        </Button>
        <Link to="/chat">
          <Button variant="primary" leftIcon={<MessageSquare className="h-4 w-4" />}>
            Về AI Workspace
          </Button>
        </Link>
      </div>
    </div>
  );
};
