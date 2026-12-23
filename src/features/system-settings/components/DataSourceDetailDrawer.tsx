import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  Bot,
  Clock,
  Info,
  KeyRound,
  Pencil,
  RotateCcw,
  ShieldCheck,
  User,
} from 'lucide-react';
import { Badge, Button, Drawer, Skeleton } from '@/components/ui';
import { ErrorState } from '@/components/common';
import { useUpdatedByDisplay } from '@/features/system-settings/hooks/useUpdatedByDisplay';
import {
  aiSystemsDataSourcesService,
  getSystemsDataSourcesErrorMessage,
  REST_AUTH_TYPE_LABELS,
  SECRET_STORAGE_TYPE_LABELS,
  SQL_AUTH_TYPE_LABELS,
  type DataSourceDto,
} from '@/services/aiSystemsDataSourcesService';
import { formatDateTime } from '@/utils/format';
import { ConnectionTestStatusBadge, DataSourceTypeBadge } from './DataSourceBadges';

export interface DataSourceDetailDrawerProps {
  open: boolean;
  dataSource: DataSourceDto | null;
  isTesting: boolean;
  onClose: () => void;
  onEdit: (ds: DataSourceDto) => void;
  onManageSecret: (ds: DataSourceDto) => void;
  onTestConnection: (ds: DataSourceDto) => void;
  onViewAgents: (ds: DataSourceDto) => void;
  onRestore: (ds: DataSourceDto) => void;
}

