'use client';

import { cn } from '@dl/ui/lib/utils';

interface QueryResultsProps {
  columns: string[];
  rows: Record<string, unknown>[];
  rowCount: number;
}

function isAmountColumn(col: string): boolean {
  const lower = col.toLowerCase();
  if (
    lower.includes('count') ||
    lower.includes('gifts') ||
    lower.includes('_id') ||
    lower.includes('rate') ||
    lower.includes('percent')
  ) {
    return false;
  }
  return (
    lower.includes('amount') ||
    lower.includes('dollar') ||
    lower.includes('revenue') ||
    lower.includes('raised') ||
    lower.includes('goal') ||
    lower.includes('pledged') ||
    lower.includes('paid') ||
    lower.includes('remaining') ||
    lower.includes('mrr') ||
    lower.includes('avg_gift')
  );
}

function formatCell(value: unknown, column: string): string {
  if (value === null || value === undefined) return '--';

  if (typeof value === 'boolean') return value ? 'Yes' : 'No';

  const num =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && /^-?\d+(\.\d+)?$/.test(value.trim())
        ? parseFloat(value)
        : null;

  if (num !== null && !isNaN(num)) {
    if (isAmountColumn(column)) {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(num);
    }
    return num.toLocaleString();
  }

  const str = String(value);
  if (/^\d{4}-\d{2}-\d{2}T/.test(str)) {
    return new Date(str).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }

  return str;
}

export function QueryResults({ columns, rows, rowCount }: QueryResultsProps) {
  if (rows.length === 0) {
    return (
      <div className="flex items-center justify-center py-12 text-[13px] text-muted-foreground">
        No results found
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto rounded-lg border border-border/60">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="border-b border-border/60 bg-muted/30">
              {columns.map((col) => (
                <th
                  key={col}
                  className="whitespace-nowrap px-3 py-2 text-left font-medium text-muted-foreground"
                >
                  {col.replace(/_/g, ' ')}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr
                key={i}
                className={cn(
                  'border-b border-border/40 transition-colors hover:bg-muted/20',
                  i % 2 === 0 ? 'bg-card' : 'bg-card/50'
                )}
              >
                {columns.map((col) => (
                  <td
                    key={col}
                    className="whitespace-nowrap px-3 py-2 text-foreground tabular-nums"
                  >
                    {formatCell(row[col], col)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[12px] text-muted-foreground">
        {rows.length < rowCount
          ? `Showing ${rows.length} of ${rowCount.toLocaleString()} rows`
          : `${rowCount.toLocaleString()} row${rowCount === 1 ? '' : 's'}`}
      </p>
    </div>
  );
}
