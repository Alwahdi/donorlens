'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { usePledgePortalQuery, pledgePortalApi } from '@dl/api';
import type { PledgeInstallment } from '@dl/api';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@dl/ui/components/ui/button';
import { Input } from '@dl/ui/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@dl/ui/components/ui/card';
import { Badge } from '@dl/ui/components/ui/badge';
import { formatCurrency, formatDate } from '@/lib/format';
import { cn } from '@dl/ui/lib/utils';
import { CheckCircle2, Clock, AlertTriangle, HandCoins } from 'lucide-react';

const PLEDGE_STATUS: Record<string, { label: string; cls: string }> = {
  active: { label: 'Active', cls: 'bg-blue-500/10 text-blue-700 border-blue-500/20' },
  fulfilled: {
    label: 'Fulfilled',
    cls: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20',
  },
  overdue: { label: 'Overdue', cls: 'bg-red-500/10 text-red-700 border-red-500/20' },
  cancelled: { label: 'Cancelled', cls: 'bg-slate-500/10 text-slate-700 border-slate-500/20' },
  written_off: { label: 'Written Off', cls: 'bg-slate-500/10 text-slate-700 border-slate-500/20' },
};

const INST_STATUS: Record<string, { label: string; cls: string; icon: typeof Clock }> = {
  pending: {
    label: 'Pending',
    cls: 'bg-amber-500/10 text-amber-700 border-amber-500/20',
    icon: Clock,
  },
  paid: {
    label: 'Paid',
    cls: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20',
    icon: CheckCircle2,
  },
  overdue: {
    label: 'Overdue',
    cls: 'bg-red-500/10 text-red-700 border-red-500/20',
    icon: AlertTriangle,
  },
  waived: {
    label: 'Waived',
    cls: 'bg-slate-500/10 text-slate-700 border-slate-500/20',
    icon: CheckCircle2,
  },
};

const SCHEDULE_LABELS: Record<string, string> = {
  one_time: 'One-time',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  annual: 'Annual',
};

export default function PledgePortalPage() {
  const { token } = useParams<{ token: string }>();
  const queryClient = useQueryClient();
  const { data: pledge, isLoading, error } = usePledgePortalQuery(token);

  const [payingInstallmentId, setPayingInstallmentId] = useState<string | null>(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['pledge-portal', token] });

  const handleRecordPayment = async (installmentId: string) => {
    const amount = parseFloat(paymentAmount);
    if (!amount || amount <= 0) {
      toast.error('Please enter a valid amount');
      return;
    }
    setActionLoading(true);
    try {
      await pledgePortalApi.recordPayment(token, installmentId, amount);
      toast.success('Payment recorded successfully');
      setPayingInstallmentId(null);
      setPaymentAmount('');
      await invalidate();
    } catch {
      toast.error('Failed to record payment');
    } finally {
      setActionLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/30">
        <Card className="w-full max-w-md">
          <CardContent className="py-12 text-center">
            <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
            <p className="text-muted-foreground">Loading your pledge...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error || !pledge) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/30">
        <Card className="w-full max-w-md">
          <CardContent className="py-12 text-center">
            <h2 className="mb-2 text-lg font-semibold">Link expired or invalid</h2>
            <p className="text-sm text-muted-foreground">
              This pledge portal link is no longer valid. Please contact the organization for a new
              link.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const displayName =
    [pledge.firstName, pledge.lastName].filter(Boolean).join(' ') || pledge.email || 'Donor';

  const statusConfig = PLEDGE_STATUS[pledge.status] ?? { label: pledge.status, cls: '' };
  const isFulfilled = pledge.status === 'fulfilled';

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
      <div className="w-full max-w-lg space-y-4">
        <div className="text-center">
          <h1 className="text-2xl font-bold">Your Pledge</h1>
          <p className="mt-1 text-sm text-muted-foreground">Welcome, {displayName}</p>
        </div>

        {/* Pledge Overview */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">Pledge Overview</CardTitle>
              <span
                className={cn(
                  'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium',
                  statusConfig.cls
                )}
              >
                {statusConfig.label}
              </span>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground">Total Pledged</p>
                <p className="text-lg font-semibold">{formatCurrency(pledge.totalAmount)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Paid So Far</p>
                <p className="text-lg font-semibold">{formatCurrency(pledge.paidAmount)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Schedule</p>
                <p className="font-medium">{SCHEDULE_LABELS[pledge.schedule] ?? pledge.schedule}</p>
              </div>
              {pledge.campaignName && (
                <div>
                  <p className="text-muted-foreground">Campaign</p>
                  <p className="font-medium">{pledge.campaignName}</p>
                </div>
              )}
            </div>

            {/* Progress bar */}
            <div>
              <div className="mb-1 flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Fulfillment</span>
                <span className="font-medium">{Math.round(pledge.fulfillmentPct)}%</span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className={cn(
                    'h-full rounded-full transition-all',
                    pledge.fulfillmentPct >= 100 ? 'bg-emerald-500' : 'bg-blue-500'
                  )}
                  style={{ width: `${Math.min(pledge.fulfillmentPct, 100)}%` }}
                />
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {formatCurrency(pledge.paidAmount)} of {formatCurrency(pledge.totalAmount)}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Thank you message for fulfilled pledges */}
        {isFulfilled && (
          <Card>
            <CardContent className="py-6 text-center">
              <CheckCircle2 className="mx-auto mb-2 h-10 w-10 text-emerald-500" />
              <h3 className="text-lg font-semibold">Pledge Fulfilled!</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Thank you for fulfilling your pledge. Your generosity makes a real difference.
              </p>
            </CardContent>
          </Card>
        )}

        {/* Installments */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Installments</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {pledge.installments.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                No installments found.
              </p>
            ) : (
              pledge.installments.map((inst: PledgeInstallment) => {
                const instStatus = INST_STATUS[inst.status] ?? INST_STATUS.pending!;
                const Icon = instStatus.icon;
                const canPay = inst.status === 'pending' || inst.status === 'overdue';
                const isPaying = payingInstallmentId === inst.id;

                return (
                  <div key={inst.id} className="rounded-lg border p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Icon className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="text-sm font-medium">{formatCurrency(inst.amount)}</p>
                          <p className="text-xs text-muted-foreground">
                            Due {formatDate(new Date(inst.dueDate))}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={cn(
                            'inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium',
                            instStatus.cls
                          )}
                        >
                          {instStatus.label}
                        </span>
                      </div>
                    </div>

                    {inst.paidDate && (
                      <p className="text-xs text-muted-foreground">
                        Paid on {formatDate(new Date(inst.paidDate))}
                      </p>
                    )}

                    {canPay && !isPaying && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full"
                        onClick={() => {
                          setPayingInstallmentId(inst.id);
                          setPaymentAmount(String(inst.amount));
                        }}
                      >
                        <HandCoins className="mr-2 h-4 w-4" />
                        Record Payment
                      </Button>
                    )}

                    {isPaying && (
                      <div className="flex items-center gap-2 pt-1">
                        <div className="relative flex-1">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                            $
                          </span>
                          <Input
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={paymentAmount}
                            onChange={(e) => setPaymentAmount(e.target.value)}
                            className="pl-7"
                          />
                        </div>
                        <Button
                          size="sm"
                          onClick={() => handleRecordPayment(inst.id)}
                          disabled={actionLoading}
                        >
                          {actionLoading ? 'Saving...' : 'Confirm'}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setPayingInstallmentId(null);
                            setPaymentAmount('');
                          }}
                        >
                          Cancel
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground">Powered by DonorLens</p>
      </div>
    </div>
  );
}
