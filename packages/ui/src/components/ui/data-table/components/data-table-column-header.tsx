'use client';

import { useState } from 'react';
import type { Column } from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, SlidersHorizontal } from 'lucide-react';
import { cn } from '../../../../lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from '../../popover';
import { TextFilter } from '../filters/text-filter';
import { NumberFilter } from '../filters/number-filter';
import { DateFilter } from '../filters/date-filter';
import { SelectFilter } from '../filters/select-filter';
import { BooleanFilter } from '../filters/boolean-filter';
import type { TypedColumnMeta } from '../types';
import { InfoTooltip } from '../../info-tooltip';

// ---------------------------------------------------------------------------
// Sort indicator
// ---------------------------------------------------------------------------

function SortIndicator<TData, TValue>({ column }: { column: Column<TData, TValue> }) {
  const sorted = column.getIsSorted();
  if (sorted === 'asc') return <ArrowUp className="h-3 w-3 text-foreground/70" />;
  if (sorted === 'desc') return <ArrowDown className="h-3 w-3 text-foreground/70" />;
  return <ArrowUpDown className="h-3 w-3 opacity-0 group-hover/th:opacity-30 transition-opacity" />;
}

// ---------------------------------------------------------------------------
// Column filter (per-column header filter popover)
// ---------------------------------------------------------------------------

function ColumnFilter<TData, TValue>({ column }: { column: Column<TData, TValue> }) {
  const filterValue = column.getFilterValue();
  const meta = column.columnDef.meta as TypedColumnMeta | undefined;
  const filterType = meta?.filterType ?? meta?.type ?? 'text';
  const filterOptions = meta?.filterOptions ?? [];
  const [open, setOpen] = useState(false);

  const hasFilter = filterValue !== undefined && filterValue !== '' && filterValue !== null;

  // Map semantic type to filter type
  const resolvedFilterType = (() => {
    switch (filterType) {
      case 'number':
      case 'currency':
      case 'progress':
        return 'number';
      case 'date':
      case 'datetime':
        return 'date';
      case 'enum':
      case 'badge':
      case 'boolean':
        return 'select';
      case 'select':
        return 'select';
      default:
        return 'text';
    }
  })();

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          className={cn(
            'ml-0.5 p-1 rounded transition-all min-h-6 min-w-6 flex items-center justify-center',
            hasFilter
              ? 'text-primary bg-primary/10'
              : 'opacity-0 group-hover/th:opacity-40 hover:!opacity-100 hover:bg-muted/50'
          )}
          title="Filter"
        >
          <SlidersHorizontal className="h-3 w-3" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-48 p-2" align="start">
        {resolvedFilterType === 'select' && filterType === 'boolean' ? (
          <BooleanFilter column={column} onClose={() => setOpen(false)} />
        ) : resolvedFilterType === 'select' ? (
          <SelectFilter column={column} options={filterOptions} onClose={() => setOpen(false)} />
        ) : resolvedFilterType === 'date' ? (
          <DateFilter column={column} onClose={() => setOpen(false)} />
        ) : resolvedFilterType === 'number' ? (
          <NumberFilter column={column} onClose={() => setOpen(false)} />
        ) : (
          <TextFilter column={column} onClose={() => setOpen(false)} />
        )}
      </PopoverContent>
    </Popover>
  );
}

// ---------------------------------------------------------------------------
// Column header (sort button + filter)
// ---------------------------------------------------------------------------

interface DataTableColumnHeaderProps<TData, TValue> extends React.HTMLAttributes<HTMLDivElement> {
  column: Column<TData, TValue>;
  title: string;
}

export function DataTableColumnHeader<TData, TValue>({
  column,
  title,
  className,
}: DataTableColumnHeaderProps<TData, TValue>) {
  const meta = column.columnDef.meta;

  if (!column.getCanSort()) {
    return (
      <div className={cn('flex items-center gap-1', className)}>
        {title}
        {meta?.tooltip && <InfoTooltip content={meta.tooltip} size="sm" />}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1">
      <button
        className={cn(
          'flex items-center gap-1.5 py-1 px-1 -ml-1 rounded hover:text-foreground hover:bg-muted/50 transition-colors min-h-8',
          className
        )}
        onClick={() => column.toggleSorting()}
      >
        {title}
        {meta?.tooltip && <InfoTooltip content={meta.tooltip} size="sm" />}
        <SortIndicator column={column} />
      </button>
      {column.getCanFilter() && <ColumnFilter column={column} />}
    </div>
  );
}

export { SortIndicator, ColumnFilter };
