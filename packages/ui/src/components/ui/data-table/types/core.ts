import type { ComponentType, ReactNode } from 'react';
import type { ColumnDef, Table as TanStackTable } from '@tanstack/react-table';
import type { TypedColumnDef } from './columns';
import type { FilterGroup } from './filters';
import type { ActionDef, BulkActionDef } from './actions';
import type { SavedView } from './views';
import type { DataTablePlugin } from './plugins';

// ---------------------------------------------------------------------------
// Row constraint — all data must have an ID
// ---------------------------------------------------------------------------

export interface RowWithId {
  id: string | number;
}

// ---------------------------------------------------------------------------
// Density
// ---------------------------------------------------------------------------

export type DataTableDensity = 'compact' | 'normal' | 'spacious';

// ---------------------------------------------------------------------------
// Highlight rules
// ---------------------------------------------------------------------------

export interface HighlightRule<TData> {
  id: string;
  predicate: (row: TData) => boolean;
  className: string;
}

// ---------------------------------------------------------------------------
// Pagination state
// ---------------------------------------------------------------------------

export interface PaginationConfig {
  pageIndex: number;
  pageSize: number;
  pageSizeOptions?: number[];
}

// ---------------------------------------------------------------------------
// Main DataTable props
// ---------------------------------------------------------------------------

export interface DataTableProps<TData extends RowWithId> {
  // Required
  columns: (TypedColumnDef<TData> | ColumnDef<TData, any>)[];
  data: TData[];

  // Loading
  loading?: boolean;
  loadingRows?: number;

  // Sorting (1)
  enableMultiSort?: boolean;
  maxMultiSortColumns?: number;

  // Filtering (2)
  filterGroup?: FilterGroup;
  onFilterGroupChange?: (group: FilterGroup) => void;

  // Global Search (3)
  globalFilter?: string;
  onGlobalFilterChange?: (value: string) => void;
  enableSearchHighlight?: boolean;

  // Column Visibility (4)
  columnPreferenceKey?: string;

  // Column Manager (replaces simple column toggle)
  enableColumnManager?: boolean;

  // Pagination (5)
  pagination?: PaginationConfig;
  onPaginationChange?: (pagination: PaginationConfig) => void;
  totalRows?: number;

  // Virtualization (26)
  enableVirtualization?: boolean;

  // Selection (6)
  enableRowSelection?: boolean | ((row: TData) => boolean);
  selectionMode?: 'single' | 'multi';
  onSelectionChange?: (selectedIds: string[]) => void;

  // Focus (8)
  enableRowFocus?: boolean;

  // Highlighting (9)
  highlightedRows?: Set<string>;
  highlightRules?: HighlightRule<TData>[];

  // Actions (10, 11)
  actions?: ActionDef<TData>[];
  bulkActions?: BulkActionDef<TData>[];
  enableContextMenu?: boolean;

  // Editing (22, 23)
  enableInlineEditing?: boolean;
  onCellEdit?: (rowId: string, columnId: string, value: unknown) => void | Promise<void>;

  // URL state persistence (15)
  enableUrlState?: boolean;

  // Views (13-15)
  urlStateKey?: string;
  savedViews?: SavedView[];
  activeViewId?: string | null;
  onSelectView?: (viewId: string | null) => void;
  onSaveView?: (name: string, description?: string) => void;
  onUpdateView?: (viewId: string, state: Partial<DataTableViewState>) => void;
  onDeleteView?: (viewId: string) => void;
  onRenameView?: (viewId: string, name: string) => void;

  // Command Palette (16)
  enableCommandPalette?: boolean;

  // Keyboard (18)
  enableKeyboardNavigation?: boolean;

  // Export
  enableExport?: boolean;
  exportFilename?: string;

  // Plugins (24)
  plugins?: DataTablePlugin<TData>[];

  // Events
  onRowClick?: (row: TData) => void;
  onRowDoubleClick?: (row: TData) => void;
  onRowHover?: (row: TData) => void;

  // Display
  density?: DataTableDensity;
  emptyState?: ReactNode;
  entityName?: string;
  emptyIcon?: ComponentType<{ className?: string }>;
  ariaLabel?: string;
  toolbarLeft?: ReactNode;
  toolbarRight?: ReactNode;
}

// ---------------------------------------------------------------------------
// DataTable instance (returned by useDataTable)
// ---------------------------------------------------------------------------

export interface DataTableInstance<TData extends RowWithId> {
  table: TanStackTable<TData>;
  props: DataTableProps<TData>;

  // Computed state
  isFiltered: boolean;
  isEmpty: boolean;
  selectedRows: TData[];
  selectedIds: string[];
  focusedRowId: string | null;

  // Imperative methods
  clearAllFilters: () => void;
  clearSelection: () => void;
  selectAll: () => void;
  setFocusedRow: (rowId: string | null) => void;
  resetView: () => void;
}

// ---------------------------------------------------------------------------
// View state (aggregate of all visual state)
// ---------------------------------------------------------------------------

export interface DataTableViewState {
  sorting: { id: string; desc: boolean }[];
  columnFilters: { id: string; value: unknown }[];
  globalFilter: string;
  columnVisibility: Record<string, boolean>;
  columnOrder: string[];
  pagination: { pageIndex: number; pageSize: number };
}
