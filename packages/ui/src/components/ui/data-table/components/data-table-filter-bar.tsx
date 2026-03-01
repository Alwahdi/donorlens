'use client';

import { X } from 'lucide-react';
import type { Table as TanStackTable } from '@tanstack/react-table';
import type { RowWithId } from '../types';

// ---------------------------------------------------------------------------
// Active filters chip bar
// ---------------------------------------------------------------------------

interface DataTableFilterBarProps<TData extends RowWithId> {
  table: TanStackTable<TData>;
  onClearAll: () => void;
}

export function DataTableFilterBar<TData extends RowWithId>({
  table,
  onClearAll,
}: DataTableFilterBarProps<TData>) {
  const columnFilters = table.getState().columnFilters;
  if (columnFilters.length === 0) return null;

  return (
    <div className="flex items-center gap-1.5 px-3 py-1.5 border-b border-border bg-muted/20 flex-wrap">
      {columnFilters.map((filter) => {
        const column = table.getColumn(filter.id);
        const header = column?.columnDef.header;
        const label = typeof header === 'string' ? header : filter.id;

        return (
          <span
            key={filter.id}
            className="inline-flex items-center gap-1 px-2 py-0.5 text-xs rounded-full bg-primary/10 text-primary"
          >
            <span className="font-medium">{label}:</span>
            <span className="truncate max-w-[120px]">{formatFilterValue(filter.value)}</span>
            <button
              onClick={() => column?.setFilterValue(undefined)}
              aria-label={`Remove ${label} filter`}
              className="ml-0.5 hover:bg-primary/20 rounded-full p-0.5 transition-colors"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        );
      })}
      <button
        onClick={onClearAll}
        className="px-2 py-0.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
      >
        Clear all
      </button>
    </div>
  );
}

function formatFilterValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    // Date range
    if ('from' in obj || 'to' in obj) {
      const parts: string[] = [];
      if (obj.from) parts.push(`from ${String(obj.from)}`);
      if (obj.to) parts.push(`to ${String(obj.to)}`);
      return parts.join(' ');
    }
    // Number range
    if ('min' in obj || 'max' in obj) {
      const parts: string[] = [];
      if (obj.min !== undefined) parts.push(`≥${String(obj.min)}`);
      if (obj.max !== undefined) parts.push(`≤${String(obj.max)}`);
      return parts.join(', ');
    }
    return JSON.stringify(value);
  }
  return String(value);
}
