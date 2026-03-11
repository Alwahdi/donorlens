'use client';

import { useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Button } from '@dl/ui/components/ui/button';
import { cn } from '@dl/ui/lib/utils';
import {
  ArrowLeft,
  Pause,
  Play,
  RotateCcw,
  XCircle,
  Mail,
  ExternalLink,
  Copy,
  Check as CheckIcon,
  AlertTriangle,
  Clock,
  CalendarClock,
} from 'lucide-react';
import { toast } from 'sonner';
import { StatCard } from '@/components/ui/stat-card';
import { formatCurrency, formatDate } from '@/lib/format';
import { containerVariants, itemVariants } from '@/lib/motion';
import { useRecurringDonationQuery, useRecurringDonationMutations } from '@dl/api';
import type { RecurringDonation, DunningEvent, DunningEventType } from '@dl/api';

type RecurringDonationStatus = RecurringDonation['status'];

const STATUS_CONFIG: Record<
  RecurringDonationStatus,
  { label: string; dot: string; badge: string }
> = {
  active: {
    label: 'Active',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  },
  paused: {
    label: 'Paused',
    dot: 'bg-amber-500',
    badge: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
  },
  canceled: {
    label: 'Canceled',
    dot: 'bg-slate-400',
    badge: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
  },
  past_due: {
    label: 'Past Due',
    dot: 'bg-red-500',
    badge: 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20',
  },
  incomplete: {
    label: 'Incomplete',
    dot: 'bg-amber-500',
    badge: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
  },
  unpaid: {
    label: 'Unpaid',
    dot: 'bg-red-500',
    badge: 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20',
  },
};

const FREQUENCY_LABELS: Record<string, string> = {
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  annually: 'Annually',
  weekly: 'Weekly',
};

const DUNNING_STAGE_CONFIG: Record<string, { label: string; cls: string }> = {
  gentle_reminder: {
    label: 'Gentle Reminder',
    cls: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
  },
  urgent: {
    label: 'Urgent',
    cls: 'bg-orange-500/10 text-orange-700 dark:text-orange-400 border-orange-500/20',
  },
  final_notice: {
    label: 'Final Notice',
    cls: 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20',
  },
  canceled: {
    label: 'Canceled',
    cls: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
  },
};

const DUNNING_EVENT_COLORS: Record<string, { bg: string; border: string; dot: string }> = {
  payment_failed: { bg: 'bg-red-500/5', border: 'border-red-500/20', dot: 'bg-red-500' },
  payment_recovered: {
    bg: 'bg-emerald-500/5',
    border: 'border-emerald-500/20',
    dot: 'bg-emerald-500',
  },
  gentle_reminder_sent: {
    bg: 'bg-amber-500/5',
    border: 'border-amber-500/20',
    dot: 'bg-amber-500',
  },
  urgent_notice_sent: { bg: 'bg-amber-500/5', border: 'border-amber-500/20', dot: 'bg-amber-500' },
  final_notice_sent: { bg: 'bg-amber-500/5', border: 'border-amber-500/20', dot: 'bg-amber-500' },
  subscription_canceled: {
    bg: 'bg-slate-500/5',
    border: 'border-slate-500/20',
    dot: 'bg-slate-400',
  },
  manual_retry: { bg: 'bg-blue-500/5', border: 'border-blue-500/20', dot: 'bg-blue-500' },
};

const DUNNING_EVENT_LABELS: Record<string, string> = {
  payment_failed: 'Payment Failed',
  payment_recovered: 'Payment Recovered',
  gentle_reminder_sent: 'Gentle Reminder Sent',
  urgent_notice_sent: 'Urgent Notice Sent',
  final_notice_sent: 'Final Notice Sent',
  subscription_canceled: 'Subscription Canceled',
  manual_retry: 'Manual Retry',
};

