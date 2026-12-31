// ============================================================
// UMMAH CONNECT – BACKGROUND AUDIO NOTIFICATION BAR PIN HELPER
// ============================================================
// Manages the persistent pinned notification bar controller via
// ServiceWorkerRegistration.showNotification() so it works on
// Android Chrome & installed PWAs (where new Notification() throws
// Illegal constructor). Also resolves absolute artwork URLs for
// OS lock-screen / shade Media Session cards.

const AUDIO_PIN_TAG = 'uc-audio-player-pinned';
const AUDIO_PIN_PREF_KEY = 'uc_bg_audio_pin_v1';

export interface PinnedAudioOptions {
  title: string;
  body: string;
  playing: boolean;
  route?: string;
}

export interface NotificationPinResult {
  ok: boolean;
  error?: string;
}

export function isNotificationPinSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getAudioPinnedPref(): boolean {
  try {
    return localStorage.getItem(AUDIO_PIN_PREF_KEY) === '1';
  } catch {
    return false;
  }
}

export function setAudioPinnedPref(pinned: boolean): void {
  try {
    if (pinned) {
      localStorage.setItem(AUDIO_PIN_PREF_KEY, '1');
    } else {
      localStorage.removeItem(AUDIO_PIN_PREF_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export async function requestAudioNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!isNotificationPinSupported()) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

function toAbsoluteUrl(url: string): string {
  if (typeof window === 'undefined') return url;
  try {
    return new URL(url, window.location.href).href;
  } catch {
    return url;
  }
}

/**
 * Returns MediaImage entries guaranteed to use absolute URLs with reliable
 * PNG fallbacks so Android Chrome / iOS lock screens always show artwork.
 */
export function resolveMediaArtworkUrls(primaryUrl?: string): MediaImage[] {
  const images: MediaImage[] = [];
  if (primaryUrl && !primaryUrl.startsWith('data:image/svg')) {
    const abs = toAbsoluteUrl(primaryUrl);
    const type = abs.toLowerCase().endsWith('.png')
      ? 'image/png'
      : abs.toLowerCase().endsWith('.webp')
        ? 'image/webp'
        : 'image/jpeg';
    images.push({ src: abs, sizes: '512x512', type });
  }
  images.push(
    { src: toAbsoluteUrl('./pwa-192x192.png'), sizes: '192x192', type: 'image/png' },
    { src: toAbsoluteUrl('./pwa-512x512.png'), sizes: '512x512', type: 'image/png' }
  );
  return images;
}

async function getActiveServiceWorkerReg(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const existing = await navigator.serviceWorker.getRegistration();
    if (existing?.active) return existing;

    const ready = await Promise.race<ServiceWorkerRegistration | null>([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 3000)),
    ]);
    return ready || existing || null;
  } catch {
    return null;
  }
}

export async function showAudioPinnedNotification(
  opts: PinnedAudioOptions
): Promise<NotificationPinResult> {
  if (!isNotificationPinSupported()) {
    return { ok: false, error: 'Notifications are not supported in this browser.' };
  }
  if (Notification.permission !== 'granted') {
    return { ok: false, error: 'Allow notifications in your phone browser settings first.' };
  }

  const route = opts.route || 'audio';
  const baseOptions: NotificationOptions = {
    body: opts.body,
    icon: toAbsoluteUrl('./pwa-192x192.png'),
    badge: toAbsoluteUrl('./pwa-192x192.png'),
    tag: AUDIO_PIN_TAG,
    requireInteraction: true,
    silent: true,
    data: { route, url: `./?route=${route}`, source: 'audio', pinned: true },
  };

  try {
    const reg = await getActiveServiceWorkerReg();
    if (reg && typeof reg.showNotification === 'function') {
      try {
        await reg.showNotification(opts.title, {
          ...baseOptions,
          renotify: false,
          actions: [
            { action: 'prev', title: '⏮ Prev' },
            { action: 'toggle', title: opts.playing ? '⏸ Pause' : '▶ Play' },
            { action: 'next', title: 'Next ⏭' },
          ],
        } as NotificationOptions);
      } catch {
        try {
          await reg.showNotification(opts.title, {
            ...baseOptions,
            actions: [
              { action: 'toggle', title: opts.playing ? '⏸ Pause' : '▶ Play' },
              { action: 'next', title: 'Next ⏭' },
            ],
          } as NotificationOptions);
        } catch {
          await reg.showNotification(opts.title, baseOptions);
        }
      }
      return { ok: true };
    }

    // Desktop fallback only (Android Chrome requires ServiceWorkerRegistration.showNotification)
    const notif = new Notification(opts.title, baseOptions);
    notif.onclick = () => {
      try {
        window.focus();
      } catch {
        // ignore
      }
    };
    return { ok: true };
  } catch (err) {
    const inIframe = typeof window !== 'undefined' && window.self !== window.top;
    if (inIframe) {
      return {
        ok: false,
        error: 'Open the app directly in your phone browser (outside preview) to pin controls in the notification bar.',
      };
    }
    const msg = err instanceof Error ? err.message : '';
    if (/illegal constructor/i.test(msg)) {
      return {
        ok: false,
        error: 'Service worker is still loading. Wait a moment, refresh, and tap Pin again.',
      };
    }
    return {
      ok: false,
      error: 'Browser notification permission blocked the pin. Check Site Settings > Notifications.',
    };
  }
}

export async function clearAudioPinnedNotification(): Promise<void> {
  if (!isNotificationPinSupported()) return;
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.getNotifications === 'function') {
        const list = await reg.getNotifications({ tag: AUDIO_PIN_TAG });
        list.forEach((n) => n.close());
      }
    }
  } catch {
    // ignore
  }
}
