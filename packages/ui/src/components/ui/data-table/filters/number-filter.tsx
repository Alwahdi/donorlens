'use client';

import type { Column } from '@tanstack/react-table';
import { Input } from '../../input';

// ---------------------------------------------------------------------------
// Number range filter component
// ---------------------------------------------------------------------------

interface NumberFilterProps<TData, TValue> {
  column: Column<TData, TValue>;
  onClose: () => void;
}

export function NumberFilter<TData, TValue>({ column, onClose }: NumberFilterProps<TData, TValue>) {
  const filterValue = (column.getFilterValue() as { min?: number; max?: number }) ?? {};

  const setNumberFilter = (key: 'min' | 'max', value: string) => {
    const current = (column.getFilterValue() as { min?: number; max?: number }) ?? {};
    const numValue = value ? parseFloat(value) : undefined;
    const newValue = { ...current, [key]: numValue };
    if (newValue.min === undefined && newValue.max === undefined) {
      column.setFilterValue(undefined);
    } else {
      column.setFilterValue(newValue);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex gap-1.5">
        <div className="flex-1">
          <label className="text-[10px] text-muted-foreground">Min</label>
          <Input
            type="number"
            placeholder="0"
            value={filterValue.min ?? ''}
            onChange={(e) => setNumberFilter('min', e.target.value)}
            className="h-8 text-xs"
          />
        </div>
        <div className="flex-1">
          <label className="text-[10px] text-muted-foreground">Max</label>
          <Input
            type="number"
            placeholder="Any"
            value={filterValue.max ?? ''}
            onChange={(e) => setNumberFilter('max', e.target.value)}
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
