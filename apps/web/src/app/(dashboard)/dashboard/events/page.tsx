'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  DataTable,
  Button,
  Progress,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  type ActionDef,
  type BulkActionDef,
  type ColumnDef,
} from '@dl/ui/components/ui';
import {
  Plus,
  Eye,
  Trash2,
  Download,
  Calendar,
  Users,
  TrendingUp,
  CheckCircle2,
  Clock,
  XCircle,
  MapPin,
  Wifi,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  SendHorizonal,
  Copy,
  Check,
} from 'lucide-react';
import { toast } from 'sonner';
import { StatCard } from '@/components/ui/stat-card';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@dl/ui/lib/utils';
import { formatDate } from '@/lib/format';
import { containerVariants, itemVariants } from '@/lib/motion';
import { useEventListQuery, useEventMutations, type Event } from '@dl/api';
import { useCurrentUser } from '@/hooks/useAuth';
import { usePermissions } from '@/hooks/usePermissions';
import { Permission } from '@/lib/permissions';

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

  // Build map of events keyed by local date string "YYYY-MM-DD"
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

  // Calendar grid: fill in leading/trailing days
  const firstDay = new Date(year, month, 1).getDay(); // 0=Sun
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (Date | null)[] = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(year, month, i + 1)),
  ];
  // Pad to complete last row
  while (cells.length % 7 !== 0) cells.push(null);

  const selectedEvents = selected ? (eventsByDate[selected] ?? []) : [];

  const monthLabel = cursor.toLocaleString('default', { month: 'long', year: 'numeric' });

  return (
    <div className="flex gap-4">
      {/* Calendar */}
      <div className="flex-1 min-w-0">
        {/* Month nav */}
        <div className="mb-3 flex items-center justify-between">
          <span className="text-[14px] font-semibold text-foreground">{monthLabel}</span>
          <div className="flex items-center gap-1">
            <button
              className="flex h-7 w-7 items-center justify-center rounded-md transition-colors hover:bg-muted"
              onClick={() => {
                setCursor(new Date(year, month - 1, 1));
                setSelected(null);
              }}
            >
              <ChevronLeft className="h-4 w-4 text-muted-foreground" />
            </button>
            <button
              className="rounded-md px-2 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted"
              onClick={() => {
                setCursor(new Date(today.getFullYear(), today.getMonth(), 1));
                setSelected(null);
              }}
            >
              Today
            </button>
            <button
              className="flex h-7 w-7 items-center justify-center rounded-md transition-colors hover:bg-muted"
              onClick={() => {
                setCursor(new Date(year, month + 1, 1));
                setSelected(null);
              }}
            >
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </button>
          </div>
        </div>

        {/* Weekday headers */}
        <div className="mb-1 grid grid-cols-7 gap-px">
          {WEEKDAYS.map((d) => (
            <div
              key={d}
              className="py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
            >
              {d}
            </div>
          ))}
        </div>

        {/* Day cells */}
        <div className="grid grid-cols-7 gap-px rounded-lg overflow-hidden bg-border/40">
          {cells.map((date, idx) => {
            if (!date) {
              return <div key={`empty-${idx}`} className="h-24 bg-muted/30 p-1" />;
            }
            const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
            const dayEvents = eventsByDate[key] ?? [];
            const isToday =
              key ===
              `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
            const isSelected = key === selected;

            return (
              <div
                key={key}
                className={cn(
                  'h-24 bg-card p-1.5 cursor-pointer transition-colors',
                  isSelected
                    ? 'bg-primary/[0.06] ring-1 ring-inset ring-primary/30'
                    : 'hover:bg-muted/40'
                )}
                onClick={() => setSelected(isSelected ? null : key)}
              >
                {/* Day number */}
                <div className="mb-1 flex justify-end">
                  <span
                    className={cn(
                      'flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-medium',
                      isToday ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
                    )}
                  >
                    {date.getDate()}
                  </span>
                </div>

                {/* Event chips (max 2 visible, +N overflow) */}
                <div className="space-y-0.5">
                  {dayEvents.slice(0, 2).map((e) => {
                    const cfg = STATUS_CONFIG[e.status as EventStatus] ?? STATUS_CONFIG.draft;
                    return (
                      <div
                        key={e.id}
                        className={cn(
                          'truncate rounded px-1.5 py-0.5 text-[10px] font-medium leading-tight cursor-pointer',
                          cfg.chip
                        )}
                        onClick={(ev) => {
                          ev.stopPropagation();
                          onEventClick(e.id);
                        }}
                        title={e.name}
                      >
                        {e.name}
                      </div>
                    );
                  })}
                  {dayEvents.length > 2 && (
                    <div className="px-1.5 text-[10px] font-medium text-muted-foreground">
                      +{dayEvents.length - 2} more
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Day detail panel */}
      <div
        className={cn(
          'w-64 shrink-0 transition-all',
          selected ? 'opacity-100' : 'opacity-0 pointer-events-none'
        )}
      >
        {selected && (
          <div className="rounded-lg border border-border/60 bg-card p-4">
            <p className="mb-3 text-[12px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
              {new Date(selected + 'T12:00:00').toLocaleDateString('default', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              })}
            </p>
            {selectedEvents.length === 0 ? (
              <p className="text-[12px] text-muted-foreground">No events this day</p>
            ) : (
              <div className="space-y-2.5">
                {selectedEvents.map((e) => {
                  const cfg = STATUS_CONFIG[e.status as EventStatus] ?? STATUS_CONFIG.draft;
                  const typeCls = e.type ? (TYPE_COLORS[e.type] ?? '') : '';
                  return (
                    <div
                      key={e.id}
                      className="cursor-pointer rounded-md border border-border/60 p-2.5 transition-colors hover:bg-muted/50"
                      onClick={() => onEventClick(e.id)}
                    >
                      <p className="text-[12px] font-semibold text-foreground leading-tight">
                        {e.name}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium',
                            cfg.badge
                          )}
                        >
                          <span className={cn('h-1.5 w-1.5 rounded-full', cfg.dot)} />
                          {cfg.label}
                        </span>
                        {e.type && typeCls && (
                          <span
                            className={cn(
                              'inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-medium',
                              typeCls
                            )}
                          >
                            {TYPE_LABELS[e.type] ?? e.type}
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                        {e.isVirtual ? (
                          <>
                            <Wifi className="h-3 w-3" />
                            Virtual
                          </>
                        ) : e.venueName ? (
                          <>
                            <MapPin className="h-3 w-3" />
                            {e.venueName}
                          </>
                        ) : null}
                      </p>
                      {e.capacity && (
                        <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
                          <Users className="h-3 w-3" />
                          {e.attendeeCount ?? 0} / {e.capacity} attendees
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

function CopyLinkButton({ orgSlug, eventSlug }: { orgSlug: string; eventSlug: string }) {
  const [copied, setCopied] = useState(false);
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    (typeof window !== 'undefined' ? window.location.origin : '');
  const url = `${appUrl}/e/${orgSlug}/${eventSlug}`;
  const copy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    await navigator.clipboard.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success('Link copied!');
  };
  return (
    <button
      onClick={copy}
      title="Copy public link"
      className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
    >
      {copied ? (
        <Check className="h-3.5 w-3.5 text-emerald-500" />
      ) : (
        <Copy className="h-3.5 w-3.5" />
      )}
    </button>
  );
}

export default function EventsPage() {
  const router = useRouter();
  const [globalFilter, setGlobalFilter] = useState('');
  const [tab, setTab] = useState('overview');

  const { data: user } = useCurrentUser();
  const { data: events = [], isLoading } = useEventListQuery({ limit: 100 });
  const { update, remove } = useEventMutations();
  const orgSlug = user?.orgSlug ?? '';
  const { can } = usePermissions();
  const canCreate = can(Permission.EVENT_CREATE);
  const canDelete = can(Permission.EVENT_DELETE);

  const changeStatus = (id: string, name: string, status: EventStatus) => {
    update.mutate(
      { id, data: { status } },
      {
        onSuccess: () => toast.success(`${name} → ${status}`),
        onError: (err: any) => toast.error(err?.message || 'Failed to update'),
      }
    );
  };

  const now = new Date();
  const quarterStart = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);

  const upcomingEvents = events.filter(
    (e) => e.status === 'published' && new Date(e.startDate) > now
  ).length;
  const totalAttendees = events.reduce((sum, e) => sum + (e.attendeeCount ?? 0), 0);
  const eventsThisQuarter = events.filter((e) => new Date(e.startDate) >= quarterStart).length;

  const upcoming = useMemo(
    () =>
      events
        .filter((e) => e.status === 'published' && new Date(e.startDate) > now)
        .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime())
        .slice(0, 3),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [events]
  );

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { draft: 0, published: 0, cancelled: 0, completed: 0 };
    for (const e of events) counts[e.status] = (counts[e.status] ?? 0) + 1;
    return counts;
  }, [events]);

  const rowActions: ActionDef<Event>[] = [
    {
      id: 'view',
      label: 'View Details',
      icon: Eye,
      onAction: (e) => router.push(`/dashboard/events/${e.id}`),
    },
    {
      id: 'publish',
      label: 'Publish',
      icon: SendHorizonal,
      onAction: (e) => changeStatus(e.id, e.name, 'published' as EventStatus),
      isAvailable: (e) => e.status !== 'published',
    },
    {
      id: 'unpublish',
      label: 'Revert to Draft',
      icon: Clock,
      onAction: (e) => changeStatus(e.id, e.name, 'draft' as EventStatus),
      isAvailable: (e) => e.status === 'published',
    },
    {
      id: 'complete',
      label: 'Mark Complete',
      icon: CheckCircle2,
      onAction: (e) => changeStatus(e.id, e.name, 'completed' as EventStatus),
      isAvailable: (e) => e.status === 'published',
    },
    {
      id: 'cancel',
      label: 'Cancel Event',
      icon: XCircle,
      onAction: (e) => changeStatus(e.id, e.name, 'cancelled' as EventStatus),
      isAvailable: (e) => e.status !== 'cancelled',
      variant: 'destructive',
    },
    ...(canDelete
      ? [
          {
            id: 'delete',
            label: 'Delete',
            icon: Trash2,
            onAction: (e: Event) => {
              if (window.confirm(`Delete "${e.name}"?`))
                remove.mutate(e.id, { onSuccess: () => toast.success('Event deleted') });
            },
            variant: 'destructive' as const,
          },
        ]
      : []),
  ];

  const bulkActions: BulkActionDef<Event>[] = [
    {
      id: 'export',
      label: 'Export Selected',
      icon: Download,
      onAction: (rows) => {
        toast.success(`Exporting ${rows.length} events`);
      },
    },
  ];

  const columns: ColumnDef<Event>[] = [
    {
      accessorKey: 'name',
      header: 'Event',
      cell: ({ row }) => {
        const e = row.original;
        const typeCls = e.type
          ? (TYPE_COLORS[e.type] ?? 'bg-muted text-muted-foreground border-border')
          : null;
        return (
          <div className="flex flex-col gap-1 py-0.5">
            <span className="text-[13px] font-semibold text-foreground leading-tight">
              {e.name}
            </span>
            {e.type && typeCls && (
              <span
                className={cn(
                  'inline-flex w-fit items-center rounded border px-1.5 py-0.5 text-[10px] font-medium leading-none',
                  typeCls
                )}
              >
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
        filterOptions: Object.entries(STATUS_CONFIG).map(([value, { label }]) => ({
          label,
          value,
        })),
      },
      cell: ({ row }) => {
        const cfg = STATUS_CONFIG[row.original.status as EventStatus] ?? STATUS_CONFIG.draft;
        return (
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium',
              cfg.badge
            )}
          >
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
              <span className="text-[11px] text-muted-foreground tabular-nums pl-[18px]">
                → {formatDate(e.endDate)}
              </span>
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
          <div className="flex flex-col gap-1.5 min-w-[140px]">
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
        return (
          <span className="text-[12px] text-muted-foreground">
            {e.isVirtual ? 'Virtual' : (e.venueName ?? '—')}
          </span>
        );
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
            {upcomingEvents} upcoming · {events.length} total
          </p>
        </div>
        {canCreate && (
          <Button size="sm" onClick={() => router.push('/events/new')}>
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            New Event
          </Button>
        )}
      </motion.div>

      {/* Tabs */}
      <motion.div variants={itemVariants}>
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList variant="underline" className="w-full justify-start">
            <TabsTrigger value="overview" variant="underline">
              Overview
            </TabsTrigger>
            <TabsTrigger value="events" variant="underline">
              All Events
            </TabsTrigger>
            <TabsTrigger value="calendar" variant="underline">
              Calendar
            </TabsTrigger>
          </TabsList>

          {/* ── Overview ─────────────────────────────────────────── */}
          <TabsContent value="overview" className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard title="Upcoming Events" value={upcomingEvents} icon={Calendar} delay={0} />
              <StatCard
                title="Total Attendees"
                value={totalAttendees.toLocaleString()}
                icon={Users}
                delay={0.05}
              />
              <StatCard
                title="Events This Quarter"
                value={eventsThisQuarter}
                icon={TrendingUp}
                delay={0.1}
              />
              <StatCard
                title="Total Events"
                value={events.length}
                icon={CalendarDays}
                delay={0.15}
              />
            </div>

            {/* Status breakdown */}
            <div className="grid gap-3 sm:grid-cols-4">
              {(
                Object.entries(STATUS_CONFIG) as [
                  EventStatus,
                  (typeof STATUS_CONFIG)[EventStatus],
                ][]
              ).map(([key, cfg]) => {
                const count = statusCounts[key] ?? 0;
                const Icon = cfg.icon;
                return (
                  <div key={key} className="rounded-lg border border-border/60 bg-card px-4 py-3">
                    <div className="flex items-center gap-2 mb-1">
                      <Icon
                        className={cn(
                          'h-3.5 w-3.5',
                          key === 'published'
                            ? 'text-emerald-500'
                            : key === 'completed'
                              ? 'text-sky-500'
                              : key === 'cancelled'
                                ? 'text-red-400'
                                : 'text-slate-400'
                        )}
                      />
                      <span className="text-[11px] font-medium text-muted-foreground">
                        {cfg.label}
                      </span>
                    </div>
                    <p className="text-[22px] font-bold tabular-nums text-foreground">{count}</p>
                  </div>
                );
              })}
            </div>

            {/* Next up */}
            {upcoming.length > 0 && (
              <div className="rounded-lg border border-border/60 bg-card p-4">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                    Next Up
                  </p>
                  <button
                    className="text-[11px] font-medium text-primary hover:underline"
                    onClick={() => setTab('calendar')}
                  >
                    View calendar →
                  </button>
                </div>
                <div className="space-y-2">
                  {upcoming.map((e) => {
                    const typeCls = e.type ? (TYPE_COLORS[e.type] ?? '') : '';
                    return (
                      <div
                        key={e.id}
                        className="flex items-center gap-3 rounded-md px-3 py-2.5 cursor-pointer transition-colors hover:bg-muted/50"
                        onClick={() => router.push(`/dashboard/events/${e.id}`)}
                      >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary/10">
                          <Calendar className="h-4 w-4 text-primary" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[13px] font-semibold text-foreground truncate">
                            {e.name}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {formatDate(e.startDate)} ·{' '}
                            {e.isVirtual ? 'Virtual' : (e.venueName ?? 'TBD')}
                          </p>
                        </div>
                        {e.type && typeCls && (
                          <span
                            className={cn(
                              'shrink-0 inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-medium',
                              typeCls
                            )}
                          >
                            {TYPE_LABELS[e.type] ?? e.type}
                          </span>
                        )}
                        {e.capacity && (
                          <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                            {e.attendeeCount ?? 0}/{e.capacity}
                          </span>
                        )}
                        {orgSlug && <CopyLinkButton orgSlug={orgSlug} eventSlug={e.slug} />}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </TabsContent>

          {/* ── All Events ───────────────────────────────────────── */}
          <TabsContent value="events">
            <DataTable
              columns={columns}
              data={events}
              globalFilter={globalFilter}
              onGlobalFilterChange={setGlobalFilter}
              enableRowSelection
              actions={rowActions}
              bulkActions={bulkActions}
              enableContextMenu
              pagination={{ pageIndex: 0, pageSize: 10, pageSizeOptions: [10, 20, 50] }}
              onRowClick={(e) => router.push(`/dashboard/events/${e.id}`)}
              loading={isLoading}
              emptyState={
                <EmptyState
                  icon={Calendar}
                  title="No events yet"
                  description="Create your first fundraising event to get started"
                  action={
                    <Button size="sm" onClick={() => router.push('/events/new')}>
                      <Plus className="mr-1.5 h-3.5 w-3.5" />
                      New Event
                    </Button>
                  }
                />
              }
              density="normal"
            />
          </TabsContent>

          {/* ── Calendar ─────────────────────────────────────────── */}
          <TabsContent value="calendar">
            {events.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title="No events yet"
                description="Create events to see them on the calendar"
                action={
                  <Button size="sm" onClick={() => router.push('/events/new')}>
                    <Plus className="mr-1.5 h-3.5 w-3.5" />
                    New Event
                  </Button>
                }
              />
            ) : (
              <EventCalendar
                events={events}
                onEventClick={(id) => router.push(`/dashboard/events/${id}`)}
              />
            )}
          </TabsContent>
        </Tabs>
      </motion.div>
    </motion.div>
  );
}
