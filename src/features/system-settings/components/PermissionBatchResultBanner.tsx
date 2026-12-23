import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, X } from 'lucide-react';
import type { AgentPermissionBatchResultDto } from '@/services/aiAgentPermissionsService';
import { cn } from '@/utils/cn';

export interface PermissionBatchResultBannerProps {
  actionLabel: 'grant' | 'revoke' | 'update';
  result: AgentPermissionBatchResultDto;
  unitLabel?: 'tài khoản' | 'trợ lý';
  onDismiss: () => void;
  resolveTargetLabel?: (item: AgentPermissionBatchResultDto['items'][number]) => string;
}

export function formatBatchSummaryMessage(
  actionLabel: 'grant' | 'revoke' | 'update',
  result: AgentPermissionBatchResultDto,
  unitLabel: 'tài khoản' | 'trợ lý' = 'tài khoản',
): string {
  const parts: string[] = [];

  if (result.succeededCount > 0) {
    if (actionLabel === 'grant') {
      parts.push(`Đã cấp quyền cho ${result.succeededCount} ${unitLabel}.`);
    } else if (actionLabel === 'revoke') {
      parts.push(`Đã thu hồi quyền của ${result.succeededCount} ${unitLabel}.`);
    } else {
      parts.push(`Đã cập nhật thành công ${result.succeededCount} thay đổi quyền.`);
    }
  }

  if (result.skippedCount > 0) {
    parts.push(`Bỏ qua ${result.skippedCount} ${unitLabel} không cần thay đổi.`);
  }

  if (result.invalidCount > 0) {
    parts.push(`Có ${result.invalidCount} ${unitLabel} không hợp lệ.`);
  }

  if (parts.length === 0) {
    return 'Yêu cầu đã được xử lý xong nhưng không có thay đổi mới.';
  }

  return parts.join(' ');
}

export const PermissionBatchResultBanner: React.FC<PermissionBatchResultBannerProps> = ({
  actionLabel,
  result,
  unitLabel = 'tài khoản',
  onDismiss,
  resolveTargetLabel,
}) => {
  const [expanded, setExpanded] = useState(result.invalidCount > 0);
  const hasIssues = result.invalidCount > 0 || result.skippedCount > 0;
  const detailItems = result.items.filter((i) => i.status.toLowerCase() !== 'succeeded');

  const isWarning = result.invalidCount > 0 || (result.succeededCount === 0 && result.skippedCount > 0);
  const summary = formatBatchSummaryMessage(actionLabel, result, unitLabel);

  return (
    <div
      role="status"
      className={cn(
        'rounded-xl border p-3 text-xs transition-colors',
        isWarning
          ? 'border-amber-300/80 bg-amber-50/80 text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/35 dark:text-amber-100'
          : 'border-emerald-300/80 bg-emerald-50/80 text-emerald-950 dark:border-emerald-700/60 dark:bg-emerald-950/35 dark:text-emerald-100',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2">
          {isWarning ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          )}
          <div className="space-y-1">
            <p className="font-medium leading-relaxed">{summary}</p>
            {hasIssues && detailItems.length > 0 && (
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                className="inline-flex items-center gap-1 font-semibold underline underline-offset-2 opacity-90 hover:opacity-100"
              >
                {expanded ? (
                  <>
                    Ẩn chi tiết <ChevronUp className="h-3.5 w-3.5" />
                  </>
                ) : (
                  <>
                    Xem chi tiết ({detailItems.length}) <ChevronDown className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Đóng thông báo kết quả"
          className="rounded p-1 opacity-70 hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/10"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {expanded && detailItems.length > 0 && (
        <ul className="mt-2.5 max-h-40 space-y-1.5 overflow-y-auto border-t border-current/15 pt-2.5">
          {detailItems.map((item, idx) => {
            const label = resolveTargetLabel
              ? resolveTargetLabel(item)
              : unitLabel === 'trợ lý'
                ? `Trợ lý ${item.agentPublicId.slice(0, 8)}`
                : `Tài khoản #${item.userId}`;
            const isInvalid = item.status.toLowerCase() === 'invalid';

            return (
              <li
                key={`${item.userId}-${item.agentPublicId}-${idx}`}
                className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-[11px] leading-snug"
              >
                <span className="font-semibold">{label}:</span>
                <span className={cn(isInvalid && 'font-medium text-danger dark:text-red-300')}>
                  {item.reason || (isInvalid ? 'Không hợp lệ.' : 'Đã bỏ qua.')}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
