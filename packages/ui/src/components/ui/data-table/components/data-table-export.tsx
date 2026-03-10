'use client';

import type { Table } from '@tanstack/react-table';
import { Download } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../../dropdown-menu';
import { useDataTableExport } from '../features/use-data-table-export';

interface DataTableExportProps {
  table: Table<any>;
  filename?: string;
  hasSelection?: boolean;
}

export function DataTableExport({ table, filename, hasSelection }: DataTableExportProps) {
  const allExport = useDataTableExport({ table, filename, scope: 'all' });
  const filteredExport = useDataTableExport({ table, filename, scope: 'filtered' });
  const selectedExport = useDataTableExport({ table, filename, scope: 'selected' });

  const isFiltered =
    table.getState().columnFilters.length > 0 || (table.getState().globalFilter ?? '') !== '';

  const hasSelectedRows = hasSelection && selectedExport.rowCount > 0;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="flex items-center gap-1.5 px-2 py-1 min-h-8 text-xs rounded-md border border-border hover:bg-muted transition-colors">
          <Download className="h-3.5 w-3.5" />
          Export
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuItem onClick={allExport.exportCSV} disabled={!allExport.canExport}>
          <div className="flex items-center justify-between w-full">
            <span>Export All (CSV)</span>
            <span className="text-[11px] text-muted-foreground tabular-nums">
              {allExport.rowCount} rows
            </span>
          </div>
        </DropdownMenuItem>

        {isFiltered && (
          <DropdownMenuItem onClick={filteredExport.exportCSV} disabled={!filteredExport.canExport}>
            <div className="flex items-center justify-between w-full">
              <span>Export Filtered (CSV)</span>
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {filteredExport.rowCount} rows
              </span>
            </div>
          </DropdownMenuItem>
        )}

        {hasSelectedRows && (
          <DropdownMenuItem onClick={selectedExport.exportCSV} disabled={!selectedExport.canExport}>
            <div className="flex items-center justify-between w-full">
              <span>Export Selected (CSV)</span>
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {selectedExport.rowCount} rows
              </span>
            </div>
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
