'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import listPlugin from '@fullcalendar/list';
import interactionPlugin from '@fullcalendar/interaction';
import type { EventClickArg, DatesSetArg, EventContentArg } from '@fullcalendar/core';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Clock,
  LayoutList,
  MapPin,
  Wifi,
  Users,
  CheckCircle2,
  XCircle,
  Filter,
  X,
} from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from '@dl/ui/components/ui/popover';
import { Button } from '@dl/ui/components/ui';
import { formatDate } from '@/lib/format';
import type { Event } from '@dl/api';

type EventStatus = 'draft' | 'published' | 'cancelled' | 'completed';

const STATUS_CONFIG: Record<
  EventStatus,
  { label: string; color: string; bg: string; border: string; dot: string; icon: React.ElementType }
> = {
  draft: {
    label: 'Draft',
    color: '#94a3b8',
    bg: 'rgba(148,163,184,0.12)',
    border: 'rgba(148,163,184,0.25)',
    dot: 'bg-slate-400',
    icon: Clock,
  },
  published: {
    label: 'Published',
    color: '#10b981',
    bg: 'rgba(16,185,129,0.12)',
    border: 'rgba(16,185,129,0.25)',
    dot: 'bg-emerald-500',
    icon: CheckCircle2,
  },
  cancelled: {
    label: 'Cancelled',
    color: '#f87171',
    bg: 'rgba(248,113,113,0.12)',
    border: 'rgba(248,113,113,0.25)',
    dot: 'bg-red-400',
    icon: XCircle,
  },
  completed: {
    label: 'Completed',
    color: '#38bdf8',
    bg: 'rgba(56,189,248,0.12)',
    border: 'rgba(56,189,248,0.25)',
    dot: 'bg-sky-500',
    icon: CheckCircle2,
  },
};

const TYPE_LABELS: Record<string, string> = {
  gala: 'Gala',
  auction: 'Auction',
  walk_run: 'Walk/Run',
  virtual: 'Virtual',
  conference: 'Conference',
  other: 'Other',
};

const VIEW_OPTIONS = [
  { key: 'dayGridMonth', label: 'Month', icon: CalendarIcon },
  { key: 'timeGridWeek', label: 'Week', icon: Clock },
  { key: 'listMonth', label: 'List', icon: LayoutList },
] as const;

type CalendarView = (typeof VIEW_OPTIONS)[number]['key'];

// ── Event popover on click ───────────────────────────────────────────────────

