'use client';

import { useState, useCallback } from 'react';
import type { ColumnFiltersState, OnChangeFn } from '@tanstack/react-table';

// ---------------------------------------------------------------------------
// (2) Typed column filtering hook
// ---------------------------------------------------------------------------

export interface UseFilteringOptions {
  initialColumnFilters?: ColumnFiltersState;
}

export interface UseFilteringReturn {
  columnFilters: ColumnFiltersState;
  onColumnFiltersChange: OnChangeFn<ColumnFiltersState>;
  setColumnFilter: (columnId: string, value: unknown) => void;
  clearColumnFilter: (columnId: string) => void;
  clearAllFilters: () => void;
  hasActiveFilters: boolean;
}

export function useFiltering(options: UseFilteringOptions = {}): UseFilteringReturn {
  const { initialColumnFilters = [] } = options;
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>(initialColumnFilters);

  const onColumnFiltersChange: OnChangeFn<ColumnFiltersState> = useCallback((updater) => {
    setColumnFilters((prev) => (typeof updater === 'function' ? updater(prev) : updater));
  }, []);

  const setColumnFilter = useCallback((columnId: string, value: unknown) => {
    setColumnFilters((prev) => {
      const existing = prev.filter((f) => f.id !== columnId);
      if (value === undefined || value === null || value === '') return existing;
      return [...existing, { id: columnId, value }];
    });
  }, []);

  const clearColumnFilter = useCallback((columnId: string) => {
    setColumnFilters((prev) => prev.filter((f) => f.id !== columnId));
  }, []);

  const clearAllFilters = useCallback(() => setColumnFilters([]), []);

  return {
    columnFilters,
    onColumnFiltersChange,
    setColumnFilter,
    clearColumnFilter,
    clearAllFilters,
    hasActiveFilters: columnFilters.length > 0,
  };
}
