'use client';

import { use, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@dl/ui/components/ui/sheet';
import { Button } from '@dl/ui/components/ui/button';
import { Badge } from '@dl/ui/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@dl/ui/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@dl/ui/components/ui/tabs';
import { DataTable, type ColumnDef } from '@dl/ui/components/ui';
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
  MoreHorizontal,
  Sparkles,
  Activity,
  Copy,
  Check as CheckIcon,
  ArrowLeft,
  ExternalLink,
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

const STATUS_CFG: Record<
  string,
  { label: string; variant: 'success' | 'warning' | 'info' | 'secondary'; dot: string; bg: string }
> = {
  active: { label: 'Active', variant: 'success', dot: 'bg-emerald-500', bg: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20' },
  lapsed: { label: 'Lapsed', variant: 'warning', dot: 'bg-amber-500', bg: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20' },
  prospect: { label: 'Prospect', variant: 'info', dot: 'bg-sky-500', bg: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20' },
  inactive: { label: 'Inactive', variant: 'secondary', dot: 'bg-slate-400', bg: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20' },
};

const INTERACTION_TYPE_CONFIG: Record<string, { icon: typeof Phone; label: string; color: string }> = {
  call: { icon: Phone, label: 'Call', color: 'text-blue-600 bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800' },
  email: { icon: Mail, label: 'Email', color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800' },
  meeting: { icon: CalendarPlus, label: 'Meeting', color: 'text-violet-600 bg-violet-50 dark:bg-violet-950/40 border-violet-200 dark:border-violet-800' },
  note: { icon: Receipt, label: 'Note', color: 'text-slate-600 bg-slate-50 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800' },
  task: { icon: CheckSquare, label: 'Task', color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800' },
  donation: { icon: DollarSign, label: 'Donation', color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800' },
};

const DONATION_STATUS: Record<string, { label: string; cls: string }> = {
  completed: { label: 'Completed', cls: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20' },
  pending: { label: 'Pending', cls: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20' },
  failed: { label: 'Failed', cls: 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20' },
  refunded: { label: 'Refunded', cls: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20' },
};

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

interface DonorProfilePanelProps {
  donorId: string | null;
  open: boolean;
  onClose: () => void;
}

export function DonorProfilePanel({ donorId, open, onClose }: DonorProfilePanelProps) {
  const router = useRouter();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [activityFilter, setActivityFilter] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<'details' | 'donations' | 'activity' | 'tasks' | 'history'>('details');

  const { data: donor, isLoading, error } = useDonorQuery(donorId ?? '');
  const { remove } = useDonorMutations();
  const { data: donations = [], isLoading: donationsLoading } = useDonationsByContact(donorId ?? undefined);
  const { data: interactions = [], isLoading: interactionsLoading } = useInteractionListQuery(donorId ?? undefined, { limit: 100 });
  const { data: contactTasks = [], isLoading: tasksLoading } = useContactTasksQuery(donorId ?? '');
  const { complete: completeTask } = useTaskMutations();

  const actionDeps = useActionDeps({ mutations: { remove } });
  const { sheetState } = actionDeps;

  const chartData = useGivingChartData(donations);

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

  const completedDonations = donations.filter((d: Donation) => d.status === 'completed');
  const totalGiven = Number(donor?.totalGiven ?? 0);
  const totalGifts = Number(donor?.totalGifts ?? 0);
  const avgGift = totalGifts > 0 ? totalGiven / totalGifts : 0;
  const score = engagementScore(totalGifts, donor?.lastGiftDate ?? null, donor?.donorStatus ?? 'prospect');
  const askAmount = suggestedAsk(avgGift);
  const cfg = donor ? STATUS_CFG[donor.donorStatus] ?? STATUS_CFG.prospect! : STATUS_CFG.prospect!;
  const hasAddress = donor?.addressLine1 || donor?.city || donor?.state || donor?.postalCode;
  const fullName = donor
    ? `${donor.firstName ?? ''} ${donor.lastName ?? ''}`.trim() || (donor.email ?? 'Unknown')
    : '';

  const pendingTasks = contactTasks.filter((t) => t.status !== 'completed');
  const completedTasksCount = contactTasks.length - pendingTasks.length;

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
    if (!donor) return;
    remove.mutate(donor.id, {
      onSuccess: () => {
        actionDeps.toast.success(`${fullName} deleted`);
        onClose();
      },
      onError: () => actionDeps.toast.error('Failed to delete donor'),
    });
  };

  const openLogInteraction = (type?: InteractionType) => {
    if (!donorId) return;
    sheetState.openSheet('log-interaction', type ? { type, contactId: donorId } : { contactId: donorId });
  };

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
      accessorKey: 'status',
      header: 'Status',
      meta: {
        type: 'enum' as const,
        filterOptions: Object.entries(DONATION_STATUS).map(([value, { label }]) => ({ label, value })),
      },
      cell: ({ row }) => {
        const scfg = DONATION_STATUS[row.original.status] ?? DONATION_STATUS.pending!;
        return (
          <span className={cn('inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium', scfg.cls)}>
            {scfg.label}
          </span>
        );
      },
    },
  ];

  if (!donorId || !open) return null;

  if (isLoading) {
    return (
      <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
        <SheetContent side="right" className="w-[800px] sm:w-[900px] p-0">
          <SheetTitle className="sr-only">Loading donor</SheetTitle>
          <div className="p-6 space-y-4">
            <div className="flex items-center gap-4">
              <div className="h-14 w-14 rounded-2xl agent-shimmer" />
              <div className="space-y-2 flex-1">
                <div className="h-5 w-48 agent-shimmer rounded" />
                <div className="h-3.5 w-32 agent-shimmer rounded" />
              </div>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    );
  }

  if (error || !donor) {
    return (
      <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
        <SheetContent side="right" className="w-[800px] sm:w-[900px] p-0">
          <SheetTitle className="sr-only">Donor not found</SheetTitle>
          <div className="flex flex-col items-center justify-center py-24 gap-4">
            <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center">
              <AlertCircle className="h-6 w-6 text-muted-foreground" />
            </div>
            <p className="text-muted-foreground text-sm">Donor not found</p>
            <Button variant="outline" size="sm" onClick={onClose}>
              <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
              Close
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <>
      <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
        <SheetContent side="right" className="w-[800px] sm:w-[900px] p-0 flex flex-col max-w-full">
          <SheetHeader className="px-6 pt-6 pb-4 border-b shrink-0">
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-4 min-w-0 flex-1">
                <div className={cn('flex h-12 w-12 items-center justify-center rounded-2xl text-[15px] font-bold shrink-0', getAvatarColor(fullName))}>
                  {getInitials(donor.firstName ?? '', donor.lastName ?? '')}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <SheetTitle className="text-xl font-semibold truncate">{fullName}</SheetTitle>
                    <Badge variant="outline" className={cn('text-[11px] font-medium border', cfg.bg)}>
                      <span className={cn('h-1.5 w-1.5 rounded-full mr-1.5', cfg.dot)} />
                      {cfg.label}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-3 text-[13px] text-muted-foreground mt-1">
                    {donor.email && <span className="flex items-center gap-1"><Mail className="h-3.5 w-3.5" />{donor.email}</span>}
                    {donor.phone && <span className="flex items-center gap-1"><Phone className="h-3.5 w-3.5" />{donor.phone}</span>}
                  </div>
                </div>
              </div>
              <Button variant="ghost" size="sm" onClick={onClose}><ArrowLeft className="h-4 w-4" /></Button>
            </div>

            <div className="flex items-center gap-2 mt-3">
              <TooltipProvider delayDuration={300}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="outline" size="sm" onClick={() => openLogInteraction('email')}><Mail className="h-3.5 w-3.5" /></Button>
                  </TooltipTrigger><TooltipContent>Send Email</TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="outline" size="sm" onClick={() => openLogInteraction('call')}><Phone className="h-3.5 w-3.5" /></Button>
                  </TooltipTrigger><TooltipContent>Log Call</TooltipContent>
                </Tooltip>
              </TooltipProvider>
              <Button variant="outline" size="sm" onClick={() => sheetState.openSheet('add-donor', donor)} className="gap-1.5">
                <Pencil className="h-3.5 w-3.5" />Edit
              </Button>
              <Button variant="outline" size="sm" onClick={() => router.push(`/dashboard/donors/${donor.id}`)} className="gap-1.5">
                <ExternalLink className="h-3.5 w-3.5" />Full Page
              </Button>
            </div>
          </SheetHeader>

          <div className="flex border-b shrink-0">
            {(['details', 'donations', 'activity', 'tasks', 'history'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={cn(
                  'flex-1 py-2.5 text-sm font-medium capitalize transition-colors border-b-2 -mb-px',
                  activeTab === tab ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
                )}
              >
                {tab}
                {tab === 'donations' && donations.length > 0 && <span className="ml-1.5 text-xs">({donations.length})</span>}
                {tab === 'tasks' && pendingTasks.length > 0 && <span className="ml-1.5 text-xs text-primary">({pendingTasks.length})</span>}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto">
            {activeTab === 'details' && (
              <div className="p-6 space-y-5">
                <div className={cn('rounded-xl border px-4 py-3', donor.donorStatus === 'lapsed' ? 'border-amber-500/20 bg-amber-500/[0.03]' : donor.donorStatus === 'inactive' ? 'border-rose-500/20 bg-rose-500/[0.03]' : 'border-primary/[0.15] bg-primary/[0.02]')}>
                  <div className="flex items-start gap-3">
                    <div className={cn('mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg', donor.donorStatus === 'lapsed' ? 'bg-amber-500/10' : donor.donorStatus === 'inactive' ? 'bg-rose-500/10' : 'bg-primary/10')}>
                      <Sparkles className={cn('h-3.5 w-3.5', donor.donorStatus === 'lapsed' ? 'text-amber-600' : donor.donorStatus === 'inactive' ? 'text-rose-600' : 'text-primary')} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground/70 mb-0.5">AI Insight</p>
                      <p className="text-[12.5px] leading-relaxed text-muted-foreground">
                        <span className="font-semibold text-foreground">{donor.firstName ?? 'This donor'}</span>{' '}
                        {donor.donorStatus === 'active' ? (
                          <>has given {totalGifts} time{totalGifts !== 1 ? 's' : ''}, averaging <span className="font-semibold text-foreground">{formatCurrency(avgGift)}</span>. Suggested next ask: <span className="font-semibold text-foreground">{formatCurrency(askAmount)}</span>.</>
                        ) : donor.donorStatus === 'lapsed' ? (
                          <>lapsed {donor.lastGiftDate ? formatRelativeDate(donor.lastGiftDate) : 'over a year ago'}. A personal outreach with a <span className="font-semibold text-foreground">{formatCurrency(askAmount)}</span> ask could reactivate this relationship.</>
                        ) : (
                          <>is a prospect with no gifts recorded yet. Start with a discovery call before making a major ask.</>
                        )}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  {[
                    { label: 'Lifetime Value', value: formatCurrency(totalGiven), icon: <DollarSign className="h-4 w-4" />, accent: 'text-emerald-600', sub: `${totalGifts} gift${totalGifts !== 1 ? 's' : ''}` },
                    { label: 'Average Gift', value: formatCurrency(avgGift), icon: <Gift className="h-4 w-4" />, accent: 'text-primary', sub: `ask ${formatCurrency(askAmount)}` },
                    { label: 'Engagement', value: `${score}/100`, icon: <TrendingUp className="h-4 w-4" />, accent: score >= 70 ? 'text-emerald-600' : score >= 40 ? 'text-amber-600' : 'text-red-600', sub: score >= 70 ? 'highly engaged' : score >= 40 ? 'moderate' : 'needs attention' },
                  ].map((m) => (
                    <Card key={m.label} className="border-border/60 shadow-none">
                      <CardContent className="p-3">
                        <div className="flex items-center justify-between mb-1">
                          <p className="text-[10px] font-medium text-muted-foreground uppercase">{m.label}</p>
                          <div className={cn('flex h-6 w-6 items-center justify-center rounded-lg', m.accent === 'text-emerald-600' ? 'bg-emerald-500/10' : m.accent === 'text-primary' ? 'bg-primary/10' : m.accent === 'text-amber-600' ? 'bg-amber-500/10' : 'bg-red-500/10')}>
                            <div className={cn('text-xs', m.accent)}>{m.icon}</div>
                          </div>
                        </div>
                        <p className={cn('text-lg font-bold tabular-nums', m.accent)}>{m.value}</p>
                        <p className="text-[10px] text-muted-foreground">{m.sub}</p>
                      </CardContent>
                    </Card>
                  ))}
                </div>

                {completedDonations.length > 0 && (
                  <Card className="border-border/60 shadow-none">
                    <CardHeader className="pb-1 flex flex-row items-center justify-between">
                      <CardTitle className="text-[13px] font-semibold">Giving History</CardTitle>
                      <span className="text-[11px] text-muted-foreground">Last 12 months</span>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <ResponsiveContainer width="100%" height={140}>
                        <BarChart data={chartData} margin={{ top: 8, right: 0, left: -20, bottom: 0 }}>
                          <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: 'var(--color-muted-foreground)' }} />
                          <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: 'var(--color-muted-foreground)' }} tickFormatter={(v) => `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`} />
                          <RechartsTooltip contentStyle={{ fontSize: 11, borderRadius: 6, border: '1px solid var(--color-border)', background: 'var(--color-card)' }} formatter={(value) => [`$${Number(value).toLocaleString('en-US', { minimumFractionDigits: 2 })}`, 'Amount']} />
                          <Bar dataKey="amount" fill="var(--color-primary)" radius={[3, 3, 0, 0]} maxBarSize={24} />
                        </BarChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>
                )}

                <Card className="border-border/60 shadow-none">
                  <CardHeader className="pb-2"><CardTitle className="text-[13px] font-semibold">Contact Details</CardTitle></CardHeader>
                  <CardContent className="pt-0 space-y-0">
                    {donor.email && <div className="group flex items-center justify-between py-2 border-b border-border/40"><span className="text-[11px] font-medium uppercase text-muted-foreground">Email</span><span className="flex items-center gap-1.5 text-[12px]"><a href={`mailto:${donor.email}`} className="text-primary hover:underline">{donor.email}</a><CopyText text={donor.email} /></span></div>}
                    {donor.phone && <div className="group flex items-center justify-between py-2 border-b border-border/40"><span className="text-[11px] font-medium uppercase text-muted-foreground">Phone</span><span className="flex items-center gap-1.5 text-[12px]"><a href={`tel:${donor.phone}`} className="font-mono">{donor.phone}</a><CopyText text={donor.phone} /></span></div>}
                    {donor.lastGiftDate && <div className="flex items-center justify-between py-2 border-b border-border/40"><span className="text-[11px] font-medium uppercase text-muted-foreground">Last Gift</span><span className="text-[12px]">{formatDate(donor.lastGiftDate)}</span></div>}
                    {hasAddress && <div className="flex items-start justify-between py-2 border-b border-border/40"><span className="text-[11px] font-medium uppercase text-muted-foreground pt-0.5">Address</span><div className="text-[12px] text-right leading-relaxed">{donor.addressLine1 && <div>{donor.addressLine1}</div>}{donor.addressLine2 && <div>{donor.addressLine2}</div>}{(donor.city || donor.state || donor.postalCode) && <div>{[donor.city, donor.state].filter(Boolean).join(', ')} {donor.postalCode}</div>}</div></div>}
                    {donor.tags && donor.tags.length > 0 && <div className="flex items-start justify-between py-2"><span className="text-[11px] font-medium uppercase text-muted-foreground pt-0.5">Tags</span><div className="flex flex-wrap gap-1 justify-end">{donor.tags.map((tag) => <span key={tag} className="inline-flex items-center gap-1 rounded border border-border/60 bg-muted/40 px-1.5 py-0.5 text-[10px] font-medium"><Tag className="h-2.5 w-2.5" />{tag}</span>)}</div></div>}
                    {donor.notes && <div className="pt-2"><span className="text-[11px] font-medium uppercase text-muted-foreground">Notes</span><p className="text-[12px] text-muted-foreground leading-relaxed mt-1">{donor.notes}</p></div>}
                  </CardContent>
                </Card>

                {followUps.length > 0 && (
                  <Card className="border-border/60 shadow-none">
                    <CardHeader className="pb-2"><CardTitle className="text-[13px] font-semibold flex items-center gap-1.5"><Clock className="h-3.5 w-3.5 text-amber-500" />Follow-Ups</CardTitle></CardHeader>
                    <CardContent className="pt-0 space-y-2">
                      {followUps.map((fu) => (
                        <div key={fu.id} className={cn('rounded-lg px-3 py-2 text-[12px]', fu.isOverdue ? 'bg-red-500/5 border border-red-500/20' : 'bg-muted/30 border border-transparent')}>
                          <div className="flex items-center gap-1.5">{fu.isOverdue && <AlertCircle className="h-3 w-3 text-red-500" />}<span className={cn('font-medium', fu.isOverdue && 'text-red-700')}>{formatDate(fu.date)}</span><span className="text-muted-foreground capitalize">· {fu.type}</span></div>
                          <p className="truncate text-muted-foreground mt-0.5">{fu.subject}</p>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                )}
              </div>
            )}

            {activeTab === 'donations' && (
              <div className="p-6">
                <DataTable
                  columns={donationColumns}
                  data={donations}
                  pagination={{ pageIndex: 0, pageSize: 10, pageSizeOptions: [10, 20, 50] }}
                  loading={donationsLoading}
                  onRowClick={(d) => router.push(`/dashboard/donations/${d.id}`)}
                  emptyState={<div className="flex flex-col items-center gap-2 py-8"><Receipt className="h-8 w-8 text-muted-foreground/30" /><p className="text-[13px] text-muted-foreground">No donations recorded</p></div>}
                  density="normal"
                />
              </div>
            )}

            {activeTab === 'activity' && (
              <div className="p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex gap-1 flex-wrap">
                    {[{ value: 'all', label: 'All' }, { value: 'donation', label: 'Donations' }, { value: 'call', label: 'Calls' }, { value: 'email', label: 'Emails' }, { value: 'meeting', label: 'Meetings' }].map((f) => (
                      <button key={f.value} onClick={() => setActivityFilter(f.value)} className={cn('px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors', activityFilter === f.value ? 'bg-primary text-primary-foreground' : 'bg-muted/50 text-muted-foreground hover:bg-muted')}>{f.label}</button>
                    ))}
                  </div>
                  <Button size="sm" variant="outline" onClick={() => openLogInteraction()}><Plus className="mr-1.5 h-3.5 w-3.5" />Log</Button>
                </div>

                {unifiedTimeline.length > 0 ? (
                  <div className="relative">
                    <div className="absolute left-[15px] top-4 bottom-4 w-px bg-border/60" />
                    <div className="space-y-0">
                      {unifiedTimeline.slice(0, 50).map((item) => {
                        const typeCfg = INTERACTION_TYPE_CONFIG[item.interactionType] ?? INTERACTION_TYPE_CONFIG.note;
                        const Icon = typeCfg.icon;
                        return (
                          <div key={item.id} className="relative flex gap-3 py-2.5 first:pt-0">
                            <div className={cn('relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border', typeCfg.color)}>
                              <Icon className="h-3.5 w-3.5" />
                            </div>
                            <div className="flex-1 min-w-0 pt-0.5">
                              <p className="text-[12.5px] font-medium text-foreground truncate">{item.title}</p>
                              {item.description && <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-1">{item.description}</p>}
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
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted"><Activity className="h-5 w-5 text-muted-foreground" /></div>
                    <p className="text-[13px] font-medium text-foreground">No activity yet</p>
                    <Button size="sm" onClick={() => openLogInteraction()}><Plus className="mr-1.5 h-3.5 w-3.5" />Log Interaction</Button>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'tasks' && (
              <div className="p-6 space-y-3">
                {tasksLoading ? (
                  <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-16 rounded-lg agent-shimmer" />)}</div>
                ) : contactTasks.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 gap-3 text-center">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted"><CheckSquare className="h-5 w-5 text-muted-foreground" /></div>
                    <p className="text-[13px] font-medium text-foreground">No tasks</p>
                  </div>
                ) : (
                  <>
                    {completedTasksCount > 0 && pendingTasks.length > 0 && <p className="text-[11px] text-muted-foreground">{pendingTasks.length} pending · {completedTasksCount} completed</p>}
                    {contactTasks.map((task: Task) => {
                      const priorityColor: Record<string, string> = { low: 'text-slate-500', medium: 'text-blue-500', high: 'text-amber-500', urgent: 'text-red-500' };
                      return (
                        <div key={task.id} className={cn('flex items-start gap-3 rounded-lg border border-border/50 bg-card p-3 transition-colors hover:border-border', task.status === 'completed' && 'opacity-50')}>
                          <button onClick={() => task.status !== 'completed' && completeTask.mutate(task.id)} className="mt-0.5 shrink-0" disabled={task.status === 'completed'}>
                            {task.status === 'completed' ? <CheckSquare className="h-4 w-4 text-emerald-500" /> : <Circle className="h-4 w-4 text-muted-foreground/40 hover:text-foreground" />}
                          </button>
                          <div className="min-w-0 flex-1">
                            <p className={cn('text-[13px] font-medium', task.status === 'completed' && 'line-through text-muted-foreground')}>{task.title}</p>
                            {task.description && <p className="mt-0.5 text-[12px] text-muted-foreground line-clamp-2">{task.description}</p>}
                            <div className="mt-1.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                              <span className={cn('font-medium capitalize', priorityColor[task.priority])}>{task.priority}</span>
                              {task.dueDate && <><span className="text-border">·</span><span className={cn(isBefore(parseISO(task.dueDate), new Date()) && task.status !== 'completed' && 'text-red-500 font-medium')}>Due {formatDate(task.dueDate)}</span></>}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </>
                )}
              </div>
            )}

            {activeTab === 'history' && (
              <div className="p-6">
                <AuditHistory resourceType="contact" resourceId={donorId ?? ''} />
              </div>
            )}
          </div>

          <div className="border-t px-6 py-4 shrink-0">
            <Button variant="outline" size="sm" className="w-full gap-2 text-destructive border-destructive/30 hover:bg-destructive/5" onClick={handleDelete}>
              <Trash2 className="h-4 w-4" />Delete Donor
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      <AddDonorSheet
        open={sheetState.isOpen('add-donor') && !!sheetState.getData('add-donor')}
        onClose={() => sheetState.closeSheet('add-donor')}
        donor={sheetState.getData<NonNullable<ReturnType<typeof useDonorQuery>['data']>>('add-donor') ?? undefined}
      />

      <LogInteractionSheet
        open={sheetState.isOpen('log-interaction')}
        onClose={() => sheetState.closeSheet('log-interaction')}
        contactId={donorId ?? ''}
        defaultType={(sheetState.getData<{ type?: InteractionType }>('log-interaction'))?.type}
      />
    </>
  );
}
