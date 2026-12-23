const GUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidGuid(value?: string | null): value is string {
  return typeof value === 'string' && GUID_REGEX.test(value.trim());
}

export function normalizeGuid(value?: string | null): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

export function sameGuid(a?: string | null, b?: string | null): boolean {
  const na = normalizeGuid(a);
  const nb = normalizeGuid(b);
  return Boolean(na) && na === nb;
}

/**
 * Generates an RFC-4122 v4 UUID safely across both Secure Contexts (HTTPS / localhost)
 * and non-secure HTTP LAN origins (e.g. http://172.x.x.x:5173) where `crypto.randomUUID`
 * is intentionally unavailable in browsers.
 */
export function generateUuid(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }

  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    globalThis.crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
    bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant 10
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  throw new Error('Trình duyệt không hỗ trợ tạo mã định danh bảo mật (crypto.getRandomValues).');
}
