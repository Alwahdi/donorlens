'use client';

import { useCallback, useMemo } from 'react';
import type { ActionDef, BulkActionDef, RowWithId } from '../types';

// ---------------------------------------------------------------------------
// (10) Declarative action system hook
// ---------------------------------------------------------------------------

export interface UseActionsOptions<TData extends RowWithId> {
  actions?: ActionDef<TData>[];
  bulkActions?: BulkActionDef<TData>[];
}

export interface UseActionsReturn<TData extends RowWithId> {
  actions: ActionDef<TData>[];
  bulkActions: BulkActionDef<TData>[];
  getAvailableActions: (row: TData) => ActionDef<TData>[];
  getAvailableBulkActions: (selectedRows: TData[]) => BulkActionDef<TData>[];
  hasActions: boolean;
  hasBulkActions: boolean;
}

export function useActions<TData extends RowWithId>(
  options: UseActionsOptions<TData> = {}
): UseActionsReturn<TData> {
  const actions = options.actions ?? [];
  const bulkActions = options.bulkActions ?? [];

  const getAvailableActions = useCallback(
    (row: TData) => actions.filter((action) => !action.isAvailable || action.isAvailable(row)),
    [actions]
  );

  const getAvailableBulkActions = useCallback(
    (selectedRows: TData[]) =>
      bulkActions.filter(
        (action) => !action.minSelection || selectedRows.length >= action.minSelection
      ),
    [bulkActions]
  );

  const hasActions = useMemo(() => actions.length > 0, [actions]);
  const hasBulkActions = useMemo(() => bulkActions.length > 0, [bulkActions]);

  return {
    actions,
    bulkActions,
    getAvailableActions,
    getAvailableBulkActions,
    hasActions,
    hasBulkActions,
  };
}
