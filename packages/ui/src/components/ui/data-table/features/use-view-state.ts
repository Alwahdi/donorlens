'use client';

import { useMemo } from 'react';
import type {
  SortingState,
  ColumnFiltersState,
  VisibilityState,
  PaginationState,
} from '@tanstack/react-table';
import type { DataTableViewState } from '../types';

// ---------------------------------------------------------------------------
// (13) Aggregate view state hook
// ---------------------------------------------------------------------------

export interface UseViewStateOptions {
  sorting: SortingState;
  columnFilters: ColumnFiltersState;
  globalFilter: string;
  columnVisibility: VisibilityState;
  columnOrder?: string[];
  pagination?: PaginationState;
}

export interface UseViewStateReturn {
  viewState: DataTableViewState;
  isDefaultView: boolean;
}

export function useViewState(options: UseViewStateOptions): UseViewStateReturn {
  const viewState: DataTableViewState = useMemo(
    () => ({
      sorting: options.sorting.map((s) => ({ id: s.id, desc: s.desc })),
      columnFilters: options.columnFilters.map((f) => ({ id: f.id, value: f.value })),
      globalFilter: options.globalFilter,
      columnVisibility: { ...options.columnVisibility },
      columnOrder: options.columnOrder ?? [],
      pagination: options.pagination
        ? { pageIndex: options.pagination.pageIndex, pageSize: options.pagination.pageSize }
        : { pageIndex: 0, pageSize: 10 },
    }),
    [
      options.sorting,
      options.columnFilters,
      options.globalFilter,
      options.columnVisibility,
      options.columnOrder,
      options.pagination,
    ]
  );

  const isDefaultView = useMemo(
    () =>
      options.sorting.length === 0 &&
      options.columnFilters.length === 0 &&
      options.globalFilter === '' &&
      Object.keys(options.columnVisibility).length === 0,
    [options.sorting, options.columnFilters, options.globalFilter, options.columnVisibility]
  );

  return { viewState, isDefaultView };
}
