'use client';

import { useState, useEffect, useCallback } from 'react';

// ---------------------------------------------------------------------------
// Keyboard navigation hook for DataTable
// ---------------------------------------------------------------------------
// Usage: rows should render `data-row-index={index}` on each <tr> element.
// The focused row receives a `data-focused="true"` attribute for CSS styling.
// ---------------------------------------------------------------------------

interface UseDataTableKeyboardOptions {
  tableRef: React.RefObject<HTMLTableElement | null>;
  rowCount: number;
  onRowActivate?: (rowIndex: number) => void;
  onSearch?: () => void;
}

export function useDataTableKeyboard({
  tableRef,
  rowCount,
  onRowActivate,
  onSearch,
}: UseDataTableKeyboardOptions) {
  const [focusedRowIndex, setFocusedRowIndex] = useState<number | null>(null);

  const clamp = useCallback((idx: number) => Math.max(0, Math.min(idx, rowCount - 1)), [rowCount]);

  // Apply data-focused attribute to the correct row
  useEffect(() => {
    const table = tableRef.current;
    if (!table) return;

    const rows = table.querySelectorAll<HTMLTableRowElement>('tr[data-row-index]');
    rows.forEach((row) => {
      const idx = Number(row.getAttribute('data-row-index'));
      if (idx === focusedRowIndex) {
        row.setAttribute('data-focused', 'true');
      } else {
        row.removeAttribute('data-focused');
      }
    });
  }, [focusedRowIndex, tableRef]);

  useEffect(() => {
    const table = tableRef.current;
    if (!table) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept when typing in an input/textarea inside the table
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          setFocusedRowIndex((prev) => (prev === null ? 0 : clamp(prev + 1)));
          break;
        case 'ArrowUp':
          e.preventDefault();
          setFocusedRowIndex((prev) => (prev === null ? rowCount - 1 : clamp(prev - 1)));
          break;
        case 'Home':
          e.preventDefault();
          setFocusedRowIndex(0);
          break;
        case 'End':
          e.preventDefault();
          setFocusedRowIndex(rowCount - 1);
          break;
        case 'Enter':
          if (focusedRowIndex !== null) {
            e.preventDefault();
            onRowActivate?.(focusedRowIndex);
          }
          break;
        case ' ':
          if (focusedRowIndex !== null) {
            e.preventDefault();
            const row = table.querySelector<HTMLTableRowElement>(
              `tr[data-row-index="${focusedRowIndex}"]`
            );
            row?.querySelector<HTMLInputElement>('input[type="checkbox"]')?.click();
          }
          break;
        case 'Escape':
          setFocusedRowIndex(null);
          break;
        case '/':
          if (!e.ctrlKey && !e.metaKey) {
            e.preventDefault();
            onSearch?.();
          }
          break;
        case 'k':
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            onSearch?.();
          }
          break;
      }
    };

    table.addEventListener('keydown', handleKeyDown);
    return () => table.removeEventListener('keydown', handleKeyDown);
  }, [tableRef, rowCount, focusedRowIndex, clamp, onRowActivate, onSearch]);

  return { focusedRowIndex, setFocusedRowIndex };
}