function EventPopover({
  event,
  onClose,
  onNavigate,
}: {
  event: Event;
  onClose: () => void;
  onNavigate: () => void;
}) {
  const cfg = STATUS_CONFIG[event.status as EventStatus] ?? STATUS_CONFIG.draft;
  const StatusIcon = cfg.icon;
  const start = new Date(event.startDate);
  const end = event.endDate ? new Date(event.endDate) : null;
  const pct =
    event.capacity && event.capacity > 0
      ? Math.round(((event.attendeeCount ?? 0) / event.capacity) * 100)
      : null;

  return (
    <div className="w-72 space-y-3">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h4 className="text-[13px] font-semibold text-foreground leading-tight truncate">
            {event.name}
          </h4>
          {event.type && (
            <span className="text-[10px] font-medium text-muted-foreground mt-0.5 inline-block">
              {TYPE_LABELS[event.type] ?? event.type}
            </span>
          )}
        </div>
        <span
          className={cn(
            'inline-flex items-center gap-1 shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-medium border'
          )}
          style={{
            backgroundColor: cfg.bg,
            borderColor: cfg.border,
            color: cfg.color,
          }}
        >
          <StatusIcon className="h-2.5 w-2.5" />
          {cfg.label}
        </span>
      </div>

      {/* Details */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
          <CalendarIcon className="h-3 w-3 shrink-0" />
          <span>
            {start.toLocaleDateString('default', {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
            })}{' '}
            {start.toLocaleTimeString('default', { hour: 'numeric', minute: '2-digit' })}
            {end && (
              <>
                {' — '}
                {end.toDateString() !== start.toDateString()
                  ? end.toLocaleDateString('default', {
                      month: 'short',
                      day: 'numeric',
                    }) + ' '
                  : ''}
                {end.toLocaleTimeString('default', { hour: 'numeric', minute: '2-digit' })}
              </>
            )}
          </span>
        </div>

        {event.isVirtual ? (
          <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
            <Wifi className="h-3 w-3 shrink-0" />
            <span>Virtual Event</span>
          </div>
        ) : event.venueName ? (
          <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
            <MapPin className="h-3 w-3 shrink-0" />
            <span className="truncate">{event.venueName}</span>
          </div>
        ) : null}

        {/* Capacity bar */}
        {pct !== null && (
          <div className="flex items-center gap-2 text-[11px]">
            <Users className="h-3 w-3 shrink-0 text-muted-foreground" />
            <div className="flex-1 flex items-center gap-2">
              <div className="flex-1 h-1.5 bg-muted/60 rounded-full overflow-hidden">
                <div
                  className={cn(
                    'h-full rounded-full transition-all',
                    pct >= 85 ? 'bg-emerald-500' : pct >= 50 ? 'bg-blue-500' : 'bg-amber-500'
                  )}
                  style={{ width: `${Math.min(100, pct)}%` }}
                />
              </div>
              <span className="text-[10px] tabular-nums text-muted-foreground shrink-0">
                {event.attendeeCount ?? 0}/{event.capacity}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Action */}
      <Button size="sm" variant="outline" className="w-full text-[11px] h-7" onClick={onNavigate}>
        View Event Details
      </Button>
    </div>
  );
}

// ── Custom event rendering ───────────────────────────────────────────────────

function renderEventContent(arg: EventContentArg) {
  const status = arg.event.extendedProps.status as EventStatus;
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.draft;
  const isTimeGrid = arg.view.type.startsWith('timeGrid');
  const isList = arg.view.type.startsWith('list');

  if (isList) {
    const ev = arg.event.extendedProps as Event;
    const pct =
      ev.capacity && ev.capacity > 0
        ? Math.round(((ev.attendeeCount ?? 0) / ev.capacity) * 100)
        : null;
    return (
      <div className="flex items-center gap-3 py-0.5 w-full">
        <span className="text-[12px] font-medium text-foreground truncate flex-1">
          {arg.event.title}
        </span>
        {ev.type && (
          <span className="text-[10px] text-muted-foreground shrink-0">
            {TYPE_LABELS[ev.type] ?? ev.type}
          </span>
        )}
        {pct !== null && (
          <span className="text-[10px] tabular-nums text-muted-foreground shrink-0">
            {ev.attendeeCount ?? 0}/{ev.capacity}
          </span>
        )}
        {ev.isVirtual ? (
          <Wifi className="h-3 w-3 text-muted-foreground shrink-0" />
        ) : ev.venueName ? (
          <span className="text-[10px] text-muted-foreground truncate max-w-[120px] shrink-0">
            {ev.venueName}
          </span>
        ) : null}
      </div>
    );
  }

  if (isTimeGrid) {
    return (
      <div className="flex flex-col gap-0.5 px-1 py-0.5 h-full overflow-hidden">
        <span className="text-[10px] font-semibold leading-tight truncate">{arg.event.title}</span>
        {arg.event.extendedProps.venueName && (
          <span className="text-[9px] opacity-80 truncate">
            {arg.event.extendedProps.venueName}
          </span>
        )}
      </div>
    );
  }

  // Month view — compact chip
  return (
    <div className="flex items-center gap-1 px-1 py-px overflow-hidden w-full">
      <span
        className={cn('h-1.5 w-1.5 rounded-full shrink-0')}
        style={{ backgroundColor: cfg.color }}
      />
      <span className="text-[10px] font-medium truncate leading-tight">{arg.event.title}</span>
    </div>
  );
}

// ── Main calendar component ──────────────────────────────────────────────────

export function EventCalendar({
  events,
  onCreateEvent,
}: {
  events: Event[];
  onCreateEvent?: () => void;
}) {
  const router = useRouter();
  const calendarRef = useRef<FullCalendar>(null);
  const [currentView, setCurrentView] = useState<CalendarView>('dayGridMonth');
  const [title, setTitle] = useState('');
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [popoverAnchor, setPopoverAnchor] = useState<{ x: number; y: number } | null>(null);
  const [statusFilter, setStatusFilter] = useState<Set<EventStatus>>(
    new Set(['draft', 'published', 'cancelled', 'completed'])
  );

  const filteredEvents = useMemo(
    () => events.filter((e) => statusFilter.has(e.status as EventStatus)),
    [events, statusFilter]
  );

  const calendarEvents = useMemo(
    () =>
      filteredEvents.map((e) => {
        const cfg = STATUS_CONFIG[e.status as EventStatus] ?? STATUS_CONFIG.draft;
        return {
          id: e.id,
          title: e.name,
          start: e.startDate,
          end: e.endDate || undefined,
          backgroundColor: cfg.bg,
          borderColor: cfg.border,
          textColor: 'hsl(var(--foreground))',
          extendedProps: { ...e },
        };
      }),
    [filteredEvents]
  );

  const handleEventClick = useCallback((info: EventClickArg) => {
    info.jsEvent.preventDefault();
    const ev = info.event.extendedProps as Event;
    setSelectedEvent(ev);
    const rect = info.el.getBoundingClientRect();
    setPopoverAnchor({ x: rect.left + rect.width / 2, y: rect.top });
  }, []);

  const handleDatesSet = useCallback((arg: DatesSetArg) => {
    setTitle(arg.view.title);
  }, []);

  const navigate = useCallback((action: 'prev' | 'next' | 'today') => {
    const api = calendarRef.current?.getApi();
    if (!api) return;
    if (action === 'prev') api.prev();
    else if (action === 'next') api.next();
    else api.today();
  }, []);

  const changeView = useCallback((view: CalendarView) => {
    const api = calendarRef.current?.getApi();
    if (!api) return;
    api.changeView(view);
    setCurrentView(view);
  }, []);

  const toggleStatus = useCallback((status: EventStatus) => {
    setStatusFilter((prev) => {
      const next = new Set(prev);
      if (next.has(status)) {
        if (next.size === 1) return prev; // don't allow empty
        next.delete(status);
      } else {
        next.add(status);
      }
      return next;
    });
  }, []);

  const allStatusesSelected = statusFilter.size === 4;

  // Count events by status for filter badges
  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const e of events) {
      counts[e.status] = (counts[e.status] ?? 0) + 1;
    }
    return counts;
  }, [events]);

  return (
    <div className="space-y-0">
      {/* ── Toolbar ─────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between gap-3 mb-3">
        {/* Left: nav + title */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-0.5">
            <button
              className="flex h-7 w-7 items-center justify-center rounded-md transition-colors hover:bg-muted"
              onClick={() => navigate('prev')}
            >
              <ChevronLeft className="h-4 w-4 text-muted-foreground" />
            </button>
            <button
              className="flex h-7 w-7 items-center justify-center rounded-md transition-colors hover:bg-muted"
              onClick={() => navigate('next')}
            >
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </button>
          </div>
          <button
            className="rounded-md px-2 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            onClick={() => navigate('today')}
          >
            Today
          </button>
          <h2 className="text-[14px] font-semibold text-foreground ml-1">{title}</h2>
        </div>

        {/* Right: filter + view switcher */}
        <div className="flex items-center gap-2">
          {/* Status filter */}
          <Popover>
            <PopoverTrigger asChild>
              <button
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md border border-border/60 px-2.5 py-1.5 text-[11px] font-medium transition-colors hover:bg-muted',
                  !allStatusesSelected
                    ? 'text-primary border-primary/30 bg-primary/[0.04]'
                    : 'text-muted-foreground'
                )}
              >
                <Filter className="h-3 w-3" />
                Filter
                {!allStatusesSelected && (
                  <span className="ml-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[9px] text-primary-foreground font-bold">
                    {statusFilter.size}
                  </span>
                )}
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-56 p-2" align="end">
              <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-muted-foreground mb-2 px-1">
                Status Filter
              </p>
              <div className="space-y-0.5">
                {(
                  Object.entries(STATUS_CONFIG) as [
                    EventStatus,
                    (typeof STATUS_CONFIG)[EventStatus],
                  ][]
                ).map(([key, cfg]) => {
                  const active = statusFilter.has(key);
                  const count = statusCounts[key] ?? 0;
                  return (
                    <button
                      key={key}
                      className={cn(
                        'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-[12px] transition-colors',
                        active
                          ? 'text-foreground hover:bg-muted/50'
                          : 'text-muted-foreground/50 hover:bg-muted/30'
                      )}
                      onClick={() => toggleStatus(key)}
                    >
                      <span
                        className={cn('h-2 w-2 rounded-full transition-opacity', cfg.dot)}
                        style={{ opacity: active ? 1 : 0.3 }}
                      />
                      <span className="flex-1 text-left font-medium">{cfg.label}</span>
                      <span className="text-[10px] tabular-nums text-muted-foreground">
                        {count}
                      </span>
                      {active && <CheckCircle2 className="h-3 w-3 text-primary shrink-0" />}
                    </button>
                  );
                })}
              </div>
              {!allStatusesSelected && (
                <button
                  className="mt-1.5 flex w-full items-center justify-center gap-1 rounded-md border border-border/60 px-2 py-1 text-[10px] font-medium text-muted-foreground transition-colors hover:bg-muted"
                  onClick={() =>
                    setStatusFilter(new Set(['draft', 'published', 'cancelled', 'completed']))
                  }
                >
                  <X className="h-2.5 w-2.5" />
                  Clear filter
                </button>
              )}
            </PopoverContent>
          </Popover>

          {/* View toggle */}
          <div className="inline-flex items-center rounded-lg border border-border/60 bg-muted/30 p-0.5">
            {VIEW_OPTIONS.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => changeView(key)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-medium transition-all',
                  currentView === key
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Icon className="h-3 w-3" />
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Calendar ────────────────────────────────────────────────────── */}
      <div className="fc-dl-wrapper rounded-lg border border-slate-600/15 bg-slate-900/[0.04] backdrop-blur-md overflow-hidden dark:bg-slate-800/15 dark:border-slate-400/10">
        <FullCalendar
          ref={calendarRef}
          plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
          initialView="dayGridMonth"
          events={calendarEvents}
          eventClick={handleEventClick}
          datesSet={handleDatesSet}
          eventContent={renderEventContent}
          headerToolbar={false}
          height="auto"
          dayMaxEvents={3}
          moreLinkContent={(arg) => (
            <span className="text-[10px] font-medium text-primary">+{arg.num} more</span>
          )}
          nowIndicator
          eventDisplay="block"
          dayHeaderFormat={{ weekday: 'short' }}
          slotMinTime="06:00:00"
          slotMaxTime="22:00:00"
          allDaySlot={false}
          listDayFormat={{ weekday: 'long', month: 'long', day: 'numeric' }}
          listDaySideFormat={false}
          noEventsContent={() => (
            <div className="py-12 text-center">
              <CalendarIcon className="h-8 w-8 mx-auto mb-2 text-muted-foreground/40" />
              <p className="text-[13px] text-muted-foreground">No events in this period</p>
            </div>
          )}
          dateClick={(info) => {
            setSelectedEvent(null);
            setPopoverAnchor(null);
          }}
        />
      </div>

      {/* ── Event popover ───────────────────────────────────────────────── */}
      {selectedEvent && popoverAnchor && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => {
            setSelectedEvent(null);
            setPopoverAnchor(null);
          }}
        >
          <div
            className="absolute z-50 w-80 rounded-lg border border-border/60 bg-popover p-4 shadow-lg animate-in fade-in-0 zoom-in-95"
            style={{
              left: Math.min(popoverAnchor.x - 160, window.innerWidth - 340),
              top: Math.min(popoverAnchor.y - 10, window.innerHeight - 300),
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              onClick={() => {
                setSelectedEvent(null);
                setPopoverAnchor(null);
              }}
            >
              <X className="h-3 w-3" />
            </button>
            <EventPopover
              event={selectedEvent}
              onClose={() => {
                setSelectedEvent(null);
                setPopoverAnchor(null);
              }}
              onNavigate={() => router.push(`/dashboard/events/${selectedEvent.id}`)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
