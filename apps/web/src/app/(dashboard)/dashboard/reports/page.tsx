'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  useReportRunListQuery,
  useReportMutations,
  type ReportType,
  type ExportFormat,
} from '@dl/api';
import { containerVariants, itemVariants } from '@/lib/motion';

const REPORT_TYPES: { value: ReportType; label: string; description: string; category: string }[] =
  [
    {
      value: 'lybunt',
      label: 'LYBUNT',
      description: 'Last Year But Unfortunately Not This Year — lapsed donors at risk',
      category: 'Donor Health',
    },
    {
      value: 'sybunt',
      label: 'SYBUNT',
      description: 'Some Year But Unfortunately Not This Year — long-lapsed donors',
      category: 'Donor Health',
    },
    {
      value: 'donor_retention',
      label: 'Donor Retention',
      description: 'Cohort-based retention rates by fiscal year',
      category: 'Donor Health',
    },
    {
      value: 'donor_acquisition',
      label: 'Donor Acquisition',
      description: 'New donors acquired in a given fiscal year with first-gift metrics',
      category: 'Growth',
    },
    {
      value: 'top_donors',
      label: 'Top Donors',
      description: 'Highest-value donors by YTD giving, with lifetime totals',
      category: 'Growth',
    },
    {
      value: 'year_over_year',
      label: 'Year over Year',
      description: 'Revenue comparison across fiscal years with % change',
      category: 'Growth',
    },
    {
      value: 'campaign_roi',
      label: 'Campaign ROI',
      description: 'Revenue vs. cost by campaign with net raised and ROI ratio',
      category: 'Campaigns',
    },
    {
      value: 'giving_frequency',
      label: 'Giving Frequency',
      description: 'RFM analysis — Recency, Frequency, Monetary segmentation',
      category: 'Segments',
    },
    {
      value: 'recurring_donors',
      label: 'Recurring Donors',
      description: 'Active recurring donors with MRR, ARR, and plan breakdown',
      category: 'Segments',
    },
    {
      value: 'event_roi',
      label: 'Event ROI',
      description: 'Per-event revenue, attendance, and capacity utilization',
      category: 'Events',
    },
  ];

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-yellow-500/15 text-yellow-400',
  running: 'bg-blue-500/15 text-blue-400',
  completed: 'bg-green-500/15 text-green-400',
  failed: 'bg-red-500/15 text-red-400',
  cancelled: 'bg-muted text-muted-foreground',
};

export default function ReportsPage() {
  const router = useRouter();
  const { data, isLoading } = useReportRunListQuery({ limit: 20 });
  const { run, downloadExport } = useReportMutations();

  const [selectedType, setSelectedType] = useState<ReportType | ''>('');
  const [fiscalYear, setFiscalYear] = useState<string>(String(new Date().getFullYear()));
  const [formats, setFormats] = useState<ExportFormat[]>(['xlsx']);
  const [running, setRunning] = useState(false);

  const categories = [...new Set(REPORT_TYPES.map((r) => r.category))];

  async function handleRunReport() {
    if (!selectedType) return;
    setRunning(true);
    try {
      const res = await run.mutateAsync({
        reportType: selectedType as ReportType,
        parameters: { fiscalYear: Number(fiscalYear) },
        formats,
      });
      router.push(`/dashboard/reports/${res.runId}`);
    } finally {
      setRunning(false);
    }
  }

  function toggleFormat(f: ExportFormat) {
    setFormats((prev) => (prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f]));
  }

  return (
    <motion.div
      className="p-6 space-y-8"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants} className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Reports</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Run, export, and schedule reports built on real data.
          </p>
        </div>
        <button
          onClick={() => router.push('/dashboard/reports/schedules')}
          className="px-4 py-2 text-sm font-medium text-muted-foreground border border-border rounded-lg hover:bg-muted/50 transition-colors"
        >
          Schedules
        </button>
      </motion.div>

      {/* Report Builder */}
      <motion.div variants={itemVariants} className="bg-card rounded-xl border border-border/60 p-6 space-y-6">
        <h2 className="text-base font-semibold text-foreground">Run a Report</h2>

        {/* Report type selection */}
        <div className="space-y-4">
          {categories.map((cat) => (
            <div key={cat}>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
                {cat}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {REPORT_TYPES.filter((r) => r.category === cat).map((rt) => (
                  <button
                    key={rt.value}
                    onClick={() => setSelectedType(rt.value)}
                    className={`text-left px-4 py-3 rounded-lg border transition-colors ${
                      selectedType === rt.value
                        ? 'border-primary bg-primary/10 ring-1 ring-primary'
                        : 'border-border/60 hover:border-border hover:bg-muted/50'
                    }`}
                  >
                    <p className="text-sm font-medium text-foreground">{rt.label}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{rt.description}</p>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Parameters */}
        {selectedType && (
          <div className="flex flex-wrap gap-4 pt-2 border-t border-border/40">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Fiscal Year
              </label>
              <input
                type="number"
                value={fiscalYear}
                onChange={(e) => setFiscalYear(e.target.value)}
                className="w-24 rounded-md border border-border bg-background px-3 py-1.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                min={2010}
                max={new Date().getFullYear() + 1}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Export Formats
              </label>
              <div className="flex gap-2">
                {(['xlsx', 'csv', 'pdf'] as ExportFormat[]).map((f) => (
                  <button
                    key={f}
                    onClick={() => toggleFormat(f)}
                    className={`px-3 py-1.5 text-sm rounded-md border transition-colors uppercase ${
                      formats.includes(f)
                        ? 'border-primary bg-primary/10 text-primary font-medium'
                        : 'border-border text-muted-foreground hover:border-border/80'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        <button
          onClick={handleRunReport}
          disabled={!selectedType || running}
          className="px-5 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          {running ? 'Queuing…' : 'Run Report'}
        </button>
      </motion.div>

      {/* Recent Runs */}
      <motion.div variants={itemVariants}>
        <h2 className="text-base font-semibold text-foreground mb-4">Recent Runs</h2>
        {isLoading ? (
          <div className="text-sm text-muted-foreground">Loading…</div>
        ) : !data?.runs.length ? (
          <div className="text-sm text-muted-foreground">No reports run yet.</div>
        ) : (
          <div className="bg-card rounded-xl border border-border/60 divide-y divide-border/40">
            {data.runs.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between px-4 py-3 hover:bg-muted/50 cursor-pointer transition-colors"
                onClick={() => router.push(`/dashboard/reports/${r.id}`)}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${STATUS_COLORS[r.status] ?? 'bg-muted text-muted-foreground'}`}
                  >
                    {r.status}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {REPORT_TYPES.find((t) => t.value === r.reportType)?.label ?? r.reportType}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(r.createdAt).toLocaleString()} ·{' '}
                      {r.resultRows != null ? `${r.resultRows.toLocaleString()} rows` : ''}
                    </p>
                  </div>
                </div>
                {r.status === 'completed' && (
                  <div className="flex gap-2">
                    {(['xlsx', 'csv', 'pdf'] as ExportFormat[]).map((f) => (
                      <button
                        key={f}
                        onClick={(e) => {
                          e.stopPropagation();
                          downloadExport.mutate({ runId: r.id, format: f });
                        }}
                        className="text-xs text-primary hover:text-primary/80 uppercase font-medium"
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
