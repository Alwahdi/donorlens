import type { SortingFn } from '@tanstack/react-table';

// ---------------------------------------------------------------------------
// Case-insensitive text sort
// ---------------------------------------------------------------------------

export const textSort: SortingFn<unknown> = (rowA, rowB, columnId) => {
  const a = String(rowA.getValue(columnId) ?? '').toLowerCase();
  const b = String(rowB.getValue(columnId) ?? '').toLowerCase();
  return a.localeCompare(b);
};

// ---------------------------------------------------------------------------
// Numeric sort (handles nulls)
// ---------------------------------------------------------------------------

export const numericSort: SortingFn<unknown> = (rowA, rowB, columnId) => {
  const a = rowA.getValue(columnId) as number | null | undefined;
  const b = rowB.getValue(columnId) as number | null | undefined;
  if (a == null && b == null) return 0;
  if (a == null) return -1;
  if (b == null) return 1;
  return a - b;
};

// ---------------------------------------------------------------------------
// Date sort (handles nulls and various formats)
// ---------------------------------------------------------------------------

export const dateSort: SortingFn<unknown> = (rowA, rowB, columnId) => {
  const a = rowA.getValue(columnId) as string | Date | null | undefined;
  const b = rowB.getValue(columnId) as string | Date | null | undefined;
  if (!a && !b) return 0;
  if (!a) return -1;
  if (!b) return 1;
  const dateA = a instanceof Date ? a.getTime() : new Date(a).getTime();
  const dateB = b instanceof Date ? b.getTime() : new Date(b).getTime();
  return dateA - dateB;
};

// ---------------------------------------------------------------------------
// Boolean sort (true first)
// ---------------------------------------------------------------------------

export const booleanSort: SortingFn<unknown> = (rowA, rowB, columnId) => {
  const a = Boolean(rowA.getValue(columnId));
  const b = Boolean(rowB.getValue(columnId));
  if (a === b) return 0;
  return a ? -1 : 1;
};

// ---------------------------------------------------------------------------
// Registry of custom sort functions
// ---------------------------------------------------------------------------

export const customSortFns = {
  text: textSort,
  numeric: numericSort,
  date: dateSort,
  boolean: booleanSort,
} as const;
