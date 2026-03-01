import type { ColumnDef, FilterFn } from '@tanstack/react-table';
import type { ZodType } from 'zod';
import type { RowWithId } from './core';

// Re-export TanStack types for convenience
export type { ColumnDef } from '@tanstack/react-table';

// ---------------------------------------------------------------------------
// Semantic column types — drives auto-behavior (filter, sort, format)
// ---------------------------------------------------------------------------

export type ColumnSemanticType =
  | 'text'
  | 'number'
  | 'currency'
  | 'date'
  | 'datetime'
  | 'boolean'
  | 'enum'
  | 'email'
  | 'avatar'
  | 'badge'
  | 'progress'
  | 'actions'
  | 'selection';

// ---------------------------------------------------------------------------
// Column metadata — extends TanStack's ColumnMeta
// ---------------------------------------------------------------------------

export interface TypedColumnMeta {
  /** Semantic type — drives default filter, sort, format, and search behavior */
  type?: ColumnSemanticType;
  /** Whether this column can be filtered. Default: inferred from type */
  filterable?: boolean;
  /** Whether this column is included in global search. Default: inferred from type */
  searchable?: boolean;
  /** Weight for global search scoring. Default: 1 */
  searchWeight?: number;
  /** Whether this column supports inline editing */
  editable?: boolean;
  /** Zod schema for edit validation */
  editValidation?: ZodType<unknown>;
  /** Sticky positioning */
  sticky?: 'left' | 'right';
  /** Filter options for enum/select type columns */
  filterOptions?: { label: string; value: string }[];
  /** Custom format function for display */
  formatValue?: (value: unknown) => string;
  /** Currency code for currency type columns */
  currencyCode?: string;
  /** Legacy: explicit filter type override (text, select, date, number) */
  filterType?: 'text' | 'select' | 'date' | 'number';
  /** Tooltip text to display next to the column header */
  tooltip?: string;
}

// ---------------------------------------------------------------------------
// TypedColumnDef — extends TanStack ColumnDef with our meta
// ---------------------------------------------------------------------------

export type TypedColumnDef<TData extends RowWithId, TValue = unknown> = ColumnDef<TData, TValue> & {
  meta?: TypedColumnMeta;
};

// ---------------------------------------------------------------------------
// Augment TanStack's ColumnMeta interface
// ---------------------------------------------------------------------------

declare module '@tanstack/react-table' {
  interface ColumnMeta<TData extends unknown, TValue> extends TypedColumnMeta {}

  interface FilterFns {
    dateRange: FilterFn<unknown>;
    numberRange: FilterFn<unknown>;
    text: FilterFn<unknown>;
    select: FilterFn<unknown>;
    boolean: FilterFn<unknown>;
    globalFuzzy: FilterFn<unknown>;
  }
}
