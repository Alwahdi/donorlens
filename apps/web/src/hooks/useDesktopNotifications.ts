'use client';

import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'dl:desktop-notifications-enabled';

export function useDesktopNotifications() {
  const [permission, setPermission] = useState<NotificationPermission>('default');

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setPermission(Notification.permission);
    }
  }, []);

  const isEnabled = useCallback(() => {
    try {
      return (
        'Notification' in window &&
        Notification.permission === 'granted' &&
        localStorage.getItem(STORAGE_KEY) !== 'false'
      );
    } catch {
      return false;
    }
  }, []);

  const setEnabled = useCallback((enabled: boolean) => {
    try {
      localStorage.setItem(STORAGE_KEY, String(enabled));
    } catch {}
  }, []);

  const requestPermission = useCallback(async () => {
    if (!('Notification' in window)) return 'denied' as NotificationPermission;

    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === 'granted') {
      setEnabled(true);
    }
    return result;
  }, [setEnabled]);

  const show = useCallback(
    (title: string, options?: { body?: string; tag?: string; actionUrl?: string }) => {
      if (!isEnabled() || document.hasFocus()) return;

      try {
        const notification = new Notification(title, {
          body: options?.body,
          icon: '/icon-192.png',
          badge: '/icon-192.png',
          tag: options?.tag,
          silent: true,
        });

        notification.onclick = () => {
          window.focus();
          if (options?.actionUrl) {
            window.location.href = options.actionUrl;
          }
          notification.close();
        };

        setTimeout(() => notification.close(), 8000);
      } catch {}
    },
    [isEnabled]
  );

  return { permission, isEnabled, setEnabled, requestPermission, show };
}
