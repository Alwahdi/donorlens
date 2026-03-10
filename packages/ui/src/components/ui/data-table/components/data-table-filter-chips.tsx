'use client';

import type { Table as TanStackTable, ColumnFiltersState } from '@tanstack/react-table';
import { X } from 'lucide-react';

// ---------------------------------------------------------------------------
// Filter chips bar — renders active filters as removable pills
// ---------------------------------------------------------------------------

interface DataTableFilterChipsProps {
  table: TanStackTable<any>;
  columnFilters: ColumnFiltersState;
  globalFilter: string;
  onRemoveFilter: (columnId: string) => void;
  onRemoveGlobalFilter: () => void;
  onClearAll: () => void;
}

export function DataTableFilterChips({
  table,
  columnFilters,
  globalFilter,
  onRemoveFilter,
  onRemoveGlobalFilter,
  onClearAll,
}: DataTableFilterChipsProps) {
  const hasGlobal = globalFilter !== '' && globalFilter !== undefined;
  const totalActive = columnFilters.length + (hasGlobal ? 1 : 0);

  if (totalActive === 0) return null;

  return (
    <div className="flex items-center gap-1.5 py-1.5 mb-3 flex-wrap">
      {/* Global search chip */}
      {hasGlobal && <Chip label="Search" value={globalFilter} onRemove={onRemoveGlobalFilter} />}

      {/* Column filter chips */}
      {columnFilters.map((filter) => {
        const column = table.getColumn(filter.id);
        const header = column?.columnDef.header;
        const label = typeof header === 'string' ? header : filter.id;
        const meta = column?.columnDef.meta;

        return (
          <Chip
            key={filter.id}
            label={label}
            value={formatChipValue(filter.value, meta?.filterOptions)}
            onRemove={() => onRemoveFilter(filter.id)}
          />
        );
      })}

      {/* Clear all link */}
      {totalActive >= 2 && (
        <button
          onClick={onClearAll}
          className="px-2 py-0.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          Clear all filters
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Chip component
// ---------------------------------------------------------------------------

function Chip({ label, value, onRemove }: { label: string; value: string; onRemove: () => void }) {
  return (
    <span className="bg-muted text-foreground text-xs px-2 py-1 rounded-full flex items-center gap-1">
      <span className="font-medium">{label}:</span>
      <span className="truncate max-w-[160px]">{value}</span>
      <button
        onClick={onRemove}
        aria-label={`Remove ${label} filter`}
        className="hover:bg-muted-foreground/20 rounded-full p-0.5 transition-colors"
      >
        <X className="h-3 w-3" />
      </button>
    </span>
  );
}

// ---------------------------------------------------------------------------
// Format filter values for display
// ---------------------------------------------------------------------------

function formatChipValue(
  value: unknown,
  filterOptions?: { label: string; value: string }[]
): string {
  if (value === null || value === undefined) return '';

  // Array values (multi-select)
  if (Array.isArray(value)) {
    if (value.length === 0) return '';
    if (value.length > 2) return `${value.length} selected`;
    const labels = value.map((v) => {
      const opt = filterOptions?.find((o) => o.value === v);
      return opt?.label ?? String(v);
    });
    return labels.join(', ');
  }

  // String
  if (typeof value === 'string') {
    const opt = filterOptions?.find((o) => o.value === value);
    return opt?.label ?? value;
  }

  // Number
  if (typeof value === 'number') return String(value);

  // Boolean
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';

  // Object ranges
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;

    // Date range { from, to }
    if ('from' in obj || 'to' in obj) {
      const from = obj.from ? formatShortDate(String(obj.from)) : null;
      const to = obj.to ? formatShortDate(String(obj.to)) : null;
      if (from && to) return `${from} \u2013 ${to}`;
      if (from) return `from ${from}`;
      if (to) return `until ${to}`;
      return '';
    }

    // Number range { min, max }
    if ('min' in obj || 'max' in obj) {
      const min = obj.min !== undefined ? formatCurrency(obj.min as number) : null;
      const max = obj.max !== undefined ? formatCurrency(obj.max as number) : null;
      if (min && max) return `${min} \u2013 ${max}`;
      if (min) return `\u2265${min}`;
      if (max) return `\u2264${max}`;
      return '';
    }

    return JSON.stringify(value);
  }

  return String(value);
}

function formatShortDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  } catch {
    return iso;
  }
}

function formatCurrency(n: number): string {
  return `$${n.toLocaleString()}`;
}
