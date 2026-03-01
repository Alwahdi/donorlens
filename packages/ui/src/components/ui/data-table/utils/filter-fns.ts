import type { FilterFn } from '@tanstack/react-table';

// ---------------------------------------------------------------------------
// Date range filter (legacy compatible)
// ---------------------------------------------------------------------------

export const dateRangeFilter: FilterFn<unknown> = (row, columnId, filterValue) => {
  if (!filterValue || (!filterValue.from && !filterValue.to)) return true;
  const cellValue = row.getValue(columnId) as string;
  if (!cellValue) return false;

  const date = new Date(cellValue);
  const from = filterValue.from ? new Date(filterValue.from) : null;
  const to = filterValue.to ? new Date(filterValue.to) : null;

  if (from && to) return date >= from && date <= to;
  if (from) return date >= from;
  if (to) return date <= to;
  return true;
};

// ---------------------------------------------------------------------------
// Number range filter
// ---------------------------------------------------------------------------

export const numberRangeFilter: FilterFn<unknown> = (row, columnId, filterValue) => {
  if (!filterValue) return true;
  const { min, max } = filterValue as { min?: number; max?: number };
  if (min === undefined && max === undefined) return true;

  const cellValue = row.getValue(columnId) as number;
  if (cellValue === null || cellValue === undefined) return false;

  if (min !== undefined && max !== undefined) return cellValue >= min && cellValue <= max;
  if (min !== undefined) return cellValue >= min;
  if (max !== undefined) return cellValue <= max;
  return true;
};

// ---------------------------------------------------------------------------
// Case-insensitive text filter
// ---------------------------------------------------------------------------

export const textFilter: FilterFn<unknown> = (row, columnId, filterValue) => {
  if (!filterValue) return true;
  const search = String(filterValue).toLowerCase();
  const cellValue = row.getValue(columnId);
  if (cellValue === null || cellValue === undefined) return false;
  return String(cellValue).toLowerCase().includes(search);
};

// ---------------------------------------------------------------------------
// Select filter (exact match)
// ---------------------------------------------------------------------------

export const selectFilter: FilterFn<unknown> = (row, columnId, filterValue) => {
  if (!filterValue || filterValue === '') return true;
  const cellValue = row.getValue(columnId);
  if (Array.isArray(filterValue)) {
    return filterValue.includes(String(cellValue));
  }
  return String(cellValue) === String(filterValue);
};

// ---------------------------------------------------------------------------
// Boolean filter
// ---------------------------------------------------------------------------

export const booleanFilter: FilterFn<unknown> = (row, columnId, filterValue) => {
  if (filterValue === undefined || filterValue === null) return true;
  const cellValue = row.getValue(columnId);
  return Boolean(cellValue) === Boolean(filterValue);
};

// ---------------------------------------------------------------------------
// Global fuzzy text search across all searchable columns
// ---------------------------------------------------------------------------

export const globalFuzzyFilter: FilterFn<unknown> = (row, _columnId, filterValue) => {
  if (!filterValue || String(filterValue).trim() === '') return true;
  const search = String(filterValue).toLowerCase();
  const tokens = search.split(/\s+/).filter(Boolean);

  // Check all visible columns
  const allColumns = row.getAllCells();
  for (const token of tokens) {
    let found = false;
    for (const cell of allColumns) {
      const meta = cell.column.columnDef.meta;
      if (meta?.searchable === false) continue;
      const value = cell.getValue();
      if (value !== null && value !== undefined && String(value).toLowerCase().includes(token)) {
        found = true;
        break;
      }
    }
    if (!found) return false;
  }
  return true;
};

// ---------------------------------------------------------------------------
// Registry of custom filter functions for TanStack Table
// ---------------------------------------------------------------------------

export const customFilterFns = {
  dateRange: dateRangeFilter,
  numberRange: numberRangeFilter,
  text: textFilter,
  select: selectFilter,
  boolean: booleanFilter,
  globalFuzzy: globalFuzzyFilter,
} as const;
