'use client';

import { useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import type { Table as TanStackTable } from '@tanstack/react-table';
import { DataTableRow } from './data-table-row';
import { DataTableEmpty } from './data-table-empty';
import type { DataTableDensity, HighlightRule, RowWithId } from '../types';

const DENSITY_ROW_HEIGHT: Record<DataTableDensity, number> = {
  compact: 36,
  normal: 52,
  spacious: 68,
};

interface DataTableVirtualBodyProps<TData extends RowWithId> {
  table: TanStackTable<TData>;
  density?: DataTableDensity;
  height?: number;
  highlightedRows?: Set<string>;
  highlightRules?: HighlightRule<TData>[];
  focusedRowId?: string | null;
  emptyState?: React.ReactNode;
  onRowClick?: (row: TData) => void;
  onRowDoubleClick?: (row: TData) => void;
  onRowHover?: (row: TData) => void;
  onRowContextMenu?: (event: React.MouseEvent, row: TData) => void;
}

export function DataTableVirtualBody<TData extends RowWithId>({
  table,
  density = 'normal',
  height = 600,
  highlightedRows,
  highlightRules,
  focusedRowId,
  emptyState,
  onRowClick,
  onRowDoubleClick,
  onRowHover,
  onRowContextMenu,
}: DataTableVirtualBodyProps<TData>) {
  const rows = table.getRowModel().rows;
  const columnCount = table.getAllColumns().length;
  const rowHeight = DENSITY_ROW_HEIGHT[density];

  const parentRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => rowHeight,
    overscan: 10,
  });

  const virtualItems = virtualizer.getVirtualItems();
  const totalSize = virtualizer.getTotalSize();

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

  if (rows.length === 0) {
    return (
      <tbody>
        <DataTableEmpty colSpan={columnCount}>{emptyState}</DataTableEmpty>
      </tbody>
    );
  }

  return (
    <>
      {/* Scrollable container outside the table structure */}
      <tbody>
        <tr>
          <td colSpan={columnCount} style={{ padding: 0, border: 0 }}>
            <div ref={parentRef} style={{ height, overflow: 'auto', position: 'relative' }}>
              {/* Total height spacer */}
              <div style={{ height: totalSize, position: 'relative' }}>
                {virtualItems.map((virtualItem) => {
                  const row = rows[virtualItem.index];
                  return (
                    <table
                      key={row.id}
                      style={{
                        position: 'absolute',
                        top: virtualItem.start,
                        left: 0,
                        right: 0,
                        width: '100%',
                        tableLayout: 'fixed',
                      }}
                    >
                      <tbody>
                        <DataTableRow
                          row={row}
                          index={virtualItem.index}
                          density={density}
                          highlightClass={getHighlightClass(row.original)}
                          isFocused={focusedRowId === String(row.original.id)}
                          onClick={onRowClick}
                          onDoubleClick={onRowDoubleClick}
                          onHover={onRowHover}
                          onContextMenu={onRowContextMenu}
                        />
                      </tbody>
                    </table>
                  );
                })}
              </div>
            </div>
          </td>
        </tr>
      </tbody>
    </>
  );
}
