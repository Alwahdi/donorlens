// ===========================================================================
// @dl/ui DataTable — modular, ground-up redesign
// ===========================================================================

// Types
export * from './types';

// Legacy backward-compatible type aliases
export type { LegacyFilterType as ColumnFilterType } from './types/filters';
export type { LegacyColumnFilterMeta as ColumnFilterMeta } from './types/filters';

// Core
export { useDataTable } from './core/use-data-table';
export { DataTableProvider, useDataTableContext } from './core/data-table-context';
export { buildColumns, getRowId } from './core/create-data-table-config';
export {
  DEFAULT_PAGE_SIZE,
  DEFAULT_PAGE_SIZE_OPTIONS,
  DEFAULT_LOADING_ROWS,
  DEFAULT_MAX_MULTI_SORT_COLUMNS,
  DEFAULT_DENSITY,
  DENSITY_CLASSES,
  SELECTION_COLUMN_ID,
  ACTIONS_COLUMN_ID,
  ROW_ANIMATION_DELAY_MS,
  SKELETON_ANIMATION_DELAY_MS,
} from './core/constants';

// Components
export { DataTable } from './components/data-table';
export { DataTableHeader } from './components/data-table-header';
export { DataTableBody } from './components/data-table-body';
export { DataTableRow } from './components/data-table-row';
export { DataTableCell } from './components/data-table-cell';
export { DataTableFooter } from './components/data-table-footer';
export { DataTableToolbar } from './components/data-table-toolbar';
export { DataTableSkeleton, DataTableRowSkeleton } from './components/data-table-skeleton';
export { DataTableEmpty } from './components/data-table-empty';
export { DataTableEmptyState } from './components/data-table-empty-state';
export { DataTableContextMenu } from './components/data-table-context-menu';
export { DataTableColumnHeader, SortIndicator } from './components/data-table-column-header';
export { DataTableFilterPopover } from './components/data-table-filter-popover';
export { DataTableFilterBar } from './components/data-table-filter-bar';
export { DataTableFilterChips } from './components/data-table-filter-chips';
export { DataTableGlobalSearch } from './components/data-table-global-search';
export { DataTablePagination } from './components/data-table-pagination';
export { DataTableColumnToggle } from './components/data-table-column-toggle';
export { DataTableViewSwitcher } from './components/data-table-view-switcher';
export { DataTableBulkActions } from './components/data-table-bulk-actions';
export { DataTableExport } from './components/data-table-export';
export { DataTableInlineCell } from './components/data-table-inline-cell';

// Filters
export { TextFilter } from './filters/text-filter';
export { NumberFilter } from './filters/number-filter';
export { DateFilter } from './filters/date-filter';
export { SelectFilter } from './filters/select-filter';
export { BooleanFilter } from './filters/boolean-filter';
export { FilterBuilder } from './filters/filter-builder';

// Feature hooks
export { useSorting } from './features/use-sorting';
export { useFiltering } from './features/use-filtering';
export { useGlobalSearch } from './features/use-global-search';
export { useColumnVisibility } from './features/use-column-visibility';
export { useTablePagination } from './features/use-pagination';
export { useRowSelection } from './features/use-row-selection';
export { useRowIdentity } from './features/use-row-identity';
export { useRowFocus } from './features/use-row-focus';
export { useRowHighlighting } from './features/use-row-highlighting';
export { useActions } from './features/use-actions';
export { useContextMenu } from './features/use-context-menu';
export { useUndoRedo } from './features/use-undo-redo';
export { useViewState } from './features/use-view-state';
export { useSavedViews } from './features/use-saved-views';
export { useUrlState } from './features/use-url-state';
export { useCommandPalette } from './features/use-command-palette';
export { useFilterDsl } from './features/use-filter-dsl';
export { useKeyboardNavigation } from './features/use-keyboard-navigation';
export {
  getColumnTypeEntry,
  registerColumnType,
  columnTypeRegistry,
} from './features/column-type-registry';
export { useColumnMetadata } from './features/use-column-metadata';
export { useColumnDrivenUi } from './features/use-column-driven-ui';
export { useInlineEditing } from './features/use-inline-editing';
export { useDraftCommit } from './features/use-draft-commit';
export { usePlugins } from './features/use-plugins';
export { useExternalControl } from './features/use-external-control';
export type { DataTableHandle } from './features/use-external-control';
export { useVirtualization } from './features/use-virtualization';
export { useDeterministicRender } from './features/use-deterministic-render';
export { useDataTableExport } from './features/use-data-table-export';

// Cells (shared renderers)
export * from './cells';

// Hooks
export { useDataTableKeyboard } from './hooks';

// Utils
export {
  dateRangeFilter,
  numberRangeFilter,
  textFilter,
  selectFilter,
  booleanFilter,
  globalFuzzyFilter,
  customFilterFns,
} from './utils/filter-fns';
export { textSort, numericSort, dateSort, booleanSort, customSortFns } from './utils/sort-fns';
export {
  tokenizeSearch,
  matchesAllTokens,
  fuzzyMatch,
  findHighlightRanges,
  splitTextByHighlights,
} from './utils/search-utils';
export { encodeViewStateToParams, decodeParamsToViewState } from './utils/url-serializer';
export {
  serializeViewState,
  deserializeViewState,
  createSavedView,
  viewStatesEqual,
} from './utils/view-serializer';
export {
  isMac,
  isModKey,
  isShiftKey,
  KEYS,
  formatShortcut,
  matchesShortcut,
} from './utils/keyboard-utils';
export {
  getColumnTypeDefaults,
  resolveColumnMeta,
  inferColumnType,
  formatColumnValue,
} from './utils/column-type-utils';
