'use client';

import { flexRender, type Table as TanStackTable } from '@tanstack/react-table';
import { SortIndicator, ColumnFilter } from './data-table-column-header';
import type { RowWithId } from '../types';

// ---------------------------------------------------------------------------
// Table header component (<thead>)
// ---------------------------------------------------------------------------

interface DataTableHeaderProps<TData extends RowWithId> {
  table: TanStackTable<TData>;
}

function getAriaSortValue(column: {
  getIsSorted: () => false | 'asc' | 'desc';
  getCanSort: () => boolean;
}) {
  if (!column.getCanSort()) return undefined;
  const sorted = column.getIsSorted();
  if (sorted === 'asc') return 'ascending' as const;
  if (sorted === 'desc') return 'descending' as const;
  return 'none' as const;
}

export function DataTableHeader<TData extends RowWithId>({ table }: DataTableHeaderProps<TData>) {
  return (
    <thead className="sticky top-0 z-10">
      {table.getHeaderGroups().map((headerGroup) => (
        <tr key={headerGroup.id} role="row" className="border-b border-border/40">
          {headerGroup.headers.map((header) => (
            <th
              key={header.id}
              role="columnheader"
              aria-sort={getAriaSortValue(header.column)}
              className="group/th h-8 px-4 text-left align-middle text-[11px] font-semibold text-muted-foreground uppercase tracking-wider"
              style={header.getSize() ? { width: header.getSize() } : undefined}
            >
              {header.isPlaceholder ? null : (
                <div className="flex items-center gap-1">
                  {header.column.getCanSort() ? (
                    <button
                      className="flex items-center gap-1 py-0.5 -ml-0.5 rounded hover:text-foreground transition-colors"
                      onClick={() => header.column.toggleSorting()}
                    >
                      {flexRender(header.column.columnDef.header, header.getContext())}
                      <SortIndicator column={header.column} />
                    </button>
                  ) : (
                    flexRender(header.column.columnDef.header, header.getContext())
                  )}
                  {header.column.getCanFilter() && <ColumnFilter column={header.column} />}
                </div>
              )}
            </th>
          ))}
        </tr>
      ))}
    </thead>
  );
}