export const DataSourceDetailDrawer: React.FC<DataSourceDetailDrawerProps> = ({
  open,
  dataSource,
  isTesting,
  onClose,
  onEdit,
  onManageSecret,
  onTestConnection,
  onViewAgents,
  onRestore,
}) => {
  const detailQuery = useQuery({
    queryKey: ['ai-data-source-detail', dataSource?.publicId ?? ''],
    queryFn: ({ signal }) =>
      aiSystemsDataSourcesService.getDataSourceDetail(dataSource!.publicId, signal),
    enabled: open && Boolean(dataSource?.publicId),
    staleTime: 0,
  });

  const detail = detailQuery.data ?? dataSource;

  const updatedBy = useUpdatedByDisplay({
    employeeCode: detail?.updatedByEmployeeCode,
    employeeName: detail?.updatedByEmployeeName,
  });

  if (!dataSource || !detail) return null;

  const isDocStore = detail.sourceType === 'DocumentStore';
  const showReadOnlyBadge =
    detail.sourceType === 'SqlServerReadOnly' &&
    detail.lastReadOnlyPermissionVerified !== null;

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={dataSource.name}
      description={`${dataSource.code} • Hệ thống: ${dataSource.systemName} (${dataSource.systemCode})`}
      widthClassName="max-w-2xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Đóng
          </Button>
          {dataSource.isDeleted ? (
            <Button
              variant="primary"
              leftIcon={<RotateCcw className="h-4 w-4" />}
              onClick={() => onRestore(dataSource)}
            >
              Khôi phục
            </Button>
          ) : (
            <>
              <Button
                variant="outline"
                leftIcon={<Activity className="h-4 w-4" />}
                isLoading={isTesting}
                onClick={() => onTestConnection(dataSource)}
              >
                Kiểm tra kết nối
              </Button>
              <Button
                variant="primary"
                leftIcon={<Pencil className="h-4 w-4" />}
                onClick={() => onEdit(dataSource)}
              >
                Chỉnh sửa
              </Button>
            </>
          )}
        </>
      }
    >
      <div className="space-y-5">
        {detailQuery.isLoading && !detailQuery.data ? (
          <div className="space-y-3">
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-36 w-full rounded-xl" />
          </div>
        ) : detailQuery.isError ? (
          <ErrorState
            title="Không thể tải chi tiết nguồn dữ liệu"
            message={getSystemsDataSourcesErrorMessage(detailQuery.error)}
            onRetry={() => void detailQuery.refetch()}
          />
        ) : (
        <>
        <div className="flex flex-wrap items-center gap-2">
          <DataSourceTypeBadge type={detail.sourceType} />
          <Badge variant="default" className="font-mono text-xs">
            {detail.code}
          </Badge>
          {detail.isDeleted ? (
            <Badge variant="danger">Đã xóa</Badge>
          ) : detail.isEnabled ? (
            <Badge variant="success">Đang bật</Badge>
          ) : (
            <Badge variant="warning">Đang tắt</Badge>
          )}
          {!detail.systemIsEnabled && !detail.isDeleted && (
            <Badge variant="warning">Hệ thống sở hữu đang tắt</Badge>
          )}
          <Badge variant="outline" className="tabular-nums">
            Timeout: {detail.timeoutSeconds}s
          </Badge>
        </div>

        {detail.description && (
          <p className="text-sm text-content-secondary whitespace-normal break-words">
            {detail.description}
          </p>
        )}

        {/* Last Connection Test Card */}
        <section className="space-y-2.5 rounded-xl border border-border bg-background/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-content-secondary">
              Kết quả kiểm tra kết nối gần nhất
            </h4>
            <ConnectionTestStatusBadge status={detail.lastTestStatus} />
          </div>

          <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
            <div>
              <span className="text-content-secondary">Thời gian phản hồi: </span>
              <span className="font-medium text-content-primary tabular-nums">
                {detail.lastTestResponseTimeMs != null
                  ? `${detail.lastTestResponseTimeMs} ms`
                  : '—'}
              </span>
            </div>
            <div>
              <span className="text-content-secondary">Thời điểm kiểm tra: </span>
              <span className="font-medium text-content-primary tabular-nums">
                {detail.lastTestedAt ? formatDateTime(detail.lastTestedAt) : '—'}
              </span>
            </div>
          </div>

          {detail.lastTestMessage && (
            <p className="text-xs text-content-primary whitespace-normal break-words">
              {detail.lastTestMessage}
            </p>
          )}

          {detail.lastTestStatus === 'NotAllowed' && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-800 dark:text-amber-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Địa chỉ kết nối chưa được máy chủ cho phép. Vui lòng liên hệ quản trị máy chủ để bổ
                sung địa chỉ vào danh sách cho phép (allowlist).
              </span>
            </div>
          )}

          {detail.lastTestStatus === 'NotSupported' && (
            <div className="flex items-start gap-2 rounded-lg border border-sky-500/30 bg-sky-500/10 p-2.5 text-xs text-sky-900 dark:text-sky-200">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Nguồn dữ liệu chưa cấu hình đường dẫn kiểm tra kết nối (Health Check Path) hoặc loại
                nguồn này chưa hỗ trợ kiểm tra kết nối tự động.
              </span>
            </div>
          )}

          {showReadOnlyBadge && (
            <div className="space-y-1.5 rounded-lg border border-border bg-surface p-2.5 text-xs">
              <div className="flex items-center gap-2">
                <ShieldCheck
                  className={
                    detail.lastReadOnlyPermissionVerified
                      ? 'h-4 w-4 text-emerald-600 dark:text-emerald-400'
                      : 'h-4 w-4 text-amber-600 dark:text-amber-400'
                  }
                />
                <span className="font-medium text-content-primary">
                  Kiểm tra quyền đọc SQL Server:{' '}
                  {detail.lastReadOnlyPermissionVerified ? 'Đạt' : 'Chưa xác minh đạt'}
                </span>
              </div>
              <p className="text-[11px] text-content-secondary">
                Lưu ý: Kết quả kiểm tra chỉ phản ánh bước xác minh tự động của Backend, không khẳng
                định tài khoản đã an toàn tuyệt đối trên mọi quyền SQL.
              </p>
            </div>
          )}
        </section>

        {/* Type-specific Config */}
        {detail.sourceType === 'RestApi' && detail.restApiConfig && (
          <section className="space-y-2.5 rounded-xl border border-border p-4 text-xs">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-content-secondary">
              Cấu hình REST API
            </h4>
            <div className="space-y-1.5">
              <div>
                <span className="text-content-secondary">Base URL: </span>
                <code className="font-mono text-content-primary break-all">
                  {detail.restApiConfig.baseUrl}
                </code>
              </div>
              <div>
                <span className="text-content-secondary">Health Check Path: </span>
                <code className="font-mono text-content-primary">
                  {detail.restApiConfig.healthCheckPath || 'Chưa cấu hình'}
                </code>
              </div>
              <div>
                <span className="text-content-secondary">Phương thức xác thực: </span>
                <span className="font-medium text-content-primary">
                  {REST_AUTH_TYPE_LABELS[detail.restApiConfig.authType]}
                </span>
              </div>
              {detail.restApiConfig.authType === 'ApiKey' && (
                <div>
                  <span className="text-content-secondary">Tên Header: </span>
                  <code className="font-mono text-content-primary">
                    {detail.restApiConfig.apiKeyHeaderName || 'X-Api-Key'}
                  </code>
                </div>
              )}
            </div>
          </section>
        )}

        {detail.sourceType === 'SqlServerReadOnly' && detail.sqlServerConfig && (
          <section className="space-y-2.5 rounded-xl border border-border p-4 text-xs">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-content-secondary">
              Cấu hình SQL Server (chỉ đọc)
            </h4>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              <div>
                <span className="text-content-secondary">Server Host: </span>
                <code className="font-mono text-content-primary">
                  {detail.sqlServerConfig.serverHost}
                </code>
              </div>
              <div>
                <span className="text-content-secondary">Database Name: </span>
                <code className="font-mono text-content-primary">
                  {detail.sqlServerConfig.databaseName}
                </code>
              </div>
              <div>
                <span className="text-content-secondary">Port: </span>
                <span className="font-medium text-content-primary tabular-nums">
                  {detail.sqlServerConfig.port ?? '—'}
                </span>
              </div>
              <div>
                <span className="text-content-secondary">Instance Name: </span>
                <span className="font-medium text-content-primary">
                  {detail.sqlServerConfig.instanceName || '—'}
                </span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-content-secondary">Xác thực: </span>
                <span className="font-medium text-content-primary">
                  {SQL_AUTH_TYPE_LABELS[detail.sqlServerConfig.authType]}
                </span>
              </div>
              {detail.sqlServerConfig.username && (
                <div>
                  <span className="text-content-secondary">Username: </span>
                  <code className="font-mono text-content-primary">
                    {detail.sqlServerConfig.username}
                  </code>
                </div>
              )}
              <div>
                <span className="text-content-secondary">Mã hóa kết nối: </span>
                <span className="font-medium text-content-primary">
                  {detail.sqlServerConfig.encryptConnection ? 'Bật' : 'Tắt'}
                </span>
              </div>
              <div>
                <span className="text-content-secondary">Tin cậy chứng chỉ: </span>
                <span className="font-medium text-content-primary">
                  {detail.sqlServerConfig.trustServerCertificate ? 'Có' : 'Không'}
                </span>
              </div>
            </div>
          </section>
        )}

        {isDocStore && detail.documentStoreConfig && (
          <section className="space-y-2.5 rounded-xl border border-violet-500/25 bg-violet-500/5 p-4 text-xs">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-content-secondary">
              Cấu hình Kho tài liệu
            </h4>
            <div className="flex items-start gap-2 text-violet-800 dark:text-violet-300">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Nguồn tài liệu sẽ được khai thác khi triển khai chức năng Kho kiến thức ở Giai đoạn
                08.
              </span>
            </div>
            <div>
              <span className="text-content-secondary">Mã danh mục: </span>
              <span className="font-medium text-content-primary">
                {detail.documentStoreConfig.knowledgeCategoryCode || '—'}
              </span>
            </div>
            <div>
              <span className="text-content-secondary">Collection: </span>
              <code className="font-mono text-content-primary">
                {detail.documentStoreConfig.collectionName || '—'}
              </code>
            </div>
            <div>
              <span className="text-content-secondary">Ghi chú: </span>
              <span className="text-content-primary">
                {detail.documentStoreConfig.notes || '—'}
              </span>
            </div>
          </section>
        )}

        {/* Secret Summary & Agents Usage */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {!isDocStore && (
            <div className="space-y-2 rounded-lg border border-border p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-content-secondary">Thông tin xác thực</span>
                {detail.secretSummary.hasSecret ? (
                  <Badge variant="success">Đã cấu hình</Badge>
                ) : (
                  <Badge variant="default">Chưa cấu hình</Badge>
                )}
              </div>
              <div className="text-content-primary">
                {SECRET_STORAGE_TYPE_LABELS[detail.secretSummary.secretStorageType]}
              </div>
              {detail.secretSummary.maskedHint && (
                <code className="block rounded bg-background px-2 py-1 font-mono text-content-primary">
                  {detail.secretSummary.maskedHint}
                </code>
              )}
              {!detail.isDeleted && (
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<KeyRound className="h-3.5 w-3.5" />}
                  onClick={() => onManageSecret(detail)}
                >
                  Thay đổi xác thực
                </Button>
              )}
            </div>
          )}

          <div className="space-y-2 rounded-lg border border-border p-3.5 text-xs">
            <div className="font-medium text-content-secondary">Trợ lý AI đang sử dụng</div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-lg font-bold text-content-primary tabular-nums">
                {detail.assignedAgentCount}
              </span>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Bot className="h-3.5 w-3.5" />}
                onClick={() => onViewAgents(detail)}
              >
                Xem danh sách
              </Button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-background/40 p-3.5 sm:grid-cols-2">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs text-content-secondary">
              <Clock className="h-3.5 w-3.5" />
              <span>Cập nhật gần nhất</span>
            </div>
            <div className="text-sm font-medium text-content-primary tabular-nums">
              {detail.updatedAt ? formatDateTime(detail.updatedAt) : '—'}
            </div>
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs text-content-secondary">
              <User className="h-3.5 w-3.5" />
              <span>Người cập nhật</span>
            </div>
            <div className="text-sm font-medium text-content-primary whitespace-normal break-words">
              {updatedBy.displayText || detail.updatedByEmployeeCode || '—'}
            </div>
          </div>
        </div>
        </>
        )}
      </div>
    </Drawer>
  );
};
