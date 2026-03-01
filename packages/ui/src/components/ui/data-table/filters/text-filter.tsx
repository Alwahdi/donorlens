'use client';

import type { Column } from '@tanstack/react-table';
import { Input } from '../../input';

// ---------------------------------------------------------------------------
// Text filter component
// ---------------------------------------------------------------------------

interface TextFilterProps<TData, TValue> {
  column: Column<TData, TValue>;
  onClose: () => void;
}

export function TextFilter<TData, TValue>({ column, onClose }: TextFilterProps<TData, TValue>) {
  const filterValue = (column.getFilterValue() as string) ?? '';

  return (
    <div className="space-y-2">
      <Input
        placeholder="Contains..."
        value={filterValue}
        onChange={(e) => column.setFilterValue(e.target.value || undefined)}
        className="h-8 text-xs"
        autoFocus
      />
      <div className="flex justify-end gap-2">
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
