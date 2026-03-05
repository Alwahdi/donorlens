'use client';

import { useState } from 'react';
import { use } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Button, Progress, DataTable, type ActionDef, type ColumnDef } from '@dl/ui/components/ui';
import {
  Calendar,
  MapPin,
  Globe,
  Users,
  CheckCircle2,
  Clock,
  DollarSign,
  ArrowLeft,
  Ticket,
  BarChart3,
  UserCheck,
  XCircle,
  Share2,
  Copy,
  Check,
  ExternalLink,
  ChevronDown,
  SendHorizonal,
  Ban,
  RotateCcw,
  Pencil,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@dl/ui/lib/utils';
import { formatCurrency, formatDate } from '@/lib/format';
import { containerVariants, itemVariants } from '@/lib/motion';
import {
  useEventQuery,
  useEventStatsQuery,
  useEventAttendeesQuery,
  useEventTicketsQuery,
  useEventMutations,
} from '@dl/api';
import { useCurrentUser } from '@/hooks/useAuth';
import type {
  Event as EventData,
  EventAttendee,
  EventTicket,
  UpdateEventInput,
  UpdateTicketInput,
  EventType,
} from '@dl/api';
import { useActionDeps } from '@/lib/actions/use-action-deps';
import { eventCapabilities } from '@/lib/actions/modules/events';

// ── Status config ─────────────────────────────────────────────────────────────

type EventStatus = 'draft' | 'published' | 'cancelled' | 'completed';

const STATUS_CONFIG: Record<EventStatus, { label: string; dot: string; badge: string }> = {
  draft: {
    label: 'Draft',
    dot: 'bg-slate-400',
    badge: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
  },
  published: {
    label: 'Published',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  },
  cancelled: {
    label: 'Cancelled',
    dot: 'bg-red-400',
    badge: 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20',
  },
  completed: {
    label: 'Completed',
    dot: 'bg-sky-500',
    badge: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20',
  },
};

const STATUS_TRANSITIONS: Record<
  EventStatus,
  { status: EventStatus; label: string; icon: React.ElementType; confirm?: string }[]
> = {
  draft: [{ status: 'published', label: 'Publish', icon: SendHorizonal }],
  published: [
    { status: 'completed', label: 'Mark Complete', icon: CheckCircle2 },
    {
      status: 'cancelled',
      label: 'Cancel Event',
      icon: Ban,
      confirm: 'Cancel this event? Attendees will not be notified automatically.',
    },
    { status: 'draft', label: 'Revert to Draft', icon: RotateCcw },
  ],
  completed: [{ status: 'draft', label: 'Revert to Draft', icon: RotateCcw }],
  cancelled: [{ status: 'draft', label: 'Revert to Draft', icon: RotateCcw }],
};

const ATTENDEE_STATUS_CONFIG: Record<string, { label: string; dot: string; badge: string }> = {
  registered: {
    label: 'Registered',
    dot: 'bg-sky-500',
    badge: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20',
  },
  checked_in: {
    label: 'Checked In',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  },
  cancelled: {
    label: 'Cancelled',
    dot: 'bg-red-400',
    badge: 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20',
  },
  no_show: {
    label: 'No Show',
    dot: 'bg-slate-400',
    badge: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
  },
};

// ── Status changer dropdown ────────────────────────────────────────────────────

function StatusChanger({
  status,
  onChangeStatus,
  loading,
}: {
  status: EventStatus;
  onChangeStatus: (s: EventStatus) => void;
  loading: boolean;
}) {
  const [open, setOpen] = useState(false);
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.draft;
  const transitions = STATUS_TRANSITIONS[status] ?? [];

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        disabled={loading || transitions.length === 0}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12px] font-medium transition-all',
          cfg.badge,
          'hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50'
        )}
      >
        <span className={cn('h-1.5 w-1.5 rounded-full', cfg.dot)} />
        {cfg.label}
        {transitions.length > 0 && (
          <ChevronDown className={cn('h-3 w-3 transition-transform', open && 'rotate-180')} />
        )}
      </button>

      {open && transitions.length > 0 && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-full z-20 mt-1.5 min-w-[180px] rounded-xl border border-border bg-card shadow-lg shadow-black/10 overflow-hidden">
            {transitions.map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.status}
                  onClick={() => {
                    if (t.confirm && !window.confirm(t.confirm)) return;
                    onChangeStatus(t.status);
                    setOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-[13px] font-medium text-foreground transition-colors hover:bg-muted"
                >
                  <Icon
                    className={cn(
                      'h-3.5 w-3.5',
                      t.status === 'published'
                        ? 'text-emerald-500'
                        : t.status === 'cancelled'
                          ? 'text-red-500'
                          : t.status === 'completed'
                            ? 'text-sky-500'
                            : 'text-muted-foreground'
                    )}
                  />
                  {t.label}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

// ── Share card (overview tab sidebar) ─────────────────────────────────────────

function ShareCard({
  eventSlug,
  orgSlug,
  status,
}: {
  eventSlug: string;
  orgSlug: string;
  status: EventStatus;
}) {
  const [copied, setCopied] = useState(false);
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    (typeof window !== 'undefined' ? window.location.origin : '');
  const publicUrl = `${appUrl}/e/${orgSlug}/${eventSlug}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Failed to copy');
    }
  };

  const isLive = status === 'published';

  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-center gap-1.5 mb-3">
        <Share2 className="h-3.5 w-3.5 text-muted-foreground" />
        <h3 className="text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
          Share Link
        </h3>
        {isLive && (
          <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Live
          </span>
        )}
      </div>

      {!isLive && (
        <p className="text-[11px] text-muted-foreground mb-3">
          Publish the event to allow public registration via this link.
        </p>
      )}

      <div className="flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-3 py-2 mb-3">
        <span className="flex-1 min-w-0 truncate text-[11px] font-mono text-foreground">
          {publicUrl}
        </span>
        <button
          onClick={copyLink}
          className="shrink-0 text-muted-foreground hover:text-foreground transition-colors"
          title="Copy link"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-emerald-500" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      <div className="flex gap-2">
        <button
          onClick={copyLink}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border bg-muted/40 px-3 py-2 text-[12px] font-medium text-foreground hover:bg-muted transition-colors"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-emerald-500" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
          {copied ? 'Copied!' : 'Copy link'}
        </button>
        <a
          href={publicUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border bg-muted/40 px-3 py-2 text-[12px] font-medium text-foreground hover:bg-muted transition-colors"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          Open
        </a>
      </div>
    </div>
  );
}

// ── Share button ──────────────────────────────────────────────────────────────

function ShareButton({ eventSlug, orgSlug }: { eventSlug: string; orgSlug: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    (typeof window !== 'undefined' ? window.location.origin : '');
  const publicUrl = `${appUrl}/e/${orgSlug}/${eventSlug}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Failed to copy');
    }
  };

  return (
    <div className="relative">
      <Button size="sm" variant="outline" onClick={() => setOpen((o) => !o)}>
        <Share2 className="mr-1.5 h-3.5 w-3.5" />
        Share
      </Button>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full z-20 mt-1.5 w-80 rounded-xl border border-border bg-card p-4 shadow-lg shadow-black/10">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-3">
              Public event link
            </p>
            <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2 mb-3">
              <span className="flex-1 truncate text-[12px] text-foreground font-mono">
                {publicUrl}
              </span>
              <button
                onClick={copyLink}
                className="shrink-0 text-muted-foreground hover:text-foreground transition-colors"
                title="Copy link"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
            <a
              href={publicUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2 text-[12px] font-medium text-foreground hover:bg-muted transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open public page
            </a>
          </div>
        </>
      )}
    </div>
  );
}

