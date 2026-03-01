'use client';

import { useEffect, useCallback } from 'react';
import type { DataTableViewState } from '../types';
import { encodeViewStateToParams, decodeParamsToViewState } from '../utils/url-serializer';

// ---------------------------------------------------------------------------
// (15) URL-addressable search params sync hook
// ---------------------------------------------------------------------------

export interface UseUrlStateOptions {
  /** URL search params prefix. If undefined, URL sync is disabled */
  urlStateKey?: string;
  /** Current view state to sync to URL */
  viewState: DataTableViewState;
  /** Callback to apply state from URL */
  onStateFromUrl?: (state: Partial<DataTableViewState>) => void;
}

export interface UseUrlStateReturn {
  /** Read state from current URL */
  readFromUrl: () => Partial<DataTableViewState>;
  /** Write current state to URL */
  writeToUrl: () => void;
  isEnabled: boolean;
}

export function useUrlState(options: UseUrlStateOptions): UseUrlStateReturn {
  const { urlStateKey, viewState } = options;
  const isEnabled = !!urlStateKey;

  const readFromUrl = useCallback(() => {
    if (!isEnabled || typeof window === 'undefined') return {};
    const params = new URLSearchParams(window.location.search);
    return decodeParamsToViewState(params, urlStateKey);
  }, [isEnabled, urlStateKey]);

  const writeToUrl = useCallback(() => {
    if (!isEnabled || typeof window === 'undefined') return;
    const params = encodeViewStateToParams(viewState, urlStateKey);
    const newUrl = new URL(window.location.href);
    // Clear existing dt_ params
    const keysToDelete: string[] = [];
    newUrl.searchParams.forEach((_, key) => {
      if (key.startsWith(`${urlStateKey}_`)) keysToDelete.push(key);
    });
    keysToDelete.forEach((key) => newUrl.searchParams.delete(key));
    // Set new params
    params.forEach((value, key) => newUrl.searchParams.set(key, value));
    window.history.replaceState(null, '', newUrl.toString());
  }, [isEnabled, urlStateKey, viewState]);

  // Sync state to URL on change
  useEffect(() => {
    if (!isEnabled) return;
    writeToUrl();
  }, [isEnabled, writeToUrl]);

  // Read state from URL on mount
  useEffect(() => {
    if (!isEnabled) return;
    const urlState = readFromUrl();
    if (Object.keys(urlState).length > 0) {
      options.onStateFromUrl?.(urlState);
    }
    // Only run on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEnabled]);

  return { readFromUrl, writeToUrl, isEnabled };
}
