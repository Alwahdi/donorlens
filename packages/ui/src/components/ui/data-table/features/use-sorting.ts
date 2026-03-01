'use client';

import { useState, useCallback } from 'react';
import type { SortingState, OnChangeFn } from '@tanstack/react-table';
import { DEFAULT_MAX_MULTI_SORT_COLUMNS } from '../core/constants';

// ---------------------------------------------------------------------------
// (1) Multi-column sorting hook
// ---------------------------------------------------------------------------

export interface UseSortingOptions {
  enableMultiSort?: boolean;
  maxMultiSortColumns?: number;
  initialSorting?: SortingState;
}

export interface UseSortingReturn {
  sorting: SortingState;
  onSortingChange: OnChangeFn<SortingState>;
  clearSorting: () => void;
}

export function useSorting(options: UseSortingOptions = {}): UseSortingReturn {
  const { initialSorting = [] } = options;
  const [sorting, setSorting] = useState<SortingState>(initialSorting);

  const maxCols = options.maxMultiSortColumns ?? DEFAULT_MAX_MULTI_SORT_COLUMNS;

  const onSortingChange: OnChangeFn<SortingState> = useCallback(
    (updater) => {
      setSorting((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        // Enforce max multi-sort columns
        if (!options.enableMultiSort) return next.slice(0, 1);
        return next.slice(0, maxCols);
      });
    },
    [options.enableMultiSort, maxCols]
  );

  const clearSorting = useCallback(() => setSorting([]), []);

  return { sorting, onSortingChange, clearSorting };
}
