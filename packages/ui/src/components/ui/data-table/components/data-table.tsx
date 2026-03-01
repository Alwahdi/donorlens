'use client';

import type { RowWithId, DataTableProps } from '../types';
import { useDataTable } from '../core/use-data-table';
import { DataTableProvider } from '../core/data-table-context';
import { DEFAULT_LOADING_ROWS } from '../core/constants';
import { DataTableHeader } from './data-table-header';
import { DataTableBody } from './data-table-body';
import { DataTableFooter } from './data-table-footer';
import { DataTableToolbar } from './data-table-toolbar';
import { DataTableFilterBar } from './data-table-filter-bar';
import { DataTablePagination } from './data-table-pagination';
import { DataTableBulkActions } from './data-table-bulk-actions';
import { DataTableContextMenu } from './data-table-context-menu';
import { DataTableGlobalSearch } from './data-table-global-search';
import { DataTableColumnToggle } from './data-table-column-toggle';
import { DataTableViewSwitcher } from './data-table-view-switcher';
import { useContextMenu } from '../features/use-context-menu';
import { DataTableVirtualBody } from './data-table-virtual-body';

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
    onRowClick,
    onRowDoubleClick,
    onRowHover,
    actions = [],
    bulkActions = [],
    enableContextMenu = false,
    enableVirtualization = false,
    toolbarLeft,
    toolbarRight,
    pagination,
    totalRows,
    savedViews = [],
    globalFilter: controlledGlobalFilter,
    onGlobalFilterChange,
  } = props;

  // Context menu
  const { contextMenu, openContextMenu, closeContextMenu } = useContextMenu<TData>({
    enabled: enableContextMenu && actions.length > 0,
  });

  // Determine if toolbar should be shown
  const hasToolbar =
    toolbarLeft ||
    toolbarRight ||
    onGlobalFilterChange !== undefined ||
    controlledGlobalFilter !== undefined;

  const hasPagination = !!pagination;
  const hasSavedViews = savedViews.length > 0;

  return (
    <DataTableProvider value={instance}>
      <div
        className="rounded-lg border border-border bg-card shadow-sm"
        data-datatable=""
        tabIndex={0}
      >
        {/* Toolbar */}
        {hasToolbar && (
          <DataTableToolbar
            left={
              <>
                {toolbarLeft}
                {(onGlobalFilterChange || controlledGlobalFilter !== undefined) && (
                  <DataTableGlobalSearch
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
                    activeViewId={null}
                    onSelectView={() => {}}
                  />
                )}
                <DataTableColumnToggle table={table} />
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

        {/* Active filters bar */}
        <DataTableFilterBar table={table} onClearAll={instance.clearAllFilters} />

        {/* Table */}
        <div className={enableVirtualization ? undefined : 'overflow-auto min-h-[480px]'}>
          <table className="w-full caption-bottom text-sm">
            <DataTableHeader table={table} />
            {enableVirtualization ? (
              <DataTableVirtualBody
                table={table}
                density={density}
                height={560}
                highlightedRows={highlightedRows}
                highlightRules={highlightRules}
                focusedRowId={instance.focusedRowId}
                emptyState={emptyState}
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
                emptyState={emptyState}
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
  );
}
