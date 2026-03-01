'use client';

import { use, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { DetailPageShell, DetailPageHeader, DetailTabs } from '@dl/ui/components';
import { Card, CardContent, CardHeader, CardTitle } from '@dl/ui/components/ui/card';
import { Button } from '@dl/ui/components/ui/button';
import { Badge } from '@dl/ui/components/ui/badge';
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
  DollarSign,
  Receipt,
  Trash2,
  Download,
  Mail,
  RefreshCcw,
  CreditCard,
  Building2,
  Banknote,
  FileCheck,
  CheckCircle2,
  Clock,
  XCircle,
  RotateCcw,
  ArrowUpRight,
  AlertTriangle,
  User,
  CheckCheck,
  Loader2,
  RefreshCw,
  CalendarClock,
  Ban,
} from 'lucide-react';
import { toast } from 'sonner';
import { formatCurrency, formatDate, formatRelativeDate } from '@/lib/format';
import { getAvatarColor, getInitials } from '@/lib/avatar';
import { ActivityTimeline, type Activity } from '@/components/timeline/activity-timeline';
import { AiInsightBanner } from '@/components/ui/ai-insight-banner';
import { DetailInfoList, DetailInfoRow } from '@/components/ui/detail-info-list';
import { useDonation, useDonations, useCancelRecurringDonation } from '@/hooks/use-donations';

// ─── Types ────────────────────────────────────────────────────────────────────

type DonationStatus = 'completed' | 'pending' | 'failed' | 'refunded';
type PaymentMethod = 'card' | 'bank' | 'cash' | 'check';

// ─── Config ───────────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<
  DonationStatus,
  {
    label: string;
    dot: string;
    badge: string;
    icon: React.ElementType;
    variant: 'success' | 'warning' | 'destructive' | 'secondary';
    bannerColor: 'primary' | 'amber' | 'emerald' | 'rose';
  }
> = {
  completed: {
    label: 'Completed',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
    icon: CheckCircle2,
    variant: 'success',
    bannerColor: 'emerald',
  },
  pending: {
    label: 'Pending',
    dot: 'bg-amber-500',
    badge: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
    icon: Clock,
    variant: 'warning',
    bannerColor: 'amber',
  },
  failed: {
    label: 'Failed',
    dot: 'bg-red-500',
    badge: 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20',
    icon: XCircle,
    variant: 'destructive',
    bannerColor: 'rose',
  },
  refunded: {
    label: 'Refunded',
    dot: 'bg-slate-400',
    badge: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
    icon: RotateCcw,
    variant: 'secondary',
    bannerColor: 'primary',
  },
};

const PAYMENT_CONFIG: Record<
  PaymentMethod,
  { label: string; icon: React.ElementType; cls: string }
> = {
  card: { label: 'Credit Card', icon: CreditCard, cls: 'text-blue-600 dark:text-blue-400' },
  bank: { label: 'Bank Transfer', icon: Building2, cls: 'text-violet-600 dark:text-violet-400' },
  cash: { label: 'Cash', icon: Banknote, cls: 'text-emerald-600 dark:text-emerald-400' },
  check: { label: 'Check', icon: FileCheck, cls: 'text-amber-600 dark:text-amber-400' },
};

const FREQUENCY_LABELS: Record<string, string> = {
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  annually: 'Annually',
};

// ─── AI insight text ──────────────────────────────────────────────────────────

function getInsightText(donation: {
  donorName: string;
  amount: number;
  status: string;
  date: string;
}): React.ReactNode {
  const donor = <span className="font-semibold text-foreground">{donation.donorName}</span>;
  const amt = (
    <span className="font-semibold text-foreground">{formatCurrency(donation.amount)}</span>
  );

  switch (donation.status) {
    case 'pending':
      return (
        <>
          This donation has been pending for {formatRelativeDate(donation.date)}. Consider following
          up with {donor} to confirm payment of {amt}.
        </>
      );
    case 'failed':
      return (
        <>
          {donor}&apos;s {amt} payment failed. Reach out to update their payment method before they
          disengage.
        </>
      );
    case 'refunded':
      return (
        <>
          This {amt} donation from {donor} was refunded. Consider scheduling a re-engagement call to
          understand their concerns.
        </>
      );
    default:
      return (
        <>
          {donor} completed a {amt} gift. A personalised thank-you note within 48 hours increases
          retention by up to 40%.
        </>
      );
  }
}

