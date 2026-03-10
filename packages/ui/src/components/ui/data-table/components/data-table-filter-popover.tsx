'use client';

import { useState } from 'react';
import type { Column } from '@tanstack/react-table';
import { SlidersHorizontal } from 'lucide-react';
import { cn } from '../../../../lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from '../../popover';
import { TextFilter } from '../filters/text-filter';
import { NumberFilter } from '../filters/number-filter';
import { DateFilter } from '../filters/date-filter';
import { SelectFilter } from '../filters/select-filter';
import { BooleanFilter } from '../filters/boolean-filter';
import type { TypedColumnMeta } from '../types';

// ---------------------------------------------------------------------------
// Unified filter popover (for all column types)
// ---------------------------------------------------------------------------

interface DataTableFilterPopoverProps<TData, TValue> {
  column: Column<TData, TValue>;
}

export function DataTableFilterPopover<TData, TValue>({
  column,
}: DataTableFilterPopoverProps<TData, TValue>) {
  const filterValue = column.getFilterValue();
  const meta = column.columnDef.meta as TypedColumnMeta | undefined;
  const filterType = meta?.type ?? 'text';
  const filterOptions = meta?.filterOptions ?? [];
  const [open, setOpen] = useState(false);

  const hasFilter =
    filterValue !== undefined &&
    filterValue !== '' &&
    filterValue !== null &&
    !(Array.isArray(filterValue) && filterValue.length === 0);
  const filterCount = Array.isArray(filterValue) ? filterValue.length : 0;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          className={cn(
            'relative ml-1 p-2 rounded-md hover:bg-muted/80 transition-colors min-h-8 min-w-8 flex items-center justify-center',
            hasFilter && 'text-primary bg-primary/10'
          )}
          aria-label="Filter"
          title="Filter"
        >
          <SlidersHorizontal className="h-4 w-4" />
          {filterCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary text-[9px] font-medium text-primary-foreground px-0.5">
              {filterCount}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        className={cn('p-2', filterType === 'enum' || filterType === 'badge' ? 'w-56' : 'w-48')}
        align="start"
      >
        {filterType === 'boolean' ? (
          <BooleanFilter column={column} onClose={() => setOpen(false)} />
        ) : filterType === 'enum' || filterType === 'badge' ? (
          <SelectFilter column={column} options={filterOptions} onClose={() => setOpen(false)} />
        ) : filterType === 'date' || filterType === 'datetime' ? (
          <DateFilter column={column} onClose={() => setOpen(false)} />
        ) : filterType === 'number' || filterType === 'currency' || filterType === 'progress' ? (
          <NumberFilter column={column} onClose={() => setOpen(false)} />
        ) : (
          <TextFilter column={column} onClose={() => setOpen(false)} />
        )}
      </PopoverContent>
    </Popover>
  );
}
