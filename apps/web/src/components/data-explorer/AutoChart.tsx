'use client';

import { useMemo } from 'react';
import { cn } from '@dl/ui/lib/utils';

type VizHint = 'table' | 'bar' | 'line' | 'pie' | 'number';

interface AutoChartProps {
  visualizationHint: VizHint;
  columns: string[];
  rows: Record<string, unknown>[];
}

function getNumericValue(val: unknown): number {
  if (typeof val === 'number') return val;
  if (typeof val === 'string') {
    const n = parseFloat(val);
    return isNaN(n) ? 0 : n;
  }
  return 0;
}

function NumberChart({ rows, columns }: { rows: Record<string, unknown>[]; columns: string[] }) {
  if (rows.length === 0) return null;
  const val = rows[0][columns[columns.length - 1]];
  const num = getNumericValue(val);
  const label = columns[columns.length - 1]?.replace(/_/g, ' ') ?? 'Result';

  const lower = label.toLowerCase();
  const isAmount =
    (lower.includes('dollar') ||
      lower.includes('amount') ||
      lower.includes('revenue') ||
      lower.includes('raised') ||
      lower.includes('goal') ||
      lower.includes('mrr') ||
      lower.includes('pledged') ||
      lower.includes('paid') ||
      lower.includes('remaining') ||
      lower.includes('avg gift')) &&
    !lower.includes('count') &&
    !lower.includes('gifts') &&
    !lower.includes('rate');

  const display = isAmount
    ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(num)
    : num.toLocaleString();

  return (
    <div className="flex flex-col items-center justify-center py-8">
      <span className="text-4xl font-bold tracking-tight text-foreground">{display}</span>
      <span className="mt-1 text-[13px] text-muted-foreground capitalize">{label}</span>
    </div>
  );
}

function BarChart({ rows, columns }: { rows: Record<string, unknown>[]; columns: string[] }) {
  const labelCol = columns[0];
  const valueCol = columns[columns.length - 1];
  if (!labelCol || !valueCol) return null;

  const data = rows.slice(0, 20).map((r) => ({
    label: String(r[labelCol] ?? ''),
    value: getNumericValue(r[valueCol]),
  }));

  const max = Math.max(...data.map((d) => d.value), 1);

  return (
    <div className="space-y-1.5 py-4">
      {data.map((d, i) => (
        <div key={i} className="flex items-center gap-3">
          <span className="w-28 shrink-0 truncate text-right text-[12px] text-muted-foreground">
            {d.label}
          </span>
          <div className="flex-1 h-6 rounded-md bg-muted/30 overflow-hidden">
            <div
              className="h-full rounded-md bg-primary/70 transition-all duration-500"
              style={{ width: `${(d.value / max) * 100}%` }}
            />
          </div>
          <span className="w-16 shrink-0 text-right text-[12px] tabular-nums text-foreground">
            {d.value.toLocaleString()}
          </span>
        </div>
      ))}
    </div>
  );
}

function PieChart({ rows, columns }: { rows: Record<string, unknown>[]; columns: string[] }) {
  const labelCol = columns[0];
  const valueCol = columns[columns.length - 1];
  if (!labelCol || !valueCol) return null;

  const data = rows.slice(0, 10).map((r) => ({
    label: String(r[labelCol] ?? ''),
    value: getNumericValue(r[valueCol]),
  }));

  const total = data.reduce((sum, d) => sum + d.value, 0) || 1;

  const COLORS = [
    'bg-blue-500',
    'bg-emerald-500',
    'bg-amber-500',
    'bg-rose-500',
    'bg-violet-500',
    'bg-cyan-500',
    'bg-orange-500',
    'bg-pink-500',
    'bg-teal-500',
    'bg-indigo-500',
  ];

  return (
    <div className="py-4 space-y-3">
      <div className="flex h-5 w-full overflow-hidden rounded-full bg-muted/30">
        {data.map((d, i) => (
          <div
            key={i}
            className={cn('h-full transition-all duration-500', COLORS[i % COLORS.length])}
            style={{ width: `${(d.value / total) * 100}%` }}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {data.map((d, i) => (
          <div key={i} className="flex items-center gap-1.5 text-[12px]">
            <span className={cn('h-2.5 w-2.5 rounded-full', COLORS[i % COLORS.length])} />
            <span className="text-muted-foreground">{d.label}</span>
            <span className="font-medium tabular-nums text-foreground">
              {((d.value / total) * 100).toFixed(1)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function LineChart({ rows, columns }: { rows: Record<string, unknown>[]; columns: string[] }) {
  const valueCol = columns[columns.length - 1];
  if (!valueCol) return null;

  const values = rows.map((r) => getNumericValue(r[valueCol]));
  if (values.length < 2) return null;

  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;

  const width = 600;
  const height = 120;
  const padding = 4;

  const points = values.map((v, i) => {
    const x = padding + (i / (values.length - 1)) * (width - 2 * padding);
    const y = height - padding - ((v - min) / range) * (height - 2 * padding);
    return `${x},${y}`;
  });

  const labelCol = columns[0];

  return (
    <div className="py-4 space-y-2">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto" preserveAspectRatio="none">
        <polyline
          points={points.join(' ')}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="text-primary"
        />
        {values.map((v, i) => {
          const x = padding + (i / (values.length - 1)) * (width - 2 * padding);
          const y = height - padding - ((v - min) / range) * (height - 2 * padding);
          return <circle key={i} cx={x} cy={y} r="3" className="fill-primary" />;
        })}
      </svg>
      {labelCol && (
        <div className="flex justify-between text-[11px] text-muted-foreground px-1">
          <span>{String(rows[0]?.[labelCol] ?? '')}</span>
          <span>{String(rows[rows.length - 1]?.[labelCol] ?? '')}</span>
        </div>
      )}
    </div>
  );
}

export function AutoChart({ visualizationHint, columns, rows }: AutoChartProps) {
  if (!rows.length || visualizationHint === 'table') return null;

  switch (visualizationHint) {
    case 'number':
      return <NumberChart rows={rows} columns={columns} />;
    case 'bar':
      return <BarChart rows={rows} columns={columns} />;
    case 'pie':
      return <PieChart rows={rows} columns={columns} />;
    case 'line':
      return <LineChart rows={rows} columns={columns} />;
    default:
      return null;
  }
}
