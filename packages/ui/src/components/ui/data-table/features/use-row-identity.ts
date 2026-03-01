'use client';

import { useCallback } from 'react';
import type { RowWithId } from '../types';

// ---------------------------------------------------------------------------
// (7) Stable row ID resolution hook
// ---------------------------------------------------------------------------

export interface UseRowIdentityOptions<TData extends RowWithId> {
  /** Custom row ID resolver. Defaults to `row.id` */
  getRowId?: (row: TData) => string;
}

export interface UseRowIdentityReturn<TData extends RowWithId> {
  getRowId: (row: TData) => string;
}

export function useRowIdentity<TData extends RowWithId>(
  options: UseRowIdentityOptions<TData> = {}
): UseRowIdentityReturn<TData> {
  const getRowId = useCallback(
    (row: TData) => {
      if (options.getRowId) return options.getRowId(row);
      return String(row.id);
    },
    [options.getRowId]
  );

  return { getRowId };
}
