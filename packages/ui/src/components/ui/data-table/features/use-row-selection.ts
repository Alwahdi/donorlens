'use client';

import { useState, useCallback, useMemo } from 'react';
import type { RowSelectionState, OnChangeFn } from '@tanstack/react-table';
import type { SelectionMode, RowWithId } from '../types';

// ---------------------------------------------------------------------------
// (6) Single/multi/range selection hook
// ---------------------------------------------------------------------------

export interface UseRowSelectionOptions<TData extends RowWithId> {
  mode?: SelectionMode;
  onSelectionChange?: (selectedIds: string[]) => void;
  data: TData[];
}

export interface UseRowSelectionReturn {
  rowSelection: RowSelectionState;
  onRowSelectionChange: OnChangeFn<RowSelectionState>;
  selectedIds: string[];
  selectedCount: number;
  clearSelection: () => void;
  selectAll: (ids: string[]) => void;
  toggleRow: (rowId: string) => void;
  isSelected: (rowId: string) => boolean;
}

export function useRowSelection<TData extends RowWithId>(
  options: UseRowSelectionOptions<TData>
): UseRowSelectionReturn {
  const { mode = 'multi' } = options;
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});

  const onRowSelectionChange: OnChangeFn<RowSelectionState> = useCallback(
    (updater) => {
      setRowSelection((prev) => {
        let next = typeof updater === 'function' ? updater(prev) : updater;
        // In single mode, only keep the most recently selected row
        if (mode === 'single') {
          const newKeys = Object.keys(next).filter((k) => next[k] && !prev[k]);
          if (newKeys.length > 0) {
            next = { [newKeys[newKeys.length - 1]]: true };
          }
        }
        const ids = Object.keys(next).filter((k) => next[k]);
        options.onSelectionChange?.(ids);
        return next;
      });
    },
    [mode, options.onSelectionChange]
  );

  const selectedIds = useMemo(
    () => Object.keys(rowSelection).filter((k) => rowSelection[k]),
    [rowSelection]
  );

  const clearSelection = useCallback(() => {
    setRowSelection({});
    options.onSelectionChange?.([]);
  }, [options.onSelectionChange]);

  const selectAll = useCallback(
    (ids: string[]) => {
      const next: RowSelectionState = {};
      for (const id of ids) next[id] = true;
      setRowSelection(next);
      options.onSelectionChange?.(ids);
    },
    [options.onSelectionChange]
  );

  const toggleRow = useCallback(
    (rowId: string) => {
      setRowSelection((prev) => {
        if (mode === 'single') {
          const isSelected = prev[rowId];
          const next = isSelected ? {} : { [rowId]: true };
          options.onSelectionChange?.(isSelected ? [] : [rowId]);
          return next;
        }
        const next = { ...prev, [rowId]: !prev[rowId] };
        if (!next[rowId]) delete next[rowId];
        options.onSelectionChange?.(Object.keys(next).filter((k) => next[k]));
        return next;
      });
    },
    [mode, options.onSelectionChange]
  );

  const isSelected = useCallback((rowId: string) => rowSelection[rowId] === true, [rowSelection]);

  return {
    rowSelection,
    onRowSelectionChange,
    selectedIds,
    selectedCount: selectedIds.length,
    clearSelection,
    selectAll,
    toggleRow,
    isSelected,
  };
}
