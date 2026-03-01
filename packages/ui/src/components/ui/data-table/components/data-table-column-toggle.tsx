'use client';

import type { Table as TanStackTable } from '@tanstack/react-table';
import { Columns3 } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '../../popover';
import { SELECTION_COLUMN_ID, ACTIONS_COLUMN_ID } from '../core/constants';
import type { RowWithId } from '../types';

// ---------------------------------------------------------------------------
// Column visibility toggle dropdown
// ---------------------------------------------------------------------------

interface DataTableColumnToggleProps<TData extends RowWithId> {
  table: TanStackTable<TData>;
}

export function DataTableColumnToggle<TData extends RowWithId>({
  table,
}: DataTableColumnToggleProps<TData>) {
  const columns = table
    .getAllColumns()
    .filter(
      (col) => col.getCanHide() && col.id !== SELECTION_COLUMN_ID && col.id !== ACTIONS_COLUMN_ID
    );

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button className="flex items-center gap-1.5 px-2 py-1 min-h-8 text-xs rounded-md border border-border hover:bg-muted transition-colors">
          <Columns3 className="h-3.5 w-3.5" />
          Columns
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-48 p-2" align="end">
        <div className="space-y-0.5 max-h-64 overflow-auto">
          {columns.map((column) => {
            const header = column.columnDef.header;
            const label = typeof header === 'string' ? header : column.id;

            return (
              <label
                key={column.id}
                className="flex items-center gap-2 px-2 py-1.5 min-h-8 text-xs rounded hover:bg-muted transition-colors cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={column.getIsVisible()}
                  onChange={column.getToggleVisibilityHandler()}
                  className="rounded border-border"
                />
                {label}
              </label>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
