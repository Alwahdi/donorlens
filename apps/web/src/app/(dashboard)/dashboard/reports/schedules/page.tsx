'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  useReportScheduleListQuery,
  useReportDefinitionListQuery,
  useReportMutations,
  type ExportFormat,
  type CreateScheduleInput,
} from '@dl/api';

const CRON_PRESETS = [
  { label: 'Daily at midnight', value: '0 0 * * *' },
  { label: 'Weekly on Monday', value: '0 0 * * 1' },
  { label: 'Monthly on the 1st', value: '0 0 1 * *' },
  { label: 'Quarterly (Jan/Apr/Jul/Oct)', value: '0 0 1 1,4,7,10 *' },
];

const FORMAT_LABELS: Record<ExportFormat, string> = { xlsx: 'Excel', csv: 'CSV', pdf: 'PDF' };

export default function ReportSchedulesPage() {
  const router = useRouter();
  const { data: schedules, isLoading } = useReportScheduleListQuery();
  const { data: defs } = useReportDefinitionListQuery();
  const { createSchedule, deleteSchedule } = useReportMutations();

  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState<{
    definitionId: string;
    name: string;
    cronExpression: string;
    timezone: string;
    formats: ExportFormat[];
    recipientEmails: string;
  }>({
    definitionId: '',
    name: '',
    cronExpression: '0 0 * * 1',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    formats: ['xlsx'],
    recipientEmails: '',
  });

  function toggleFormat(f: ExportFormat) {
    setForm((prev) => ({
      ...prev,
      formats: prev.formats.includes(f)
        ? prev.formats.filter((x) => x !== f)
        : [...prev.formats, f],
    }));
  }

  async function handleCreate() {
    if (!form.definitionId || !form.name || !form.cronExpression) return;
    const payload: CreateScheduleInput = {
      definitionId: form.definitionId,
      name: form.name,
      cronExpression: form.cronExpression,
      timezone: form.timezone,
      formats: form.formats,
      recipientEmails: form.recipientEmails
        ? form.recipientEmails
            .split(',')
            .map((e) => e.trim())
            .filter(Boolean)
        : [],
    };
    await createSchedule.mutateAsync(payload);
    setShowNew(false);
    setForm((prev) => ({ ...prev, definitionId: '', name: '', recipientEmails: '' }));
  }

  const definitions = defs?.definitions ?? [];

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <button
            onClick={() => router.push('/dashboard/reports')}
            className="text-xs text-muted-foreground hover:text-foreground mb-2 flex items-center gap-1 transition-colors"
          >
            ← Back to Reports
          </button>
          <h1 className="text-2xl font-semibold text-foreground">Scheduled Reports</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Automate report delivery on a recurring cadence.
          </p>
        </div>
        <button
          onClick={() => setShowNew((v) => !v)}
          className="px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:bg-primary/90 transition-colors"
        >
          {showNew ? 'Cancel' : '+ New Schedule'}
        </button>
      </div>

      {/* New schedule form */}
      {showNew && (
        <div className="bg-card border border-border/60 rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-foreground">New Schedule</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Report Definition *
              </label>
              {definitions.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No saved definitions yet.{' '}
                  <button
                    onClick={() => router.push('/dashboard/reports')}
                    className="text-primary underline"
                  >
                    Save a report first.
                  </button>
                </p>
              ) : (
                <select
                  value={form.definitionId}
                  onChange={(e) => setForm((p) => ({ ...p, definitionId: e.target.value }))}
                  className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="">Select…</option>
                  {definitions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Schedule Name *
              </label>
              <input
                type="text"
                placeholder="e.g. Weekly LYBUNT"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Frequency
              </label>
              <select
                value={form.cronExpression}
                onChange={(e) => setForm((p) => ({ ...p, cronExpression: e.target.value }))}
                className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              >
                {CRON_PRESETS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground mt-1 font-mono">{form.cronExpression}</p>
            </div>

            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Timezone
              </label>
              <input
                type="text"
                value={form.timezone}
                onChange={(e) => setForm((p) => ({ ...p, timezone: e.target.value }))}
                className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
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
                    className={`px-3 py-1.5 text-sm rounded-md border uppercase transition-colors ${
                      form.formats.includes(f)
                        ? 'border-primary bg-primary/10 text-primary font-medium'
                        : 'border-border text-muted-foreground hover:border-border/80'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Recipient Emails <span className="text-muted-foreground/60">(comma-separated)</span>
              </label>
              <input
                type="text"
                placeholder="cfo@org.org, cdo@org.org"
                value={form.recipientEmails}
                onChange={(e) => setForm((p) => ({ ...p, recipientEmails: e.target.value }))}
                className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>

          <button
            onClick={handleCreate}
            disabled={!form.definitionId || !form.name || createSchedule.isPending}
            className="px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {createSchedule.isPending ? 'Saving…' : 'Create Schedule'}
          </button>
        </div>
      )}

      {/* Schedule list */}
      {isLoading ? (
        <div className="text-sm text-muted-foreground">Loading…</div>
      ) : !schedules?.length ? (
        <div className="bg-card border border-dashed border-border/60 rounded-xl p-10 text-center">
          <p className="text-sm text-muted-foreground">No schedules configured yet.</p>
          <p className="text-xs text-muted-foreground/60 mt-1">
            Create a schedule to automatically deliver reports to your team.
          </p>
        </div>
      ) : (
        <div className="bg-card border border-border/60 rounded-xl divide-y divide-border/40">
          {schedules.map((s) => (
            <div key={s.id} className="flex items-center justify-between px-4 py-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-foreground">{s.name}</p>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${s.isActive ? 'bg-green-500/15 text-green-400' : 'bg-muted text-muted-foreground'}`}
                  >
                    {s.isActive ? 'Active' : 'Paused'}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground font-mono">
                  {s.cronExpression} · {s.timezone}
                </p>
                <div className="flex gap-1 flex-wrap">
                  {s.formats.map((f) => (
                    <span
                      key={f}
                      className="px-1.5 py-0.5 bg-muted text-muted-foreground text-xs rounded uppercase"
                    >
                      {FORMAT_LABELS[f]}
                    </span>
                  ))}
                  {s.recipientEmails.length > 0 && (
                    <span className="px-1.5 py-0.5 bg-primary/10 text-primary text-xs rounded">
                      {s.recipientEmails.length} recipient
                      {s.recipientEmails.length !== 1 ? 's' : ''}
                    </span>
                  )}
                </div>
                {s.nextRunAt && (
                  <p className="text-xs text-muted-foreground/60">
                    Next run: {new Date(s.nextRunAt).toLocaleString()}
                  </p>
                )}
              </div>
              <button
                onClick={() => deleteSchedule.mutate(s.id)}
                disabled={deleteSchedule.isPending}
                className="text-xs text-red-400 hover:text-red-300 disabled:opacity-40 transition-colors"
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
