'use client';

import { useRef } from 'react';
import type { RowWithId, DataTableProps } from '../types';
import { useDataTable } from '../core/use-data-table';
import { DataTableProvider } from '../core/data-table-context';
import { DEFAULT_LOADING_ROWS } from '../core/constants';
import { DataTableHeader } from './data-table-header';
import { DataTableBody } from './data-table-body';
import { DataTableFooter } from './data-table-footer';
import { DataTableToolbar } from './data-table-toolbar';
import { DataTableFilterChips } from './data-table-filter-chips';
import { DataTablePagination } from './data-table-pagination';
import { DataTableBulkActions } from './data-table-bulk-actions';
import { DataTableContextMenu } from './data-table-context-menu';
import { DataTableGlobalSearch } from './data-table-global-search';
import type { DataTableGlobalSearchHandle } from './data-table-global-search';
import { DataTableColumnToggle } from './data-table-column-toggle';
import { DataTableExport } from './data-table-export';
import { DataTableViewSwitcher } from './data-table-view-switcher';
import { DataTableEmptyState } from './data-table-empty-state';
import { useContextMenu } from '../features/use-context-menu';
import { DataTableVirtualBody } from './data-table-virtual-body';
import { useDataTableKeyboard } from '../hooks';
import { ErrorBoundary } from '../../error-boundary';

// ---------------------------------------------------------------------------
// Main composed DataTable component (Layer 3)
// ---------------------------------------------------------------------------

