'use client';

import { use, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { DetailPageShell } from '@dl/ui/components';
import { Button } from '@dl/ui/components/ui/button';
import { Badge } from '@dl/ui/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@dl/ui/components/ui/card';
import { DataTable, type ColumnDef } from '@dl/ui/components/ui';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@dl/ui/components/ui/tabs';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@dl/ui/components/ui/alert-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@dl/ui/components/ui/dropdown-menu';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@dl/ui/components/ui/tooltip';
import {
  Pencil,
  Trash2,
  Plus,
  DollarSign,
  Gift,
  TrendingUp,
  Mail,
  Phone,
  Download,
  Tag,
  CalendarPlus,
  Receipt,
  Clock,
  AlertCircle,
  CheckSquare,
  Circle,
  ArrowLeft,
  MoreHorizontal,
  Sparkles,
  Activity,
  Copy,
  Check as CheckIcon,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
} from 'recharts';
import { format, subMonths, startOfMonth, isBefore, isToday, parseISO, formatDistanceToNow } from 'date-fns';
import { formatCurrency, formatDate, formatRelativeDate } from '@/lib/format';
import { cn } from '@dl/ui/lib/utils';
import { getInitials, getAvatarColor } from '@/lib/avatar';
import { AddDonorSheet } from '@/components/donors/add-donor-sheet';
import { LogInteractionSheet } from '@/components/donors/log-interaction-sheet';
import { AuditHistory } from '@/components/audit/audit-history';
import { EntityMetadataPanel } from '@/components/ui/entity-metadata-panel';
import { EntityRelationshipsPanel } from '@/components/ontology/entity-relationships-panel';
import Link from 'next/link';
import {
  useDonorQuery,
  useDonorMutations,
  useInteractionListQuery,
  useContactTasksQuery,
  useTaskMutations,
  type InteractionType,
  type Task,
} from '@dl/api';
import { useDonationsByContact, type Donation } from '@/hooks/use-donations';
import { useActionDeps } from '@/lib/actions';
import { donorCapabilities } from '@/lib/actions/modules/donors';

// ─── Status config ─────────────────────────────────────────────────────────────

const STATUS_CFG: Record<
  string,
  { label: string; variant: 'success' | 'warning' | 'info' | 'secondary'; dot: string; bg: string }
> = {
  active: { label: 'Active', variant: 'success', dot: 'bg-emerald-500', bg: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20' },
  lapsed: { label: 'Lapsed', variant: 'warning', dot: 'bg-amber-500', bg: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20' },
  prospect: { label: 'Prospect', variant: 'info', dot: 'bg-sky-500', bg: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20' },
  inactive: { label: 'Inactive', variant: 'secondary', dot: 'bg-slate-400', bg: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20' },
};

// ─── Engagement score ──────────────────────────────────────────────────────────

function engagementScore(totalGifts: number, lastGiftDate: string | null, status: string): number {
  if (status === 'inactive') return 15;
  if (status === 'prospect') return 25;
  if (!lastGiftDate) return 20;
  const daysSince = Math.floor((Date.now() - new Date(lastGiftDate).getTime()) / 86400000);
  const recencyScore = Math.max(0, 40 - daysSince / 10);
  const freqScore = Math.min(40, totalGifts * 3);
  const base = status === 'active' ? 20 : 5;
  return Math.min(100, Math.round(base + recencyScore + freqScore));
}

function suggestedAsk(avgGift: number): number {
  return Math.round((avgGift * 1.2) / 100) * 100;
}

// ─── Giving History Chart Data ─────────────────────────────────────────────────

function useGivingChartData(donations: Donation[]) {
  return useMemo(() => {
    const now = new Date();
    const months: { label: string; month: Date }[] = [];
    for (let i = 11; i >= 0; i--) {
      const m = startOfMonth(subMonths(now, i));
      months.push({ label: format(m, 'MMM yy'), month: m });
    }

    const completedDonations = donations.filter((d: Donation) => d.status === 'completed');

    return months.map(({ label, month }) => {
      const nextMonth = startOfMonth(subMonths(now, months.findIndex((m) => m.label === label) - 1));
      const total = completedDonations
        .filter((d: Donation) => {
          const date = new Date(d.date);
          return date >= month && (nextMonth > now ? date <= now : date < nextMonth);
        })
        .reduce((sum, d) => sum + Number(d.amount ?? 0), 0);
      return { month: label, amount: total };
    });
  }, [donations]);
}

// ─── Interaction type config ───────────────────────────────────────────────────

const INTERACTION_TYPE_CONFIG: Record<string, { icon: typeof Phone; label: string; color: string }> = {
  call: { icon: Phone, label: 'Call', color: 'text-blue-600 bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800' },
  email: { icon: Mail, label: 'Email', color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800' },
  meeting: { icon: CalendarPlus, label: 'Meeting', color: 'text-violet-600 bg-violet-50 dark:bg-violet-950/40 border-violet-200 dark:border-violet-800' },
  note: { icon: Receipt, label: 'Note', color: 'text-slate-600 bg-slate-50 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800' },
  task: { icon: CheckSquare, label: 'Task', color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800' },
  donation: { icon: DollarSign, label: 'Donation', color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800' },
};

// ─── Copy button ───────────────────────────────────────────────────────────────

function CopyText({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground/50 hover:text-foreground"
    >
      {copied ? <CheckIcon className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
    </button>
  );
}

// ─── Donation status badge ─────────────────────────────────────────────────────

const DONATION_STATUS: Record<string, { label: string; cls: string }> = {
  completed: { label: 'Completed', cls: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20' },
  pending: { label: 'Pending', cls: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20' },
  failed: { label: 'Failed', cls: 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20' },
  refunded: { label: 'Refunded', cls: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20' },
};

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function DonorProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [donationFilter, setDonationFilter] = useState('');
  const [activityFilter, setActivityFilter] = useState<string>('all');

  const { data: donor, isLoading, error } = useDonorQuery(id);
  const { remove } = useDonorMutations();
  const { data: donations = [], isLoading: donationsLoading } = useDonationsByContact(id);
  const { data: interactions = [], isLoading: interactionsLoading } = useInteractionListQuery(id, {
    limit: 100,
  });
  const { data: contactTasks = [], isLoading: tasksLoading } = useContactTasksQuery(id);
  const { complete: completeTask } = useTaskMutations();

  const actionDeps = useActionDeps({ mutations: { remove } });
  const { sheetState } = actionDeps;

  const chartData = useGivingChartData(donations);

  // ─── Derived data ────────────────────────────────────────────────────────────

  const unifiedTimeline = useMemo(() => {
    const items = [
      ...donations.map((d: Donation) => ({
        id: d.id,
        type: 'donation' as const,
        title: d.campaign ? `Donated to ${d.campaign}` : 'Donated to General Fund',
        description: formatCurrency(Number(d.amount ?? 0)),
        timestamp: new Date(d.date).toISOString(),
        interactionType: 'donation',
      })),
      ...interactions.map((i) => ({
        id: i.id,
        type: 'interaction' as const,
        title: i.subject,
        description: i.description ?? undefined,
        timestamp: i.occurredAt,
        interactionType: i.type,
      })),
    ].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    if (activityFilter === 'all') return items;
    return items.filter((i) => i.interactionType === activityFilter);
  }, [donations, interactions, activityFilter]);

  // ─── Loading / Error ─────────────────────────────────────────────────────────

  if (isLoading) {
    return (
      <DetailPageShell>
        <div className="space-y-6">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 rounded-2xl bg-muted/40 animate-pulse" />
            <div className="space-y-2 flex-1">
              <div className="h-5 w-48 bg-muted/40 rounded animate-pulse" />
              <div className="h-3.5 w-32 bg-muted/40 rounded animate-pulse" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 rounded-xl bg-muted/30 animate-pulse" />
            ))}
          </div>
        </div>
      </DetailPageShell>
    );
  }

  if (error || !donor) {
    return (
      <DetailPageShell>
        <div className="flex flex-col items-center justify-center py-24 gap-4">
          <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center">
            <AlertCircle className="h-6 w-6 text-muted-foreground" />
          </div>
          <p className="text-muted-foreground text-sm">Donor not found</p>
          <Link href="/dashboard/donors">
            <Button variant="outline" size="sm">
              <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
              Back to Donors
            </Button>
          </Link>
        </div>
      </DetailPageShell>
    );
  }

  const fullName =
    `${donor.firstName ?? ''} ${donor.lastName ?? ''}`.trim() || (donor.email ?? 'Unknown');
  const totalGiven = Number(donor.totalGiven ?? 0);
  const totalGifts = Number(donor.totalGifts ?? 0);
  const avgGift = totalGifts > 0 ? totalGiven / totalGifts : 0;
  const score = engagementScore(totalGifts, donor.lastGiftDate ?? null, donor.donorStatus);
  const askAmount = suggestedAsk(avgGift);
  const cfg = STATUS_CFG[donor.donorStatus] ?? STATUS_CFG.prospect!;
  const hasAddress = donor.addressLine1 || donor.city || donor.state || donor.postalCode;

  const followUps = interactions
    .filter((i) => i.followUpDate)
    .map((i) => ({
      id: i.id,
      subject: i.subject,
      type: i.type as InteractionType,
      date: i.followUpDate!,
      note: i.followUpNote,
      isOverdue: isBefore(parseISO(i.followUpDate!), new Date()) && !isToday(parseISO(i.followUpDate!)),
    }))
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const handleDelete = () => {
    remove.mutate(donor.id, {
      onSuccess: () => {
        actionDeps.toast.success(`${fullName} deleted`);
        router.push('/dashboard/donors');
      },
      onError: () => actionDeps.toast.error('Failed to delete donor'),
    });
  };

  const openLogInteraction = (type?: InteractionType) => {
    sheetState.openSheet('log-interaction', type ? { type, contactId: id } : { contactId: id });
  };

  // ─── Donation table columns ──────────────────────────────────────────────────

  const donationColumns: ColumnDef<Donation>[] = [
    {
      accessorKey: 'date',
      header: 'Date',
      meta: { type: 'date' as const },
      cell: ({ row }) => (
        <span className="text-[12px] tabular-nums text-foreground">
          {formatDate(row.original.date)}
        </span>
      ),
    },
    {
      accessorKey: 'amount',
      header: 'Amount',
      meta: { type: 'currency' as const },
      cell: ({ row }) => (
        <span className="text-[13px] font-semibold tabular-nums text-foreground">
          {formatCurrency(Number(row.original.amount ?? 0))}
        </span>
      ),
    },
    {
      accessorKey: 'campaign',
      header: 'Campaign',
      cell: ({ row }) => (
        <span className="text-[12px] text-muted-foreground">
          {row.original.campaign || 'General Fund'}
        </span>
      ),
    },
    {
      accessorKey: 'paymentMethod',
      header: 'Method',
      meta: {
        type: 'enum' as const,
        filterOptions: [
          { label: 'Card', value: 'card' },
          { label: 'Bank', value: 'bank' },
          { label: 'Cash', value: 'cash' },
          { label: 'Check', value: 'check' },
        ],
      },
      cell: ({ row }) => (
        <span className="text-[12px] capitalize text-muted-foreground">
          {row.original.paymentMethod}
        </span>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      meta: {
        type: 'enum' as const,
        filterOptions: Object.entries(DONATION_STATUS).map(([value, { label }]) => ({
          label,
          value,
        })),
      },
      cell: ({ row }) => {
        const scfg = DONATION_STATUS[row.original.status] ?? DONATION_STATUS.pending!;
        return (
          <span
            className={cn(
              'inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium',
              scfg.cls
            )}
          >
            {scfg.label}
          </span>
        );
      },
    },
  ];

  const completedDonations = donations.filter((d: Donation) => d.status === 'completed');

  const pendingTasks = contactTasks.filter((t) => t.status !== 'completed');
  const completedTasksCount = contactTasks.length - pendingTasks.length;

  // ─── Render ──────────────────────────────────────────────────────────────────

  return (
    <DetailPageShell maxWidth="full">
      {/* ═══ RECORD HEADER ═══ */}
      <div className="space-y-5">
        {/* Back nav */}
        <Link href="/dashboard/donors">
          <Button variant="ghost" size="sm" className="-ml-2 gap-1.5 text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-3.5 w-3.5" />
            Donors
          </Button>
        </Link>

        {/* Hero header */}
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4 min-w-0 flex-1">
            {/* Avatar */}
            <div
              className={cn(
                'flex h-14 w-14 items-center justify-center rounded-2xl text-[15px] font-bold shrink-0',
                getAvatarColor(fullName)
              )}
            >
              {getInitials(donor.firstName ?? '', donor.lastName ?? '')}
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-semibold tracking-tight truncate">{fullName}</h1>
                <Badge
                  variant="outline"
                  className={cn('text-[11px] font-medium border', cfg.bg)}
                >
                  <span className={cn('h-1.5 w-1.5 rounded-full mr-1.5', cfg.dot)} />
                  {cfg.label}
                </Badge>
              </div>

              <div className="flex items-center gap-3 text-[13px] text-muted-foreground">
                {donor.email && (
                  <a
                    href={`mailto:${donor.email}`}
                    className="hover:text-foreground transition-colors flex items-center gap-1"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    {donor.email}
                  </a>
                )}
                {donor.phone && (
                  <a
                    href={`tel:${donor.phone}`}
                    className="hover:text-foreground transition-colors flex items-center gap-1"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    {donor.phone}
                  </a>
                )}
                {donor.lastGiftDate && (
                  <span className="flex items-center gap-1 text-[12px]">
                    <Clock className="h-3.5 w-3.5" />
                    Last gift {formatRelativeDate(donor.lastGiftDate)}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <TooltipProvider delayDuration={300}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openLogInteraction('email')}
                  >
                    <Mail className="h-3.5 w-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Send Email</TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openLogInteraction('call')}
                  >
                    <Phone className="h-3.5 w-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Log Call</TooltipContent>
              </Tooltip>
            </TooltipProvider>

            <Button
              variant="outline"
              size="sm"
              onClick={() => sheetState.openSheet('add-donor', donor)}
              className="gap-1.5"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Edit</span>
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onClick={() => openLogInteraction()}>
                  <Plus className="h-3.5 w-3.5 mr-2" />
                  Log Interaction
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    const exportAction = donorCapabilities.groups
                      .find((g) => g.intent === 'export')
                      ?.actions.find((a) => a.id === 'export-single');
                    if (exportAction) exportAction.execute(donor, actionDeps);
                  }}
                >
                  <Download className="h-3.5 w-3.5 mr-2" />
                  Export
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onClick={() => setDeleteOpen(true)}
                >
                  <Trash2 className="h-3.5 w-3.5 mr-2" />
                  Delete Donor
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* ═══ AI INSIGHT BANNER ═══ */}
        <div className={cn(
          'relative overflow-hidden rounded-xl border px-4 py-3',
          donor.donorStatus === 'lapsed'
            ? 'border-amber-500/20 bg-amber-500/[0.03]'
            : donor.donorStatus === 'inactive'
              ? 'border-rose-500/20 bg-rose-500/[0.03]'
              : 'border-primary/[0.15] bg-primary/[0.02]'
        )}>
          <div className="flex items-start gap-3">
            <div className={cn(
              'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
              donor.donorStatus === 'lapsed'
                ? 'bg-amber-500/10'
                : donor.donorStatus === 'inactive'
                  ? 'bg-rose-500/10'
                  : 'bg-primary/10'
            )}>
              <Sparkles className={cn(
                'h-3.5 w-3.5',
                donor.donorStatus === 'lapsed'
                  ? 'text-amber-600 dark:text-amber-400'
                  : donor.donorStatus === 'inactive'
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-primary'
              )} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground/70 mb-0.5">
                AI Insight
              </p>
              <p className="text-[12.5px] leading-relaxed text-muted-foreground">
                <span className="font-semibold text-foreground">{donor.firstName ?? 'This donor'}</span>{' '}
                {donor.donorStatus === 'active' ? (
                  <>
                    has given {totalGifts} time{totalGifts !== 1 ? 's' : ''}, averaging{' '}
                    <span className="font-semibold text-foreground">{formatCurrency(avgGift)}</span>.
                    Suggested next ask:{' '}
                    <span className="font-semibold text-foreground">{formatCurrency(askAmount)}</span>.
                  </>
                ) : donor.donorStatus === 'lapsed' ? (
                  <>
                    lapsed {donor.lastGiftDate ? formatRelativeDate(donor.lastGiftDate) : 'over a year ago'}.
                    A personal outreach with a{' '}
                    <span className="font-semibold text-foreground">{formatCurrency(askAmount)}</span>{' '}
                    ask could reactivate this relationship.
                  </>
                ) : (
                  <>
                    is a prospect with no gifts recorded yet. Start with a discovery call before making a major ask.
                  </>
                )}
              </p>
            </div>
          </div>
        </div>

        {/* ═══ KEY METRICS ═══ */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            {
              label: 'Lifetime Value',
              value: formatCurrency(totalGiven),
              icon: <DollarSign className="h-5 w-5" />,
              accent: 'text-emerald-600 dark:text-emerald-400',
              iconBg: 'bg-emerald-500/10',
              sub: totalGifts > 0 ? `across ${totalGifts} gift${totalGifts !== 1 ? 's' : ''}` : 'no gifts yet',
            },
            {
              label: 'Average Gift',
              value: formatCurrency(avgGift),
              icon: <Gift className="h-5 w-5" />,
              accent: 'text-primary',
              iconBg: 'bg-primary/10',
              sub: avgGift > 0 ? `suggested ask ${formatCurrency(askAmount)}` : 'no data',
            },
            {
              label: 'Engagement',
              value: `${score}/100`,
              icon: <TrendingUp className="h-5 w-5" />,
              accent: score >= 70 ? 'text-emerald-600 dark:text-emerald-400' : score >= 40 ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400',
              iconBg: score >= 70 ? 'bg-emerald-500/10' : score >= 40 ? 'bg-amber-500/10' : 'bg-red-500/10',
              sub: score >= 70 ? 'highly engaged' : score >= 40 ? 'moderately engaged' : 'needs attention',
              progress: score,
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
                            m.progress >= 70 ? 'bg-emerald-500' : m.progress >= 40 ? 'bg-amber-500' : 'bg-red-500'
                          )}
                          style={{ width: `${m.progress}%` }}
                        />
                      </div>
                    )}
                  </div>
                  <div className={cn('flex h-9 w-9 items-center justify-center rounded-xl shrink-0', m.iconBg)}>
                    <div className={m.accent}>{m.icon}</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* ═══ MAIN CONTENT AREA ═══ */}
      <div className="grid gap-6 lg:grid-cols-[1fr_320px] mt-6">
        {/* ── Left: Giving chart + Tabs ── */}
        <div className="space-y-6 min-w-0">
          {/* Giving History Chart */}
          <Card className="border-border/60 shadow-none">
            <CardHeader className="pb-1 flex flex-row items-center justify-between">
              <CardTitle className="text-[13px] font-semibold">Giving History</CardTitle>
              <span className="text-[11px] text-muted-foreground">Last 12 months</span>
            </CardHeader>
            <CardContent className="pt-0">
              {completedDonations.length > 0 ? (
                <ResponsiveContainer width="100%" height={180}>
                  <BarChart data={chartData} margin={{ top: 8, right: 0, left: -20, bottom: 0 }}>
                    <XAxis
                      dataKey="month"
                      tickLine={false}
                      axisLine={false}
                      tick={{ fontSize: 10, fill: 'var(--color-muted-foreground)' }}
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      tick={{ fontSize: 10, fill: 'var(--color-muted-foreground)' }}
                      tickFormatter={(v) => `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                    />
                    <RechartsTooltip
                      contentStyle={{
                        fontSize: 12,
                        borderRadius: 8,
                        border: '1px solid var(--color-border)',
                        background: 'var(--color-card)',
                      }}
                      formatter={(value) => [
                        `$${Number(value).toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
                        'Amount',
                      ]}
                    />
                    <Bar
                      dataKey="amount"
                      fill="var(--color-primary)"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={32}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex flex-col items-center justify-center py-10 gap-2">
                  <DollarSign className="h-6 w-6 text-muted-foreground/30" />
                  <p className="text-[12px] text-muted-foreground">No giving history yet</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* ═══ TABS ═══ */}
          <Tabs defaultValue="donations" className="space-y-4">
            <TabsList variant="pills" className="w-full justify-start">
              <TabsTrigger value="donations" variant="pills">
                Donations
                {donations.length > 0 && (
                  <span className="ml-1.5 rounded-full bg-muted px-1.5 py-0.5 text-[10px] tabular-nums">
                    {donations.length}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger value="activity" variant="pills">
                Activity
                {unifiedTimeline.length > 0 && (
                  <span className="ml-1.5 rounded-full bg-muted px-1.5 py-0.5 text-[10px] tabular-nums">
                    {donations.length + interactions.length}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger value="tasks" variant="pills">
                Tasks
                {pendingTasks.length > 0 && (
                  <span className="ml-1.5 rounded-full bg-primary/10 text-primary px-1.5 py-0.5 text-[10px] tabular-nums font-medium">
                    {pendingTasks.length}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger value="history" variant="pills">
                History
              </TabsTrigger>
            </TabsList>

            {/* ── Donations Tab ── */}
            <TabsContent value="donations" className="mt-0">
              <DataTable
                columns={donationColumns}
                data={donations}
                globalFilter={donationFilter}
                onGlobalFilterChange={setDonationFilter}
                pagination={{ pageIndex: 0, pageSize: 10, pageSizeOptions: [10, 20, 50] }}
                loading={donationsLoading}
                onRowClick={(d) => router.push(`/dashboard/donations/${d.id}`)}
                emptyState={
                  <div className="flex flex-col items-center gap-2 py-8">
                    <Receipt className="h-8 w-8 text-muted-foreground/30" />
                    <p className="text-[13px] text-muted-foreground">No donations recorded</p>
                  </div>
                }
                density="normal"
              />
            </TabsContent>

            {/* ── Activity Tab ── */}
            <TabsContent value="activity" className="mt-0 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex gap-1 flex-wrap">
                  {[
                    { value: 'all', label: 'All' },
                    { value: 'donation', label: 'Donations' },
                    { value: 'call', label: 'Calls' },
                    { value: 'email', label: 'Emails' },
                    { value: 'meeting', label: 'Meetings' },
                    { value: 'note', label: 'Notes' },
                  ].map((f) => (
                    <button
                      key={f.value}
                      onClick={() => setActivityFilter(f.value)}
                      className={cn(
                        'px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors',
                        activityFilter === f.value
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted/50 text-muted-foreground hover:bg-muted'
                      )}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <Button size="sm" variant="outline" onClick={() => openLogInteraction()}>
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                  Log
                </Button>
              </div>

              {interactionsLoading && donationsLoading ? (
                <div className="space-y-3">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="flex gap-3 animate-pulse">
                      <div className="h-8 w-8 rounded-full bg-muted shrink-0" />
                      <div className="flex-1 space-y-1.5">
                        <div className="h-3 w-48 bg-muted rounded" />
                        <div className="h-2.5 w-32 bg-muted rounded" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : unifiedTimeline.length > 0 ? (
                <div className="relative">
                  <div className="absolute left-[15px] top-4 bottom-4 w-px bg-border/60" />
                  <div className="space-y-0">
                    {unifiedTimeline.slice(0, 50).map((item) => {
                      const typeCfg = INTERACTION_TYPE_CONFIG[item.interactionType] ?? INTERACTION_TYPE_CONFIG.note;
                      const Icon = typeCfg.icon;
                      return (
                        <div key={item.id} className="relative flex gap-3 py-2.5 first:pt-0">
                          <div
                            className={cn(
                              'relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border',
                              typeCfg.color
                            )}
                          >
                            <Icon className="h-3.5 w-3.5" />
                          </div>
                          <div className="flex-1 min-w-0 pt-0.5">
                            <p className="text-[12.5px] font-medium text-foreground truncate">
                              {item.title}
                            </p>
                            {item.description && (
                              <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-1">
                                {item.description}
                              </p>
                            )}
                            <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-muted-foreground">
                              <span className="capitalize">{typeCfg.label}</span>
                              <span className="text-border">·</span>
                              <span>{formatDistanceToNow(new Date(item.timestamp), { addSuffix: true })}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-12 gap-3 text-center">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
                    <Activity className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <p className="text-[13px] font-medium text-foreground">No activity yet</p>
                  <p className="text-[12px] text-muted-foreground max-w-[200px]">
                    Log an interaction to start tracking this relationship.
                  </p>
                  <Button size="sm" onClick={() => openLogInteraction()}>
                    <Plus className="mr-1.5 h-3.5 w-3.5" />
                    Log Interaction
                  </Button>
                </div>
              )}
            </TabsContent>

            {/* ── Tasks Tab ── */}
            <TabsContent value="tasks" className="mt-0 space-y-3">
              {tasksLoading ? (
                <div className="space-y-2">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="h-16 rounded-lg bg-muted/30 animate-pulse" />
                  ))}
                </div>
              ) : contactTasks.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 gap-3 text-center">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
                    <CheckSquare className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <p className="text-[13px] font-medium text-foreground">No tasks</p>
                  <p className="text-[12px] text-muted-foreground max-w-[200px]">
                    Create tasks to track follow-ups for this donor.
                  </p>
                </div>
              ) : (
                <>
                  {completedTasksCount > 0 && pendingTasks.length > 0 && (
                    <p className="text-[11px] text-muted-foreground">
                      {pendingTasks.length} pending · {completedTasksCount} completed
                    </p>
                  )}
                  {contactTasks.map((task: Task) => {
                    const priorityColor: Record<string, string> = {
                      low: 'text-slate-500',
                      medium: 'text-blue-500',
                      high: 'text-amber-500',
                      urgent: 'text-red-500',
                    };
                    return (
                      <div
                        key={task.id}
                        className={cn(
                          'flex items-start gap-3 rounded-lg border border-border/50 bg-card p-3 transition-colors hover:border-border',
                          task.status === 'completed' && 'opacity-50'
                        )}
                      >
                        <button
                          onClick={() => {
                            if (task.status !== 'completed') completeTask.mutate(task.id);
                          }}
                          className="mt-0.5 shrink-0"
                          disabled={task.status === 'completed'}
                        >
                          {task.status === 'completed' ? (
                            <CheckSquare className="h-4 w-4 text-emerald-500" />
                          ) : (
                            <Circle className="h-4 w-4 text-muted-foreground/40 hover:text-foreground transition-colors" />
                          )}
                        </button>
                        <div className="min-w-0 flex-1">
                          <p className={cn('text-[13px] font-medium', task.status === 'completed' && 'line-through text-muted-foreground')}>
                            {task.title}
                          </p>
                          {task.description && (
                            <p className="mt-0.5 text-[12px] text-muted-foreground line-clamp-2">{task.description}</p>
                          )}
                          <div className="mt-1.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                            <span className={cn('font-medium capitalize', priorityColor[task.priority])}>{task.priority}</span>
                            {task.dueDate && (
                              <>
                                <span className="text-border">·</span>
                                <span className={cn(
                                  isBefore(parseISO(task.dueDate), new Date()) && task.status !== 'completed' && 'text-red-500 font-medium'
                                )}>
                                  Due {formatDate(task.dueDate)}
                                </span>
                              </>
                            )}
                            {task.source !== 'manual' && (
                              <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium capitalize">{task.source}</span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </>
              )}
            </TabsContent>

            {/* ── History Tab ── */}
            <TabsContent value="history" className="mt-0">
              <AuditHistory resourceType="contact" resourceId={id} />
            </TabsContent>
          </Tabs>
        </div>

        {/* ── Right Sidebar ── */}
        <div className="space-y-4">
          {/* Contact Details */}
          <Card className="border-border/60 shadow-none">
            <CardHeader className="pb-2">
              <CardTitle className="text-[13px] font-semibold">Contact Details</CardTitle>
            </CardHeader>
            <CardContent className="pt-0 space-y-0">
              {donor.email && (
                <div className="group flex items-center justify-between py-2 border-b border-border/40 last:border-0">
                  <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Email</span>
                  <span className="flex items-center gap-1.5 text-[12px]">
                    <a href={`mailto:${donor.email}`} className="text-primary hover:underline truncate max-w-[180px]">
                      {donor.email}
                    </a>
                    <CopyText text={donor.email} />
                  </span>
                </div>
              )}
              {donor.phone && (
                <div className="group flex items-center justify-between py-2 border-b border-border/40 last:border-0">
                  <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Phone</span>
                  <span className="flex items-center gap-1.5 text-[12px]">
                    <a href={`tel:${donor.phone}`} className="font-mono hover:text-primary transition-colors">
                      {donor.phone}
                    </a>
                    <CopyText text={donor.phone} />
                  </span>
                </div>
              )}
              {donor.lastGiftDate && (
                <div className="flex items-center justify-between py-2 border-b border-border/40 last:border-0">
                  <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Last Gift</span>
                  <span className="text-[12px] text-foreground">{formatDate(donor.lastGiftDate)}</span>
                </div>
              )}
              {hasAddress && (
                <div className="flex items-start justify-between py-2 border-b border-border/40 last:border-0">
                  <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground pt-0.5">Address</span>
                  <div className="text-[12px] text-foreground text-right leading-relaxed max-w-[180px]">
                    {donor.addressLine1 && <div>{donor.addressLine1}</div>}
                    {donor.addressLine2 && <div>{donor.addressLine2}</div>}
                    {(donor.city || donor.state || donor.postalCode) && (
                      <div>
                        {[donor.city, donor.state].filter(Boolean).join(', ')}
                        {donor.postalCode ? ` ${donor.postalCode}` : ''}
                      </div>
                    )}
                    {donor.country && <div>{donor.country}</div>}
                  </div>
                </div>
              )}
              {donor.tags && donor.tags.length > 0 && (
                <div className="flex items-start justify-between py-2 border-b border-border/40 last:border-0">
                  <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground pt-0.5">Tags</span>
                  <div className="flex flex-wrap gap-1 justify-end max-w-[180px]">
                    {donor.tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 rounded border border-border/60 bg-muted/40 px-1.5 py-0.5 text-[10px] font-medium"
                      >
                        <Tag className="h-2.5 w-2.5 text-muted-foreground" />
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {donor.customFields && Object.keys(donor.customFields).length > 0 &&
                Object.entries(donor.customFields).map(([key, value]) => (
                  <div key={key} className="flex items-center justify-between py-2 border-b border-border/40 last:border-0">
                    <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{key}</span>
                    <span className="text-[12px] text-foreground">{String(value)}</span>
                  </div>
                ))
              }
              {donor.notes && (
                <div className="pt-2">
                  <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Notes</span>
                  <p className="text-[12px] text-muted-foreground leading-relaxed mt-1">{donor.notes}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Follow-ups */}
          {followUps.length > 0 && (
            <Card className="border-border/60 shadow-none">
              <CardHeader className="pb-2">
                <CardTitle className="text-[13px] font-semibold flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-amber-500" />
                  Follow-Ups
                  <span className="ml-auto text-[10px] font-normal text-muted-foreground">
                    {followUps.filter((f) => f.isOverdue).length > 0 && (
                      <span className="text-red-500 font-medium">
                        {followUps.filter((f) => f.isOverdue).length} overdue
                      </span>
                    )}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0 space-y-2">
                {followUps.map((fu) => (
                  <div
                    key={fu.id}
                    className={cn(
                      'rounded-lg px-3 py-2 text-[12px] transition-colors',
                      fu.isOverdue
                        ? 'bg-red-500/5 border border-red-500/20'
                        : 'bg-muted/30 border border-transparent'
                    )}
                  >
                    <div className="flex items-center gap-1.5">
                      {fu.isOverdue && <AlertCircle className="h-3 w-3 shrink-0 text-red-500" />}
                      <span className={cn('font-medium', fu.isOverdue && 'text-red-700 dark:text-red-400')}>
                        {formatDate(fu.date)}
                      </span>
                      <span className="text-muted-foreground capitalize">· {fu.type}</span>
                    </div>
                    <p className="truncate text-muted-foreground mt-0.5">{fu.subject}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Suggested Next Action */}
          <Card className="border-primary/15 shadow-none bg-primary/[0.02]">
            <CardHeader className="pb-2">
              <CardTitle className="text-[13px] font-semibold flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                Suggested Action
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0 space-y-2.5">
              {donor.donorStatus === 'active' ? (
                <>
                  <p className="text-[12px] text-muted-foreground">
                    High-engagement donor. Request a meeting to discuss a{' '}
                    <span className="font-semibold text-foreground">{formatCurrency(askAmount)}</span>{' '}
                    major gift.
                  </p>
                  <Button size="sm" className="w-full" onClick={() => openLogInteraction('meeting')}>
                    <CalendarPlus className="mr-1.5 h-3.5 w-3.5" />
                    Schedule Meeting
                  </Button>
                </>
              ) : donor.donorStatus === 'lapsed' ? (
                <>
                  <p className="text-[12px] text-muted-foreground">
                    Send a personalized re-engagement email to bring this donor back.
                  </p>
                  <Button size="sm" className="w-full" onClick={() => openLogInteraction('email')}>
                    <Mail className="mr-1.5 h-3.5 w-3.5" />
                    Log Re-engagement Email
                  </Button>
                </>
              ) : (
                <>
                  <p className="text-[12px] text-muted-foreground">
                    Prospect -- start with an introductory phone call to build rapport.
                  </p>
                  <Button size="sm" className="w-full" onClick={() => openLogInteraction('call')}>
                    <Phone className="mr-1.5 h-3.5 w-3.5" />
                    Log Discovery Call
                  </Button>
                </>
              )}
            </CardContent>
          </Card>

          {/* Metadata */}
          <EntityMetadataPanel
            entityId={donor.id}
            entityType="Contact"
            createdAt={donor.createdAt}
            updatedAt={donor.updatedAt}
          />

          {/* Relationships */}
          <EntityRelationshipsPanel entityType="person" entityId={id} />
        </div>
      </div>

      {/* ═══ SHEETS & DIALOGS ═══ */}
      <AddDonorSheet
        open={sheetState.isOpen('add-donor')}
        onClose={() => sheetState.closeSheet('add-donor')}
        donor={sheetState.getData('add-donor') as any ?? undefined}
      />

      <LogInteractionSheet
        open={sheetState.isOpen('log-interaction')}
        onClose={() => sheetState.closeSheet('log-interaction')}
        contactId={id}
        defaultType={(sheetState.getData<{ type?: InteractionType }>('log-interaction'))?.type}
      />

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {fullName}?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. All data for this donor will be permanently removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleDelete}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DetailPageShell>
  );
}
