'use client';

import { useState, useCallback, useEffect } from 'react';
import type { VisibilityState, OnChangeFn } from '@tanstack/react-table';

// ---------------------------------------------------------------------------
// (4) Column show/hide/reorder/persist hook
// ---------------------------------------------------------------------------

export interface UseColumnVisibilityOptions {
  /** localStorage key for persisting column visibility */
  persistenceKey?: string;
  initialVisibility?: VisibilityState;
}

export interface UseColumnVisibilityReturn {
  columnVisibility: VisibilityState;
  onColumnVisibilityChange: OnChangeFn<VisibilityState>;
  toggleColumn: (columnId: string) => void;
  showColumn: (columnId: string) => void;
  hideColumn: (columnId: string) => void;
  resetVisibility: () => void;
}

export function useColumnVisibility(
  options: UseColumnVisibilityOptions = {}
): UseColumnVisibilityReturn {
  const { persistenceKey, initialVisibility = {} } = options;

  // Load from localStorage if key provided
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>(() => {
    if (persistenceKey && typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem(`dt-cols-${persistenceKey}`);
        if (stored) return JSON.parse(stored) as VisibilityState;
      } catch (err) {
        console.warn('Failed to parse column visibility from localStorage:', err);
      }
    }
    return initialVisibility;
  });

  // Persist to localStorage on change
  useEffect(() => {
    if (persistenceKey && typeof window !== 'undefined') {
      localStorage.setItem(`dt-cols-${persistenceKey}`, JSON.stringify(columnVisibility));
    }
  }, [columnVisibility, persistenceKey]);

  const onColumnVisibilityChange: OnChangeFn<VisibilityState> = useCallback((updater) => {
    setColumnVisibility((prev) => (typeof updater === 'function' ? updater(prev) : updater));
  }, []);

  const toggleColumn = useCallback((columnId: string) => {
    setColumnVisibility((prev) => ({
      ...prev,
      [columnId]: prev[columnId] === false,
    }));
  }, []);

  const showColumn = useCallback((columnId: string) => {
    setColumnVisibility((prev) => ({ ...prev, [columnId]: true }));
  }, []);

  const hideColumn = useCallback((columnId: string) => {
    setColumnVisibility((prev) => ({ ...prev, [columnId]: false }));
  }, []);

  const resetVisibility = useCallback(() => {
    setColumnVisibility(initialVisibility);
  }, [initialVisibility]);

  return {
    columnVisibility,
    onColumnVisibilityChange,
    toggleColumn,
    showColumn,
    hideColumn,
    resetVisibility,
  };
}
