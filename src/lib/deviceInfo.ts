import { generateUuid } from '@/utils/uuid';

const DEVICE_ID_STORAGE_KEY = 'vai_device_id';

export interface ClientDeviceInfo {
  deviceType: 'PC_WEB';
  deviceId: string;
  deviceName: string;
}

function getOrCreateDeviceId(): string {
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && existing.trim()) {
      return existing.trim();
    }
    const created = generateUuid();
    window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, created);
    return created;
  } catch {
    return generateUuid();
  }
}

function detectDeviceName(): string {
  if (typeof navigator === 'undefined') {
    return 'Web Browser';
  }

  const ua = navigator.userAgent;
  const browser = ua.includes('Edg/')
    ? 'Edge'
    : ua.includes('Chrome/')
      ? 'Chrome'
      : ua.includes('Firefox/')
        ? 'Firefox'
        : ua.includes('Safari/')
          ? 'Safari'
          : 'Browser';

  const os = ua.includes('Windows')
    ? 'Windows'
    : ua.includes('Mac OS')
      ? 'macOS'
      : ua.includes('Linux')
        ? 'Linux'
        : 'Web';

  return `${browser} ${os}`;
}

export function getClientDeviceInfo(): ClientDeviceInfo {
  return {
    deviceType: 'PC_WEB',
    deviceId: getOrCreateDeviceId(),
    deviceName: detectDeviceName(),
  };
}
