const DEVICE_TYPE_LABELS: Record<string, string> = {
  PC_WEB: 'Máy tính',
  MOBILE_WEB: 'Trình duyệt điện thoại',
  MOBILE_APP: 'Ứng dụng di động',
};

const MFA_METHOD_LABELS: Record<string, string> = {
  OTP: 'Mã xác thực',
  PASSKEY: 'Khóa truy cập',
};

const COMPANY_NAME_LABELS: Record<string, string> = {
  VG: 'Vinh Gia',
};

export function formatCompanyName(code?: string | null, name?: string | null): string {
  if (name && name.trim()) return name.trim();
  if (!code || !code.trim()) return '';
  const normalized = code.trim().toUpperCase();
  return COMPANY_NAME_LABELS[normalized] || code.trim();
}

export function formatDeviceTypeLabel(code?: string | null): string {
  if (!code || !code.trim()) return '';
  const normalized = code.trim().toUpperCase();
  return DEVICE_TYPE_LABELS[normalized] || code;
}

export function formatMfaMethodLabel(code?: string | null): string {
  if (!code || !code.trim()) return '';
  const normalized = code.trim().toUpperCase();
  return MFA_METHOD_LABELS[normalized] || code;
}
