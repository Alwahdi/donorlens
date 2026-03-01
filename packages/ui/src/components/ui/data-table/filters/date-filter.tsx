'use client';

import type { Column } from '@tanstack/react-table';
import { Input } from '../../input';

// ---------------------------------------------------------------------------
// Date range filter component
// ---------------------------------------------------------------------------

interface DateFilterProps<TData, TValue> {
  column: Column<TData, TValue>;
  onClose: () => void;
}

export function DateFilter<TData, TValue>({ column, onClose }: DateFilterProps<TData, TValue>) {
  const filterValue = (column.getFilterValue() as { from?: string; to?: string }) ?? {};

  const setDateFilter = (key: 'from' | 'to', value: string) => {
    const current = (column.getFilterValue() as { from?: string; to?: string }) ?? {};
    const newValue = { ...current, [key]: value || undefined };
    if (!newValue.from && !newValue.to) {
      column.setFilterValue(undefined);
    } else {
      column.setFilterValue(newValue);
    }
  };

  return (
    <div className="space-y-2">
      <div className="space-y-1.5">
        <div>
          <label className="text-[10px] text-muted-foreground">From</label>
          <Input
            type="date"
            value={filterValue.from ?? ''}
            onChange={(e) => setDateFilter('from', e.target.value)}
            className="h-8 text-xs"
          />
        </div>
        <div>
          <label className="text-[10px] text-muted-foreground">To</label>
          <Input
            type="date"
            value={filterValue.to ?? ''}
            onChange={(e) => setDateFilter('to', e.target.value)}
            className="h-8 text-xs"
          />
        </div>
      </div>
      <div className="flex justify-end gap-2 pt-1 border-t">
        <button
          className="px-2 py-1 min-h-7 rounded text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          onClick={() => {
            column.setFilterValue(undefined);
            onClose();
          }}
        >
          Clear
        </button>
        <button
          className="px-2 py-1 min-h-7 rounded text-xs text-primary hover:bg-primary/10 font-medium transition-colors"
          onClick={onClose}
        >
          Apply
        </button>
      </div>
    </div>
  );
}
