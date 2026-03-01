'use client';

import { useImperativeHandle } from 'react';
import type { DataTableInstance, RowWithId } from '../types';

// ---------------------------------------------------------------------------
// (25) Imperative handle API hook
// ---------------------------------------------------------------------------

export interface DataTableHandle<TData extends RowWithId> {
  clearAllFilters: () => void;
  clearSelection: () => void;
  selectAll: () => void;
  setFocusedRow: (rowId: string | null) => void;
  resetView: () => void;
  getSelectedRows: () => TData[];
  getSelectedIds: () => string[];
}

export interface UseExternalControlOptions<TData extends RowWithId> {
  ref: React.Ref<DataTableHandle<TData>> | undefined;
  instance: DataTableInstance<TData>;
}

export function useExternalControl<TData extends RowWithId>(
  options: UseExternalControlOptions<TData>
): void {
  const { ref, instance } = options;

  useImperativeHandle(
    ref,
    () => ({
      clearAllFilters: instance.clearAllFilters,
      clearSelection: instance.clearSelection,
      selectAll: instance.selectAll,
      setFocusedRow: instance.setFocusedRow,
      resetView: instance.resetView,
      getSelectedRows: () => instance.selectedRows,
      getSelectedIds: () => instance.selectedIds,
    }),
    [instance]
  );
}
