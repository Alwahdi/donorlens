'use client';

import { use, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { DataTable, type ColumnDef } from '@dl/ui/components/ui';
import {
  useReportRunQuery,
  useReportMutations,
  type ExportFormat,
  type ColumnDefinition,
} from '@dl/api';

const FORMAT_LABELS: Record<ExportFormat, string> = { xlsx: 'Excel', csv: 'CSV', pdf: 'PDF' };

function formatCell(value: any, type: ColumnDefinition['type']): string {
  if (value == null) return '—';
  switch (type) {
    case 'currency':
      return `$${Number(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    case 'percent':
      return `${Number(value).toFixed(1)}%`;
    case 'number':
      return Number(value).toLocaleString();
    case 'date':
      return new Date(value).toLocaleDateString();
    default:
      return String(value);
  }
}

export default function ReportRunPage({ params }: { params: Promise<{ runId: string }> }) {
  const { runId } = use(params);
  const router = useRouter();
  const { downloadExport } = useReportMutations();
  const [reportFilter, setReportFilter] = useState('');

  const { data: run, isLoading } = useReportRunQuery(runId, {
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === 'pending' || status === 'running' ? 2000 : false;
    },
  });

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="text-sm text-muted-foreground">Loading…</div>
      </div>
    );
  }

  if (!run) {
    return (
      <div className="p-6">
        <div className="text-sm text-red-400">Report not found.</div>
      </div>
    );
  }

  const isPending = run.status === 'pending' || run.status === 'running';

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <button
            onClick={() => router.push('/dashboard/reports')}
            className="text-xs text-muted-foreground hover:text-foreground mb-2 flex items-center gap-1 transition-colors"
          >
            ← Back to Reports
          </button>
          <h1 className="text-xl font-semibold text-foreground">
            {run.reportType.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Run {new Date(run.createdAt).toLocaleString()}
            {run.durationMs != null && ` · ${(run.durationMs / 1000).toFixed(1)}s`}
          </p>
        </div>
        {run.status === 'completed' && (
          <div className="flex gap-2">
            {(['xlsx', 'csv', 'pdf'] as ExportFormat[]).map((f) => (
              <button
                key={f}
                onClick={() => downloadExport.mutate({ runId, format: f })}
                disabled={downloadExport.isPending}
                className="px-3 py-1.5 text-sm border border-border rounded-lg text-muted-foreground hover:bg-muted/50 disabled:opacity-40 transition-colors"
              >
                Download {FORMAT_LABELS[f]}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Status banner */}
      {isPending && (
        <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg px-4 py-3 flex items-center gap-3">
          <div className="w-4 h-4 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-blue-400">
            {run.status === 'pending'
              ? 'Report is queued…'
              : 'Running report — this may take a moment…'}
          </p>
        </div>
      )}

      {run.status === 'failed' && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-3">
          <p className="text-sm text-red-400 font-medium">Report failed</p>
          {run.errorMessage && <p className="text-xs text-red-400/70 mt-1">{run.errorMessage}</p>}
        </div>
      )}

      {/* Summary KPIs */}
      {run.status === 'completed' &&
        run.resultSummary &&
        Object.keys(run.resultSummary).length > 0 && (
          <div>
            <h2 className="text-sm font-medium text-muted-foreground mb-3">Summary</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {Object.entries(run.resultSummary).map(([key, value]) => (
                <div key={key} className="bg-card border border-border/60 rounded-lg px-4 py-3">
                  <p className="text-xs text-muted-foreground mb-1">
                    {key.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase())}
                  </p>
                  <p className="text-lg font-semibold text-foreground">{String(value)}</p>
                </div>
              ))}
            </div>
          </div>
        )}

      {/* Data Table */}
      {run.status === 'completed' && run.result && run.result.rows.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-medium text-muted-foreground">
              {run.resultRows?.toLocaleString()} rows
            </h2>
          </div>
          <DataTable
            columns={run.result.columns.map((col) => ({
              id: col.key,
              accessorKey: col.key,
              header: col.label,
              cell: ({ row }: { row: { original: Record<string, any> } }) => (
                <span className={`text-[13px] ${col.type === 'currency' || col.type === 'number' ? 'tabular-nums font-medium' : ''} text-foreground`}>
                  {formatCell(row.original[col.key], col.type)}
                </span>
              ),
            })) as any}
            data={run.result.rows.map((row, i) => ({ id: i, ...row }))}
            globalFilter={reportFilter}
            onGlobalFilterChange={setReportFilter}
            pagination={{ pageIndex: 0, pageSize: 25, pageSizeOptions: [10, 25, 50, 100] }}
            density="normal"
          />
        </div>
      )}

      {run.status === 'completed' && run.result?.rows.length === 0 && (
        <div className="text-sm text-muted-foreground">No data matched the report parameters.</div>
      )}
    </div>
  );
}
