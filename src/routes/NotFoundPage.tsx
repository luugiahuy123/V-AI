import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Compass, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export const NotFoundPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-light text-primary">
        <Compass className="h-8 w-8" />
      </div>
      <div className="text-xs font-bold uppercase tracking-widest text-primary">Mã lỗi 404</div>
      <h1 className="mt-1.5 text-2xl font-bold text-content-primary">Không tìm thấy trang</h1>
      <p className="mt-2 max-w-md text-sm text-content-secondary">
        Đường dẫn bạn truy cập không tồn tại hoặc đã được thay đổi trên hệ thống Vinh Gia AI Hub.
      </p>
      <div className="mt-6">
        <Button
          variant="primary"
          onClick={() => navigate('/chat')}
          leftIcon={<MessageSquare className="h-4 w-4" />}
        >
          Về trang chính V-AI
        </Button>
      </div>
    </div>
  );
};
