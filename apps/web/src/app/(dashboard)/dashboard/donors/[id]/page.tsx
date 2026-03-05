'use client';

import { use, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { DetailPageShell, DetailPageHeader, DetailTabs, DetailMetricsBar } from '@dl/ui/components';
import { Button } from '@dl/ui/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@dl/ui/components/ui/card';
import { DataTable, type ColumnDef } from '@dl/ui/components/ui';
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
  Pencil,
  Trash2,
  Plus,
  DollarSign,
  Gift,
  TrendingUp,
  Mail,
  Phone,
  ExternalLink,
  Download,
  Tag,
  CalendarPlus,
  Receipt,
  MapPin,
  Clock,
  AlertCircle,
  CheckSquare,
  Circle,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
} from 'recharts';
import { format, subMonths, startOfMonth, isBefore, isToday, parseISO } from 'date-fns';
import { formatCurrency, formatDate, formatRelativeDate } from '@/lib/format';
import { cn } from '@dl/ui/lib/utils';
import { getInitials, getAvatarColor } from '@/lib/avatar';
import { AddDonorSheet } from '@/components/donors/add-donor-sheet';
import { LogInteractionSheet } from '@/components/donors/log-interaction-sheet';
import { AiInsightBanner } from '@/components/ui/ai-insight-banner';
import { DetailInfoRow } from '@/components/ui/detail-info-list';
import { ActivityTimeline, type Activity } from '@/components/timeline/activity-timeline';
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
  { label: string; variant: 'success' | 'warning' | 'info' | 'secondary'; dot: string }
