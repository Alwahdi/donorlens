'use client';

import { useCallback, useMemo } from 'react';
import type { Table, Row } from '@tanstack/react-table';
import { SELECTION_COLUMN_ID, ACTIONS_COLUMN_ID } from '../core/constants';

type ExportScope = 'all' | 'filtered' | 'selected';

interface UseDataTableExportOptions<TData> {
  table: Table<TData>;
  filename?: string;
  scope?: ExportScope;
}

interface UseDataTableExportResult {
  exportCSV: () => void;
  canExport: boolean;
  rowCount: number;
}

function escapeCSVValue(value: unknown): string {
  if (value == null) return '';
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function getHeaderText(header: unknown, columnId: string): string {
  if (typeof header === 'string') return header;
  return columnId;
}

function getRows<TData>(table: Table<TData>, scope: ExportScope): Row<TData>[] {
  switch (scope) {
    case 'all':
      return table.getCoreRowModel().rows;
    case 'selected':
      return table.getSelectedRowModel().rows;
    case 'filtered':
    default:
      return table.getFilteredRowModel().rows;
  }
}

export function useDataTableExport<TData>({
  table,
  filename,
  scope = 'filtered',
}: UseDataTableExportOptions<TData>): UseDataTableExportResult {
  const rows = useMemo(() => getRows(table, scope), [table, scope]);

  const visibleColumns = useMemo(
    () =>
      table
        .getVisibleLeafColumns()
        .filter((col) => col.id !== SELECTION_COLUMN_ID && col.id !== ACTIONS_COLUMN_ID),
    [table]
  );

  const canExport = rows.length > 0;

  const exportCSV = useCallback(() => {
    if (!canExport) return;

    const headers = visibleColumns.map((col) =>
      escapeCSVValue(getHeaderText(col.columnDef.header, col.id))
    );

    const csvRows = rows.map((row) =>
      visibleColumns
        .map((col) => {
          const cell = row.getAllCells().find((c) => c.column.id === col.id);
          if (!cell) return '';
          const value = cell.getValue();
          return escapeCSVValue(value);
        })
        .join(',')
    );

    const csv = [headers.join(','), ...csvRows].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const date = new Date().toISOString().slice(0, 10);
    const name = filename ? `${filename}-${date}.csv` : `export-${date}.csv`;

    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = name;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();

    // Cleanup
    setTimeout(() => {
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
    }, 100);
  }, [canExport, rows, visibleColumns, filename]);

  return { exportCSV, canExport, rowCount: rows.length };
}