function DetailRow({
  label,
  value,
  mono,
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 border-b border-border/40 last:border-0">
      <span className="text-[12px] font-medium text-muted-foreground shrink-0">{label}</span>
      <span
        className={cn('text-[13px] text-foreground text-right', mono && 'font-mono text-[12px]')}
      >
        {value ?? '—'}
      </span>
    </div>
  );
}

export default function RecurringDonationDetailPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const { data: subscription, isLoading } = useRecurringDonationQuery(id);
  const { retryPayment, pause, resume, cancel, generatePortalLink, sendSetupEmail } =
    useRecurringDonationMutations();

  const [copiedId, setCopiedId] = useState(false);

  const donorName = subscription
    ? `${subscription.firstName ?? ''} ${subscription.lastName ?? ''}`.trim() ||
      subscription.donorName ||
      subscription.email ||
      subscription.donorEmail ||
      'Unknown Donor'
    : '';

  const handlePause = useCallback(async () => {
    try {
      await pause.mutateAsync({ id });
      toast.success('Subscription paused');
    } catch {
      toast.error('Failed to pause subscription');
    }
  }, [pause, id]);

  const handleResume = useCallback(async () => {
    try {
      await resume.mutateAsync(id);
      toast.success('Subscription resumed');
    } catch {
      toast.error('Failed to resume subscription');
    }
  }, [resume, id]);

  const handleCancel = useCallback(async () => {
    try {
      await cancel.mutateAsync({ id });
      toast.success('Subscription canceled');
    } catch {
      toast.error('Failed to cancel subscription');
    }
  }, [cancel, id]);

  const handleRetry = useCallback(async () => {
    try {
      await retryPayment.mutateAsync(id);
      toast.success('Payment retry initiated');
    } catch {
      toast.error('Failed to retry payment');
    }
  }, [retryPayment, id]);

  const handleSendSetupEmail = useCallback(async () => {
    const email = subscription?.donorEmail ?? subscription?.email;
    if (!email) {
      toast.error('No donor email available');
      return;
    }
    try {
      await sendSetupEmail.mutateAsync({
        id,
        donorEmail: email,
        donorName: subscription?.donorName ?? donorName,
      });
      toast.success('Setup email sent');
    } catch {
      toast.error('Failed to send setup email');
    }
  }, [sendSetupEmail, id, subscription, donorName]);

  const handlePortalLink = useCallback(async () => {
    try {
      const result = await generatePortalLink.mutateAsync(id);
      if (result?.token) {
        const url = `${window.location.origin}/portal/${result.token}`;
        await navigator.clipboard.writeText(url);
        toast.success('Portal link copied to clipboard');
      }
    } catch {
      toast.error('Failed to generate portal link');
    }
  }, [generatePortalLink, id]);

  const handleCopyStripeId = useCallback(async () => {
    if (!subscription?.stripeSubscriptionId) return;
    await navigator.clipboard.writeText(subscription.stripeSubscriptionId);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  }, [subscription]);

  if (isLoading) {
    return (
      <div className="space-y-5">
        <div className="h-8 w-48 animate-pulse rounded-md bg-muted" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-md bg-muted" />
          ))}
        </div>
        <div className="h-64 animate-pulse rounded-lg bg-muted" />
      </div>
    );
  }

  if (!subscription) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <p className="text-[13px] text-muted-foreground">Subscription not found</p>
        <Button
          variant="ghost"
          size="sm"
          className="mt-3"
          onClick={() => router.push('/dashboard/recurring')}
        >
          <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
          Back to Recurring Donations
        </Button>
      </div>
    );
  }

  const statusCfg = STATUS_CONFIG[subscription.status] ?? STATUS_CONFIG.active;

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Header */}
      <motion.div
        variants={itemVariants}
        className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push('/dashboard/recurring')}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-border/60 bg-card hover:bg-muted transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
                {donorName}
              </h1>
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium',
                  statusCfg.badge
                )}
              >
                <span className={cn('h-1.5 w-1.5 rounded-full', statusCfg.dot)} />
                {statusCfg.label}
              </span>
            </div>
            <p className="mt-0.5 text-[12px] text-muted-foreground">
              {formatCurrency(subscription.amountCents / 100)} /{' '}
              {FREQUENCY_LABELS[subscription.frequency] ?? subscription.frequency}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {subscription.status === 'active' && (
            <Button variant="outline" size="sm" onClick={handlePause} disabled={pause.isPending}>
              <Pause className="mr-1.5 h-3.5 w-3.5" />
              Pause
            </Button>
          )}
          {subscription.status === 'paused' && (
            <Button variant="outline" size="sm" onClick={handleResume} disabled={resume.isPending}>
              <Play className="mr-1.5 h-3.5 w-3.5" />
              Resume
            </Button>
          )}
          {(subscription.status === 'past_due' || subscription.status === 'unpaid') && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleRetry}
              disabled={retryPayment.isPending}
            >
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              Retry Payment
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={handleSendSetupEmail}
            disabled={sendSetupEmail.isPending}
          >
            <Mail className="mr-1.5 h-3.5 w-3.5" />
            Send Setup Email
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handlePortalLink}
            disabled={generatePortalLink.isPending}
          >
            <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
            Portal Link
          </Button>
          {subscription.status !== 'canceled' && (
            <Button
              variant="outline"
              size="sm"
              className="text-destructive hover:text-destructive"
              onClick={handleCancel}
              disabled={cancel.isPending}
            >
              <XCircle className="mr-1.5 h-3.5 w-3.5" />
              Cancel
            </Button>
          )}
        </div>
      </motion.div>

      {/* Overview Cards */}
      <motion.div variants={itemVariants} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Amount & Frequency"
          value={`${formatCurrency(subscription.amountCents / 100)} / ${FREQUENCY_LABELS[subscription.frequency] ?? subscription.frequency}`}
          accent="blue"
        />
        <StatCard
          title="Total Collected"
          value={formatCurrency(subscription.totalCollectedCents / 100)}
          accent="emerald"
        />
        <StatCard title="Total Payments" value={subscription.totalPayments} accent="violet" />
        <StatCard
          title="Next Billing Date"
          value={subscription.nextBillingDate ? formatDate(subscription.nextBillingDate) : '—'}
          accent="amber"
        />
      </motion.div>

      {/* Details + Dunning side by side */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Details Section */}
        <motion.div
          variants={itemVariants}
          className="rounded-lg border border-border/60 bg-card/80 backdrop-blur-sm p-5"
        >
          <h2 className="text-[13px] font-semibold text-foreground mb-3">Subscription Details</h2>
          <div className="divide-y divide-border/40">
            <DetailRow
              label="Status"
              value={
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium',
                    statusCfg.badge
                  )}
                >
                  <span className={cn('h-1.5 w-1.5 rounded-full', statusCfg.dot)} />
                  {statusCfg.label}
                </span>
              }
            />
            <DetailRow
              label="Frequency"
              value={FREQUENCY_LABELS[subscription.frequency] ?? subscription.frequency}
            />
            <DetailRow label="Amount" value={formatCurrency(subscription.amountCents / 100)} />
            <DetailRow label="Currency" value={subscription.currency.toUpperCase()} />
            <DetailRow
              label="Current Period"
              value={
                subscription.currentPeriodStart && subscription.currentPeriodEnd
                  ? `${formatDate(subscription.currentPeriodStart)} — ${formatDate(subscription.currentPeriodEnd)}`
                  : '—'
              }
            />
            <DetailRow
              label="Next Billing Date"
              value={subscription.nextBillingDate ? formatDate(subscription.nextBillingDate) : '—'}
            />
            <DetailRow
              label="Stripe Subscription ID"
              value={
                <button
                  onClick={handleCopyStripeId}
                  className="inline-flex items-center gap-1.5 font-mono text-[12px] text-muted-foreground hover:text-foreground transition-colors"
                >
                  {subscription.stripeSubscriptionId}
                  {copiedId ? (
                    <CheckIcon className="h-3 w-3 text-emerald-500" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </button>
              }
            />
            {subscription.campaignName && (
              <DetailRow label="Campaign" value={subscription.campaignName} />
            )}
            <DetailRow label="Created" value={formatDate(subscription.createdAt)} />
            <DetailRow label="Updated" value={formatDate(subscription.updatedAt)} />
          </div>
        </motion.div>

        {/* Dunning Section */}
        {subscription.dunningStage && (
          <motion.div
            variants={itemVariants}
            className="rounded-lg border border-border/60 bg-card/80 backdrop-blur-sm p-5"
          >
            <div className="flex items-center gap-2 mb-3">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              <h2 className="text-[13px] font-semibold text-foreground">Dunning Status</h2>
            </div>
            <div className="divide-y divide-border/40">
              <DetailRow
                label="Current Stage"
                value={
                  <span
                    className={cn(
                      'inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium',
                      DUNNING_STAGE_CONFIG[subscription.dunningStage]?.cls
                    )}
                  >
                    {DUNNING_STAGE_CONFIG[subscription.dunningStage]?.label ??
                      subscription.dunningStage}
                  </span>
                }
              />
              <DetailRow label="Retry Count" value={subscription.retryCount} />
              {subscription.lastFailureCode && (
                <DetailRow
                  label="Failure Code"
                  value={
                    <span className="font-mono text-[12px] text-red-600 dark:text-red-400">
                      {subscription.lastFailureCode}
                    </span>
                  }
                />
              )}
              {subscription.lastFailureMessage && (
                <DetailRow label="Failure Message" value={subscription.lastFailureMessage} />
              )}
              {subscription.lastFailureAt && (
                <DetailRow label="Last Failure" value={formatDate(subscription.lastFailureAt)} />
              )}
              {subscription.dunningStartedAt && (
                <DetailRow
                  label="Dunning Started"
                  value={formatDate(subscription.dunningStartedAt)}
                />
              )}
            </div>
          </motion.div>
        )}
      </div>

      {/* Dunning Events Timeline */}
      {subscription.dunningEvents && subscription.dunningEvents.length > 0 && (
        <motion.div
          variants={itemVariants}
          className="rounded-lg border border-border/60 bg-card/80 backdrop-blur-sm p-5"
        >
          <div className="flex items-center gap-2 mb-4">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <h2 className="text-[13px] font-semibold text-foreground">Dunning Events Timeline</h2>
          </div>
          <div className="relative">
            {/* Vertical line */}
            <div className="absolute left-[7px] top-2 bottom-2 w-px bg-border/60" />

            <div className="space-y-3">
              {subscription.dunningEvents.map((event: DunningEvent) => {
                const colors =
                  DUNNING_EVENT_COLORS[event.eventType] ?? DUNNING_EVENT_COLORS.manual_retry!;
                return (
                  <div key={event.id} className="relative flex gap-3 pl-0">
                    {/* Dot */}
                    <div
                      className={cn(
                        'relative z-10 mt-1.5 h-[15px] w-[15px] shrink-0 rounded-full border-2 border-background',
                        colors.dot
                      )}
                    />

                    {/* Content */}
                    <div className={cn('flex-1 rounded-md border p-3', colors.bg, colors.border)}>
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[12px] font-semibold text-foreground">
                          {DUNNING_EVENT_LABELS[event.eventType] ?? event.eventType}
                        </span>
                        <span className="text-[11px] tabular-nums text-muted-foreground shrink-0">
                          {formatDate(event.createdAt)}
                        </span>
                      </div>
                      {event.metadata && Object.keys(event.metadata).length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
                          {Object.entries(event.metadata).map(([key, val]) => (
                            <span key={key} className="text-[11px] text-muted-foreground">
                              <span className="font-medium text-foreground/70">{key}:</span>{' '}
                              {String(val)}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </motion.div>
      )}
    </motion.div>
  );
}