> = {
  active: { label: 'Active', variant: 'success', dot: 'bg-emerald-500' },
  lapsed: { label: 'Lapsed', variant: 'warning', dot: 'bg-amber-500' },
  prospect: { label: 'Prospect', variant: 'info', dot: 'bg-sky-500' },
  inactive: { label: 'Inactive', variant: 'secondary', dot: 'bg-slate-400' },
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

    const completedDonations = donations.filter((d) => d.status === 'completed');

    return months.map(({ label, month }) => {
      const nextMonth = startOfMonth(subMonths(now, months.findIndex((m) => m.label === label) - 1));
      const total = completedDonations
        .filter((d) => {
          const date = new Date(d.date);
          return date >= month && (nextMonth > now ? date <= now : date < nextMonth);
        })
        .reduce((sum, d) => sum + Number(d.amount ?? 0), 0);
      return { month: label, amount: total };
    });
  }, [donations]);
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function DonorProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [donationFilter, setDonationFilter] = useState('');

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

  if (isLoading) {
    return (
      <DetailPageShell>
        <div className="flex items-center justify-center py-16 text-[13px] text-muted-foreground">
          Loading donor…
        </div>
      </DetailPageShell>
    );
  }

  if (error || !donor) {
    return (
      <DetailPageShell>
        <p className="text-muted-foreground">Donor not found.</p>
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

  // Build follow-ups from interactions with follow_up_date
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

  // Build unified activity timeline
  const activities: Activity[] = [
    ...donations.map((d) => ({
      id: d.id,
      type: 'donation' as const,
      title: d.campaign ? `Donated to ${d.campaign}` : 'Donated to General Fund',
      amount: d.amount,
      timestamp: new Date(d.date).toISOString(),
      user: 'System',
    })),
    ...interactions.map((i) => ({
      id: i.id,
      type: (i.type === 'meeting' ? 'event' : i.type) as Activity['type'],
      title: i.subject,
      description: i.description ?? undefined,
      timestamp: i.occurredAt,
      user: undefined,
    })),
  ].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  const tabs = [
    {
      id: 'overview',
      label: 'Overview',
      content: (
        <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
          {/* ── Left column ── */}
          <div className="space-y-5 min-w-0">
            {/* AI Insight */}
            <AiInsightBanner
              color={
                donor.donorStatus === 'lapsed'
                  ? 'amber'
                  : donor.donorStatus === 'inactive'
                    ? 'rose'
                    : 'primary'
              }
            >
              <span className="font-semibold text-foreground">
                {donor.firstName ?? 'This donor'}
              </span>{' '}
              {donor.donorStatus === 'active' ? (
                <>
                  has given {totalGifts} time{totalGifts !== 1 ? 's' : ''}, averaging{' '}
                  <span className="font-semibold text-foreground">{formatCurrency(avgGift)}</span>.
                  Suggested next ask:{' '}
                  <span className="font-semibold text-foreground">{formatCurrency(askAmount)}</span>
                  .
                </>
              ) : donor.donorStatus === 'lapsed' ? (
                <>
                  lapsed{' '}
                  {donor.lastGiftDate ? formatRelativeDate(donor.lastGiftDate) : 'over a year ago'}.
                  A personal outreach with a{' '}
                  <span className="font-semibold text-foreground">{formatCurrency(askAmount)}</span>{' '}
                  ask could reactivate this relationship.
                </>
              ) : (
                <>
                  is a prospect with no gifts recorded yet. Start with a discovery call before
                  making a major ask.
                </>
              )}
            </AiInsightBanner>

            {/* Key metrics */}
            <DetailMetricsBar
              columns={3}
              metrics={[
                {
                  label: 'Lifetime Value',
                  value: formatCurrency(totalGiven),
                  icon: <DollarSign className="h-5 w-5" />,
                  accentColor: 'text-emerald-600',
                  iconBgColor: 'bg-emerald-500/10',
                  subtext: 'all-time total',
                },
                {
                  label: 'Total Gifts',
                  value: totalGifts,
                  icon: <Gift className="h-5 w-5" />,
                  accentColor: 'text-primary',
                  iconBgColor: 'bg-primary/10',
                  subtext: 'recorded donations',
                },
                {
                  label: 'Avg Gift',
                  value: formatCurrency(avgGift),
                  icon: <TrendingUp className="h-5 w-5" />,
                  accentColor: 'text-violet-600',
                  iconBgColor: 'bg-violet-500/10',
                  subtext: 'per donation',
                },
              ]}
            />

            {/* Giving History Chart */}
            <Card className="border-border/70 shadow-none">
              <CardHeader className="pb-2">
                <CardTitle className="text-[13px] font-semibold">Giving History</CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                {donations.filter((d) => d.status === 'completed').length > 0 ? (
                  <ResponsiveContainer width="100%" height={180}>
                    <BarChart data={chartData} margin={{ top: 4, right: 0, left: -20, bottom: 0 }}>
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
                  <p className="py-8 text-center text-[12px] text-muted-foreground">
                    No giving history yet
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Engagement score */}
            <Card className="border-border/70 shadow-none">
              <CardHeader className="pb-2">
                <CardTitle className="text-[13px] font-semibold">Engagement Score</CardTitle>
              </CardHeader>
              <CardContent className="pt-0 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[28px] font-bold tabular-nums text-foreground">
                    {score}
                  </span>
                  <span
                    className={`text-[12px] font-semibold px-2 py-1 rounded-full ${score >= 70 ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : score >= 40 ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400' : 'bg-red-500/10 text-red-600 dark:text-red-400'}`}
                  >
                    {score >= 70 ? 'High' : score >= 40 ? 'Medium' : 'Low'}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-muted overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${score >= 70 ? 'bg-emerald-500' : score >= 40 ? 'bg-amber-500' : 'bg-red-500'}`}
                    style={{ width: `${score}%` }}
                  />
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Based on donation frequency, recency, and status.
                </p>
              </CardContent>
            </Card>
          </div>

          {/* ── Right sidebar ── */}
          <div className="space-y-4">
            {/* Contact info */}
            <Card className="border-border/70 shadow-none">
              <CardHeader className="pb-2">
                <CardTitle className="text-[13px] font-semibold">Contact</CardTitle>
              </CardHeader>
              <CardContent className="pt-0 space-y-0">
                {donor.email && (
                  <DetailInfoRow label="Email">
                    <a
                      href={`mailto:${donor.email}`}
                      className="text-primary hover:underline flex items-center gap-1 break-all"
                    >
                      {donor.email}
                      <ExternalLink className="h-3 w-3 shrink-0 opacity-60" />
                    </a>
                  </DetailInfoRow>
                )}
                {donor.phone && (
                  <DetailInfoRow label="Phone">
                    <a
                      href={`tel:${donor.phone}`}
                      className="font-mono hover:text-primary transition-colors"
                    >
                      {donor.phone}
                    </a>
                  </DetailInfoRow>
                )}
                {donor.lastGiftDate && (
                  <DetailInfoRow label="Last Gift">
                    <span>{formatDate(donor.lastGiftDate)}</span>
                    <span className="ml-1.5 text-[11px] text-muted-foreground">
                      ({formatRelativeDate(donor.lastGiftDate)})
                    </span>
                  </DetailInfoRow>
                )}
                <DetailInfoRow label="Status">
                  <span className="inline-flex items-center gap-1.5">
                    <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
                    {cfg.label}
                  </span>
                </DetailInfoRow>

                {/* Address */}
                {hasAddress && (
                  <DetailInfoRow label="Address">
                    <div className="flex items-start gap-1.5">
                      <MapPin className="h-3 w-3 mt-0.5 shrink-0 text-muted-foreground" />
                      <div className="text-[12px] leading-relaxed">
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
                  </DetailInfoRow>
                )}

                {/* Tags */}
                {donor.tags && donor.tags.length > 0 && (
                  <DetailInfoRow label="Tags">
                    <div className="flex flex-wrap gap-1">
                      {donor.tags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1 rounded border border-border/60 bg-muted/50 px-1.5 py-0.5 text-[10px] font-medium"
                        >
                          <Tag className="h-2.5 w-2.5 text-muted-foreground" />
                          {tag}
                        </span>
                      ))}
                    </div>
                  </DetailInfoRow>
                )}

                {/* Custom fields */}
                {donor.customFields &&
                  Object.keys(donor.customFields).length > 0 && (
                    <DetailInfoRow label="Custom">
                      <div className="space-y-1">
                        {Object.entries(donor.customFields).map(([key, value]) => (
                          <div key={key} className="flex items-center justify-between text-[12px]">
                            <span className="text-muted-foreground">{key}</span>
                            <span className="font-medium">{String(value)}</span>
                          </div>
                        ))}
                      </div>
                    </DetailInfoRow>
                  )}

                {donor.notes && (
                  <DetailInfoRow label="Notes">
                    <p className="text-[12px] text-muted-foreground leading-relaxed">
                      {donor.notes}
                    </p>
                  </DetailInfoRow>
                )}
              </CardContent>
            </Card>

            {/* Follow-ups */}
            {followUps.length > 0 && (
              <Card className="border-border/70 shadow-none">
                <CardHeader className="pb-2">
                  <CardTitle className="text-[13px] font-semibold flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" />
                    Follow-Ups
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0 space-y-2">
                  {followUps.map((fu) => (
                    <div
                      key={fu.id}
                      className={cn(
                        'flex items-start gap-2 rounded-md px-2.5 py-2 text-[12px]',
                        fu.isOverdue
                          ? 'bg-red-500/5 border border-red-500/20'
                          : 'bg-muted/50'
                      )}
                    >
                      {fu.isOverdue && (
                        <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0 text-red-500" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className={cn('font-medium', fu.isOverdue && 'text-red-700 dark:text-red-400')}>
                            {formatDate(fu.date)}
                          </span>
                          <span className="text-muted-foreground capitalize">· {fu.type}</span>
                        </div>
                        <p className="truncate text-muted-foreground">{fu.subject}</p>
                        {fu.note && (
                          <p className="text-[11px] text-muted-foreground/80 mt-0.5 truncate">{fu.note}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* Suggested next action */}
            <Card className="border-border/70 shadow-none bg-muted/20">
              <CardHeader className="pb-2">
                <CardTitle className="text-[13px] font-semibold">Suggested Action</CardTitle>
              </CardHeader>
              <CardContent className="pt-0 space-y-2.5">
                {donor.donorStatus === 'active' ? (
                  <>
                    <p className="text-[12px] text-muted-foreground">
                      High-engagement donor. Request a meeting to discuss a{' '}
                      <span className="font-semibold text-foreground">
                        {formatCurrency(askAmount)}
                      </span>{' '}
                      major gift.
                    </p>
                    <Button
                      size="sm"
                      className="w-full"
                      onClick={() => openLogInteraction('meeting')}
                    >
                      <CalendarPlus className="mr-1.5 h-3.5 w-3.5" />
                      Schedule Meeting
                    </Button>
                  </>
                ) : donor.donorStatus === 'lapsed' ? (
                  <>
                    <p className="text-[12px] text-muted-foreground">
                      Send a personalized re-engagement email to bring this donor back.
                    </p>
                    <Button
                      size="sm"
                      className="w-full"
                      onClick={() => openLogInteraction('email')}
                    >
                      <Mail className="mr-1.5 h-3.5 w-3.5" />
                      Log Re-engagement Email
                    </Button>
                  </>
                ) : (
                  <>
                    <p className="text-[12px] text-muted-foreground">
                      Prospect — start with an introductory phone call to build rapport.
                    </p>
                    <Button
                      size="sm"
                      className="w-full"
                      onClick={() => openLogInteraction('call')}
                    >
                      <Phone className="mr-1.5 h-3.5 w-3.5" />
                      Log Discovery Call
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      ),
    },
    {
      id: 'donations',
      label: `Donations (${donations.length})`,
      content: (() => {
        const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
          completed: {
            label: 'Completed',
            cls: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
          },
          pending: {
            label: 'Pending',
            cls: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
          },
          failed: {
            label: 'Failed',
            cls: 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20',
          },
          refunded: {
            label: 'Refunded',
            cls: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
          },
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
                {row.original.campaign || '—'}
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
              filterOptions: Object.entries(STATUS_BADGE).map(([value, { label }]) => ({
                label,
                value,
              })),
            },
            cell: ({ row }) => {
              const scfg = STATUS_BADGE[row.original.status] ?? STATUS_BADGE.pending!;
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

        const completedDonations = donations.filter((d) => d.status === 'completed');
        const donationTotal = completedDonations.reduce((s, d) => s + Number(d.amount ?? 0), 0);
        const donationAvg =
          completedDonations.length > 0 ? donationTotal / completedDonations.length : 0;
        const largestGift =
          completedDonations.length > 0
            ? Math.max(...completedDonations.map((d) => Number(d.amount ?? 0)))
            : 0;

        return (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Total', value: formatCurrency(donationTotal) },
                { label: 'Count', value: completedDonations.length },
                { label: 'Average', value: formatCurrency(donationAvg) },
                { label: 'Largest', value: formatCurrency(largestGift) },
              ].map((s) => (
                <div key={s.label} className="rounded-lg border border-border/60 bg-card px-4 py-3">
                  <p className="text-[11px] text-muted-foreground mb-0.5">{s.label}</p>
                  <p className="text-[15px] font-semibold tabular-nums text-foreground">
                    {s.value}
                  </p>
                </div>
              ))}
            </div>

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
                  <Receipt className="h-8 w-8 text-muted-foreground/40" />
                  <p className="text-[13px] text-muted-foreground">No donations recorded</p>
                </div>
              }
              density="normal"
            />
          </div>
        );
      })(),
    },
    {
      id: 'activity',
      label: `Activity (${activities.length})`,
      content: (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-[12px] text-muted-foreground">
              All interactions and donations in chronological order
            </p>
            <Button size="sm" onClick={() => openLogInteraction()}>
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Log Interaction
            </Button>
          </div>
          {interactionsLoading && donationsLoading ? (
            <p className="py-8 text-center text-[13px] text-muted-foreground">
              Loading activity…
            </p>
          ) : activities.length > 0 ? (
            <ActivityTimeline activities={activities} />
          ) : (
            <div className="flex flex-col items-center justify-center py-12 gap-3 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
                <Clock className="h-5 w-5 text-muted-foreground" />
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
        </div>
      ),
    },
    {
      id: 'tasks',
      label: `Tasks (${contactTasks.length})`,
      content: (
        <div className="space-y-3">
          {tasksLoading ? (
            <p className="py-8 text-center text-[13px] text-muted-foreground">Loading tasks…</p>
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
            contactTasks.map((task: Task) => {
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
                    'flex items-start gap-3 rounded-lg border border-border/60 bg-card p-3',
                    task.status === 'completed' && 'opacity-60'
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
                      <Circle className="h-4 w-4 text-muted-foreground/50 hover:text-foreground" />
                    )}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className={cn('text-[13px] font-medium', task.status === 'completed' && 'line-through')}>
                      {task.title}
                    </p>
                    {task.description && (
                      <p className="mt-0.5 text-[12px] text-muted-foreground line-clamp-2">{task.description}</p>
                    )}
                    <div className="mt-1.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                      <span className={cn('font-medium capitalize', priorityColor[task.priority])}>{task.priority}</span>
                      {task.dueDate && (
                        <span>Due {formatDate(task.dueDate)}</span>
                      )}
                      {task.source !== 'manual' && (
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium capitalize">{task.source}</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ),
    },
  ];

  return (
    <DetailPageShell>
      <DetailPageHeader
        icon={
          <div
            className={`flex h-full w-full items-center justify-center rounded-xl text-[13px] font-bold ${getAvatarColor(fullName)}`}
          >
            {getInitials(donor.firstName ?? '', donor.lastName ?? '')}
          </div>
        }
        title={fullName}
        subtitle={donor.email ?? undefined}
        backHref="/dashboard/donors"
        backLabel="Donors"
        badges={[{ label: cfg.label, variant: cfg.variant }]}
        primaryActions={[
          {
            label: 'Edit',
            icon: <Pencil className="mr-1.5 h-3.5 w-3.5" />,
            onClick: () => sheetState.openSheet('add-donor', donor),
          },
        ]}
        secondaryActions={[
          {
            label: 'Send Email',
            icon: <Mail className="h-3.5 w-3.5" />,
            onClick: () => openLogInteraction('email'),
          },
          {
            label: 'Log Call',
            icon: <Phone className="h-3.5 w-3.5" />,
            onClick: () => openLogInteraction('call'),
          },
          {
            label: 'Export',
            icon: <Download className="h-3.5 w-3.5" />,
            onClick: () => {
              const exportAction = donorCapabilities.groups
                .find((g) => g.intent === 'export')
                ?.actions.find((a) => a.id === 'export-single');
              if (exportAction) exportAction.execute(donor, actionDeps);
            },
          },
          {
            label: 'Delete Donor',
            icon: <Trash2 className="h-3.5 w-3.5" />,
            onClick: () => setDeleteOpen(true),
          },
        ]}
      />

      <DetailTabs tabs={tabs} defaultTab="overview" />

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
