'use client';

import type { Table as TanStackTable } from '@tanstack/react-table';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../../../lib/utils';
import type { RowWithId } from '../types';

interface DataTablePaginationProps<TData extends RowWithId> {
  table: TanStackTable<TData>;
  pageSizeOptions?: number[];
  totalRows?: number;
}

export function DataTablePagination<TData extends RowWithId>({
  table,
  pageSizeOptions = [10, 25, 50, 100],
  totalRows,
}: DataTablePaginationProps<TData>) {
  const pageCount = table.getPageCount();
  const pageIndex = table.getState().pagination.pageIndex;
  const pageSize = table.getState().pagination.pageSize;
  const displayTotal = totalRows ?? table.getFilteredRowModel().rows.length;

  if (pageCount <= 1) return null;

  return (
    <div className="flex items-center justify-between mt-4 pt-4 border-t border-border/40">
      <p className="text-[12px] text-muted-foreground">
        Showing {pageIndex * pageSize + 1}–{Math.min((pageIndex + 1) * pageSize, displayTotal)} of{' '}
        {displayTotal}
      </p>
      <div className="flex items-center gap-1">
        <button
          onClick={() => table.previousPage()}
          disabled={!table.getCanPreviousPage()}
          className="h-7 w-7 flex items-center justify-center rounded-md border border-border/60 text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors disabled:opacity-30 disabled:pointer-events-none"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        {Array.from({ length: pageCount }, (_, i) => (
          <button
            key={i}
            onClick={() => table.setPageIndex(i)}
            className={cn(
              'h-7 w-7 flex items-center justify-center rounded-md text-[12px] transition-colors',
              i === pageIndex
                ? 'bg-primary text-primary-foreground'
                : 'border border-border/60 text-muted-foreground hover:text-foreground hover:bg-muted/30'
            )}
          >
            {i + 1}
          </button>
        ))}
        <button
          onClick={() => table.nextPage()}
          disabled={!table.getCanNextPage()}
          className="h-7 w-7 flex items-center justify-center rounded-md border border-border/60 text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors disabled:opacity-30 disabled:pointer-events-none"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
