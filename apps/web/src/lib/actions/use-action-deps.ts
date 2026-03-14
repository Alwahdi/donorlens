'use client';

import { useState, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import type { ActionDeps } from './types';

interface UseActionDepsOptions {
  mutations?: Record<string, { mutate: Function; mutateAsync: Function }>;
  orgSlug?: string;
}

export interface SheetState {
  sheets: Record<string, unknown | null>;
  openSheet: (id: string, data?: unknown) => void;
  closeSheet: (id: string) => void;
  isOpen: (id: string) => boolean;
  getData: <T = unknown>(id: string) => T | null;
}

export function useActionDeps(
  options?: UseActionDepsOptions
): ActionDeps & { sheetState: SheetState } {
  const router = useRouter();
  const [sheets, setSheets] = useState<Record<string, unknown | null>>({});

  const openSheet = useCallback((id: string, data?: unknown) => {
    // Close all other sheets so only one panel is open at a time
    setSheets((s) => {
      const next: Record<string, unknown | null> = {};
      for (const key of Object.keys(s)) next[key] = null;
      next[id] = data ?? true;
      return next;
    });
  }, []);

  const closeSheet = useCallback((id: string) => {
    setSheets((s) => ({ ...s, [id]: null }));
  }, []);

  const isOpen = useCallback((id: string) => sheets[id] != null, [sheets]);

  const getData = useCallback(
    <T = unknown>(id: string): T | null => {
      const val = sheets[id];
      if (val == null || val === true) return null;
      return val as T;
    },
    [sheets]
  );

  const sheetState: SheetState = useMemo(
    () => ({ sheets, openSheet, closeSheet, isOpen, getData }),
    [sheets, openSheet, closeSheet, isOpen, getData]
  );

  const deps: ActionDeps = useMemo(
    () => ({
      router,
      toast,
      openSheet,
      closeSheet,
      mutations: options?.mutations ?? {},
      orgSlug: options?.orgSlug,
    }),
    [router, openSheet, closeSheet, options?.mutations, options?.orgSlug]
  );

  return { ...deps, sheetState };
}
