'use client';

import { useState, useMemo, use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { DetailPageShell } from '@dl/ui/components';
import { Button, Progress, DataTable, type ActionDef, type ColumnDef } from '@dl/ui/components/ui';
import { Card, CardContent, CardHeader, CardTitle } from '@dl/ui/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@dl/ui/components/ui/tabs';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@dl/ui/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@dl/ui/components/ui/popover';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@dl/ui/components/ui/dialog';
import { ScrollArea } from '@dl/ui/components/ui/scroll-area';
import {
  Calendar,
  MapPin,
  Globe,
  Users,
  CheckCircle2,
  Clock,
  DollarSign,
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
  Plus,
  X,
  Mail,
  RefreshCw,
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
import { AuditHistory } from '@/components/audit/audit-history';
import { AddAttendeeSheet } from '@/components/events/add-attendee-sheet';
import { SendInvitationsSheet } from '@/components/events/send-invitations-sheet';
import {
  useInvitationListQuery,
  useInvitationStatsQuery,
  useInvitationMutations,
} from '@dl/api';
import type { EventInvitation, InvitationStatus } from '@dl/api';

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

const INVITATION_STATUS_CONFIG: Record<string, { label: string; dot: string; badge: string }> = {
  pending: { label: 'Pending', dot: 'bg-slate-400', badge: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20' },
  sent: { label: 'Sent', dot: 'bg-sky-500', badge: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20' },
  delivered: { label: 'Delivered', dot: 'bg-blue-500', badge: 'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20' },
  opened: { label: 'Opened', dot: 'bg-violet-500', badge: 'bg-violet-500/10 text-violet-700 dark:text-violet-400 border-violet-500/20' },
  accepted: { label: 'Accepted', dot: 'bg-emerald-500', badge: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20' },
  declined: { label: 'Declined', dot: 'bg-red-400', badge: 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20' },
  maybe: { label: 'Maybe', dot: 'bg-amber-500', badge: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20' },
  expired: { label: 'Expired', dot: 'bg-slate-300', badge: 'bg-slate-500/10 text-slate-500 dark:text-slate-500 border-slate-500/20' },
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
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.draft;
  const transitions = STATUS_TRANSITIONS[status] ?? [];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild disabled={loading || transitions.length === 0}>
        <button
          className={cn(
            'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12px] font-medium transition-all',
            cfg.badge,
            'hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50'
          )}
        >
          <span className={cn('h-1.5 w-1.5 rounded-full', cfg.dot)} />
          {cfg.label}
          {transitions.length > 0 && (
            <ChevronDown className="h-3 w-3" />
          )}
        </button>
      </DropdownMenuTrigger>
      {transitions.length > 0 && (
        <DropdownMenuContent align="start" className="min-w-[180px]">
          {transitions.map((t) => {
            const Icon = t.icon;
            return (
              <DropdownMenuItem
                key={t.status}
                onClick={() => {
                  if (t.confirm && !window.confirm(t.confirm)) return;
                  onChangeStatus(t.status);
                }}
                className="gap-2.5 text-[13px] font-medium"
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
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      )}
    </DropdownMenu>
  );
}

// ── Share button (header) ─────────────────────────────────────────────────────

function ShareButton({ eventSlug, orgSlug }: { eventSlug: string; orgSlug: string }) {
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
    <Popover>
      <PopoverTrigger asChild>
        <Button size="sm" variant="outline">
          <Share2 className="mr-1.5 h-3.5 w-3.5" />
          Share
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-4">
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
      </PopoverContent>
    </Popover>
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
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg p-0 gap-0 max-h-[90vh] flex flex-col">
        <DialogHeader className="shrink-0 border-b border-border px-6 py-4">
          <DialogTitle className="text-[15px] font-semibold">Edit Event</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col min-h-0">
          <ScrollArea className="flex-1">
            <div className="space-y-4 px-6 py-5">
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
                        {t.replace('_', ' ').replace(/\b\w/g, (c: string) => c.toUpperCase())}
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
          </ScrollArea>

          <div className="flex gap-3 shrink-0 border-t border-border px-6 py-4">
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
              {saving ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ── Edit Ticket Sheet ─────────────────────────────────────────────────────────

function EditTicketSheet({
  ticket,
  onClose,
  onSave,
  saving,
}: {
  ticket: EventTicket;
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
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md p-0 gap-0">
        <DialogHeader className="shrink-0 border-b border-border px-6 py-4">
          <DialogTitle className="text-[15px] font-semibold">Edit Ticket Tier</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4 px-6 py-5">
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
          <div className="flex gap-3 shrink-0 border-t border-border px-6 py-4">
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
              {saving ? 'Saving...' : 'Save'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ── Attendee columns ──────────────────────────────────────────────────────────

const attendeeColumns: ColumnDef<EventAttendee>[] = [
  {
    id: 'name',
    accessorFn: (row: EventAttendee) => `${row.firstName} ${row.lastName}`,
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
      filterOptions: Object.entries(ATTENDEE_STATUS_CONFIG).map(([value, { label }]) => ({
        label,
        value,
      })),
    },
    cell: ({ row }) => {
      const cfg =
        ATTENDEE_STATUS_CONFIG[row.original.status] ?? ATTENDEE_STATUS_CONFIG.registered;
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
];

// ── Invitation columns ───────────────────────────────────────────────────────

const invitationColumns: ColumnDef<EventInvitation>[] = [
  {
    id: 'name',
    accessorFn: (row: EventInvitation) =>
      row.firstName || row.lastName ? `${row.firstName ?? ''} ${row.lastName ?? ''}`.trim() : row.email,
    header: 'Name',
    cell: ({ row }) => {
      const inv = row.original;
      const hasName = inv.firstName || inv.lastName;
      return (
        <div>
          <p className="text-[13px] font-medium text-foreground">
            {hasName ? `${inv.firstName ?? ''} ${inv.lastName ?? ''}`.trim() : inv.email}
          </p>
          {hasName && (
            <p className="text-[11px] text-muted-foreground">{inv.email}</p>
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
      filterOptions: Object.entries(INVITATION_STATUS_CONFIG).map(([value, { label }]) => ({
        label,
        value,
      })),
    },
    cell: ({ row }) => {
      const cfg =
        INVITATION_STATUS_CONFIG[row.original.status] ?? INVITATION_STATUS_CONFIG.pending;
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
    accessorKey: 'sentAt',
    header: 'Sent',
    cell: ({ row }) => (
      <span className="text-[12px] text-muted-foreground">
        {row.original.sentAt ? formatDate(row.original.sentAt) : 'Not sent'}
      </span>
    ),
  },
  {
    accessorKey: 'respondedAt',
    header: 'Responded',
    cell: ({ row }) => (
      <span className="text-[12px] text-muted-foreground">
        {row.original.respondedAt ? formatDate(row.original.respondedAt) : '\u2014'}
      </span>
    ),
  },
];

// ── Page ─────────────────────────────────────────────────────────────────────

export default function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [editingTicket, setEditingTicket] = useState<EventTicket | null>(null);
  const [expandedTicketId, setExpandedTicketId] = useState<string | null>(null);
  const [attendeeFilter, setAttendeeFilter] = useState('');
  const [showAddAttendee, setShowAddAttendee] = useState(false);
  const [showInviteSheet, setShowInviteSheet] = useState(false);
  const [invitationFilter, setInvitationFilter] = useState<InvitationStatus | undefined>();

  const { data: user } = useCurrentUser();
  const { data: event, isLoading } = useEventQuery(id);
  const { data: stats } = useEventStatsQuery(id);
  const { data: attendees = [] } = useEventAttendeesQuery(id);
  const { data: tickets = [] } = useEventTicketsQuery(id);
  const { update, updateTicket, checkInAttendee, cancelAttendee } = useEventMutations();
  const { data: invitations = [] } = useInvitationListQuery(id, { status: invitationFilter });
  const { data: invitationStats } = useInvitationStatsQuery(id);
  const { resend: resendInvitation } = useInvitationMutations();

  const actionDeps = useActionDeps({
    mutations: { update, remove: { mutate: () => {}, mutateAsync: async () => {} } },
  });
  const { sheetState } = actionDeps;

  const isValidStatus = (s: string): s is EventStatus => s in STATUS_CONFIG;

  const attendeeActions = useMemo<ActionDef<EventAttendee>[]>(
    () => [
      {
        id: 'checkin',
        label: 'Check In',
        icon: CheckCircle2,
        isAvailable: (a: EventAttendee) => a.status !== 'checked_in' && a.status !== 'cancelled',
        onAction: (a: EventAttendee) =>
          checkInAttendee.mutate(
            { eventId: id, attendeeId: a.id },
            { onSuccess: () => toast.success(`${a.firstName} ${a.lastName} checked in`) }
          ),
      },
      {
        id: 'cancel',
        label: 'Cancel Registration',
        icon: XCircle,
        variant: 'destructive' as const,
        isAvailable: (a: EventAttendee) => a.status !== 'cancelled' && a.status !== 'checked_in',
        onAction: (a: EventAttendee) =>
          cancelAttendee.mutate(
            { eventId: id, attendeeId: a.id },
            { onSuccess: () => toast.success('Registration cancelled') }
          ),
      },
    ],
    [id, checkInAttendee, cancelAttendee]
  );

  const invitationActions = useMemo<ActionDef<EventInvitation>[]>(
    () => [
      {
        id: 'resend',
        label: 'Resend Invitation',
        icon: RefreshCw,
        isAvailable: (inv: EventInvitation) => inv.status === 'sent' || inv.status === 'delivered',
        onAction: (inv: EventInvitation) =>
          resendInvitation.mutate(
            { eventId: id, invitationIds: [inv.id] },
            { onSuccess: () => toast.success('Invitation resent') }
          ),
      },
    ],
    [id, resendInvitation]
  );

  const nonRespondedInvitations = useMemo(
    () => invitations.filter((inv: EventInvitation) => !['accepted', 'declined', 'maybe'].includes(inv.status)),
    [invitations]
  );

  const handleStatusChange = (newStatus: EventStatus) => {
    update.mutate(
      { id, data: { status: newStatus } },
      {
        onSuccess: () => toast.success(`Event ${STATUS_CONFIG[newStatus]?.label ?? newStatus}`),
        onError: (err: Error) => toast.error(err?.message || 'Failed to update status'),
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
        onError: (err: Error) => toast.error(err?.message || 'Failed to update event'),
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
        onError: (err: Error) => toast.error(err?.message || 'Failed to update ticket'),
      }
    );
  };

  // ── Loading ──────────────────────────────────────────────────────────────────

  if (isLoading) {
    return (
      <DetailPageShell maxWidth="full">
        <div className="space-y-6">
          <div className="flex items-center gap-4">
            <div className="h-5 w-20 bg-muted/40 rounded animate-pulse" />
          </div>
          <div className="space-y-2">
            <div className="h-7 w-64 bg-muted/40 rounded animate-pulse" />
            <div className="h-4 w-40 bg-muted/40 rounded animate-pulse" />
          </div>
          <div className="grid grid-cols-4 gap-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-24 rounded-xl bg-muted/30 animate-pulse" />
            ))}
          </div>
        </div>
      </DetailPageShell>
    );
  }

  if (!event) {
    return (
      <DetailPageShell maxWidth="full">
        <div className="flex flex-col items-center justify-center py-24 gap-4">
          <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center">
            <Calendar className="h-6 w-6 text-muted-foreground" />
          </div>
          <p className="text-sm text-muted-foreground">Event not found</p>
          <Link href="/dashboard/events">
            <Button variant="outline" size="sm">
              <Calendar className="mr-1.5 h-3.5 w-3.5" />
              Back to Events
            </Button>
          </Link>
        </div>
      </DetailPageShell>
    );
  }

  // ── Derived data ───────────────────────────────────────────────────────────

  const checkinPct =
    stats && stats.totalAttendees > 0
      ? Math.round((stats.checkedIn / stats.totalAttendees) * 100)
      : 0;

  const capacityPct =
    stats?.capacity && stats.totalAttendees > 0
      ? Math.min(Math.round((stats.totalAttendees / stats.capacity) * 100), 100)
      : 0;

  const orgSlug = user?.orgSlug ?? '';
  const eventType = (event.type ?? 'other').replace('_', ' ').replace(/\b\w/g, (c: string) => c.toUpperCase());

  const topAttendees = attendees
    .filter((a: EventAttendee) => a.status === 'checked_in' || a.status === 'registered')
    .slice(0, 5);

  const checkedInCount = attendees.filter((a: EventAttendee) => a.status === 'checked_in').length;
  const registeredCount = attendees.filter((a: EventAttendee) => a.status === 'registered').length;
  const cancelledCount = attendees.filter((a: EventAttendee) => a.status === 'cancelled').length;

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <DetailPageShell maxWidth="full">
      <motion.div
        className="space-y-5"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        {/* ═══ BACK NAV ═══ */}
        <motion.div variants={itemVariants}>
          <Link href="/dashboard/events">
            <Button
              variant="ghost"
              size="sm"
              className="-ml-2 gap-1.5 text-muted-foreground hover:text-foreground"
            >
              <Calendar className="h-3.5 w-3.5" />
              Events
            </Button>
          </Link>
        </motion.div>

        {/* ═══ HERO HEADER ═══ */}
        <motion.div
          variants={itemVariants}
          className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between"
        >
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight">{event.name}</h1>
              <StatusChanger
                status={isValidStatus(event.status) ? event.status : 'draft'}
                onChangeStatus={handleStatusChange}
                loading={update.isPending}
              />
            </div>
            <div className="flex items-center gap-3 text-[13px] text-muted-foreground">
              <span className="flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                {formatDate(event.startDate)}
              </span>
              <span className="text-border">|</span>
              <span className="capitalize">{eventType}</span>
              {event.isVirtual ? (
                <>
                  <span className="text-border">|</span>
                  <span className="flex items-center gap-1">
                    <Globe className="h-3.5 w-3.5" /> Virtual
                  </span>
                </>
              ) : event.venueName ? (
                <>
                  <span className="text-border">|</span>
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" /> {event.venueName}
                  </span>
                </>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              size="sm"
              variant="outline"
              onClick={() => sheetState.openSheet('edit-event', event)}
              className="gap-1.5"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </Button>

            {event.status === 'draft' && (
              <Button
                size="sm"
                onClick={() => handleStatusChange('published')}
                disabled={update.isPending}
                className="bg-emerald-500 hover:bg-emerald-600 text-white gap-1.5"
              >
                <SendHorizonal className="h-3.5 w-3.5" />
                Publish
              </Button>
            )}

            {orgSlug && <ShareButton eventSlug={event.slug} orgSlug={orgSlug} />}
          </div>
        </motion.div>

        {/* ═══ PUBLISHED BANNER ═══ */}
        {event.status === 'published' && orgSlug && (
          <motion.div variants={itemVariants}>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] px-4 py-3">
              <div className="flex items-center gap-2.5">
                <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                <p className="text-[13px] font-medium text-emerald-700 dark:text-emerald-400">
                  Event is live -- anyone with the link can register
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

        {/* ═══ KEY METRICS ═══ */}
        <motion.div variants={itemVariants} className="grid gap-3 grid-cols-1 sm:grid-cols-4">
          {[
            {
              label: 'Registered',
              value: String(stats?.totalAttendees ?? 0),
              icon: <Users className="h-5 w-5" />,
              accent: 'text-sky-600 dark:text-sky-400',
              iconBg: 'bg-sky-500/10',
              sub: stats?.capacity ? `of ${stats.capacity} capacity` : 'no cap set',
            },
            {
              label: 'Checked In',
              value: String(stats?.checkedIn ?? 0),
              icon: <UserCheck className="h-5 w-5" />,
              accent: 'text-emerald-600 dark:text-emerald-400',
              iconBg: 'bg-emerald-500/10',
              sub: `${checkinPct}% of registered`,
            },
            {
              label: 'Capacity',
              value: stats?.capacity ? `${capacityPct}%` : '--',
              icon: <BarChart3 className="h-5 w-5" />,
              accent: 'text-primary',
              iconBg: 'bg-primary/10',
              sub: stats?.capacity
                ? `${Math.max(0, stats.capacity - (stats?.totalAttendees ?? 0))} spots left`
                : 'unlimited',
              progress: stats?.capacity ? capacityPct : undefined,
            },
            {
              label: 'Revenue',
              value: formatCurrency(stats?.ticketRevenue ?? 0),
              icon: <DollarSign className="h-5 w-5" />,
              accent: 'text-emerald-600 dark:text-emerald-400',
              iconBg: 'bg-emerald-500/10',
              sub: `${stats?.soldCount ?? 0} tickets sold`,
            },
          ].map((m) => (
            <Card key={m.label} className="border-border/60 shadow-none">
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide mb-1">
                      {m.label}
                    </p>
                    <p className={cn('text-xl font-bold tracking-tight tabular-nums', m.accent)}>
                      {m.value}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">{m.sub}</p>
                    {'progress' in m && m.progress !== undefined && (
                      <div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden">
                        <div
                          className={cn(
                            'h-full rounded-full transition-all duration-500',
                            m.progress >= 90
                              ? 'bg-red-500'
                              : m.progress >= 70
                                ? 'bg-amber-500'
                                : 'bg-emerald-500'
                          )}
                          style={{ width: `${m.progress}%` }}
                        />
                      </div>
                    )}
                  </div>
                  <div
                    className={cn(
                      'flex h-9 w-9 items-center justify-center rounded-xl shrink-0',
                      m.iconBg
                    )}
                  >
                    <div className={m.accent}>{m.icon}</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </motion.div>

        {/* ═══ MAIN CONTENT AREA (two-column) ═══ */}
        <motion.div variants={itemVariants} className="grid gap-6 lg:grid-cols-[1fr_320px]">
          {/* ── Left: Description + Tabs ── */}
          <div className="space-y-6 min-w-0">
            {/* About section (always visible, was "overview") */}
            {event.description && (
              <Card className="border-border/60 shadow-none">
                <CardHeader className="pb-2">
                  <CardTitle className="text-[13px] font-semibold">About</CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {event.description}
                  </p>
                </CardContent>
              </Card>
            )}

            {/* ═══ TABS ═══ */}
            <Tabs defaultValue="attendees" className="space-y-4">
              <TabsList variant="pills" className="w-full justify-start">
                <TabsTrigger value="attendees" variant="pills">
                  Attendees
                  {attendees.length > 0 && (
                    <span className="ml-1.5 rounded-full bg-muted px-1.5 py-0.5 text-[10px] tabular-nums">
                      {attendees.length}
                    </span>
                  )}
                </TabsTrigger>
                <TabsTrigger value="invitations" variant="pills">
                  Invitations
                  {invitationStats && invitationStats.total > 0 && (
                    <span className="ml-1.5 rounded-full bg-muted px-1.5 py-0.5 text-[10px] tabular-nums">
                      {invitationStats.total}
                    </span>
                  )}
                </TabsTrigger>
                <TabsTrigger value="tickets" variant="pills">
                  Tickets
                  {tickets.length > 0 && (
                    <span className="ml-1.5 rounded-full bg-muted px-1.5 py-0.5 text-[10px] tabular-nums">
                      {tickets.length}
                    </span>
                  )}
                </TabsTrigger>
                <TabsTrigger value="history" variant="pills">
                  History
                </TabsTrigger>
              </TabsList>

              {/* ── Attendees Tab ── */}
              <TabsContent value="attendees" className="mt-0 space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-[13px] text-muted-foreground">
                    {attendees.length} attendee{attendees.length !== 1 ? 's' : ''} registered
                  </p>
                  <Button size="sm" onClick={() => setShowAddAttendee(true)}>
                    <Plus className="mr-1.5 h-3.5 w-3.5" />
                    Add Attendee
                  </Button>
                </div>
                <DataTable
                  columns={attendeeColumns}
                  data={attendees}
                  globalFilter={attendeeFilter}
                  onGlobalFilterChange={setAttendeeFilter}
                  actions={attendeeActions}
                  enableContextMenu
                  pagination={{ pageIndex: 0, pageSize: 20, pageSizeOptions: [10, 20, 50] }}
                  emptyState={
                    <div className="flex flex-col items-center gap-3 py-12">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                        <Users className="h-6 w-6 text-muted-foreground" />
                      </div>
                      <div className="text-center">
                        <p className="text-[13px] font-medium">No attendees yet</p>
                        <p className="text-[12px] text-muted-foreground mt-1">Add your first attendee to get started</p>
                      </div>
                      <Button size="sm" variant="outline" onClick={() => setShowAddAttendee(true)}>
                        <Plus className="mr-1.5 h-3.5 w-3.5" />
                        Add Attendee
                      </Button>
                    </div>
                  }
                  density="normal"
                />
              </TabsContent>

              {/* ── Invitations Tab ── */}
              <TabsContent value="invitations" className="mt-0 space-y-4">
                {/* Stats bar */}
                {invitationStats && invitationStats.total > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    {[
                      { label: 'Accepted', value: invitationStats.accepted, color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20' },
                      { label: 'Declined', value: invitationStats.declined, color: 'text-red-600 dark:text-red-400 bg-red-500/10 border-red-500/20' },
                      { label: 'Maybe', value: invitationStats.maybe, color: 'text-amber-700 dark:text-amber-400 bg-amber-500/10 border-amber-500/20' },
                      { label: 'Awaiting', value: invitationStats.noResponse, color: 'text-sky-700 dark:text-sky-400 bg-sky-500/10 border-sky-500/20' },
                      { label: 'Total', value: invitationStats.total, color: 'text-foreground bg-muted border-border/60' },
                    ].map((s) => (
                      <span
                        key={s.label}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium tabular-nums',
                          s.color
                        )}
                      >
                        {s.label}: {s.value}
                      </span>
                    ))}
                  </div>
                )}

                {/* Action buttons */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 flex-wrap">
                    {([
                      { label: 'All', value: undefined },
                      { label: 'Sent', value: 'sent' as InvitationStatus },
                      { label: 'Accepted', value: 'accepted' as InvitationStatus },
                      { label: 'Declined', value: 'declined' as InvitationStatus },
                      { label: 'Maybe', value: 'maybe' as InvitationStatus },
                      { label: 'Pending', value: 'pending' as InvitationStatus },
                    ] as const).map((f) => (
                      <button
                        key={f.label}
                        type="button"
                        onClick={() => setInvitationFilter(f.value)}
                        className={cn(
                          'rounded-full px-3 py-1 text-[11px] font-medium transition-colors border',
                          invitationFilter === f.value
                            ? 'bg-primary text-primary-foreground border-primary'
                            : 'bg-muted/50 text-muted-foreground border-border/60 hover:bg-muted'
                        )}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {nonRespondedInvitations.length > 0 && invitations.length > 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          resendInvitation.mutate(
                            { eventId: id },
                            { onSuccess: () => toast.success('All pending invitations resent') }
                          )
                        }
                        disabled={resendInvitation.isPending}
                        className="gap-1.5"
                      >
                        <RefreshCw className={cn('h-3.5 w-3.5', resendInvitation.isPending && 'animate-spin')} />
                        Resend All
                      </Button>
                    )}
                    <Button size="sm" onClick={() => setShowInviteSheet(true)} className="gap-1.5">
                      <Mail className="h-3.5 w-3.5" />
                      Send Invitations
                    </Button>
                  </div>
                </div>

                {/* DataTable */}
                <DataTable
                  columns={invitationColumns}
                  data={invitations}
                  actions={invitationActions}
                  enableContextMenu
                  pagination={{ pageIndex: 0, pageSize: 20, pageSizeOptions: [10, 20, 50] }}
                  emptyState={
                    <div className="flex flex-col items-center gap-3 py-12">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                        <Mail className="h-6 w-6 text-muted-foreground" />
                      </div>
                      <div className="text-center">
                        <p className="text-[13px] font-medium">No invitations sent yet</p>
                        <p className="text-[12px] text-muted-foreground mt-1">
                          Send your first invitations to get RSVPs for this event
                        </p>
                      </div>
                      <Button size="sm" variant="outline" onClick={() => setShowInviteSheet(true)} className="gap-1.5">
                        <Mail className="mr-1.5 h-3.5 w-3.5" />
                        Send Invitations
                      </Button>
                    </div>
                  }
                  density="normal"
                />
              </TabsContent>

              {/* ── Tickets Tab ── */}
              <TabsContent value="tickets" className="mt-0">
                {tickets.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border/60 bg-muted/10 p-16 flex flex-col items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                      <Ticket className="h-6 w-6 text-muted-foreground" />
                    </div>
                    <p className="text-[13px] font-medium text-foreground">No ticket tiers</p>
                    <p className="text-[12px] text-muted-foreground max-w-[240px] text-center">
                      Add ticket tiers to manage capacity and pricing for this event.
                    </p>
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {tickets.map((t: EventTicket) => {
                      const soldPct = t.capacity
                        ? Math.min((t.soldCount / t.capacity) * 100, 100)
                        : 0;
                      const remaining = t.capacity ? Math.max(0, t.capacity - t.soldCount) : null;
                      const isSoldOut = t.capacity !== undefined && t.capacity !== null && remaining === 0;
                      const ticketBuyers = attendees.filter((a: EventAttendee) => a.ticketId === t.id);

                      return (
                        <Card
                          key={t.id}
                          className={cn(
                            'border-border/60 shadow-none overflow-hidden transition-all cursor-pointer group hover:border-border hover:shadow-sm',
                            !t.isActive && 'opacity-50'
                          )}
                          onClick={() => setExpandedTicketId(t.id)}
                        >
                          <div
                            className={cn(
                              'h-1',
                              t.price === 0
                                ? 'bg-emerald-500'
                                : isSoldOut
                                  ? 'bg-red-500'
                                  : soldPct >= 80
                                    ? 'bg-amber-500'
                                    : 'bg-primary'
                            )}
                          />

                          <CardContent className="p-4 space-y-3">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <h3 className="text-[13px] font-semibold text-foreground truncate">
                                    {t.name}
                                  </h3>
                                  {!t.isActive && (
                                    <span className="inline-flex items-center rounded border border-border/60 bg-muted/50 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">
                                      Inactive
                                    </span>
                                  )}
                                  {isSoldOut && t.isActive && (
                                    <span className="inline-flex items-center rounded border border-red-500/20 bg-red-500/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-red-600 dark:text-red-400">
                                      Sold Out
                                    </span>
                                  )}
                                </div>
                                {t.description && (
                                  <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-1">
                                    {t.description}
                                  </p>
                                )}
                              </div>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 w-7 p-0 shrink-0 text-muted-foreground hover:text-foreground opacity-0 group-hover:opacity-100 transition-opacity"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingTicket(t);
                                }}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                            </div>

                            <div className="flex items-end justify-between gap-2">
                              <p className="text-[20px] font-bold tabular-nums leading-none text-foreground">
                                {t.price === 0 ? 'Free' : formatCurrency(t.price)}
                              </p>
                              <p className="text-[11px] text-muted-foreground tabular-nums">
                                {t.soldCount} sold{t.capacity ? ` / ${t.capacity}` : ''}
                              </p>
                            </div>

                            {t.capacity ? (
                              <div className="space-y-1">
                                <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                                  <div
                                    className={cn(
                                      'h-full rounded-full transition-all duration-500',
                                      isSoldOut
                                        ? 'bg-red-500'
                                        : soldPct >= 80
                                          ? 'bg-amber-500'
                                          : 'bg-emerald-500'
                                    )}
                                    style={{ width: `${soldPct}%` }}
                                  />
                                </div>
                                <p className="text-[10px] text-muted-foreground tabular-nums">
                                  {remaining} remaining
                                </p>
                              </div>
                            ) : (
                              <p className="text-[10px] text-muted-foreground">Unlimited capacity</p>
                            )}

                            <p className="text-[10px] text-primary/70 flex items-center gap-1">
                              <Users className="h-3 w-3" />
                              {ticketBuyers.length} holder{ticketBuyers.length !== 1 ? 's' : ''} — click to view
                            </p>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                )}
              </TabsContent>

              {/* ── Ticket Holders Dialog ── */}
              {expandedTicketId && (() => {
                const selectedTicket = tickets.find((t: EventTicket) => t.id === expandedTicketId);
                const ticketHolders = attendees.filter((a: EventAttendee) => a.ticketId === expandedTicketId);
                if (!selectedTicket) return null;
                return (
                  <Dialog open onOpenChange={(open) => !open && setExpandedTicketId(null)}>
                    <DialogContent className="max-w-2xl p-0 gap-0 max-h-[85vh] flex flex-col">
                      <DialogHeader className="shrink-0 border-b border-border px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div
                            className={cn(
                              'flex h-9 w-9 items-center justify-center rounded-lg',
                              selectedTicket.price === 0
                                ? 'bg-emerald-500/10 text-emerald-600'
                                : 'bg-primary/10 text-primary'
                            )}
                          >
                            <Ticket className="h-4 w-4" />
                          </div>
                          <div>
                            <DialogTitle className="text-[15px] font-semibold">
                              {selectedTicket.name}
                            </DialogTitle>
                            <p className="text-[12px] text-muted-foreground mt-0.5">
                              {selectedTicket.price === 0 ? 'Free' : formatCurrency(selectedTicket.price)}
                              {' '}&middot;{' '}
                              {ticketHolders.length} holder{ticketHolders.length !== 1 ? 's' : ''}
                              {selectedTicket.capacity ? ` of ${selectedTicket.capacity} capacity` : ''}
                            </p>
                          </div>
                        </div>
                      </DialogHeader>
                      <div className="flex-1 min-h-0 p-4">
                        {ticketHolders.length === 0 ? (
                          <div className="flex flex-col items-center gap-3 py-12">
                            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                              <Users className="h-6 w-6 text-muted-foreground" />
                            </div>
                            <p className="text-[13px] font-medium">No holders yet</p>
                            <p className="text-[12px] text-muted-foreground">
                              No one has purchased this ticket tier yet.
                            </p>
                          </div>
                        ) : (
                          <DataTable
                            columns={attendeeColumns}
                            data={ticketHolders}
                            actions={attendeeActions}
                            enableContextMenu
                            pagination={{ pageIndex: 0, pageSize: 10, pageSizeOptions: [10, 25, 50] }}
                            density="compact"
                          />
                        )}
                      </div>
                    </DialogContent>
                  </Dialog>
                );
              })()}

              {/* ── History Tab ── */}
              <TabsContent value="history" className="mt-0">
                <AuditHistory resourceType="event" resourceId={id} />
              </TabsContent>
            </Tabs>
          </div>

          {/* ── Right Sidebar ── */}
          <div className="space-y-4">
            {/* Event Details */}
            <Card className="border-border/60 shadow-none">
              <CardHeader className="pb-2">
                <CardTitle className="text-[13px] font-semibold">Event Details</CardTitle>
              </CardHeader>
              <CardContent className="pt-0 space-y-0">
                <div className="flex items-center justify-between py-2 border-b border-border/40">
                  <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    Type
                  </span>
                  <span className="text-[12px] text-foreground capitalize">{eventType}</span>
                </div>

                <div className="flex items-center justify-between py-2 border-b border-border/40">
                  <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    Start
                  </span>
                  <span className="text-[12px] text-foreground">
                    {formatDate(event.startDate)}
                  </span>
                </div>

                {event.endDate && (
                  <div className="flex items-center justify-between py-2 border-b border-border/40">
                    <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                      End
                    </span>
                    <span className="text-[12px] text-foreground">
                      {formatDate(event.endDate)}
                    </span>
                  </div>
                )}

                <div className="flex items-start justify-between py-2 border-b border-border/40">
                  <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground pt-0.5">
                    Location
                  </span>
                  <div className="text-[12px] text-foreground text-right max-w-[180px]">
                    {event.isVirtual ? (
                      <span className="flex items-center gap-1 justify-end">
                        <Globe className="h-3 w-3 text-muted-foreground" />
                        {event.virtualUrl ? (
                          <a
                            href={event.virtualUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary hover:underline truncate"
                          >
                            Virtual Link
                          </a>
                        ) : (
                          'Virtual Event'
                        )}
                      </span>
                    ) : (
                      <div className="leading-relaxed">
                        {event.venueName && <div className="font-medium">{event.venueName}</div>}
                        {event.venueAddress && <div>{event.venueAddress}</div>}
                        {!event.venueName && !event.venueAddress && <span>TBD</span>}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between py-2 border-b border-border/40">
                  <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    Capacity
                  </span>
                  <span className="text-[12px] text-foreground tabular-nums">
                    {event.capacity ?? 'Unlimited'}
                  </span>
                </div>

                <div className="flex items-center justify-between py-2 border-b border-border/40">
                  <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    Registration
                  </span>
                  <span className="text-[12px] text-foreground">
                    {event.registrationRequired ? 'Required' : 'Open'}
                  </span>
                </div>

                {event.registrationRequired && event.registrationDeadline && (
                  <div className="flex items-center justify-between py-2 border-b border-border/40">
                    <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                      Deadline
                    </span>
                    <span className="text-[12px] text-foreground">
                      {formatDate(event.registrationDeadline)}
                    </span>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Check-in Stats */}
            <Card className="border-border/60 shadow-none">
              <CardHeader className="pb-2">
                <CardTitle className="text-[13px] font-semibold flex items-center gap-1.5">
                  <UserCheck className="h-3.5 w-3.5 text-emerald-500" />
                  Check-in Stats
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0 space-y-2.5">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="text-muted-foreground">Checked In</span>
                  <span className="font-medium text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {checkedInCount}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[12px]">
                  <span className="text-muted-foreground">Registered</span>
                  <span className="font-medium text-sky-600 dark:text-sky-400 tabular-nums">
                    {registeredCount}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[12px]">
                  <span className="text-muted-foreground">Cancelled</span>
                  <span className="font-medium text-red-600 dark:text-red-400 tabular-nums">
                    {cancelledCount}
                  </span>
                </div>
                {attendees.length > 0 && (
                  <div className="pt-1.5">
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground mb-1">
                      <span>Check-in rate</span>
                      <span className="tabular-nums">{checkinPct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                        style={{ width: `${checkinPct}%` }}
                      />
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Top Attendees */}
            {topAttendees.length > 0 && (
              <Card className="border-border/60 shadow-none">
                <CardHeader className="pb-2">
                  <CardTitle className="text-[13px] font-semibold flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-sky-500" />
                    Recent Attendees
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0 space-y-0">
                  {topAttendees.map((a: EventAttendee) => {
                    const statusCfg =
                      ATTENDEE_STATUS_CONFIG[a.status] ?? ATTENDEE_STATUS_CONFIG.registered;
                    return (
                      <div
                        key={a.id}
                        className="flex items-center justify-between py-2 border-b border-border/40 last:border-0"
                      >
                        <div className="min-w-0">
                          <p className="text-[12px] font-medium text-foreground truncate">
                            {a.firstName} {a.lastName}
                          </p>
                          <p className="text-[11px] text-muted-foreground truncate">{a.email}</p>
                        </div>
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium shrink-0 ml-2',
                            statusCfg.badge
                          )}
                        >
                          <span className={cn('h-1 w-1 rounded-full', statusCfg.dot)} />
                          {statusCfg.label}
                        </span>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            )}

          </div>
        </motion.div>
      </motion.div>

      {/* ═══ SHEETS ═══ */}
      {sheetState.isOpen('edit-event') && (
        <EditEventSheet
          event={event}
          onClose={() => sheetState.closeSheet('edit-event')}
          onSave={handleSaveEvent}
          saving={update.isPending}
        />
      )}

      {editingTicket && (
        <EditTicketSheet
          ticket={editingTicket}
          onClose={() => setEditingTicket(null)}
          onSave={handleSaveTicket}
          saving={updateTicket.isPending}
        />
      )}

      <AddAttendeeSheet
        open={showAddAttendee}
        onClose={() => setShowAddAttendee(false)}
        eventId={id}
        tickets={tickets}
        existingAttendeeEmails={attendees.map((a: EventAttendee) => a.email?.toLowerCase()).filter(Boolean) as string[]}
      />

      <SendInvitationsSheet
        open={showInviteSheet}
        onClose={() => setShowInviteSheet(false)}
        eventId={id}
        tickets={tickets}
        existingInvitationEmails={invitations.map((i: EventInvitation) => i.email.toLowerCase())}
      />
    </DetailPageShell>
  );
}
