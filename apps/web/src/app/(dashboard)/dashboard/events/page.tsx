'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  DataTable,
  Button,
  Progress,
  type ColumnDef,
} from '@dl/ui/components/ui';
import {
  Plus,
  Calendar,
  Users,
  CheckCircle2,
  Clock,
  XCircle,
  MapPin,
  Wifi,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  LayoutList,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@dl/ui/lib/utils';
import { formatDate } from '@/lib/format';
import { containerVariants, itemVariants } from '@/lib/motion';
import { useEventListQuery, useEventMutations, type Event } from '@dl/api';
import { useCurrentUser } from '@/hooks/useAuth';
import { usePermissions } from '@/hooks/usePermissions';
import { Permission } from '@/lib/permissions';
import { useActions } from '@/lib/actions/use-actions';
import { useActionDeps } from '@/lib/actions/use-action-deps';
import { eventCapabilities } from '@/lib/actions/modules/events';

type EventStatus = 'draft' | 'published' | 'cancelled' | 'completed';

const STATUS_CONFIG: Record<
  EventStatus,
  { label: string; dot: string; badge: string; chip: string; icon: React.ElementType }
> = {
  draft: {
    label: 'Draft',
    dot: 'bg-slate-400',
    badge: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
    chip: 'bg-slate-400/20 text-slate-600 dark:text-slate-300',
    icon: Clock,
  },
  published: {
    label: 'Published',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
    chip: 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300',
    icon: CheckCircle2,
  },
  cancelled: {
    label: 'Cancelled',
    dot: 'bg-red-400',
    badge: 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20',
    chip: 'bg-red-400/20 text-red-600 dark:text-red-300',
    icon: XCircle,
  },
  completed: {
    label: 'Completed',
    dot: 'bg-sky-500',
    badge: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20',
    chip: 'bg-sky-500/20 text-sky-700 dark:text-sky-300',
    icon: CheckCircle2,
  },
};

const TYPE_COLORS: Record<string, string> = {
  gala: 'bg-violet-500/10 text-violet-700 dark:text-violet-400 border-violet-500/15',
  auction: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/15',
  walk_run: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/15',
  virtual: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/15',
  conference: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border-indigo-500/15',
  other: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/15',
};

const TYPE_LABELS: Record<string, string> = {
  gala: 'Gala',
  auction: 'Auction',
  walk_run: 'Walk/Run',
  virtual: 'Virtual',
  conference: 'Conference',
  other: 'Other',
};

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// ── Calendar grid ─────────────────────────────────────────────────────────────

function EventCalendar({
  events,
  onEventClick,
}: {
  events: Event[];
  onEventClick: (id: string) => void;
}) {
  const today = new Date();
  const [cursor, setCursor] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selected, setSelected] = useState<string | null>(null);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();

  const eventsByDate = useMemo(() => {
    const map: Record<string, Event[]> = {};
    for (const e of events) {
      const d = new Date(e.startDate);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if (!map[key]) map[key] = [];
      map[key]!.push(e);
    }
    return map;
  }, [events]);

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (Date | null)[] = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(year, month, i + 1)),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const selectedEvents = selected ? (eventsByDate[selected] ?? []) : [];
  const monthLabel = cursor.toLocaleString('default', { month: 'long', year: 'numeric' });

  return (
    <div>
      {/* Month nav */}
      <div className="mb-3 flex items-center justify-between">
        <span className="text-[14px] font-semibold text-foreground">{monthLabel}</span>
        <div className="flex items-center gap-1">
          <button
            className="flex h-7 w-7 items-center justify-center rounded-md transition-colors hover:bg-muted"
            onClick={() => { setCursor(new Date(year, month - 1, 1)); setSelected(null); }}
          >
            <ChevronLeft className="h-4 w-4 text-muted-foreground" />
          </button>
          <button
            className="rounded-md px-2 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted"
            onClick={() => { setCursor(new Date(today.getFullYear(), today.getMonth(), 1)); setSelected(null); }}
          >
            Today
          </button>
          <button
            className="flex h-7 w-7 items-center justify-center rounded-md transition-colors hover:bg-muted"
            onClick={() => { setCursor(new Date(year, month + 1, 1)); setSelected(null); }}
          >
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </button>
        </div>
      </div>

      {/* Weekday headers */}
      <div className="mb-1 grid grid-cols-7 gap-px">
        {WEEKDAYS.map((d) => (
          <div key={d} className="py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {d}
          </div>
        ))}
      </div>

      {/* Day cells */}
      <div className="grid grid-cols-7 gap-px rounded-lg overflow-hidden bg-border/40">
        {cells.map((date, idx) => {
          if (!date) return <div key={`empty-${idx}`} className="h-20 bg-muted/30 p-1" />;
          const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
          const dayEvents = eventsByDate[key] ?? [];
          const isToday = key === `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
          const isSelected = key === selected;

          return (
            <div
              key={key}
              className={cn(
                'h-20 bg-card p-1.5 cursor-pointer transition-colors',
                isSelected ? 'bg-primary/[0.06] ring-1 ring-inset ring-primary/30' : 'hover:bg-muted/40'
              )}
              onClick={() => setSelected(isSelected ? null : key)}
            >
              <div className="mb-0.5 flex justify-end">
                <span className={cn('flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-medium', isToday ? 'bg-primary text-primary-foreground' : 'text-muted-foreground')}>
                  {date.getDate()}
                </span>
              </div>
              <div className="space-y-0.5">
                {dayEvents.slice(0, 2).map((e) => {
                  const cfg = STATUS_CONFIG[e.status as EventStatus] ?? STATUS_CONFIG.draft;
                  return (
                    <div
                      key={e.id}
                      className={cn('truncate rounded px-1 py-0.5 text-[9px] font-medium leading-tight cursor-pointer', cfg.chip)}
                      onClick={(ev) => { ev.stopPropagation(); onEventClick(e.id); }}
                      title={e.name}
                    >
                      {e.name}
                    </div>
                  );
                })}
                {dayEvents.length > 2 && (
                  <div className="px-1 text-[9px] font-medium text-muted-foreground">+{dayEvents.length - 2} more</div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Selected day detail */}
      {selected && selectedEvents.length > 0 && (
        <div className="mt-3 rounded-lg border border-border/60 bg-card p-3">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
            {new Date(selected + 'T12:00:00').toLocaleDateString('default', { weekday: 'long', month: 'long', day: 'numeric' })}
          </p>
          <div className="space-y-1.5">
            {selectedEvents.map((e) => {
              const cfg = STATUS_CONFIG[e.status as EventStatus] ?? STATUS_CONFIG.draft;
              return (
                <div
                  key={e.id}
                  className="flex items-center gap-2.5 rounded-md px-2.5 py-2 cursor-pointer transition-colors hover:bg-muted/50"
                  onClick={() => onEventClick(e.id)}
                >
                  <span className={cn('h-2 w-2 rounded-full shrink-0', cfg.dot)} />
                  <span className="text-[12px] font-medium text-foreground truncate flex-1">{e.name}</span>
                  {e.capacity && (
                    <span className="text-[10px] tabular-nums text-muted-foreground shrink-0">
                      {e.attendeeCount ?? 0}/{e.capacity}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Copy link button ──────────────────────────────────────────────────────────

function CopyLinkButton({ orgSlug, eventSlug }: { orgSlug: string; eventSlug: string }) {
  const [copied, setCopied] = useState(false);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || (typeof window !== 'undefined' ? window.location.origin : '');
  const url = `${appUrl}/e/${orgSlug}/${eventSlug}`;
  const copy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    await navigator.clipboard.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success('Link copied!');
  };
  return (
    <button onClick={copy} title="Copy public link" className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
      {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
    </button>
  );
}

// ── Upcoming events card ──────────────────────────────────────────────────────

function UpcomingEventsCard({ events, onEventClick }: { events: Event[]; onEventClick: (id: string) => void }) {
  if (events.length === 0) {
    return (
      <div className="rounded-lg border border-border/60 bg-card p-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground mb-3">Upcoming</p>
        <p className="text-[12px] text-muted-foreground py-4 text-center">No upcoming events</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-border/60 bg-card">
      <div className="flex items-center justify-between px-4 pt-3.5 pb-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">Upcoming</p>
        <span className="text-[10px] font-medium tabular-nums text-muted-foreground bg-muted/60 px-1.5 py-0.5 rounded">{events.length}</span>
      </div>
      <div className="px-1.5 pb-1.5">
        {events.map((e, i) => {
          const now = new Date();
          const start = new Date(e.startDate);
          const daysUntil = Math.ceil((start.getTime() - now.getTime()) / 86_400_000);
          const typeCls = e.type ? (TYPE_COLORS[e.type] ?? '') : '';
          const pct = e.capacity && e.capacity > 0 ? Math.round(((e.attendeeCount ?? 0) / e.capacity) * 100) : null;

          return (
            <div
              key={e.id}
              className="flex items-start gap-3 rounded-md px-2.5 py-2.5 cursor-pointer transition-colors hover:bg-muted/50"
              onClick={() => onEventClick(e.id)}
            >
              {/* Date block */}
              <div className="flex flex-col items-center shrink-0 w-10">
                <span className="text-[10px] font-medium uppercase text-muted-foreground">
                  {start.toLocaleString('default', { month: 'short' })}
                </span>
                <span className="text-[18px] font-bold tabular-nums text-foreground leading-tight">
                  {start.getDate()}
                </span>
              </div>

              <div className="flex-1 min-w-0">
                <p className="text-[12px] font-semibold text-foreground leading-tight truncate">{e.name}</p>
                <div className="flex items-center gap-1.5 mt-1 text-[10px] text-muted-foreground">
                  {e.isVirtual ? (
                    <><Wifi className="h-2.5 w-2.5" /> Virtual</>
                  ) : e.venueName ? (
                    <><MapPin className="h-2.5 w-2.5" /> <span className="truncate">{e.venueName}</span></>
                  ) : null}
                  {(e.isVirtual || e.venueName) && <span className="text-border">·</span>}
                  <span className={cn('font-medium', daysUntil <= 3 ? 'text-amber-600 dark:text-amber-400' : '')}>
                    {daysUntil === 0 ? 'Today' : daysUntil === 1 ? 'Tomorrow' : `${daysUntil}d`}
                  </span>
                </div>
                {pct !== null && (
                  <div className="flex items-center gap-2 mt-1.5">
                    <div className="flex-1 h-1 bg-muted/60 rounded-full overflow-hidden">
                      <div className={cn('h-full rounded-full', pct >= 85 ? 'bg-emerald-500' : pct >= 50 ? 'bg-blue-500' : 'bg-amber-500')} style={{ width: `${Math.min(100, pct)}%` }} />
                    </div>
                    <span className="text-[9px] tabular-nums text-muted-foreground">{pct}%</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Recently completed card ──────────────────────────────────────────────────

function RecentlyCompletedCard({ events, onEventClick }: { events: Event[]; onEventClick: (id: string) => void }) {
  if (events.length === 0) return null;

  return (
    <div className="rounded-lg border border-border/60 bg-card">
      <div className="flex items-center justify-between px-4 pt-3.5 pb-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">Recently Completed</p>
      </div>
      <div className="px-1.5 pb-1.5">
        {events.map((e) => {
          const end = e.endDate ? new Date(e.endDate) : new Date(e.startDate);
          return (
            <div
              key={e.id}
              className="flex items-center gap-2.5 rounded-md px-2.5 py-2 cursor-pointer transition-colors hover:bg-muted/50"
              onClick={() => onEventClick(e.id)}
            >
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-sky-500/10">
                <CheckCircle2 className="h-3.5 w-3.5 text-sky-500" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[12px] font-medium text-foreground truncate">{e.name}</p>
                <p className="text-[10px] text-muted-foreground">{formatDate(end.toISOString())} · {e.attendeeCount ?? 0} attendees</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Status strip ──────────────────────────────────────────────────────────────

function StatusStrip({ counts }: { counts: Record<string, number> }) {
  const total = Object.values(counts).reduce((s, v) => s + v, 0) || 1;
  const segments = (['published', 'draft', 'completed', 'cancelled'] as EventStatus[])
    .map((key) => ({
      key,
      count: counts[key] ?? 0,
      pct: Math.round(((counts[key] ?? 0) / total) * 100),
      ...STATUS_CONFIG[key],
    }))
    .filter((s) => s.count > 0);

  return (
    <div className="rounded-lg border border-border/60 bg-card px-4 py-3">
      <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground mb-2.5">Status</p>
      {/* Bar */}
      <div className="flex h-2 rounded-full overflow-hidden bg-muted/40 mb-2.5">
        {segments.map((s) => (
          <div key={s.key} className={cn('h-full first:rounded-l-full last:rounded-r-full', s.dot)} style={{ width: `${Math.max(s.pct, 3)}%` }} />
        ))}
      </div>
      {/* Legend */}
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {segments.map((s) => (
          <div key={s.key} className="flex items-center gap-1.5">
            <span className={cn('h-2 w-2 rounded-full', s.dot)} />
            <span className="text-[11px] text-muted-foreground">{s.label}</span>
            <span className="text-[11px] font-bold tabular-nums text-foreground">{s.count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Drafts needing attention ──────────────────────────────────────────────────

function DraftsCard({ events, onEventClick }: { events: Event[]; onEventClick: (id: string) => void }) {
  if (events.length === 0) return null;

  return (
    <div className="rounded-lg border border-amber-500/20 bg-amber-500/[0.03]">
      <div className="flex items-center gap-2 px-4 pt-3.5 pb-2">
        <Clock className="h-3.5 w-3.5 text-amber-500" />
        <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-amber-700 dark:text-amber-400">Drafts</p>
        <span className="text-[10px] font-medium tabular-nums text-amber-600 dark:text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded ml-auto">{events.length}</span>
      </div>
      <div className="px-1.5 pb-1.5">
        {events.map((e) => (
          <div
            key={e.id}
            className="flex items-center gap-2.5 rounded-md px-2.5 py-2 cursor-pointer transition-colors hover:bg-amber-500/[0.05]"
            onClick={() => onEventClick(e.id)}
          >
            <div className="flex-1 min-w-0">
              <p className="text-[12px] font-medium text-foreground truncate">{e.name}</p>
              <p className="text-[10px] text-muted-foreground">
                {e.startDate ? formatDate(e.startDate) : 'No date set'}
                {!e.capacity && ' · No capacity'}
              </p>
            </div>
            <ArrowRight className="h-3 w-3 text-muted-foreground shrink-0" />
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function EventsPage() {
  const router = useRouter();
  const [globalFilter, setGlobalFilter] = useState('');
  const [view, setView] = useState<'calendar' | 'table'>('calendar');

  const { data: user } = useCurrentUser();
  const { data: events = [], isLoading } = useEventListQuery({ limit: 100 });
  const { update, remove } = useEventMutations();
  const orgSlug = user?.orgSlug ?? '';
  const { can } = usePermissions();
  const canCreate = can(Permission.EVENT_CREATE);

  const actionDeps = useActionDeps({ mutations: { update, remove } });
  const extendedDeps = useMemo(() => ({ ...actionDeps, orgSlug }), [actionDeps, orgSlug]);
  const { forRow, forBulk } = useActions(eventCapabilities);
  const rowActions = useMemo(() => forRow(extendedDeps), [forRow, extendedDeps]);
  const bulkActions = useMemo(() => forBulk(extendedDeps), [forBulk, extendedDeps]);

  const now = new Date();

  const upcoming = useMemo(
    () => events
      .filter((e) => e.status === 'published' && new Date(e.startDate) > now)
      .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime())
      .slice(0, 5),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [events]
  );

  const recentlyCompleted = useMemo(
    () => events
      .filter((e) => e.status === 'completed')
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 3),
    [events]
  );

  const drafts = useMemo(
    () => events.filter((e) => e.status === 'draft').slice(0, 4),
    [events]
  );

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { draft: 0, published: 0, cancelled: 0, completed: 0 };
    for (const e of events) counts[e.status] = (counts[e.status] ?? 0) + 1;
    return counts;
  }, [events]);

  const onEventClick = (id: string) => router.push(`/dashboard/events/${id}`);

  const columns: ColumnDef<Event>[] = [
    {
      accessorKey: 'name',
      header: 'Event',
      cell: ({ row }) => {
        const e = row.original;
        const typeCls = e.type ? (TYPE_COLORS[e.type] ?? 'bg-muted text-muted-foreground border-border') : null;
        return (
          <div className="flex flex-col gap-1 py-0.5">
            <span className="text-[13px] font-semibold text-foreground leading-tight">{e.name}</span>
            {e.type && typeCls && (
              <span className={cn('inline-flex w-fit items-center rounded border px-1.5 py-0.5 text-[10px] font-medium leading-none', typeCls)}>
                {TYPE_LABELS[e.type] ?? e.type}
              </span>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: 'status',
      header: 'Status',
      meta: {
        type: 'enum' as const,
        filterOptions: Object.entries(STATUS_CONFIG).map(([value, { label }]) => ({ label, value })),
      },
      cell: ({ row }) => {
        const cfg = STATUS_CONFIG[row.original.status as EventStatus] ?? STATUS_CONFIG.draft;
        return (
          <span className={cn('inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium', cfg.badge)}>
            <span className={cn('h-1.5 w-1.5 rounded-full', cfg.dot)} />
            {cfg.label}
          </span>
        );
      },
    },
    {
      id: 'dates',
      header: 'Date',
      cell: ({ row }) => {
        const e = row.original;
        return (
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-1.5 text-[12px] text-foreground">
              <Calendar className="h-3 w-3 shrink-0 text-muted-foreground" />
              <span className="tabular-nums">{formatDate(e.startDate)}</span>
            </div>
            {e.endDate && (
              <span className="text-[11px] text-muted-foreground tabular-nums pl-[18px]">→ {formatDate(e.endDate)}</span>
            )}
          </div>
        );
      },
    },
    {
      id: 'capacity',
      header: 'Attendance',
      cell: ({ row }) => {
        const e = row.original;
        const count = e.attendeeCount ?? 0;
        const cap = e.capacity;
        const pct = cap && cap > 0 ? Math.min((count / cap) * 100, 100) : 0;
        return (
          <div className="flex flex-col gap-1.5 min-w-[120px]">
            <div className="flex items-center justify-between gap-2 text-[12px]">
              <span className="font-semibold tabular-nums text-foreground">{count}</span>
              {cap && <span className="text-muted-foreground">of {cap}</span>}
            </div>
            {cap && <Progress value={pct} className="h-1.5" />}
          </div>
        );
      },
    },
    {
      id: 'location',
      header: 'Location',
      cell: ({ row }) => {
        const e = row.original;
        return <span className="text-[12px] text-muted-foreground">{e.isVirtual ? 'Virtual' : (e.venueName ?? '—')}</span>;
      },
    },
    {
      id: 'share',
      header: '',
      cell: ({ row }) => {
        const e = row.original;
        if (e.status !== 'published' || !orgSlug) return null;
        return <CopyLinkButton orgSlug={orgSlug} eventSlug={e.slug} />;
      },
    },
  ];

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Header */}
      <motion.div variants={itemVariants} className="flex items-start justify-between">
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">Events</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {upcoming.length} upcoming · {events.length} total
          </p>
        </div>
        <div className="flex items-center gap-2">
          {canCreate && (
            <Button size="sm" onClick={() => router.push('/events/new')}>
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              New Event
            </Button>
          )}
        </div>
      </motion.div>

      {/* Main layout: two columns */}
      <motion.div variants={itemVariants} className="flex gap-5 items-start">

        {/* ── Left: Calendar / Table ──────────────────────────────────── */}
        <div className="flex-1 min-w-0">
          {/* View toggle */}
          <div className="flex items-center justify-between mb-3">
            <div className="inline-flex items-center rounded-lg border border-border/60 bg-muted/30 p-0.5">
              <button
                onClick={() => setView('calendar')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-medium transition-all',
                  view === 'calendar'
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <CalendarDays className="h-3.5 w-3.5" />
                Calendar
              </button>
              <button
                onClick={() => setView('table')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-medium transition-all',
                  view === 'table'
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <LayoutList className="h-3.5 w-3.5" />
                Table
              </button>
            </div>
          </div>

          {/* Content */}
          {view === 'calendar' ? (
            events.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title="No events yet"
                description="Create events to see them on the calendar"
                action={
                  canCreate ? (
                    <Button size="sm" onClick={() => router.push('/events/new')}>
                      <Plus className="mr-1.5 h-3.5 w-3.5" />
                      New Event
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <EventCalendar events={events} onEventClick={onEventClick} />
            )
          ) : (
            <DataTable
              columns={columns}
              data={events}
              globalFilter={globalFilter}
              onGlobalFilterChange={setGlobalFilter}
              enableRowSelection
              actions={rowActions}
              bulkActions={bulkActions}
              enableContextMenu
              pagination={{ pageIndex: 0, pageSize: 20, pageSizeOptions: [10, 20, 50] }}
              onRowClick={(e) => onEventClick(e.id)}
              loading={isLoading}
              emptyState={
                <EmptyState
                  icon={Calendar}
                  title="No events yet"
                  description="Create your first fundraising event to get started"
                  action={
                    canCreate ? (
                      <Button size="sm" onClick={() => router.push('/events/new')}>
                        <Plus className="mr-1.5 h-3.5 w-3.5" />
                        New Event
                      </Button>
                    ) : undefined
                  }
                />
              }
              density="normal"
            />
          )}
        </div>

        {/* ── Right sidebar ─────────────────────────────────────────── */}
        <div className="w-72 shrink-0 space-y-3 hidden lg:block">
          <StatusStrip counts={statusCounts} />
          <UpcomingEventsCard events={upcoming} onEventClick={onEventClick} />
          <DraftsCard events={drafts} onEventClick={onEventClick} />
          <RecentlyCompletedCard events={recentlyCompleted} onEventClick={onEventClick} />
        </div>

      </motion.div>
    </motion.div>
  );
}
