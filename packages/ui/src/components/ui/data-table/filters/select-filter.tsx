'use client';

import { useState, useMemo } from 'react';
import type { Column } from '@tanstack/react-table';
import { Check, Search } from 'lucide-react';
import { cn } from '../../../../lib/utils';
import { Input } from '../../input';

// ---------------------------------------------------------------------------
// Multi-select filter component (for status, enum, badge columns)
// ---------------------------------------------------------------------------

interface SelectFilterProps<TData, TValue> {
  column: Column<TData, TValue>;
  options: { label: string; value: string }[];
  onClose: () => void;
}

export function SelectFilter<TData, TValue>({
  column,
  options,
  onClose,
}: SelectFilterProps<TData, TValue>) {
  const rawValue = column.getFilterValue();
  const selectedValues: string[] = Array.isArray(rawValue)
    ? rawValue
    : rawValue !== undefined && rawValue !== null && rawValue !== ''
      ? [String(rawValue)]
      : [];

  const [search, setSearch] = useState('');

  const filteredOptions = useMemo(() => {
    if (!search) return options;
    const lower = search.toLowerCase();
    return options.filter((o) => o.label.toLowerCase().includes(lower));
  }, [options, search]);

  const allSelected = selectedValues.length === options.length && options.length > 0;

  const toggle = (value: string) => {
    const next = selectedValues.includes(value)
      ? selectedValues.filter((v) => v !== value)
      : [...selectedValues, value];
    column.setFilterValue(next.length > 0 ? next : undefined);
  };

  const selectAll = () => {
    column.setFilterValue(options.map((o) => o.value));
  };

  const clearAll = () => {
    column.setFilterValue(undefined);
  };

  return (
    <div className="space-y-2">
      {/* Search input (shown when > 8 options) */}
      {options.length > 8 && (
        <div className="relative">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
          <Input
            placeholder="Search..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-7 text-xs pl-7"
          />
        </div>
      )}

      {/* Select All / Clear links */}
      <div className="flex items-center justify-between text-[10px] text-muted-foreground px-1">
        <button className="hover:text-foreground transition-colors" onClick={selectAll}>
          Select all
        </button>
        <button className="hover:text-foreground transition-colors" onClick={clearAll}>
          Clear
        </button>
      </div>

      {/* Options list */}
      <div className="space-y-0.5 max-h-[200px] overflow-auto">
        {filteredOptions.map((option) => {
          const isSelected = selectedValues.includes(option.value);
          return (
            <button
              key={option.value}
              className={cn(
                'w-full flex items-center gap-2 px-2 py-1.5 min-h-8 text-xs rounded hover:bg-muted transition-colors text-left',
                isSelected && 'bg-primary/10 text-primary'
              )}
              onClick={() => toggle(option.value)}
            >
              <span
                className={cn(
                  'flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-sm border',
                  isSelected
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-muted-foreground/40'
                )}
              >
                {isSelected && <Check className="h-2.5 w-2.5" />}
              </span>
              {option.label}
            </button>
          );
        })}
        {filteredOptions.length === 0 && (
          <p className="text-xs text-muted-foreground text-center py-2">No options found</p>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between pt-1 border-t">
        {selectedValues.length > 0 && (
          <span className="text-[10px] text-muted-foreground">
            {selectedValues.length} selected
          </span>
        )}
        <button
          className="px-2 py-1 min-h-7 rounded text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors ml-auto"
          onClick={() => {
            clearAll();
            onClose();
          }}
        >
          Clear
        </button>
      </div>
    </div>
  );
}
