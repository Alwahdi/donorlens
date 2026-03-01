'use client';

import type { Column } from '@tanstack/react-table';
import { Check } from 'lucide-react';
import { cn } from '../../../../lib/utils';

// ---------------------------------------------------------------------------
// Boolean filter component
// ---------------------------------------------------------------------------

interface BooleanFilterProps<TData, TValue> {
  column: Column<TData, TValue>;
  onClose: () => void;
  trueLabel?: string;
  falseLabel?: string;
}

export function BooleanFilter<TData, TValue>({
  column,
  onClose,
  trueLabel = 'Yes',
  falseLabel = 'No',
}: BooleanFilterProps<TData, TValue>) {
  const filterValue = column.getFilterValue() as boolean | undefined;

  const options = [
    { label: trueLabel, value: true },
    { label: falseLabel, value: false },
  ];

  return (
    <div className="space-y-2">
      <div className="space-y-0.5">
        {options.map((option) => (
          <button
            key={String(option.value)}
            className={cn(
              'w-full flex items-center justify-between px-2 py-1.5 min-h-8 text-xs rounded hover:bg-muted transition-colors text-left',
              filterValue === option.value && 'bg-primary/10 text-primary'
            )}
            onClick={() => {
              column.setFilterValue(filterValue === option.value ? undefined : option.value);
            }}
          >
            {option.label}
            {filterValue === option.value && <Check className="h-3.5 w-3.5" />}
          </button>
        ))}
      </div>
      <div className="flex justify-end pt-1 border-t">
        <button
          className="px-2 py-1 min-h-7 rounded text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          onClick={() => {
            column.setFilterValue(undefined);
            onClose();
          }}
        >
          Clear
        </button>
      </div>
    </div>
  );
}
