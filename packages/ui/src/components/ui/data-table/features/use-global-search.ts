'use client';

import { useState, useCallback, useMemo } from 'react';
import { tokenizeSearch } from '../utils/search-utils';

// ---------------------------------------------------------------------------
// (3) Tokenized global search hook
// ---------------------------------------------------------------------------

export interface UseGlobalSearchOptions {
  initialValue?: string;
  onGlobalFilterChange?: (value: string) => void;
  enableSearchHighlight?: boolean;
}

export interface UseGlobalSearchReturn {
  globalFilter: string;
  setGlobalFilter: (value: string) => void;
  clearSearch: () => void;
  searchTokens: string[];
  isSearching: boolean;
  enableSearchHighlight: boolean;
}

export function useGlobalSearch(options: UseGlobalSearchOptions = {}): UseGlobalSearchReturn {
  const [globalFilter, setGlobalFilterState] = useState(options.initialValue ?? '');

  const setGlobalFilter = useCallback(
    (value: string) => {
      setGlobalFilterState(value);
      options.onGlobalFilterChange?.(value);
    },
    [options.onGlobalFilterChange]
  );

  const clearSearch = useCallback(() => {
    setGlobalFilter('');
  }, [setGlobalFilter]);

  const searchTokens = useMemo(() => tokenizeSearch(globalFilter), [globalFilter]);
  const isSearching = globalFilter.trim().length > 0;

  return {
    globalFilter,
    setGlobalFilter,
    clearSearch,
    searchTokens,
    isSearching,
    enableSearchHighlight: options.enableSearchHighlight ?? false,
  };
}
