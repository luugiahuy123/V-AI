import type { BadgeVariant } from '@/components/ui/Badge';
import type { AiUsageGranularity } from '@/services/aiUsageService';

export type UsageDatePreset =
  | 'today'
  | 'yesterday'
  | 'last_7d'
  | 'last_30d'
  | 'this_month'
  | 'last_month'
  | 'custom';

export const VN_TIMEZONE = 'Asia/Ho_Chi_Minh';
export const MAX_RANGE_DAYS = 366;
export const MAX_HOURLY_DAYS = 7;

export const USAGE_DATE_PRESETS: Array<{ value: UsageDatePreset; label: string }> = [
  { value: 'today', label: 'Hôm nay' },
  { value: 'yesterday', label: 'Hôm qua' },
  { value: 'last_7d', label: '7 ngày gần nhất' },
  { value: 'last_30d', label: '30 ngày gần nhất' },
  { value: 'this_month', label: 'Tháng này' },
  { value: 'last_month', label: 'Tháng trước' },
  { value: 'custom', label: 'Tùy chỉnh' },
];

export const OPERATION_TYPE_OPTIONS = [
  { value: '', label: 'Tất cả loại tác vụ' },
  { value: 'Chat', label: 'Trò chuyện' },
  { value: 'ConnectionTest', label: 'Kiểm tra kết nối' },
  { value: 'ModelTest', label: 'Kiểm tra mô hình' },
  { value: 'ConversationSummary', label: 'Tóm tắt hội thoại' },
  { value: 'Embedding', label: 'Tạo vector' },
];

export const STATUS_OPTIONS = [
  { value: '', label: 'Tất cả trạng thái' },
  { value: 'Succeeded', label: 'Thành công' },
  { value: 'Failed', label: 'Thất bại' },
  { value: 'Cancelled', label: 'Đã hủy' },
];

export const PAGE_SIZE_OPTIONS = [
  { value: '20', label: '20 dòng / trang' },
  { value: '50', label: '50 dòng / trang' },
  { value: '100', label: '100 dòng / trang' },
];

const OPERATION_LABELS: Record<string, string> = {
  Chat: 'Trò chuyện',
  ConnectionTest: 'Kiểm tra kết nối',
  ModelTest: 'Kiểm tra mô hình',
  ConversationSummary: 'Tóm tắt hội thoại',
  Embedding: 'Tạo vector',
};

const STATUS_META: Record<string, { label: string; variant: BadgeVariant }> = {
  Succeeded: { label: 'Thành công', variant: 'success' },
  Failed: { label: 'Thất bại', variant: 'danger' },
  Cancelled: { label: 'Đã hủy', variant: 'warning' },
};

const USAGE_SOURCE_META: Record<string, { label: string; variant: BadgeVariant }> = {
  ProviderReported: { label: 'Đầy đủ', variant: 'success' },
  Partial: { label: 'Một phần', variant: 'warning' },
  Unavailable: { label: 'Không có dữ liệu', variant: 'default' },
};

export function getOperationTypeLabel(value?: string | null): string {
  if (!value) return '—';
  return OPERATION_LABELS[value] ?? value;
}

const OPERATION_VARIANTS: Record<string, BadgeVariant> = {
  Chat: 'primary',
  ConversationSummary: 'warning',
  ConnectionTest: 'outline',
  ModelTest: 'outline',
  Embedding: 'default',
};

export function getOperationTypeMeta(value?: string | null): {
  label: string;
  variant: BadgeVariant;
} {
  if (!value) return { label: '—', variant: 'default' };
  return {
    label: OPERATION_LABELS[value] ?? value,
    variant: OPERATION_VARIANTS[value] ?? 'outline',
  };
}

export function getStatusMeta(value?: string | null): { label: string; variant: BadgeVariant } {
  if (!value) return { label: '—', variant: 'default' };
  return STATUS_META[value] ?? { label: value, variant: 'outline' };
}

export function getUsageSourceMeta(value?: string | null): {
  label: string;
  variant: BadgeVariant;
} {
  if (!value) return { label: '—', variant: 'default' };
  return USAGE_SOURCE_META[value] ?? { label: value, variant: 'outline' };
}

function getVnTodayParts(): { year: number; month: number; day: number } {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: VN_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const [y, m, d] = formatter.format(new Date()).split('-').map(Number);
  return { year: y, month: m, day: d };
}

