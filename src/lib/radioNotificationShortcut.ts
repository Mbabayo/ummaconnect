// ============================================================
// UMMAH CONNECT – LIVE RADIO NOTIFICATION BAR SHORTCUT HELPER
// ============================================================
// Uses ServiceWorkerRegistration.showNotification() so it works
// properly on Android Chrome (where new Notification() throws
// Illegal constructor). Keeps a single pinned shortcut via tag.

const SHORTCUT_TAG = 'uc-live-radio-shortcut';
const SHORTCUT_PREF_KEY = 'uc_live_radio_notif_pinned_v1';

export interface RadioShortcutOptions {
  title: string;
  body: string;
  onClick?: () => void;
}

export interface RadioShortcutResult {
  ok: boolean;
  error?: string;
}

export function isRadioNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getRadioShortcutPinnedPref(): boolean {
  try {
    return localStorage.getItem(SHORTCUT_PREF_KEY) === '1';
  } catch {
    return false;
  }
}

export function setRadioShortcutPinnedPref(pinned: boolean): void {
  try {
    if (pinned) {
      localStorage.setItem(SHORTCUT_PREF_KEY, '1');
    } else {
      localStorage.removeItem(SHORTCUT_PREF_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export async function requestRadioNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!isRadioNotificationSupported()) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

async function getActiveServiceWorkerReg(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const existing = await navigator.serviceWorker.getRegistration();
    if (existing?.active) return existing;

    // Explicitly register our lightweight notification SW if none is active yet
    const reg = await navigator.serviceWorker.register('/uc-notif-sw.js', { scope: '/' });
    if (reg.active) return reg;

    const ready = await Promise.race<ServiceWorkerRegistration | null>([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 3000)),
    ]);
    return ready || reg;
  } catch {
    return null;
  }
}

export async function showRadioShortcutNotification(opts: RadioShortcutOptions): Promise<RadioShortcutResult> {
  if (!isRadioNotificationSupported()) {
    return { ok: false, error: 'Notifications are not supported in this browser.' };
  }
  if (Notification.permission !== 'granted') {
    return { ok: false, error: 'Allow notifications in your phone browser settings first.' };
  }

  const baseOptions: NotificationOptions = {
    body: opts.body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: SHORTCUT_TAG,
    requireInteraction: true,
    silent: true,
    data: { route: 'live-fm', url: '/?route=live-fm' },
  };

  try {
    const reg = await getActiveServiceWorkerReg();
    if (reg && typeof reg.showNotification === 'function') {
      try {
        await reg.showNotification(opts.title, {
          ...baseOptions,
          actions: [{ action: 'open-radio', title: 'Open Live Radio' }],
        } as NotificationOptions);
      } catch {
        // Retry without actions for browsers that reject action buttons
        await reg.showNotification(opts.title, baseOptions);
      }
      return { ok: true };
    }

    // Desktop fallback only (Android Chrome throws Illegal constructor on new Notification)
    const notif = new Notification(opts.title, baseOptions);
    notif.onclick = () => {
      try {
        window.focus();
        opts.onClick?.();
        notif.close();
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
        error: 'Open the app directly in Chrome (outside preview) and install it to pin notifications on your phone bar.',
      };
    }
    const msg = err instanceof Error ? err.message : '';
    if (/illegal constructor/i.test(msg)) {
      return {
        ok: false,
        error: 'Service worker is still loading. Wait 2 seconds, refresh, and tap Pin Shortcut again.',
      };
    }
    return {
      ok: false,
      error: 'Phone notification permission or battery setting blocked the shortcut. Check Chrome Site Settings > Notifications.',
    };
  }
}

export async function clearRadioShortcutNotification(): Promise<void> {
  if (!isRadioNotificationSupported()) return;
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.getNotifications === 'function') {
        const list = await reg.getNotifications({ tag: SHORTCUT_TAG });
        list.forEach((n) => n.close());
      }
    }
  } catch {
    // ignore
  }
}