// ── Edit Event Sheet ──────────────────────────────────────────────────────────

function EditEventSheet({
  event,
  onClose,
  onSave,
  saving,
}: {
  event: EventData;
  onClose: () => void;
  onSave: (data: UpdateEventInput) => void;
  saving: boolean;
}) {
  const [form, setForm] = useState({
    name: event.name,
    description: event.description ?? '',
    type: event.type ?? 'other',
    start_date: event.startDate ? event.startDate.slice(0, 16) : '',
    end_date: event.endDate ? event.endDate.slice(0, 16) : '',
    venue_name: event.venueName ?? '',
    venue_address: event.venueAddress ?? '',
    is_virtual: event.isVirtual,
    virtual_url: event.virtualUrl ?? '',
    capacity: event.capacity ? String(event.capacity) : '',
    registration_required: event.registrationRequired,
    registration_deadline: event.registrationDeadline
      ? event.registrationDeadline.slice(0, 16)
      : '',
  });

  const set = (k: string, v: string | boolean) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const data: UpdateEventInput = {
      name: form.name,
      description: form.description || undefined,
      type: form.type as EventType,
      start_date: form.start_date || undefined,
      end_date: form.end_date || undefined,
      venue_name: !form.is_virtual ? form.venue_name || undefined : undefined,
      venue_address: !form.is_virtual ? form.venue_address || undefined : undefined,
      is_virtual: form.is_virtual,
      virtual_url: form.is_virtual ? form.virtual_url || undefined : undefined,
      capacity: form.capacity ? Number(form.capacity) : undefined,
      registration_required: form.registration_required,
      registration_deadline: form.registration_deadline || undefined,
    };
    onSave(data);
  };

  const inputCls =
    'w-full rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40';
  const labelCls =
    'block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-1';

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative ml-auto flex h-full w-full max-w-lg flex-col bg-card shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <h2 className="text-[15px] font-semibold">Edit Event</h2>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-y-auto">
          <div className="flex-1 space-y-4 px-6 py-5">
            <div>
              <label className={labelCls}>Event Name *</label>
              <input
                className={inputCls}
                value={form.name}
                onChange={(e) => set('name', e.target.value)}
                required
              />
            </div>

            <div>
              <label className={labelCls}>Description</label>
              <textarea
                className={cn(inputCls, 'min-h-[90px] resize-y')}
                value={form.description}
                onChange={(e) => set('description', e.target.value)}
              />
            </div>

            <div>
              <label className={labelCls}>Event Type</label>
              <select
                className={inputCls}
                value={form.type}
                onChange={(e) => set('type', e.target.value)}
              >
                {(['gala', 'auction', 'walk_run', 'virtual', 'conference', 'other'] as const).map(
                  (t) => (
                    <option key={t} value={t}>
                      {t.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                    </option>
                  )
                )}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Start Date *</label>
                <input
                  type="datetime-local"
                  className={inputCls}
                  value={form.start_date}
                  onChange={(e) => set('start_date', e.target.value)}
                  required
                />
              </div>
              <div>
                <label className={labelCls}>End Date</label>
                <input
                  type="datetime-local"
                  className={inputCls}
                  value={form.end_date}
                  onChange={(e) => set('end_date', e.target.value)}
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                id="is_virtual"
                type="checkbox"
                className="h-4 w-4 rounded border-border accent-primary"
                checked={form.is_virtual}
                onChange={(e) => set('is_virtual', e.target.checked)}
              />
              <label htmlFor="is_virtual" className="text-sm text-foreground">
                Virtual event
              </label>
            </div>

            {form.is_virtual ? (
              <div>
                <label className={labelCls}>Virtual URL</label>
                <input
                  className={inputCls}
                  placeholder="https://zoom.us/..."
                  value={form.virtual_url}
                  onChange={(e) => set('virtual_url', e.target.value)}
                />
              </div>
            ) : (
              <>
                <div>
                  <label className={labelCls}>Venue Name</label>
                  <input
                    className={inputCls}
                    value={form.venue_name}
                    onChange={(e) => set('venue_name', e.target.value)}
                  />
                </div>
                <div>
                  <label className={labelCls}>Venue Address</label>
                  <input
                    className={inputCls}
                    value={form.venue_address}
                    onChange={(e) => set('venue_address', e.target.value)}
                  />
                </div>
              </>
            )}

            <div>
              <label className={labelCls}>Capacity</label>
              <input
                type="number"
                min="0"
                className={inputCls}
                placeholder="Unlimited"
                value={form.capacity}
                onChange={(e) => set('capacity', e.target.value)}
              />
            </div>

            <div className="flex items-center gap-2">
              <input
                id="reg_required"
                type="checkbox"
                className="h-4 w-4 rounded border-border accent-primary"
                checked={form.registration_required}
                onChange={(e) => set('registration_required', e.target.checked)}
              />
              <label htmlFor="reg_required" className="text-sm text-foreground">
                Registration required
              </label>
            </div>

            {form.registration_required && (
              <div>
                <label className={labelCls}>Registration Deadline</label>
                <input
                  type="datetime-local"
                  className={inputCls}
                  value={form.registration_deadline}
                  onChange={(e) => set('registration_deadline', e.target.value)}
                />
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex gap-3 border-t border-border px-6 py-4">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" className="flex-1" disabled={saving}>
              {saving ? 'Saving…' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Edit Ticket Sheet ─────────────────────────────────────────────────────────

function EditTicketSheet({
  ticket,
  eventId,
  onClose,
  onSave,
  saving,
}: {
  ticket: EventTicket;
  eventId: string;
  onClose: () => void;
  onSave: (ticketId: string, data: UpdateTicketInput) => void;
  saving: boolean;
}) {
  const [form, setForm] = useState({
    name: ticket.name,
    description: ticket.description ?? '',
    price: String(ticket.price ?? 0),
    capacity: ticket.capacity ? String(ticket.capacity) : '',
    is_active: ticket.isActive,
  });
  const set = (k: string, v: string | boolean) => setForm((f) => ({ ...f, [k]: v }));

  const inputCls =
    'w-full rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40';
  const labelCls =
    'block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-1';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(ticket.id, {
      name: form.name,
      description: form.description || undefined,
      price: Number(form.price),
      capacity: form.capacity ? Number(form.capacity) : undefined,
      is_active: form.is_active,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative ml-auto flex h-full w-full max-w-md flex-col bg-card shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <h2 className="text-[15px] font-semibold">Edit Ticket Tier</h2>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-y-auto">
          <div className="flex-1 space-y-4 px-6 py-5">
            <div>
              <label className={labelCls}>Name *</label>
              <input
                className={inputCls}
                value={form.name}
                onChange={(e) => set('name', e.target.value)}
                required
              />
            </div>
            <div>
              <label className={labelCls}>Description</label>
              <textarea
                className={cn(inputCls, 'min-h-[70px] resize-y')}
                value={form.description}
                onChange={(e) => set('description', e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Price ($)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className={inputCls}
                  value={form.price}
                  onChange={(e) => set('price', e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Capacity</label>
                <input
                  type="number"
                  min="0"
                  className={inputCls}
                  placeholder="Unlimited"
                  value={form.capacity}
                  onChange={(e) => set('capacity', e.target.value)}
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                id="ticket_active"
                type="checkbox"
                className="h-4 w-4 rounded border-border accent-primary"
                checked={form.is_active}
                onChange={(e) => set('is_active', e.target.checked)}
              />
              <label htmlFor="ticket_active" className="text-sm text-foreground">
                Active (available for purchase)
              </label>
            </div>
          </div>
          <div className="flex gap-3 border-t border-border px-6 py-4">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" className="flex-1" disabled={saving}>
              {saving ? 'Saving…' : 'Save'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

type Tab = 'overview' | 'attendees' | 'tickets';

export default function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('overview');
  const [editingTicket, setEditingTicket] = useState<EventTicket | null>(null);
  const [attendeeFilter, setAttendeeFilter] = useState('');

  const { data: user } = useCurrentUser();
  const { data: event, isLoading } = useEventQuery(id);
  const { data: stats } = useEventStatsQuery(id);
  const { data: attendees = [] } = useEventAttendeesQuery(id);
  const { data: tickets = [] } = useEventTicketsQuery(id);
  const { update, updateTicket, checkInAttendee, cancelAttendee } = useEventMutations();

  const actionDeps = useActionDeps({
    mutations: { update, remove: { mutate: () => {}, mutateAsync: async () => {} } },
  });
  const { sheetState } = actionDeps;

  const handleStatusChange = (newStatus: EventStatus) => {
    update.mutate(
      { id, data: { status: newStatus } },
      {
        onSuccess: () => toast.success(`Event ${STATUS_CONFIG[newStatus]?.label ?? newStatus}`),
        onError: (err: any) => toast.error(err?.message || 'Failed to update status'),
      }
    );
  };

  const handleSaveEvent = (data: UpdateEventInput) => {
    update.mutate(
      { id, data },
      {
        onSuccess: () => {
          toast.success('Event updated');
          sheetState.closeSheet('edit-event');
        },
        onError: (err: any) => toast.error(err?.message || 'Failed to update event'),
      }
    );
  };

  const handleSaveTicket = (ticketId: string, data: UpdateTicketInput) => {
    updateTicket.mutate(
      { eventId: id, ticketId, data },
      {
        onSuccess: () => {
          toast.success('Ticket updated');
          setEditingTicket(null);
        },
        onError: (err: any) => toast.error(err?.message || 'Failed to update ticket'),
      }
    );
  };

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="animate-spin h-6 w-6 rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-3">
        <Calendar className="h-8 w-8 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">Event not found</p>
        <Button variant="outline" size="sm" onClick={() => router.push('/dashboard/events')}>
          Back to events
        </Button>
      </div>
    );
  }

  const checkinPct =
    stats && stats.totalAttendees > 0
      ? Math.round((stats.checkedIn / stats.totalAttendees) * 100)
      : 0;

  const capacityPct =
    stats?.capacity && stats.totalAttendees > 0
      ? Math.min(Math.round((stats.totalAttendees / stats.capacity) * 100), 100)
      : 0;

  const orgSlug = user?.orgSlug ?? '';

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Back + Header */}
      <motion.div variants={itemVariants} className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <Button
            variant="ghost"
            size="icon"
            className="mt-0.5 h-8 w-8 shrink-0"
            onClick={() => router.push('/dashboard/events')}
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
                {event.name}
              </h1>
              <StatusChanger
                status={event.status as EventStatus}
                onChangeStatus={handleStatusChange}
                loading={update.isPending}
              />
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-[12px] text-muted-foreground">
                {event.isVirtual ? (
                  <span className="flex items-center gap-1">
                    <Globe className="h-3 w-3" /> Virtual
                  </span>
                ) : (
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3 w-3" /> {event.venueName || 'TBD'}
                  </span>
                )}
              </span>
              <span className="text-muted-foreground">·</span>
              <span className="text-[12px] text-muted-foreground flex items-center gap-1">
                <Calendar className="h-3 w-3" /> {formatDate(event.startDate)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Edit button */}
          <Button size="sm" variant="outline" onClick={() => sheetState.openSheet('edit-event', event)}>
            <Pencil className="mr-1.5 h-3.5 w-3.5" />
            Edit
          </Button>

          {/* Quick publish if draft */}
          {event.status === 'draft' && (
            <Button
              size="sm"
              onClick={() => handleStatusChange('published')}
              disabled={update.isPending}
              className="bg-emerald-500 hover:bg-emerald-600 text-white"
            >
              <SendHorizonal className="mr-1.5 h-3.5 w-3.5" />
              Publish
            </Button>
          )}

          {/* Share button — always visible when we have org slug */}
          {orgSlug && <ShareButton eventSlug={event.slug} orgSlug={orgSlug} />}
        </div>
      </motion.div>

      {/* Published banner */}
      {event.status === 'published' && orgSlug && (
        <motion.div variants={itemVariants}>
          <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <p className="text-[13px] font-medium text-emerald-700 dark:text-emerald-400">
                Event is live — anyone with the link can register
              </p>
            </div>
            <a
              href={`${process.env.NEXT_PUBLIC_APP_URL || ''}/e/${orgSlug}/${event.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-[12px] font-medium text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300 transition-colors shrink-0"
            >
              View page <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </motion.div>
      )}

      {/* Stats row */}
      <motion.div variants={itemVariants} className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 mb-1">
            <Users className="h-4 w-4 text-muted-foreground" />
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Registered
            </span>
          </div>
          <p className="text-2xl font-bold tabular-nums">{stats?.totalAttendees ?? 0}</p>
          {stats?.capacity && (
            <p className="text-[11px] text-muted-foreground mt-0.5">of {stats.capacity} cap</p>
          )}
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 mb-1">
            <UserCheck className="h-4 w-4 text-emerald-500" />
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Checked In
            </span>
          </div>
          <p className="text-2xl font-bold tabular-nums">{stats?.checkedIn ?? 0}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">{checkinPct}% of registered</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 mb-1">
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Capacity
            </span>
          </div>
          <p className="text-2xl font-bold tabular-nums">
            {stats?.capacity ? `${capacityPct}%` : '—'}
          </p>
          {stats?.capacity && <Progress value={capacityPct} className="h-1 mt-1.5" />}
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 mb-1">
            <DollarSign className="h-4 w-4 text-muted-foreground" />
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Revenue
            </span>
          </div>
          <p className="text-2xl font-bold tabular-nums">
            {formatCurrency(stats?.ticketRevenue ?? 0)}
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {stats?.soldCount ?? 0} tickets sold
          </p>
        </div>
      </motion.div>

      {/* Tabs */}
      <motion.div variants={itemVariants}>
        <div className="flex gap-0.5 border-b border-border mb-5">
          {(['overview', 'attendees', 'tickets'] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cn(
                'px-4 py-2.5 text-[13px] font-medium transition-colors capitalize',
                'border-b-2 -mb-px',
                tab === t
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Overview tab */}
        {tab === 'overview' && (
          <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
            {/* Left column */}
            <div className="space-y-4">
              {event.description && (
                <div className="rounded-xl border border-border bg-card p-5">
                  <h3 className="text-sm font-semibold mb-2">About</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {event.description}
                  </p>
                </div>
              )}
              <div className="rounded-xl border border-border bg-card p-5">
                <h3 className="text-sm font-semibold mb-4">Details</h3>
                <div className="space-y-3 text-sm">
                  <div className="flex items-start gap-3">
                    <Calendar className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                    <div>
                      <p className="text-[11px] text-muted-foreground">Date</p>
                      <p className="font-medium">
                        {formatDate(event.startDate)}
                        {event.endDate ? ` → ${formatDate(event.endDate)}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    {event.isVirtual ? (
                      <Globe className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                    ) : (
                      <MapPin className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                    )}
                    <div>
                      <p className="text-[11px] text-muted-foreground">Location</p>
                      <p className="font-medium">
                        {event.isVirtual
                          ? event.virtualUrl || 'Virtual Event'
                          : [event.venueName, event.venueAddress].filter(Boolean).join(' — ') ||
                            '—'}
                      </p>
                    </div>
                  </div>
                  {event.registrationRequired && event.registrationDeadline && (
                    <div className="flex items-start gap-3">
                      <Clock className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                      <div>
                        <p className="text-[11px] text-muted-foreground">Registration Deadline</p>
                        <p className="font-medium">{formatDate(event.registrationDeadline)}</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right column — share card */}
            {orgSlug && (
              <div className="space-y-4">
                <ShareCard
                  eventSlug={event.slug}
                  orgSlug={orgSlug}
                  status={event.status as EventStatus}
                />
              </div>
            )}
          </div>
        )}

        {/* Attendees tab */}
        {tab === 'attendees' && (
          <DataTable
            columns={(() => {
              const attendeeColumns: ColumnDef<EventAttendee>[] = [
                {
                  id: 'name',
                  accessorFn: (row) => `${row.firstName} ${row.lastName}`,
                  header: 'Name',
                  cell: ({ row }) => {
                    const a = row.original;
                    return (
                      <div>
                        <p className="text-[13px] font-medium text-foreground">
                          {a.firstName} {a.lastName}
                        </p>
                        {a.phone && (
                          <p className="text-[11px] text-muted-foreground">{a.phone}</p>
                        )}
                      </div>
                    );
                  },
                },
                {
                  accessorKey: 'email',
                  header: 'Email',
                  cell: ({ row }) => (
                    <span className="text-[13px] text-muted-foreground">{row.original.email}</span>
                  ),
                },
                {
                  accessorKey: 'status',
                  header: 'Status',
                  meta: {
                    type: 'enum' as const,
                    filterOptions: Object.entries(ATTENDEE_STATUS_CONFIG).map(([value, { label }]) => ({ label, value })),
                  },
                  cell: ({ row }) => {
                    const cfg = ATTENDEE_STATUS_CONFIG[row.original.status] ?? ATTENDEE_STATUS_CONFIG.registered;
                    return (
                      <span className={cn('inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium', cfg.badge)}>
                        <span className={cn('h-1.5 w-1.5 rounded-full', cfg.dot)} />
                        {cfg.label}
                      </span>
                    );
                  },
                },
              ];
              return attendeeColumns;
            })()}
            data={attendees}
            globalFilter={attendeeFilter}
            onGlobalFilterChange={setAttendeeFilter}
            actions={[
              {
                id: 'checkin',
                label: 'Check In',
                icon: CheckCircle2,
                onAction: (a) =>
                  checkInAttendee.mutate(
                    { eventId: id, attendeeId: a.id },
                    { onSuccess: () => toast.success(`${a.firstName} ${a.lastName} checked in`) }
                  ),
              },
              {
                id: 'cancel',
                label: 'Cancel Registration',
                icon: XCircle,
                variant: 'destructive',
                onAction: (a) =>
                  cancelAttendee.mutate(
                    { eventId: id, attendeeId: a.id },
                    { onSuccess: () => toast.success('Registration cancelled') }
                  ),
              },
            ] as ActionDef<EventAttendee>[]}
            enableContextMenu
            pagination={{ pageIndex: 0, pageSize: 20, pageSizeOptions: [10, 20, 50] }}
            emptyState={
              <div className="flex flex-col items-center gap-2 py-8">
                <Users className="h-8 w-8 text-muted-foreground/40" />
                <p className="text-[13px] text-muted-foreground">No attendees yet</p>
              </div>
            }
            density="normal"
          />
        )}

        {/* Tickets tab */}
        {tab === 'tickets' && (
          <div className="space-y-3">
            {tickets.length === 0 ? (
              <div className="rounded-xl border border-border bg-card p-12 flex flex-col items-center gap-3">
                <Ticket className="h-8 w-8 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">No ticket tiers configured</p>
              </div>
            ) : (
              tickets.map((t: EventTicket) => {
                const soldPct = t.capacity ? Math.min((t.soldCount / t.capacity) * 100, 100) : 0;
                return (
                  <div key={t.id} className="rounded-xl border border-border bg-card p-5">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h3 className="font-semibold text-foreground">{t.name}</h3>
                        {t.description && (
                          <p className="text-[12px] text-muted-foreground mt-0.5">
                            {t.description}
                          </p>
                        )}
                      </div>
                      <div className="flex items-start gap-3">
                        <div className="text-right">
                          <p className="text-lg font-bold tabular-nums text-foreground">
                            {t.price === 0 ? 'Free' : formatCurrency(t.price)}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {t.soldCount} sold{t.capacity ? ` / ${t.capacity}` : ''}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                          onClick={() => setEditingTicket(t)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                    {t.capacity && (
                      <div>
                        <Progress value={soldPct} className="h-1.5" />
                        <p className="text-[11px] text-muted-foreground mt-1">
                          {Math.max(0, (t.capacity ?? 0) - t.soldCount)} remaining
                        </p>
                      </div>
                    )}
                    {!t.isActive && (
                      <span className="inline-flex mt-2 items-center text-[11px] font-medium text-muted-foreground">
                        Inactive
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </motion.div>

      {/* Edit event sheet */}
      {sheetState.isOpen('edit-event') && (
        <EditEventSheet
          event={event}
          onClose={() => sheetState.closeSheet('edit-event')}
          onSave={handleSaveEvent}
          saving={update.isPending}
        />
      )}

      {/* Edit ticket sheet */}
      {editingTicket && (
        <EditTicketSheet
          ticket={editingTicket}
          eventId={id}
          onClose={() => setEditingTicket(null)}
          onSave={handleSaveTicket}
          saving={updateTicket.isPending}
        />
      )}
    </motion.div>
  );
}