// ─── Activity timeline ────────────────────────────────────────────────────────

function generateActivities(donation: {
  amount: number;
  date: string;
  status: string;
  receiptNumber?: string;
}): Activity[] {
  const base: Activity[] = [
    {
      id: '1',
      type: 'donation',
      title: `Donation of ${formatCurrency(donation.amount)} received`,
      timestamp: new Date(donation.date).toISOString(),
      amount: donation.amount,
      user: 'System',
    },
  ];

  if (donation.receiptNumber) {
    base.push({
      id: '2',
      type: 'email',
      title: 'Receipt email sent to donor',
      description: donation.receiptNumber,
      timestamp: new Date(new Date(donation.date).getTime() + 5 * 60 * 1000).toISOString(),
      user: 'System',
    });
  }

  if (donation.status === 'pending') {
    base.push({
      id: '3',
      type: 'task',
      title: 'Follow up on pending payment',
      timestamp: new Date(new Date(donation.date).getTime() + 24 * 60 * 60 * 1000).toISOString(),
      user: 'Admin',
    });
  }

  if (donation.status === 'refunded') {
    base.push({
      id: '3',
      type: 'note',
      title: 'Refund processed and confirmed',
      timestamp: new Date(
        new Date(donation.date).getTime() + 2 * 24 * 60 * 60 * 1000
      ).toISOString(),
      user: 'Admin',
    });
  }

  return base.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function DonationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [deleteOpen, setDeleteOpen] = useState(false);

  const { data: donation, isLoading, isError } = useDonation(id);
  const { donations: allDonations, deleteDonation } = useDonations();
  const cancelRecurring = useCancelRecurringDonation();

  if (isLoading) {
    return (
      <DetailPageShell>
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </DetailPageShell>
    );
  }

  if (isError || !donation) {
    return (
      <DetailPageShell>
        <p className="text-muted-foreground">Donation not found.</p>
      </DetailPageShell>
    );
  }

  const statusCfg = STATUS_CONFIG[donation.status] || STATUS_CONFIG.completed;
  const paymentCfg = PAYMENT_CONFIG[donation.paymentMethod] || PAYMENT_CONFIG.cash;
  const PaymentIcon = paymentCfg.icon;
  const StatusIcon = statusCfg.icon;
  const activities = generateActivities(donation);
  const relatedDonations = allDonations
    .filter((d) => d.id !== donation.id && d.donorName === donation.donorName)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 4);
  const nameParts = donation.donorName.split(' ');

  const handleDelete = async () => {
    try {
      await deleteDonation(donation.id);
      router.push('/dashboard/donations');
    } catch {
      // Toast handled by hook
    }
  };

  // ─── Secondary actions dropdown ──────────────────────────────────────────
  const secondaryActions = [
    ...(donation.receiptNumber
      ? [
          {
            label: 'Download Receipt',
            icon: <Download className="h-3.5 w-3.5" />,
            onClick: () => {
              toast.success(`Downloading ${donation.receiptNumber}`);
            },
          },
          {
            label: 'Resend Receipt Email',
            icon: <Mail className="h-3.5 w-3.5" />,
            onClick: () => {
              toast.success('Receipt email resent');
            },
          },
        ]
      : []),
    ...(donation.status === 'pending'
      ? [
          {
            label: 'Mark as Paid',
            icon: <CheckCheck className="h-3.5 w-3.5" />,
            onClick: () => {
              toast.success('Donation marked as paid');
            },
          },
        ]
      : []),
    ...(donation.status === 'completed'
      ? [
          {
            label: 'Issue Refund',
            icon: <RefreshCcw className="h-3.5 w-3.5" />,
            onClick: () => {
              toast.info('Refund flow started');
            },
          },
        ]
      : []),
    ...(donation.status === 'failed'
      ? [
          {
            label: 'Retry Payment',
            icon: <RefreshCcw className="h-3.5 w-3.5" />,
            onClick: () => {
              toast.info('Retrying payment…');
            },
          },
        ]
      : []),
    ...(donation.isRecurring && donation.stripeSubscriptionId
      ? [
          {
            label: 'Cancel Recurring',
            icon: <Ban className="h-3.5 w-3.5" />,
            variant: 'destructive' as const,
            onClick: async () => {
              if (
                confirm(
                  `Cancel recurring ${FREQUENCY_LABELS[donation.recurringFrequency || ''] || ''} donation of ${formatCurrency(donation.amount)}?`
                )
              ) {
                await cancelRecurring.mutateAsync(donation.stripeSubscriptionId!);
              }
            },
          },
        ]
      : []),
    {
      label: 'Delete Donation',
      icon: <Trash2 className="h-3.5 w-3.5" />,
      variant: 'destructive' as const,
      onClick: () => setDeleteOpen(true),
    },
  ];

  const tabs = [
    {
      id: 'overview',
      label: 'Overview',
      content: (
        <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
          {/* ── Left column ───────────────────────────────────────────────── */}
          <div className="space-y-5">
            {/* AI Insight */}
            <AiInsightBanner color={statusCfg.bannerColor}>
              {getInsightText(donation)}
            </AiInsightBanner>

            {/* Amount hero card */}
            <Card className="border-border/70 shadow-none overflow-hidden">
              <div className="flex items-center gap-4 bg-muted/20 px-5 py-4 border-b border-border/50">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full
                  ${
                    donation.status === 'completed'
                      ? 'bg-emerald-500/10'
                      : donation.status === 'pending'
                        ? 'bg-amber-500/10'
                        : donation.status === 'failed'
                          ? 'bg-red-500/10'
                          : 'bg-slate-500/10'
                  }`}
                >
                  <StatusIcon
                    className={`h-5 w-5
                    ${
                      donation.status === 'completed'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : donation.status === 'pending'
                          ? 'text-amber-600 dark:text-amber-400'
                          : donation.status === 'failed'
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-slate-500'
                    }`}
                  />
                </div>
                <div>
                  <p className="text-[13px] text-muted-foreground">Transaction Amount</p>
                  <p className="text-[28px] font-bold tabular-nums leading-tight text-foreground">
                    {formatCurrency(donation.amount)}
                  </p>
                </div>
                <div className="ml-auto">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[12px] font-medium ${statusCfg.badge}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${statusCfg.dot}`} />
                    {statusCfg.label}
                  </span>
                </div>
              </div>
              <CardContent className="p-5">
                <DetailInfoList>
                  <DetailInfoRow label="Payment" labelWidth="w-32">
                    <div className="flex items-center gap-1.5">
                      <PaymentIcon className={`h-3.5 w-3.5 ${paymentCfg.cls}`} />
                      <span>{paymentCfg.label}</span>
                    </div>
                  </DetailInfoRow>
                  <DetailInfoRow label="Date" labelWidth="w-32">
                    <span className="tabular-nums">{formatDate(donation.date)}</span>
                    <span className="ml-2 text-[11px] text-muted-foreground">
                      ({formatRelativeDate(donation.date)})
                    </span>
                  </DetailInfoRow>
                  {donation.campaign && (
                    <DetailInfoRow label="Campaign" labelWidth="w-32">
                      <span className="inline-flex items-center rounded-md border border-border/60 bg-muted/50 px-1.5 py-0.5 text-[11px] font-medium">
                        {donation.campaign}
                      </span>
                    </DetailInfoRow>
                  )}
                  {donation.isRecurring && (
                    <DetailInfoRow label="Recurring" labelWidth="w-32">
                      <div className="flex items-center gap-1.5">
                        <RefreshCw className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                        <span className="text-[12px] font-medium text-violet-700 dark:text-violet-400">
                          {FREQUENCY_LABELS[donation.recurringFrequency || ''] || 'Recurring'}
                        </span>
                      </div>
                    </DetailInfoRow>
                  )}
                  {donation.receiptNumber && (
                    <DetailInfoRow label="Receipt #" labelWidth="w-32">
                      <span className="font-mono text-[12px]">{donation.receiptNumber}</span>
                    </DetailInfoRow>
                  )}
                  {donation.notes && (
                    <DetailInfoRow label="Notes" labelWidth="w-32">
                      <span className="text-[12px]">{donation.notes}</span>
                    </DetailInfoRow>
                  )}
                </DetailInfoList>
              </CardContent>
            </Card>

            {/* Status-specific action callout */}
            {donation.status === 'pending' && (
              <Card className="border-amber-500/20 bg-amber-500/[0.02] shadow-none">
                <CardContent className="flex items-start gap-3 p-4">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-semibold text-foreground">Payment pending</p>
                    <p className="text-[12px] text-muted-foreground mt-0.5">
                      This donation was submitted {formatRelativeDate(donation.date)} and has not
                      yet cleared. You can mark it as paid once the payment is confirmed.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="shrink-0 border-amber-500/30 text-amber-700 dark:text-amber-400 hover:bg-amber-500/10 text-[12px]"
                    onClick={() => {
                      toast.success('Donation marked as paid');
                    }}
                  >
                    <CheckCheck className="mr-1.5 h-3.5 w-3.5" />
                    Mark Paid
                  </Button>
                </CardContent>
              </Card>
            )}

            {donation.status === 'failed' && (
              <Card className="border-red-500/20 bg-red-500/[0.02] shadow-none">
                <CardContent className="flex items-start gap-3 p-4">
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-semibold text-foreground">Payment failed</p>
                    <p className="text-[12px] text-muted-foreground mt-0.5">
                      The payment could not be processed. The donor may need to update their payment
                      method.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="shrink-0 border-red-500/30 text-red-700 dark:text-red-400 hover:bg-red-500/10 text-[12px]"
                    onClick={() => {
                      toast.info('Retry notification sent');
                    }}
                  >
                    <RefreshCcw className="mr-1.5 h-3.5 w-3.5" />
                    Retry
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>

          {/* ── Right sidebar ─────────────────────────────────────────────── */}
          <div className="space-y-5">
            {/* Donor card */}
            <Card className="border-border/70 shadow-none">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <User className="h-3.5 w-3.5" />
                  Donor
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0 space-y-4">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold ${getAvatarColor(donation.donorName)}`}
                  >
                    {getInitials(nameParts[0], nameParts[1])}
                  </div>
                  <div>
                    <p className="text-[14px] font-semibold text-foreground">
                      {donation.donorName}
                    </p>
                    {donation.email && (
                      <p className="text-[12px] text-muted-foreground">{donation.email}</p>
                    )}
                    <Link
                      href="/dashboard/donors"
                      className="inline-flex items-center gap-0.5 text-[12px] text-primary hover:underline"
                    >
                      View profile
                      <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Recurring subscription card */}
            {donation.isRecurring && (
              <Card className="border-violet-500/20 bg-violet-500/[0.02] shadow-none">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-violet-600 dark:text-violet-400">
                    <CalendarClock className="h-3.5 w-3.5" />
                    Recurring Subscription
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0 space-y-3">
                  <div className="flex items-center justify-between rounded-lg bg-violet-500/5 px-3 py-2.5">
                    <div>
                      <p className="text-[13px] font-semibold text-foreground">
                        {formatCurrency(donation.amount)} /{' '}
                        {donation.recurringFrequency === 'monthly'
                          ? 'mo'
                          : donation.recurringFrequency === 'quarterly'
                            ? 'qtr'
                            : 'yr'}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {FREQUENCY_LABELS[donation.recurringFrequency || ''] || 'Recurring'} billing
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className="text-[10px] border-violet-500/30 text-violet-700 dark:text-violet-400"
                    >
                      {donation.status === 'completed'
                        ? 'Active'
                        : donation.status === 'failed'
                          ? 'Failed'
                          : 'Pending'}
                    </Badge>
                  </div>
                  {donation.stripeSubscriptionId && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500/10 text-[12px]"
                      disabled={cancelRecurring.isPending}
                      onClick={async () => {
                        if (confirm(`Cancel this recurring donation?`)) {
                          await cancelRecurring.mutateAsync(donation.stripeSubscriptionId!);
                        }
                      }}
                    >
                      {cancelRecurring.isPending ? (
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Ban className="mr-1.5 h-3.5 w-3.5" />
                      )}
                      Cancel Subscription
                    </Button>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Related donations */}
            {relatedDonations.length > 0 && (
              <Card className="border-border/70 shadow-none">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
                    <Receipt className="h-3.5 w-3.5" />
                    Other gifts from {donation.donorName.split(' ')[0]}
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0 space-y-1">
                  {relatedDonations.map((d) => {
                    const sc = STATUS_CONFIG[d.status] || STATUS_CONFIG.completed;
                    return (
                      <Link
                        key={d.id}
                        href={`/dashboard/donations/${d.id}`}
                        className="flex items-center justify-between rounded-md px-2 py-2 text-[12px] hover:bg-muted/60 transition-colors"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${sc.dot}`} />
                          <span className="tabular-nums text-muted-foreground">
                            {formatDate(d.date)}
                          </span>
                        </div>
                        <span className="font-semibold tabular-nums">
                          {formatCurrency(d.amount)}
                        </span>
                      </Link>
                    );
                  })}
                </CardContent>
              </Card>
            )}

            {/* Receipt card */}
            {donation.receiptNumber && (
              <Card className="border-border/70 shadow-none">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
                    <FileCheck className="h-3.5 w-3.5" />
                    Receipt
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0 space-y-3">
                  <div className="flex items-center justify-between rounded-lg bg-muted/30 px-3 py-2.5">
                    <span className="font-mono text-[12px] text-foreground">
                      {donation.receiptNumber}
                    </span>
                    <Badge variant="outline" className="text-[10px]">
                      Issued
                    </Badge>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1 text-[12px]"
                      onClick={() => {
                        toast.success(`Downloading ${donation.receiptNumber}`);
                      }}
                    >
                      <Download className="mr-1.5 h-3 w-3" />
                      Download
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1 text-[12px]"
                      onClick={() => {
                        toast.success('Receipt email resent');
                      }}
                    >
                      <Mail className="mr-1.5 h-3 w-3" />
                      Resend
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      ),
    },
    {
      id: 'timeline',
      label: 'Timeline',
      content: <ActivityTimeline activities={activities} />,
    },
  ];

  return (
    <DetailPageShell>
      <DetailPageHeader
        icon={<DollarSign className="h-5 w-5" />}
        title={formatCurrency(donation.amount)}
        subtitle={`from ${donation.donorName} · ${formatDate(donation.date)}`}
        backHref="/dashboard/donations"
        backLabel="Donations"
        badges={[
          {
            label: statusCfg.label,
            variant: statusCfg.variant as 'success' | 'warning' | 'destructive' | 'secondary',
          },
          ...(donation.isRecurring
            ? [
                {
                  label: `${FREQUENCY_LABELS[donation.recurringFrequency || ''] || 'Recurring'}`,
                  variant: 'secondary' as const,
                },
              ]
            : []),
        ]}
        secondaryActions={secondaryActions}
      />

      <DetailTabs tabs={tabs} defaultTab="overview" />

      {/* Delete confirm dialog */}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this donation?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove the {formatCurrency(donation.amount)} donation from{' '}
              {donation.donorName}. This action cannot be undone.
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
