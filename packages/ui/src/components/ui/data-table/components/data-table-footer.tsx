'use client';

import type { Table as TanStackTable } from '@tanstack/react-table';
import type { RowWithId } from '../types';

// ---------------------------------------------------------------------------
// Table footer component (row count, clear filters)
// ---------------------------------------------------------------------------

interface DataTableFooterProps<TData extends RowWithId> {
  table: TanStackTable<TData>;
  loading?: boolean;
  hasActiveFilters: boolean;
  onClearFilters: () => void;
  selectedCount?: number;
  totalRows?: number;
}

export function DataTableFooter<TData extends RowWithId>({
  table,
  loading = false,
  hasActiveFilters,
  onClearFilters,
  selectedCount = 0,
  totalRows,
}: DataTableFooterProps<TData>) {
  const filteredCount = table.getFilteredRowModel().rows.length;
  const displayCount = totalRows ?? filteredCount;

  return (
    <div className="flex items-center justify-between px-3 py-1.5 border-t border-border bg-muted/30 text-[11px] text-muted-foreground">
      <div className="flex items-center gap-2">
        {loading ? (
          <div className="h-3 w-16 bg-muted rounded animate-pulse" />
        ) : (
          <>
            <span>
              {selectedCount > 0
                ? `${selectedCount} of ${displayCount} row(s) selected`
                : `${displayCount} row(s)`}
            </span>
            {hasActiveFilters && (
              <button
                onClick={onClearFilters}
                className="px-2 py-0.5 rounded-md text-primary hover:bg-primary/10 transition-colors font-medium"
              >
                Clear filters
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
