'use client';

import { useState, useCallback, useMemo } from 'react';
import type { ListQueryParams } from '@dl/shared';

interface UsePaginationOptions {
  initialPage?: number;
  initialLimit?: number;
  initialSortBy?: string;
  initialSortOrder?: 'asc' | 'desc';
}

interface UsePaginationReturn {
  page: number;
  limit: number;
  sortBy: string | undefined;
  sortOrder: 'asc' | 'desc';
  offset: number;
  setPage: (page: number) => void;
  setLimit: (limit: number) => void;
  setSortBy: (sortBy: string | undefined) => void;
  setSortOrder: (sortOrder: 'asc' | 'desc') => void;
  setSort: (sortBy: string | undefined, sortOrder?: 'asc' | 'desc') => void;
  nextPage: () => void;
  prevPage: () => void;
  reset: () => void;
  queryParams: ListQueryParams;
}

/**
 * Hook to manage pagination state for API queries
 */
export function usePagination(options: UsePaginationOptions = {}): UsePaginationReturn {
  const { initialPage = 1, initialLimit = 20, initialSortBy, initialSortOrder = 'desc' } = options;

  const [page, setPage] = useState(initialPage);
  const [limit, setLimit] = useState(initialLimit);
  const [sortBy, setSortBy] = useState<string | undefined>(initialSortBy);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>(initialSortOrder);

  const offset = useMemo(() => (page - 1) * limit, [page, limit]);

  const setSort = useCallback((newSortBy: string | undefined, newSortOrder?: 'asc' | 'desc') => {
    setSortBy(newSortBy);
    if (newSortOrder) {
      setSortOrder(newSortOrder);
    }
  }, []);

  const nextPage = useCallback(() => {
    setPage((prev) => prev + 1);
  }, []);

  const prevPage = useCallback(() => {
    setPage((prev) => Math.max(1, prev - 1));
  }, []);

  const reset = useCallback(() => {
    setPage(initialPage);
    setLimit(initialLimit);
    setSortBy(initialSortBy);
    setSortOrder(initialSortOrder);
  }, [initialPage, initialLimit, initialSortBy, initialSortOrder]);

  const queryParams = useMemo<ListQueryParams>(
    () => ({
      page,
      limit,
      sortBy,
      sortOrder,
    }),
    [page, limit, sortBy, sortOrder]
  );

  return {
    page,
    limit,
    sortBy,
    sortOrder,
    offset,
    setPage,
    setLimit,
    setSortBy,
    setSortOrder,
    setSort,
    nextPage,
    prevPage,
    reset,
    queryParams,
  };
}
