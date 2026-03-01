'use client';

import { useCallback, useEffect } from 'react';
import { KEYS, isModKey, isShiftKey } from '../utils/keyboard-utils';

// ---------------------------------------------------------------------------
// (18) Full keyboard navigation hook
// ---------------------------------------------------------------------------

export interface UseKeyboardNavigationOptions {
  enabled?: boolean;
  tableRef: React.RefObject<HTMLTableElement | null>;
  rowIds: string[];
  focusedRowId: string | null;
  onFocusChange: (rowId: string | null) => void;
  onToggleSelection?: (rowId: string) => void;
  onRangeSelect?: (fromId: string, toId: string) => void;
  onAction?: (rowId: string) => void;
  onSelectAll?: () => void;
  onSearch?: () => void;
}

export function useKeyboardNavigation(options: UseKeyboardNavigationOptions): void {
  const {
    enabled = true,
    tableRef,
    rowIds,
    focusedRowId,
    onFocusChange,
    onToggleSelection,
    onAction,
    onSelectAll,
    onSearch,
  } = options;

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (!enabled) return;

      const target = event.target as HTMLElement;
      // Don't capture keys when focused on input elements
      if (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT'
      ) {
        return;
      }

      const currentIndex = focusedRowId ? rowIds.indexOf(focusedRowId) : -1;

      switch (event.key) {
        case KEYS.ARROW_DOWN: {
          event.preventDefault();
          const nextIndex = Math.min(currentIndex + 1, rowIds.length - 1);
          onFocusChange(rowIds[nextIndex] ?? null);
          if (isShiftKey(event) && onToggleSelection && rowIds[nextIndex]) {
            onToggleSelection(rowIds[nextIndex]);
          }
          break;
        }
        case KEYS.ARROW_UP: {
          event.preventDefault();
          const prevIndex = Math.max(currentIndex - 1, 0);
          onFocusChange(rowIds[prevIndex] ?? null);
          if (isShiftKey(event) && onToggleSelection && rowIds[prevIndex]) {
            onToggleSelection(rowIds[prevIndex]);
          }
          break;
        }
        case KEYS.HOME: {
          event.preventDefault();
          onFocusChange(rowIds[0] ?? null);
          break;
        }
        case KEYS.END: {
          event.preventDefault();
          onFocusChange(rowIds[rowIds.length - 1] ?? null);
          break;
        }
        case KEYS.SPACE: {
          if (focusedRowId && onToggleSelection) {
            event.preventDefault();
            onToggleSelection(focusedRowId);
          }
          break;
        }
        case KEYS.ENTER: {
          if (focusedRowId && onAction) {
            event.preventDefault();
            onAction(focusedRowId);
          }
          break;
        }
        case KEYS.A: {
          if (isModKey(event) && onSelectAll) {
            event.preventDefault();
            onSelectAll();
          }
          break;
        }
        case KEYS.F:
        case KEYS.K: {
          if (isModKey(event) && onSearch) {
            event.preventDefault();
            onSearch();
          }
          break;
        }
        case KEYS.ESCAPE: {
          onFocusChange(null);
          break;
        }
      }
    },
    [
      enabled,
      focusedRowId,
      rowIds,
      onFocusChange,
      onToggleSelection,
      onAction,
      onSelectAll,
      onSearch,
    ]
  );

  useEffect(() => {
    const el = tableRef.current;
    if (!enabled || !el) return;

    const container = el.closest('[data-datatable]') ?? el;
    container.addEventListener('keydown', handleKeyDown as EventListener);
    return () => container.removeEventListener('keydown', handleKeyDown as EventListener);
  }, [enabled, tableRef, handleKeyDown]);
}
