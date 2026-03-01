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

export function DataTableHeader<TData extends RowWithId>({ table }: DataTableHeaderProps<TData>) {
  return (
    <thead className="bg-muted/50">
      {table.getHeaderGroups().map((headerGroup) => (
        <tr key={headerGroup.id} className="border-b border-border">
          {headerGroup.headers.map((header) => (
            <th
              key={header.id}
              className="h-8 px-3 text-left align-middle text-[11px] font-semibold text-muted-foreground uppercase tracking-wider"
              style={header.getSize() ? { width: header.getSize() } : undefined}
            >
              {header.isPlaceholder ? null : (
                <div className="flex items-center gap-1">
                  {header.column.getCanSort() ? (
                    <button
                      className="flex items-center gap-1.5 py-0.5 px-1 -ml-1 rounded hover:text-foreground hover:bg-muted/50 transition-colors min-h-6"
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