function formatYmd(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function shiftUtcDate(year: number, month: number, day: number, deltaDays: number): string {
  const dt = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return formatYmd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function getPresetDateRange(preset: Exclude<UsageDatePreset, 'custom'>): {
  fromDate: string;
  toDate: string;
} {
  const { year, month, day } = getVnTodayParts();
  const today = formatYmd(year, month, day);

  switch (preset) {
    case 'today':
      return { fromDate: today, toDate: today };
    case 'yesterday': {
      const y = shiftUtcDate(year, month, day, -1);
      return { fromDate: y, toDate: y };
    }
    case 'last_7d':
      return { fromDate: shiftUtcDate(year, month, day, -6), toDate: today };
    case 'last_30d':
      return { fromDate: shiftUtcDate(year, month, day, -29), toDate: today };
    case 'this_month':
      return { fromDate: formatYmd(year, month, 1), toDate: today };
    case 'last_month': {
      const firstPrev = new Date(Date.UTC(year, month - 2, 1));
      const lastPrev = new Date(Date.UTC(year, month - 1, 0));
      return {
        fromDate: formatYmd(
          firstPrev.getUTCFullYear(),
          firstPrev.getUTCMonth() + 1,
          firstPrev.getUTCDate(),
        ),
        toDate: formatYmd(
          lastPrev.getUTCFullYear(),
          lastPrev.getUTCMonth() + 1,
          lastPrev.getUTCDate(),
        ),
      };
    }
  }
}

export function getInclusiveDaySpan(fromDate?: string, toDate?: string): number | null {
  if (!fromDate || !toDate) return null;
  const f = Date.parse(`${fromDate}T00:00:00Z`);
  const t = Date.parse(`${toDate}T00:00:00Z`);
  if (Number.isNaN(f) || Number.isNaN(t)) return null;
  return Math.floor((t - f) / 86_400_000) + 1;
}

export function validateDateRange(fromDate?: string, toDate?: string): string | null {
  if (!fromDate || !toDate) return 'Vui lòng chọn đầy đủ từ ngày và đến ngày.';
  const span = getInclusiveDaySpan(fromDate, toDate);
  if (span === null) return 'Khoảng thời gian không hợp lệ.';
  if (span <= 0) return 'Ngày bắt đầu không được lớn hơn ngày kết thúc.';
  if (span > MAX_RANGE_DAYS) {
    return `Khoảng thời gian tối đa là ${MAX_RANGE_DAYS} ngày.`;
  }
  return null;
}

export function isHourlyGranularityAllowed(fromDate?: string, toDate?: string): boolean {
  const span = getInclusiveDaySpan(fromDate, toDate);
  return span !== null && span >= 1 && span <= MAX_HOURLY_DAYS;
}

const vnIntFormatter = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });
const vnDecimalFormatter = new Intl.NumberFormat('vi-VN', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
const vnPercentFormatter = new Intl.NumberFormat('vi-VN', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

export function formatNullableInteger(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return vnIntFormatter.format(value);
}

export function formatNullableTokens(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `${vnIntFormatter.format(value)} Token`;
}

export function formatNullablePercent(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `${vnPercentFormatter.format(value)}%`;
}

export function formatNullableDurationMs(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  if (value < 1000) {
    return `${vnIntFormatter.format(Math.round(value))} ms`;
  }
  return `${vnDecimalFormatter.format(value / 1000)} giây`;
}

export const TOKEN_HEADER_TOOLTIPS = {
  input:
    'Lượng Token đầu vào do nhà cung cấp ghi nhận, có thể bao gồm hoặc tách riêng Token Cache tùy giao thức kết nối.',
  output: 'Lượng Token AI sử dụng để tạo câu trả lời.',
  cache:
    'Lượng Token được đọc hoặc ghi vào bộ nhớ đệm để tái sử dụng nội dung và tối ưu quá trình xử lý.',
  total:
    'Tổng lượng Token được xử lý trong lượt gọi AI. Số Token thực tế bị trừ theo gói dịch vụ có thể khác tùy chính sách của nhà cung cấp.',
} as const;

export interface CacheDisplayInfo {
  display: string;
  tooltip: string;
  isPartial: boolean;
}

/**
 * Hiển thị tổng Cache Read + Cache Write nhưng KHÔNG đánh đồng NULL với 0.
 */
export function getCacheDisplayInfo(
  readTokens: number | null | undefined,
  writeTokens: number | null | undefined,
): CacheDisplayInfo {
  const hasRead = typeof readTokens === 'number' && Number.isFinite(readTokens);
  const hasWrite = typeof writeTokens === 'number' && Number.isFinite(writeTokens);

  const readLabel = hasRead ? vnIntFormatter.format(readTokens) : 'Chưa có dữ liệu';
  const writeLabel = hasWrite ? vnIntFormatter.format(writeTokens) : 'Chưa có dữ liệu';

  if (!hasRead && !hasWrite) {
    return {
      display: '—',
      tooltip: `Đọc bộ nhớ đệm: ${readLabel} • Ghi bộ nhớ đệm: ${writeLabel}`,
      isPartial: false,
    };
  }

  if (hasRead && hasWrite) {
    return {
      display: vnIntFormatter.format(readTokens + writeTokens),
      tooltip: `Đọc bộ nhớ đệm: ${readLabel} • Ghi bộ nhớ đệm: ${writeLabel}`,
      isPartial: false,
    };
  }

  const partialValue = hasRead ? readTokens : (writeTokens as number);
  return {
    display: vnIntFormatter.format(partialValue),
    tooltip: `Chỉ có một phần dữ liệu — Đọc bộ nhớ đệm: ${readLabel} • Ghi bộ nhớ đệm: ${writeLabel}`,
    isPartial: true,
  };
}

export function formatTimelineTick(
  label: string,
  bucketStart: string | null,
  granularity: AiUsageGranularity,
): string {
  if (!bucketStart) return label;
  const dt = new Date(bucketStart);
  if (Number.isNaN(dt.getTime())) return label;

  if (granularity === 'hour') {
    return new Intl.DateTimeFormat('vi-VN', {
      timeZone: VN_TIMEZONE,
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
    }).format(dt);
  }
  if (granularity === 'month') {
    return new Intl.DateTimeFormat('vi-VN', {
      timeZone: VN_TIMEZONE,
      month: '2-digit',
      year: 'numeric',
    }).format(dt);
  }
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: VN_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
  }).format(dt);
}
