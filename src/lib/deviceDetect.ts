export type DeviceCategory = 'android' | 'ios' | 'windows' | 'macos' | 'other';

export interface DeviceInfo {
  category: DeviceCategory;
  osLabel: string;
  browserLabel: string;
  clientLabel: string;
  isMobile: boolean;
  isAndroid: boolean;
  isIOS: boolean;
  isDesktop: boolean;
}

export function detectDeviceInfo(): DeviceInfo {
  if (typeof navigator === 'undefined') {
    return {
      category: 'other',
      osLabel: 'Device',
      browserLabel: 'Browser',
      clientLabel: 'Device · Browser',
      isMobile: false,
      isAndroid: false,
      isIOS: false,
      isDesktop: false,
    };
  }

  const ua = navigator.userAgent || '';
  const lower = ua.toLowerCase();
  const maxTouch = Number((navigator as Navigator & { maxTouchPoints?: number }).maxTouchPoints || 0);

  let category: DeviceCategory = 'other';
  let osLabel = 'Other Device';

  if (/android/.test(lower)) {
    category = 'android';
    osLabel = 'Android';
  } else if (/iphone|ipod/.test(lower)) {
    category = 'ios';
    osLabel = 'iPhone';
  } else if (/ipad/.test(lower) || (/macintosh/.test(lower) && maxTouch > 1)) {
    category = 'ios';
    osLabel = 'iPad';
  } else if (/windows/.test(lower)) {
    category = 'windows';
    osLabel = 'Windows';
  } else if (/macintosh|mac os x/.test(lower)) {
    category = 'macos';
    osLabel = 'macOS';
  } else if (/cros/.test(lower)) {
    category = 'other';
    osLabel = 'ChromeOS';
  } else if (/linux/.test(lower)) {
    category = 'other';
    osLabel = 'Linux';
  }

  let browserLabel = 'Browser';
  if (/samsungbrowser/.test(lower)) browserLabel = 'Samsung Internet';
  else if (/edg\//.test(lower) || /edga\//.test(lower) || /edgios\//.test(lower)) browserLabel = 'Edge';
  else if (/opr\/|opera/.test(lower)) browserLabel = 'Opera';
  else if (/firefox|fxios/.test(lower)) browserLabel = 'Firefox';
  else if (/chrome|crios/.test(lower)) browserLabel = 'Chrome';
  else if (/safari/.test(lower)) browserLabel = 'Safari';

  const isAndroid = category === 'android';
  const isIOS = category === 'ios';
  const isMobile = isAndroid || isIOS;
  const isDesktop = category === 'windows' || category === 'macos' || osLabel === 'ChromeOS' || osLabel === 'Linux';

  return {
    category,
    osLabel,
    browserLabel,
    clientLabel: `${osLabel} · ${browserLabel}`,
    isMobile,
    isAndroid,
    isIOS,
    isDesktop,
  };
}

export function formatFileSize(bytes?: number | null): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function isValidSafeHttpsUrl(raw?: string | null): boolean {
  if (!raw) return false;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:';
  } catch {
    return false;
  }
}
