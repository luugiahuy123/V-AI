import React from 'react';
import { Clock, Database, ExternalLink, Pencil, RotateCcw, User } from 'lucide-react';
import { Badge, Button, Drawer } from '@/components/ui';
import { useUpdatedByDisplay } from '@/features/system-settings/hooks/useUpdatedByDisplay';
import type { BusinessSystemDto } from '@/services/aiSystemsDataSourcesService';
import { formatDateTime } from '@/utils/format';
import { AgentIcon } from './AgentIconPicker';

export interface BusinessSystemDetailDrawerProps {
  open: boolean;
  system: BusinessSystemDto | null;
  onClose: () => void;
  onEdit: (system: BusinessSystemDto) => void;
  onRestore: (system: BusinessSystemDto) => void;
  onViewDataSources: (system: BusinessSystemDto) => void;
}

export const BusinessSystemDetailDrawer: React.FC<BusinessSystemDetailDrawerProps> = ({
  open,
  system,
  onClose,
  onEdit,
  onRestore,
  onViewDataSources,
}) => {
  const updatedBy = useUpdatedByDisplay({
    employeeCode: system?.updatedByEmployeeCode,
    employeeName: system?.updatedByEmployeeName,
  });

  if (!system) return null;

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={system.name}
      description={`Mã hệ thống: ${system.code}`}
      widthClassName="max-w-xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Đóng
          </Button>
          {system.isDeleted ? (
            <Button
              variant="primary"
              leftIcon={<RotateCcw className="h-4 w-4" />}
              onClick={() => onRestore(system)}
            >
              Khôi phục hệ thống
            </Button>
          ) : (
            <Button
              variant="primary"
              leftIcon={<Pencil className="h-4 w-4" />}
              onClick={() => onEdit(system)}
            >
              Chỉnh sửa
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3.5 rounded-xl border border-border bg-background/60 p-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary-light text-primary">
            <AgentIcon name={system.icon} className="h-6 w-6" />
          </div>
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="default" className="font-mono text-xs">
                {system.code}
              </Badge>
              {system.isDeleted ? (
                <Badge variant="danger">Đã xóa</Badge>
              ) : system.isEnabled ? (
                <Badge variant="success">Đang bật</Badge>
              ) : (
                <Badge variant="warning">Đang tắt</Badge>
              )}
              <Badge variant="outline" className="tabular-nums">
                Thứ tự: {system.displayOrder}
              </Badge>
            </div>
            <p className="text-sm text-content-secondary whitespace-normal break-words">
              {system.description || 'Chưa có mô tả cho hệ thống này.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-border p-3.5">
            <div className="text-xs font-medium text-content-secondary">Số nguồn dữ liệu</div>
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <span className="text-lg font-bold text-content-primary tabular-nums">
                {system.dataSourceCount}
              </span>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Database className="h-3.5 w-3.5" />}
                onClick={() => onViewDataSources(system)}
              >
                Xem nguồn
              </Button>
            </div>
          </div>

          <div className="rounded-lg border border-border p-3.5">
            <div className="text-xs font-medium text-content-secondary">Website ứng dụng</div>
            {system.websiteUrl ? (
              <a
                href={system.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline break-all"
              >
                <span>{system.websiteUrl}</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              </a>
            ) : (
              <div className="mt-1.5 text-sm text-content-secondary">Chưa thiết lập</div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-background/40 p-3.5 sm:grid-cols-2">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs text-content-secondary">
              <Clock className="h-3.5 w-3.5" />
              <span>Cập nhật gần nhất</span>
            </div>
            <div className="text-sm font-medium text-content-primary tabular-nums">
              {system.updatedAt ? formatDateTime(system.updatedAt) : '—'}
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs text-content-secondary">
              <User className="h-3.5 w-3.5" />
              <span>Người cập nhật</span>
            </div>
            <div className="text-sm font-medium text-content-primary whitespace-normal break-words">
              {updatedBy.displayText || system.updatedByEmployeeCode || '—'}
            </div>
          </div>
        </div>

        {system.isDeleted && (
          <div className="rounded-lg border border-danger/30 bg-danger/10 p-3.5 text-xs text-danger">
            Hệ thống này đã được xóa mềm
            {system.deletedAt ? ` lúc ${formatDateTime(system.deletedAt)}` : ''}
            {system.deletedByEmployeeCode ? ` bởi ${system.deletedByEmployeeCode}` : ''}. Khi khôi
            phục, hệ thống vẫn ở trạng thái tắt.
          </div>
        )}
      </div>
    </Drawer>
  );
};
