'use client';

import { useEffect, useRef, useCallback } from 'react';
import { useDashboardLayoutMutations } from '@dl/api';
import type { WidgetInstance } from '@dl/api';

const DEBOUNCE_MS = 2000;
const LS_KEY = 'dl:dashboard-layout';

export function useAutoSave() {
  const { save } = useDashboardLayoutMutations();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pendingRef = useRef<{
    widgets: WidgetInstance[];
    globalFilters: Record<string, unknown>;
  } | null>(null);

  const scheduleSave = useCallback(
    (widgets: WidgetInstance[], globalFilters: Record<string, unknown>) => {
      // Immediately write to localStorage for fast reload
      try {
        localStorage.setItem(LS_KEY, JSON.stringify({ widgets, globalFilters }));
      } catch {
        // localStorage unavailable
      }

      pendingRef.current = { widgets, globalFilters };

      // Debounced API save
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        save.mutate({ widgets, globalFilters });
        pendingRef.current = null;
      }, DEBOUNCE_MS);
    },
    [save]
  );

  useEffect(() => {
    const flush = () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (pendingRef.current) {
        save.mutate(pendingRef.current);
        pendingRef.current = null;
      }
    };

    window.addEventListener('beforeunload', flush);
    return () => {
      window.removeEventListener('beforeunload', flush);
      flush();
    };
  }, [save]);

  return { scheduleSave };
}

export function loadCachedLayout(): {
  widgets: WidgetInstance[];
  globalFilters: Record<string, unknown>;
} | null {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function clearCachedLayout() {
  try {
    localStorage.removeItem(LS_KEY);
  } catch {
    // noop
  }
}
