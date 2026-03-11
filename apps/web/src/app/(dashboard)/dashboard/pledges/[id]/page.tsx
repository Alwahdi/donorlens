'use client';

import { use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { DetailPageShell } from '@dl/ui/components';
import { Card, CardContent, CardHeader, CardTitle } from '@dl/ui/components/ui/card';
import { Button } from '@dl/ui/components/ui/button';
import { Badge } from '@dl/ui/components/ui/badge';
import { DataTable, type ColumnDef } from '@dl/ui/components/ui';
import {
  ArrowLeft,
  HandCoins,
  DollarSign,
  CalendarClock,
  User,
  Target,
  CheckCircle2,
  Clock,
  XCircle,
  CreditCard,
  ExternalLink,
} from 'lucide-react';
import { toast } from 'sonner';
import { formatCurrency, formatDate } from '@/lib/format';
import { cn } from '@dl/ui/lib/utils';
import { AgentDots } from '@/components/ui/agent-loader';
import { containerVariants, itemVariants } from '@/lib/motion';
import { DetailInfoList, DetailInfoRow } from '@/components/ui/detail-info-list';
import { EntityMetadataPanel } from '@/components/ui/entity-metadata-panel';
import { usePledgeQuery, usePledgeMutations, type PledgeInstallment } from '@dl/api';
import { StreamContextBar } from '@/components/streams/StreamContextBar';

type PledgeStatus = 'active' | 'fulfilled' | 'overdue' | 'cancelled' | 'written_off';
type InstallmentStatus = 'pending' | 'paid' | 'overdue' | 'waived';

const STATUS_CONFIG: Record<PledgeStatus, { label: string; dot: string; badge: string }> = {
  active: {
    label: 'Active',
    dot: 'bg-blue-500',
    badge: 'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20',
  },
  fulfilled: {
    label: 'Fulfilled',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  },
  overdue: {
    label: 'Overdue',
    dot: 'bg-red-500',
    badge: 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20',
  },
  cancelled: {
    label: 'Cancelled',
    dot: 'bg-slate-400',
    badge: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
  },
  written_off: {
    label: 'Written Off',
    dot: 'bg-slate-400',
    badge: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
  },
};

const INSTALLMENT_STATUS_CONFIG: Record<
  InstallmentStatus,
  { label: string; dot: string; badge: string; icon: React.ElementType }
> = {
  pending: {
    label: 'Pending',
    dot: 'bg-amber-500',
    badge: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
    icon: Clock,
  },
  paid: {
    label: 'Paid',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
    icon: CheckCircle2,
  },
  overdue: {
    label: 'Overdue',
    dot: 'bg-red-500',
    badge: 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20',
    icon: XCircle,
  },
  waived: {
    label: 'Waived',
    dot: 'bg-slate-400',
    badge: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
    icon: XCircle,
  },
};

const SCHEDULE_LABELS: Record<string, string> = {
  one_time: 'One-Time',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  annual: 'Annual',
};

export default function PledgeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();

  const { data: pledge, isLoading, isError } = usePledgeQuery(id);
  const { recordPayment, generatePortalLink } = usePledgeMutations();

  if (isLoading) {
    return (
      <DetailPageShell maxWidth="full">
        <div className="flex items-center justify-center py-20">
          <AgentDots size="lg" className="text-muted-foreground" />
        </div>
      </DetailPageShell>
    );
  }

  if (isError || !pledge) {
    return (
      <DetailPageShell maxWidth="full">
        <div className="flex flex-col items-center justify-center py-24 gap-4">
          <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center">
            <HandCoins className="h-6 w-6 text-muted-foreground" />
          </div>
          <p className="text-muted-foreground text-sm">Pledge not found.</p>
          <Link href="/dashboard/pledges">
            <Button variant="outline" size="sm">
              <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
              Back to Pledges
            </Button>
          </Link>
        </div>
      </DetailPageShell>
    );
  }

  const statusCfg = STATUS_CONFIG[pledge.status as PledgeStatus] ?? STATUS_CONFIG.active;
  const fullName = `${pledge.firstName ?? ''} ${pledge.lastName ?? ''}`.trim() || 'Unknown Donor';
  const fulfillmentPct =
    pledge.fulfillmentPct ??
    (Number(pledge.totalAmount) > 0
      ? (Number(pledge.paidAmount) / Number(pledge.totalAmount)) * 100
      : 0);

  const handleRecordPayment = (installment: PledgeInstallment) => {
    recordPayment.mutate({
      id,
      data: { installmentId: installment.id, amount: installment.amount },
    });
  };

  const installmentColumns: ColumnDef<PledgeInstallment>[] = [
    {
      accessorKey: 'dueDate',
      header: 'Due Date',
      meta: { type: 'date' as const },
      cell: ({ row }) => (
        <span className="text-[12px] tabular-nums text-foreground">
          {formatDate(row.original.dueDate)}
        </span>
      ),
    },
    {
      accessorKey: 'amount',
      header: 'Amount',
      meta: { type: 'currency' as const },
      cell: ({ row }) => (
        <span className="text-[13px] font-semibold tabular-nums text-foreground">
          {formatCurrency(row.original.amount)}
        </span>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => {
        const cfg =
          INSTALLMENT_STATUS_CONFIG[row.original.status as InstallmentStatus] ??
          INSTALLMENT_STATUS_CONFIG.pending;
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
      accessorKey: 'paidDate',
      header: 'Paid Date',
      cell: ({ row }) => (
        <span className="text-[12px] tabular-nums text-foreground">
          {row.original.paidDate ? formatDate(row.original.paidDate) : '—'}
        </span>
      ),
    },
    {
      id: 'actions',
      header: '',
      cell: ({ row }) => {
        const inst = row.original;
        if (inst.status !== 'pending' && inst.status !== 'overdue') return null;
        return (
          <Button
            size="sm"
            variant="outline"
            className="h-7 gap-1.5 text-[11px]"
            disabled={recordPayment.isPending}
            onClick={(e) => {
              e.stopPropagation();
              handleRecordPayment(inst);
            }}
          >
            {recordPayment.isPending ? <AgentDots size="sm" /> : <CreditCard className="h-3 w-3" />}
            Record Payment
          </Button>
        );
      },
    },
  ];

  return (
    <DetailPageShell maxWidth="full">
      <motion.div
        className="space-y-5"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        {/* Back nav */}
        <motion.div variants={itemVariants}>
          <Link href="/dashboard/pledges">
            <Button
              variant="ghost"
              size="sm"
              className="-ml-2 gap-1.5 text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Pledges
            </Button>
          </Link>
        </motion.div>

        {/* Hero header */}
        <motion.div
          variants={itemVariants}
          className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between"
        >
          <div className="flex items-start gap-4 min-w-0 flex-1">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl shrink-0 bg-blue-500/10">
              <HandCoins className="h-6 w-6 text-blue-600 dark:text-blue-400" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-semibold tracking-tight tabular-nums">
                  {formatCurrency(pledge.totalAmount)}
                </h1>
                <Badge
                  variant="outline"
                  className={cn('text-[11px] font-medium border', statusCfg.badge)}
                >
                  <span className={cn('h-1.5 w-1.5 rounded-full mr-1.5', statusCfg.dot)} />
                  {statusCfg.label}
                </Badge>
              </div>
              <div className="flex items-center gap-3 text-[13px] text-muted-foreground">
                <span>from {fullName}</span>
                {pledge.campaignName && (
                  <>
                    <span className="text-border">|</span>
                    <span>{pledge.campaignName}</span>
                  </>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 sm:mt-1">
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 text-[12px]"
              disabled={generatePortalLink.isPending}
              onClick={async () => {
                try {
                  const result = await generatePortalLink.mutateAsync(id);
                  if (result?.token) {
                    const url = `${window.location.origin}/portal/pledge/${result.token}`;
                    await navigator.clipboard.writeText(url);
                    toast.success('Portal link copied to clipboard');
                  }
                } catch {
                  toast.error('Failed to generate portal link');
                }
              }}
            >
              <ExternalLink className="h-3.5 w-3.5" />
              {generatePortalLink.isPending ? 'Generating...' : 'Copy Portal Link'}
            </Button>
          </div>
        </motion.div>

        {/* Progress bar */}
        <motion.div variants={itemVariants}>
          <div className="rounded-lg border border-border/60 bg-card px-5 py-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[12px] font-medium text-muted-foreground">
                Fulfillment Progress
              </span>
              <span className="text-[13px] font-semibold tabular-nums text-foreground">
                {formatCurrency(pledge.paidAmount)} / {formatCurrency(pledge.totalAmount)}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  'h-full rounded-full transition-all',
                  fulfillmentPct >= 100
                    ? 'bg-emerald-500'
                    : fulfillmentPct > 0
                      ? 'bg-blue-500'
                      : 'bg-muted-foreground/20'
                )}
                style={{ width: `${Math.min(fulfillmentPct, 100)}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] tabular-nums text-muted-foreground">
              {fulfillmentPct.toFixed(1)}% fulfilled ·{' '}
              {formatCurrency(Number(pledge.totalAmount) - Number(pledge.paidAmount))} remaining
            </p>
          </div>
        </motion.div>

        {/* AI Context Bar */}
        <motion.div variants={itemVariants}>
          <StreamContextBar
            entityType="pledge"
            entityId={id}
            entityName={`${fullName} - ${formatCurrency(Number(pledge.totalAmount))}`}
          />
        </motion.div>

        {/* Two-column layout */}
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          {/* Left column */}
          <motion.div variants={itemVariants} className="space-y-5 min-h-0">
            {/* Pledge details card */}
            <Card className="border-border/70 shadow-none">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <Target className="h-3.5 w-3.5" />
                  Pledge Details
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <DetailInfoList>
                  <DetailInfoRow label="Total Amount" labelWidth="w-32">
                    <span className="text-[13px] font-semibold tabular-nums">
                      {formatCurrency(pledge.totalAmount)}
                    </span>
                  </DetailInfoRow>
                  <DetailInfoRow label="Paid Amount" labelWidth="w-32">
                    <span className="tabular-nums">{formatCurrency(pledge.paidAmount)}</span>
                  </DetailInfoRow>
                  <DetailInfoRow label="Currency" labelWidth="w-32">
                    <span className="uppercase">{pledge.currency}</span>
                  </DetailInfoRow>
                  <DetailInfoRow label="Schedule" labelWidth="w-32">
                    <div className="flex items-center gap-1.5">
                      <CalendarClock className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>{SCHEDULE_LABELS[pledge.schedule] ?? pledge.schedule}</span>
                    </div>
                  </DetailInfoRow>
                  <DetailInfoRow label="Start Date" labelWidth="w-32">
                    <span className="tabular-nums">{formatDate(pledge.startDate)}</span>
                  </DetailInfoRow>
                  {pledge.endDate && (
                    <DetailInfoRow label="End Date" labelWidth="w-32">
                      <span className="tabular-nums">{formatDate(pledge.endDate)}</span>
                    </DetailInfoRow>
                  )}
                  {pledge.campaignName && (
                    <DetailInfoRow label="Campaign" labelWidth="w-32">
                      <span className="inline-flex items-center rounded-md border border-border/60 bg-muted/50 px-1.5 py-0.5 text-[11px] font-medium">
                        {pledge.campaignName}
                      </span>
                    </DetailInfoRow>
                  )}
                  {pledge.notes && (
                    <DetailInfoRow label="Notes" labelWidth="w-32">
                      <span className="text-[12px]">{pledge.notes}</span>
                    </DetailInfoRow>
                  )}
                </DetailInfoList>
              </CardContent>
            </Card>

            {/* Installments table */}
            <Card className="border-border/70 shadow-none">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <DollarSign className="h-3.5 w-3.5" />
                  Installments
                  {pledge.installments?.length > 0 && (
                    <span className="ml-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-muted px-1 text-[10px] font-semibold tabular-nums">
                      {pledge.installments.length}
                    </span>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                {pledge.installments?.length > 0 ? (
                  <DataTable
                    columns={installmentColumns}
                    data={pledge.installments}
                    pagination={{ pageIndex: 0, pageSize: 10, pageSizeOptions: [10, 20, 50] }}
                    density="compact"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center py-10 text-center">
                    <DollarSign className="h-8 w-8 text-muted-foreground/40 mb-2" />
                    <p className="text-[13px] text-muted-foreground">No installments scheduled</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>

          {/* Right sidebar */}
          <motion.div variants={itemVariants} className="space-y-5">
            {/* Donor card */}
            <Card className="border-border/70 shadow-none">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <User className="h-3.5 w-3.5" />
                  Donor
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold bg-blue-500/10 text-blue-700 dark:text-blue-400">
                    {`${(pledge.firstName ?? '')[0] ?? ''}${(pledge.lastName ?? '')[0] ?? ''}`.toUpperCase() ||
                      '?'}
                  </div>
                  <div>
                    <p className="text-[14px] font-semibold text-foreground">{fullName}</p>
                    {pledge.email && (
                      <p className="text-[12px] text-muted-foreground">{pledge.email}</p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Summary card */}
            <Card className="border-border/70 shadow-none">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <Target className="h-3.5 w-3.5" />
                  Summary
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0 space-y-2">
                <div className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2.5">
                  <span className="text-[12px] text-muted-foreground">Outstanding</span>
                  <span className="text-[13px] font-semibold tabular-nums text-foreground">
                    {formatCurrency(Number(pledge.totalAmount) - Number(pledge.paidAmount))}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2.5">
                  <span className="text-[12px] text-muted-foreground">Fulfillment</span>
                  <span className="text-[13px] font-semibold tabular-nums text-foreground">
                    {fulfillmentPct.toFixed(1)}%
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2.5">
                  <span className="text-[12px] text-muted-foreground">Installments paid</span>
                  <span className="text-[13px] font-semibold tabular-nums text-foreground">
                    {pledge.installments?.filter((i) => i.status === 'paid').length ?? 0} /{' '}
                    {pledge.installments?.length ?? 0}
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Entity metadata */}
            <EntityMetadataPanel
              entityId={pledge.id}
              entityType="Pledge"
              createdAt={pledge.createdAt}
              updatedAt={pledge.updatedAt}
              status={pledge.status}
            />
          </motion.div>
        </div>
      </motion.div>
    </DetailPageShell>
  );
}
