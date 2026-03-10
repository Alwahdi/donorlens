'use client';

import { useEffect, useCallback, useRef } from 'react';
import type { DataTableViewState } from '../types';
import { encodeViewStateToParams, decodeParamsToViewState } from '../utils/url-serializer';

// ---------------------------------------------------------------------------
// (15) URL-addressable search params sync hook
// ---------------------------------------------------------------------------

export interface UseUrlStateOptions {
  /** Enable URL state sync */
  enabled?: boolean;
  /** URL search params prefix. Empty string = no prefix (q, sort, page, size, f_*) */
  prefix?: string;
  /** Current view state to sync to URL */
  viewState: DataTableViewState;
  /** Callback to apply state from URL on mount */
  onStateFromUrl?: (state: Partial<DataTableViewState>) => void;
  /** Debounce delay in ms for URL writes */
  debounceMs?: number;
}

export interface UseUrlStateReturn {
  /** Read state from current URL */
  readFromUrl: () => Partial<DataTableViewState>;
  /** Write current state to URL */
  writeToUrl: () => void;
  isEnabled: boolean;
}

export function useUrlState(options: UseUrlStateOptions): UseUrlStateReturn {
  const { enabled = false, prefix = '', viewState, debounceMs = 500 } = options;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(false);

  const readFromUrl = useCallback(() => {
    if (!enabled || typeof window === 'undefined') return {};
    const params = new URLSearchParams(window.location.search);
    return decodeParamsToViewState(params, prefix);
  }, [enabled, prefix]);

  const writeToUrl = useCallback(() => {
    if (!enabled || typeof window === 'undefined') return;
    const params = encodeViewStateToParams(viewState, prefix);
    const newUrl = new URL(window.location.href);
    const p = prefix ? `${prefix}_` : '';

    // Clear existing params managed by this hook
    const keysToDelete: string[] = [];
    newUrl.searchParams.forEach((_, key) => {
      if (
        key === `${p}sort` ||
        key === `${p}q` ||
        key === `${p}page` ||
        key === `${p}size` ||
        key === `${p}hidden` ||
        key === `${p}filters` ||
        key.startsWith(`${p}f_`)
      ) {
        keysToDelete.push(key);
      }
    });
    keysToDelete.forEach((key) => newUrl.searchParams.delete(key));

    // Set new params
    params.forEach((value, key) => newUrl.searchParams.set(key, value));

    // Only update if URL actually changed
    const newSearch = newUrl.search;
    if (newSearch !== window.location.search) {
      window.history.replaceState(null, '', newUrl.toString());
    }
  }, [enabled, prefix, viewState]);

  // Debounced sync state to URL on change (skip initial mount)
  useEffect(() => {
    if (!enabled) return;
    if (!mountedRef.current) return;

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      writeToUrl();
    }, debounceMs);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [enabled, writeToUrl, debounceMs]);

  // Read state from URL on mount
  useEffect(() => {
    if (!enabled) return;
    const urlState = readFromUrl();
    if (Object.keys(urlState).length > 0) {
      options.onStateFromUrl?.(urlState);
    }
    mountedRef.current = true;
    // Only run on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  return { readFromUrl, writeToUrl, isEnabled: enabled };
}
