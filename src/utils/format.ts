import { APP_CONFIG } from '@/lib/config';

export function formatCurrencyVnd(amount: number): string {
  return new Intl.NumberFormat(APP_CONFIG.locale, {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatCurrency(amount: number, currency: 'VND' | 'USD' = 'VND'): string {
  if (currency === 'USD') {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 4,
    }).format(amount);
  }
  return formatCurrencyVnd(amount);
}

export function formatNumber(num: number): string {
  return new Intl.NumberFormat(APP_CONFIG.locale).format(num);
}

export function formatCompactNumber(num: number): string {
  if (num >= 1_000_000) {
    return `${(num / 1_000_000).toFixed(2)}M`;
  }
  if (num >= 1_000) {
    return `${(num / 1_000).toFixed(1)}K`;
  }
  return String(num);
}

export function formatDateTime(isoString?: string | null): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(APP_CONFIG.locale, {
    timeZone: APP_CONFIG.timezone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDateShort(isoString?: string | null): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(APP_CONFIG.locale, {
    timeZone: APP_CONFIG.timezone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function formatDateDdMmYyyy(
  value?: string | null,
  fallback = 'Chưa cập nhật',
): string {
  if (!value || !value.trim()) return fallback;
  const trimmed = value.trim();

  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (dateOnlyMatch) {
    const [, year, month, day] = dateOnlyMatch;
    const monthNum = Number(month);
    const dayNum = Number(day);
    if (monthNum >= 1 && monthNum <= 12 && dayNum >= 1 && dayNum <= 31) {
      return `${day}/${month}/${year}`;
    }
  }

  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) return fallback;
  return new Intl.DateTimeFormat(APP_CONFIG.locale, {
    timeZone: APP_CONFIG.timezone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export type ConversationTimeGroup =
  | 'Hôm nay'
  | 'Hôm qua'
  | '7 ngày trước'
  | '30 ngày trước'
  | 'Cũ hơn';

export function getConversationTimeGroup(isoString: string): ConversationTimeGroup {
  const targetDate = new Date(isoString);
  if (Number.isNaN(targetDate.getTime())) return 'Cũ hơn';

  const dateFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_CONFIG.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  const toUtcMidnight = (d: Date): number => {
    const [year, month, day] = dateFormatter.format(d).split('-').map(Number);
    return Date.UTC(year, month - 1, day);
  };

  const todayUtc = toUtcMidnight(new Date());
  const targetUtc = toUtcMidnight(targetDate);
  const diffDays = Math.floor((todayUtc - targetUtc) / 86_400_000);

  if (diffDays <= 0) return 'Hôm nay';
  if (diffDays === 1) return 'Hôm qua';
  if (diffDays <= 7) return '7 ngày trước';
  if (diffDays <= 30) return '30 ngày trước';
  return 'Cũ hơn';
}

export function formatMessageTime(isoString?: string | null): string {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';

  const dateFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_CONFIG.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  const isToday = dateFormatter.format(date) === dateFormatter.format(new Date());
  if (isToday) {
    return new Intl.DateTimeFormat(APP_CONFIG.locale, {
      timeZone: APP_CONFIG.timezone,
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  }

  return new Intl.DateTimeFormat(APP_CONFIG.locale, {
    timeZone: APP_CONFIG.timezone,
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
  }).format(date);
}
