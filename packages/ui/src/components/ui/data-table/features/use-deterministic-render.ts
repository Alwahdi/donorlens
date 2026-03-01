'use client';

import { useMemo, useRef } from 'react';
import type { RowWithId } from '../types';

// ---------------------------------------------------------------------------
// (27) Stable keys, no layout shifts hook
// ---------------------------------------------------------------------------

export interface UseDeterministicRenderOptions<TData extends RowWithId> {
  data: TData[];
  getRowId: (row: TData) => string;
}

export interface UseDeterministicRenderReturn {
  /** Stable key for a row by index, using row ID as the stable key */
  getRowKey: (index: number) => string;
  /** Whether data has changed since last render (for animation decisions) */
  hasDataChanged: boolean;
  /** Total row count (for skeleton/layout stability) */
  rowCount: number;
}

export function useDeterministicRender<TData extends RowWithId>(
  options: UseDeterministicRenderOptions<TData>
): UseDeterministicRenderReturn {
  const { data, getRowId } = options;
  const previousDataRef = useRef<TData[]>([]);
  const previousIdsRef = useRef<string[]>([]);

  const currentIds = useMemo(() => data.map(getRowId), [data, getRowId]);

  const hasDataChanged = useMemo(() => {
    const prevIds = previousIdsRef.current;
    if (prevIds.length !== currentIds.length) return true;
    for (let i = 0; i < currentIds.length; i++) {
      if (currentIds[i] !== prevIds[i]) return true;
    }
    return false;
  }, [currentIds]);

  // Update refs after comparison
  useMemo(() => {
    previousDataRef.current = data;
    previousIdsRef.current = currentIds;
  }, [data, currentIds]);

  const getRowKey = useMemo(
    () => (index: number) => {
      if (index < currentIds.length) return currentIds[index];
      return `__placeholder-${index}`;
    },
    [currentIds]
  );

  return { getRowKey, hasDataChanged, rowCount: data.length };
}
