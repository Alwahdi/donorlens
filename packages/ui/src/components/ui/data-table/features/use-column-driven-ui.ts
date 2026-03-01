'use client';

import { useMemo } from 'react';
import type { ResolvedColumnMeta } from './use-column-metadata';
import type { CommandPaletteItem } from './use-command-palette';

// ---------------------------------------------------------------------------
// (21) Auto-filters/commands from column types hook
// ---------------------------------------------------------------------------

export interface UseColumnDrivenUiOptions {
  columnMetas: ResolvedColumnMeta[];
  onFilter?: (columnId: string) => void;
  onSort?: (columnId: string) => void;
}

export interface UseColumnDrivenUiReturn {
  /** Command palette items auto-generated from column types */
  columnCommands: CommandPaletteItem[];
  /** Filter-eligible columns */
  filterableColumns: ResolvedColumnMeta[];
  /** Sort-eligible columns */
  sortableColumns: ResolvedColumnMeta[];
}

export function useColumnDrivenUi(options: UseColumnDrivenUiOptions): UseColumnDrivenUiReturn {
  const { columnMetas, onFilter, onSort } = options;

  const filterableColumns = useMemo(() => columnMetas.filter((m) => m.filterable), [columnMetas]);

  const sortableColumns = useMemo(() => columnMetas.filter((m) => m.sortable), [columnMetas]);

  const columnCommands = useMemo((): CommandPaletteItem[] => {
    const commands: CommandPaletteItem[] = [];

    for (const col of filterableColumns) {
      commands.push({
        id: `filter-${col.columnId}`,
        label: `Filter by ${col.columnId}`,
        group: 'Filters',
        onSelect: () => onFilter?.(col.columnId),
      });
    }

    for (const col of sortableColumns) {
      commands.push({
        id: `sort-${col.columnId}`,
        label: `Sort by ${col.columnId}`,
        group: 'Sort',
        onSelect: () => onSort?.(col.columnId),
      });
    }

    return commands;
  }, [filterableColumns, sortableColumns, onFilter, onSort]);

  return { columnCommands, filterableColumns, sortableColumns };
}
