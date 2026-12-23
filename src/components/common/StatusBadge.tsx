import React from 'react';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';

interface StatusConfig {
  label: string;
  variant: BadgeVariant;
}

const STATUS_MAP: Record<string, StatusConfig> = {
  active: { label: 'Hoạt động', variant: 'success' },
  enabled: { label: 'Đã bật', variant: 'success' },
  connected: { label: 'Đã kết nối', variant: 'success' },
  configured: { label: 'Đã cấu hình', variant: 'success' },
  healthy: { label: 'Bình thường', variant: 'success' },
  success: { label: 'Thành công', variant: 'success' },
  Indexed: { label: 'Đã lập chỉ mục', variant: 'success' },

  inactive: { label: 'Tạm ngưng', variant: 'default' },
  disabled: { label: 'Đã tắt', variant: 'default' },
  draft: { label: 'Bản nháp', variant: 'outline' },
  archived: { label: 'Lưu trữ', variant: 'default' },
  Archived: { label: 'Lưu trữ', variant: 'default' },
  paused: { label: 'Tạm dừng', variant: 'default' },

  indexing: { label: 'Đang lập chỉ mục', variant: 'primary' },
  syncing: { label: 'Đang đồng bộ', variant: 'primary' },
  Processing: { label: 'Đang xử lý', variant: 'primary' },
  Pending: { label: 'Chờ xử lý', variant: 'warning' },

  degraded: { label: 'Chập chờn', variant: 'warning' },
  warning: { label: 'Cảnh báo', variant: 'warning' },
  expiring_soon: { label: 'Sắp hết hạn', variant: 'warning' },

  disconnected: { label: 'Mất kết nối', variant: 'danger' },
  missing: { label: 'Chưa cấu hình', variant: 'warning' },
  expired: { label: 'Hết hạn', variant: 'danger' },
  locked: { label: 'Đã khóa', variant: 'danger' },
  error: { label: 'Lỗi', variant: 'danger' },
  Failed: { label: 'Lỗi chỉ mục', variant: 'danger' },
  exceeded: { label: 'Vượt ngân sách', variant: 'danger' },
  blocked: { label: 'Bị chặn', variant: 'danger' },
  denied: { label: 'Từ chối', variant: 'danger' },
  critical: { label: 'Nghiêm trọng', variant: 'danger' },
  info: { label: 'Thông tin', variant: 'primary' },
};

export interface StatusBadgeProps {
  status: string;
  customLabel?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, customLabel }) => {
  const mapped = STATUS_MAP[status] || { label: status, variant: 'default' as BadgeVariant };
  return (
    <Badge variant={mapped.variant}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {customLabel || mapped.label}
    </Badge>
  );
};
