'use client';

import { useState, useCallback } from 'react';
import type { PaginationState, OnChangeFn } from '@tanstack/react-table';
import { DEFAULT_PAGE_SIZE, DEFAULT_PAGE_SIZE_OPTIONS } from '../core/constants';

// ---------------------------------------------------------------------------
// (5) Pagination hook
// ---------------------------------------------------------------------------

export interface UseTablePaginationOptions {
  initialPageIndex?: number;
  initialPageSize?: number;
  pageSizeOptions?: number[];
  totalRows?: number;
  onPaginationChange?: (state: { pageIndex: number; pageSize: number }) => void;
}

export interface UseTablePaginationReturn {
  pagination: PaginationState;
  onPaginationChange: OnChangeFn<PaginationState>;
  pageSizeOptions: number[];
  pageCount: number | undefined;
  goToPage: (pageIndex: number) => void;
  nextPage: () => void;
  previousPage: () => void;
  setPageSize: (pageSize: number) => void;
  isManualPagination: boolean;
}

export function useTablePagination(
  options: UseTablePaginationOptions = {}
): UseTablePaginationReturn {
  const {
    initialPageIndex = 0,
    initialPageSize = DEFAULT_PAGE_SIZE,
    pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
    totalRows,
  } = options;

  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: initialPageIndex,
    pageSize: initialPageSize,
  });

  const isManualPagination = totalRows !== undefined;

  const pageCount = isManualPagination ? Math.ceil(totalRows / pagination.pageSize) : undefined;

  const onPaginationChange: OnChangeFn<PaginationState> = useCallback(
    (updater) => {
      setPagination((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        options.onPaginationChange?.(next);
        return next;
      });
    },
    [options.onPaginationChange]
  );

  const goToPage = useCallback((pageIndex: number) => {
    setPagination((prev) => ({ ...prev, pageIndex }));
  }, []);

  const nextPage = useCallback(() => {
    setPagination((prev) => ({ ...prev, pageIndex: prev.pageIndex + 1 }));
  }, []);

  const previousPage = useCallback(() => {
    setPagination((prev) => ({ ...prev, pageIndex: Math.max(0, prev.pageIndex - 1) }));
  }, []);

  const setPageSize = useCallback((pageSize: number) => {
    setPagination((prev) => ({ ...prev, pageSize, pageIndex: 0 }));
  }, []);

  return {
    pagination,
    onPaginationChange,
    pageSizeOptions,
    pageCount,
    goToPage,
    nextPage,
    previousPage,
    setPageSize,
    isManualPagination,
  };
}
