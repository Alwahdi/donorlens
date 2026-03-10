'use client';

import type { Table as TanStackTable } from '@tanstack/react-table';
import { DataTableRow } from './data-table-row';
import { DataTableRowSkeleton } from './data-table-skeleton';
import { DataTableEmpty } from './data-table-empty';
import type { DataTableDensity, HighlightRule, RowWithId } from '../types';
import { DEFAULT_LOADING_ROWS } from '../core/constants';

// ---------------------------------------------------------------------------
// Table body component (<tbody>)
// ---------------------------------------------------------------------------

interface DataTableBodyProps<TData extends RowWithId> {
  table: TanStackTable<TData>;
  loading?: boolean;
  loadingRows?: number;
  density?: DataTableDensity;
  highlightedRows?: Set<string>;
  highlightRules?: HighlightRule<TData>[];
  focusedRowId?: string | null;
  emptyState?: React.ReactNode;
  onRowClick?: (row: TData) => void;
  onRowDoubleClick?: (row: TData) => void;
  onRowHover?: (row: TData) => void;
  onRowContextMenu?: (event: React.MouseEvent, row: TData) => void;
}

export function DataTableBody<TData extends RowWithId>({
  table,
  loading = false,
  loadingRows = DEFAULT_LOADING_ROWS,
  density = 'compact',
  highlightedRows,
  highlightRules,
  focusedRowId,
  emptyState,
  onRowClick,
  onRowDoubleClick,
  onRowHover,
  onRowContextMenu,
}: DataTableBodyProps<TData>) {
  const rows = table.getRowModel().rows;
  const columnCount = table.getAllColumns().length;

  const getHighlightClass = (row: TData): string => {
    const classes: string[] = [];
    if (highlightedRows?.has(String(row.id))) {
      classes.push('bg-primary/10');
    }
    if (highlightRules) {
      for (const rule of highlightRules) {
        if (rule.predicate(row)) classes.push(rule.className);
      }
    }
    return classes.join(' ');
  };

  return (
    <tbody>
      {loading ? (
        <DataTableRowSkeleton columns={columnCount} rows={loadingRows} />
      ) : rows.length > 0 ? (
        rows.map((row, index) => (
          <DataTableRow
            key={row.id}
            row={row}
            index={index}
            density={density}
            highlightClass={getHighlightClass(row.original)}
            isFocused={focusedRowId === String(row.original.id)}
            onClick={onRowClick}
            onDoubleClick={onRowDoubleClick}
            onHover={onRowHover}
            onContextMenu={onRowContextMenu}
          />
        ))
      ) : (
        <DataTableEmpty colSpan={columnCount}>{emptyState}</DataTableEmpty>
      )}
    </tbody>
  );
}