export function DataTable<TData extends RowWithId>(props: DataTableProps<TData>) {
  const instance = useDataTable(props);
  const { table } = instance;

  const {
    loading = false,
    loadingRows = DEFAULT_LOADING_ROWS,
    density = 'compact',
    highlightedRows,
    highlightRules,
    emptyState,
    entityName,
    emptyIcon,
    ariaLabel,
    onRowClick,
    onRowDoubleClick,
    onRowHover,
    actions = [],
    bulkActions = [],
    enableContextMenu = false,
    enableVirtualization = false,
    enableExport = false,
    enableColumnManager = false,
    exportFilename,
    toolbarLeft,
    toolbarRight,
    pagination,
    totalRows,
    savedViews = [],
    activeViewId,
    onSelectView,
    onSaveView,
    onDeleteView,
    onRenameView,
    globalFilter: controlledGlobalFilter,
    onGlobalFilterChange,
  } = props;

  // Compute empty state content
  const visibleRows = table.getRowModel().rows.length;
  const hasData = props.data.length > 0;
  const computedEmptyState = emptyState ?? (
    <DataTableEmptyState
      hasFilters={hasData && visibleRows === 0}
      entityName={entityName}
      onClearFilters={instance.clearAllFilters}
      icon={emptyIcon}
    />
  );

  const totalRowCount = totalRows ?? props.data.length;

  // Refs
  const tableRef = useRef<HTMLTableElement>(null);
  const searchRef = useRef<DataTableGlobalSearchHandle>(null);

  // Keyboard navigation
  useDataTableKeyboard({
    tableRef,
    rowCount: table.getRowModel().rows.length,
    onRowActivate: onRowClick
      ? (rowIndex) => {
          const row = table.getRowModel().rows[rowIndex];
          if (row) onRowClick(row.original);
        }
      : undefined,
    onSearch: () => searchRef.current?.focus(),
  });

  // Context menu
  const { contextMenu, openContextMenu, closeContextMenu } = useContextMenu<TData>({
    enabled: enableContextMenu && actions.length > 0,
  });

  const hasPagination = !!pagination;
  const hasSavedViews = savedViews.length > 0 || !!onSaveView;

  const hasSelection = !!props.enableRowSelection;

  // Determine if toolbar should be shown
  const hasToolbar =
    toolbarLeft ||
    toolbarRight ||
    enableExport ||
    enableColumnManager ||
    onGlobalFilterChange !== undefined ||
    controlledGlobalFilter !== undefined ||
    hasSavedViews;

  return (
    <ErrorBoundary compact>
      <DataTableProvider value={instance}>
        <div className="relative" data-datatable="" tabIndex={0}>
          {/* Toolbar */}
          {hasToolbar && (
            <DataTableToolbar
              left={
                <>
                  {toolbarLeft}
                  {(onGlobalFilterChange || controlledGlobalFilter !== undefined) && (
                    <DataTableGlobalSearch
                      ref={searchRef}
                      value={table.getState().globalFilter ?? ''}
                      onChange={(v) => table.setGlobalFilter(v)}
                    />
                  )}
                </>
              }
              right={
                <>
                  {hasSavedViews && (
                    <DataTableViewSwitcher
                      views={savedViews}
                      activeViewId={activeViewId ?? null}
                      onSelectView={onSelectView ?? (() => {})}
                      onSaveView={onSaveView}
                      onDeleteView={onDeleteView}
                      onRenameView={onRenameView}
                    />
                  )}
                  {enableExport && (
                    <DataTableExport
                      table={table}
                      filename={exportFilename}
                      hasSelection={hasSelection}
                    />
                  )}
                  {enableColumnManager && <DataTableColumnToggle table={table} />}
                  {toolbarRight}
                </>
              }
            />
          )}

          {/* Bulk actions bar (above table) */}
          {bulkActions.length > 0 && (
            <DataTableBulkActions
              selectedRows={instance.selectedRows}
              selectedCount={instance.selectedIds.length}
              bulkActions={bulkActions}
              onClearSelection={instance.clearSelection}
            />
          )}

          {/* Active filter chips bar */}
          <DataTableFilterChips
            table={table}
            columnFilters={table.getState().columnFilters}
            globalFilter={table.getState().globalFilter ?? ''}
            onRemoveFilter={(columnId) => {
              const column = table.getColumn(columnId);
              column?.setFilterValue(undefined);
            }}
            onRemoveGlobalFilter={() => table.setGlobalFilter('')}
            onClearAll={() => {
              instance.clearAllFilters();
              table.setGlobalFilter('');
            }}
          />

          {/* Table */}
          <div className="rounded-lg border border-border/60 overflow-hidden">
            <table
              ref={tableRef}
              tabIndex={0}
              role="grid"
              aria-label={ariaLabel}
              aria-rowcount={totalRowCount}
              aria-colcount={props.columns.length}
              className="w-full caption-bottom text-sm"
            >
              <DataTableHeader table={table} />
              {enableVirtualization ? (
                <DataTableVirtualBody
                  table={table}
                  density={density}
                  height={560}
                  highlightedRows={highlightedRows}
                  highlightRules={highlightRules}
                  focusedRowId={instance.focusedRowId}
                  emptyState={computedEmptyState}
                  onRowClick={onRowClick}
                  onRowDoubleClick={onRowDoubleClick}
                  onRowHover={onRowHover}
                  onRowContextMenu={enableContextMenu ? openContextMenu : undefined}
                />
              ) : (
                <DataTableBody
                  table={table}
                  loading={loading}
                  loadingRows={loadingRows}
                  density={density}
                  highlightedRows={highlightedRows}
                  highlightRules={highlightRules}
                  focusedRowId={instance.focusedRowId}
                  emptyState={computedEmptyState}
                  onRowClick={onRowClick}
                  onRowDoubleClick={onRowDoubleClick}
                  onRowHover={onRowHover}
                  onRowContextMenu={enableContextMenu ? openContextMenu : undefined}
                />
              )}
            </table>
          </div>

          {/* Footer or Pagination */}
          {hasPagination ? (
            <DataTablePagination
              table={table}
              pageSizeOptions={pagination.pageSizeOptions}
              totalRows={totalRows}
            />
          ) : (
            <DataTableFooter
              table={table}
              loading={loading}
              hasActiveFilters={instance.isFiltered}
              onClearFilters={instance.clearAllFilters}
              selectedCount={instance.selectedIds.length}
              totalRows={totalRows}
            />
          )}

          {/* Context menu */}
          {enableContextMenu && (
            <DataTableContextMenu
              isOpen={contextMenu.isOpen}
              position={contextMenu.position}
              row={contextMenu.row}
              actions={actions}
              onClose={closeContextMenu}
            />
          )}
        </div>
      </DataTableProvider>
    </ErrorBoundary>
  );
}
