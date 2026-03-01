'use client';

import { useState, useCallback } from 'react';

// ---------------------------------------------------------------------------
// (8) Keyboard cursor (independent of selection) hook
// ---------------------------------------------------------------------------

export interface UseRowFocusOptions {
  enabled?: boolean;
}

export interface UseRowFocusReturn {
  focusedRowId: string | null;
  setFocusedRow: (rowId: string | null) => void;
  moveFocusUp: (rowIds: string[]) => void;
  moveFocusDown: (rowIds: string[]) => void;
  moveFocusToFirst: (rowIds: string[]) => void;
  moveFocusToLast: (rowIds: string[]) => void;
  isFocused: (rowId: string) => boolean;
}

export function useRowFocus(options: UseRowFocusOptions = {}): UseRowFocusReturn {
  const { enabled = true } = options;
  const [focusedRowId, setFocusedRowId] = useState<string | null>(null);

  const setFocusedRow = useCallback(
    (rowId: string | null) => {
      if (!enabled) return;
      setFocusedRowId(rowId);
    },
    [enabled]
  );

  const moveFocusUp = useCallback(
    (rowIds: string[]) => {
      if (!enabled || rowIds.length === 0) return;
      setFocusedRowId((prev) => {
        if (!prev) return rowIds[0];
        const idx = rowIds.indexOf(prev);
        return idx > 0 ? rowIds[idx - 1] : rowIds[0];
      });
    },
    [enabled]
  );

  const moveFocusDown = useCallback(
    (rowIds: string[]) => {
      if (!enabled || rowIds.length === 0) return;
      setFocusedRowId((prev) => {
        if (!prev) return rowIds[0];
        const idx = rowIds.indexOf(prev);
        return idx < rowIds.length - 1 ? rowIds[idx + 1] : rowIds[rowIds.length - 1];
      });
    },
    [enabled]
  );

  const moveFocusToFirst = useCallback(
    (rowIds: string[]) => {
      if (!enabled || rowIds.length === 0) return;
      setFocusedRowId(rowIds[0]);
    },
    [enabled]
  );

  const moveFocusToLast = useCallback(
    (rowIds: string[]) => {
      if (!enabled || rowIds.length === 0) return;
      setFocusedRowId(rowIds[rowIds.length - 1]);
    },
    [enabled]
  );

  const isFocused = useCallback((rowId: string) => focusedRowId === rowId, [focusedRowId]);

  return {
    focusedRowId,
    setFocusedRow,
    moveFocusUp,
    moveFocusDown,
    moveFocusToFirst,
    moveFocusToLast,
    isFocused,
  };
}
