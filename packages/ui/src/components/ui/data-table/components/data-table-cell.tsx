'use client';

import { flexRender, type Cell } from '@tanstack/react-table';
import { cn } from '../../../../lib/utils';
import { DENSITY_CLASSES } from '../core/constants';
import type { DataTableDensity } from '../types';

// ---------------------------------------------------------------------------
// Table cell component
// ---------------------------------------------------------------------------

interface DataTableCellProps<TData, TValue> {
  cell: Cell<TData, TValue>;
  density?: DataTableDensity;
}

export function DataTableCell<TData, TValue>({
  cell,
  density = 'compact',
}: DataTableCellProps<TData, TValue>) {
  return (
    <td role="gridcell" className={cn(DENSITY_CLASSES[density].cell, 'align-middle')}>
      {flexRender(cell.column.columnDef.cell, cell.getContext())}
    </td>
  );
}
