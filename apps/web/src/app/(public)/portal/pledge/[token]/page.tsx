'use client';

import { useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { usePledgePortalQuery, pledgePortalApi } from '@dl/api';
import type { PledgeInstallment, PortalPaymentIntent } from '@dl/api';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { Stripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { Button } from '@dl/ui/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@dl/ui/components/ui/card';
import { formatCurrency, formatDate } from '@/lib/format';
import { cn } from '@dl/ui/lib/utils';
import { CheckCircle2, Clock, AlertTriangle, CreditCard, Lock, Loader2 } from 'lucide-react';

const PLEDGE_STATUS: Record<string, { label: string; cls: string }> = {
  active: {
    label: 'Active',
    cls: 'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20',
  },
  fulfilled: {
    label: 'Fulfilled',
    cls: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  },
  overdue: {
    label: 'Overdue',
    cls: 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20',
  },
  cancelled: {
    label: 'Cancelled',
    cls: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
  },
  written_off: {
    label: 'Written Off',
    cls: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
  },
};

const INST_STATUS: Record<string, { label: string; cls: string }> = {
  pending: {
    label: 'Pending',
    cls: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
  },
  paid: {
    label: 'Paid',
    cls: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  },
  overdue: {
    label: 'Overdue',
    cls: 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20',
  },
  waived: {
    label: 'Waived',
    cls: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
  },
};

const SCHEDULE_LABELS: Record<string, string> = {
  one_time: 'One-time',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  annual: 'Annual',
};

// Stripe appearance matching the app's dark theme
const STRIPE_APPEARANCE = {
  theme: 'night' as const,
  variables: {
    colorPrimary: '#3b82f6',
    colorBackground: '#090f20',
    colorText: '#f7fafc',
    colorTextSecondary: '#94a3b8',
    colorDanger: '#ef4444',
    fontFamily: 'inherit',
    borderRadius: '8px',
    colorInputBackground: '#0c1529',
    colorInputText: '#f7fafc',
    colorInputPlaceholder: '#64748b',
    colorInputBorder: '#172f4a',
  },
  rules: {
    '.Input': {
      border: '1px solid #172f4a',
      backgroundColor: '#0c1529',
    },
    '.Input:focus': {
      border: '1px solid #3b82f6',
      boxShadow: '0 0 0 1px #3b82f6',
    },
    '.Tab': {
      border: '1px solid #172f4a',
      backgroundColor: '#090f20',
    },
    '.Tab:hover': {
      backgroundColor: '#0c1529',
    },
    '.Tab--selected': {
      border: '1px solid #3b82f6',
      backgroundColor: '#0c1529',
    },
    '.Label': {
      color: '#94a3b8',
    },
  },
};

// ── Stripe loader with connected account support ──────────────────────────────

const STRIPE_KEY = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
const stripeCache = new Map<string, Promise<Stripe | null>>();
function getStripe(connectedAccountId: string) {
  if (!STRIPE_KEY) return Promise.resolve(null);
  if (!stripeCache.has(connectedAccountId)) {
    stripeCache.set(
      connectedAccountId,
      import('@stripe/stripe-js').then((m) =>
        m.loadStripe(STRIPE_KEY, {
          stripeAccount: connectedAccountId,
        })
      )
    );
  }
  return stripeCache.get(connectedAccountId)!;
}

// ── Inner Stripe payment form ─────────────────────────────────────────────────

function StripePaymentForm({
  amountCents,
  token,
  installmentId,
  onSuccess,
  onCancel,
}: {
  amountCents: number;
  token: string;
  installmentId: string;
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [status, setStatus] = useState<'idle' | 'processing' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;

    setStatus('processing');
    setErrorMessage(null);

    const { error, paymentIntent } = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: window.location.href },
      redirect: 'if_required',
    });

    if (error) {
      setStatus('error');
      setErrorMessage(error.message ?? 'Payment failed. Please try again.');
      return;
    }

    if (paymentIntent?.status === 'succeeded') {
      try {
        await pledgePortalApi.confirmPayment(token, installmentId, paymentIntent.id);
        setStatus('success');
        setTimeout(onSuccess, 1500);
      } catch {
        setStatus('error');
        setErrorMessage(
          'Payment processed but failed to update pledge. Please contact the organization.'
        );
      }
    } else {
      setStatus('error');
      setErrorMessage('Payment was not completed. Please try again.');
    }
  }

  if (status === 'success') {
    return (
      <div className="flex flex-col items-center justify-center py-8 gap-3 text-center">
        <div className="rounded-full bg-emerald-900/30 p-3">
          <CheckCircle2 className="h-8 w-8 text-emerald-400" />
        </div>
        <h3 className="text-lg font-semibold text-foreground">Payment Successful!</h3>
        <p className="text-sm text-muted-foreground">Thank you for your payment.</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <PaymentElement />

      {status === 'error' && errorMessage && (
        <div className="flex items-center gap-2 text-red-400 text-sm p-3 rounded-lg bg-red-500/10 border border-red-500/20">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {errorMessage}
        </div>
      )}

      <div className="flex gap-3">
        <Button
          type="button"
          variant="outline"
          className="flex-1"
          onClick={onCancel}
          disabled={status === 'processing'}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          className="flex-1"
          disabled={!stripe || !elements || status === 'processing'}
        >
          {status === 'processing' ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Processing...
            </>
          ) : (
            <>
              <Lock className="mr-2 h-4 w-4" />
              Pay {formatCurrency(amountCents / 100)}
            </>
          )}
        </Button>
      </div>

      <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
        <Lock className="h-3 w-3" />
        Secured by Stripe
      </div>
    </form>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function PledgePortalPage() {
  const { token } = useParams<{ token: string }>();
  const queryClient = useQueryClient();
  const { data: pledge, isLoading, error } = usePledgePortalQuery(token);

  const [payingInstallment, setPayingInstallment] = useState<{
    id: string;
    intent: PortalPaymentIntent;
  } | null>(null);
  const [intentLoading, setIntentLoading] = useState<string | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['pledge-portal', token] });

  const handlePay = useCallback(
    async (installmentId: string) => {
      setIntentLoading(installmentId);
      try {
        const intent = await pledgePortalApi.createPaymentIntent(token, installmentId);
        setPayingInstallment({ id: installmentId, intent });
      } catch (err: any) {
        toast.error(err?.message || 'Failed to initialize payment');
      } finally {
        setIntentLoading(null);
      }
    },
    [token]
  );

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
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
      <div className="flex min-h-screen items-center justify-center bg-background">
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
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-2xl space-y-4">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-foreground">Your Pledge</h1>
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
                <p className="text-lg font-semibold text-foreground">
                  {formatCurrency(pledge.totalAmount)}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Paid So Far</p>
                <p className="text-lg font-semibold text-foreground">
                  {formatCurrency(pledge.paidAmount)}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Schedule</p>
                <p className="font-medium text-foreground">
                  {SCHEDULE_LABELS[pledge.schedule] ?? pledge.schedule}
                </p>
              </div>
              {pledge.campaignName && (
                <div>
                  <p className="text-muted-foreground">Campaign</p>
                  <p className="font-medium text-foreground">{pledge.campaignName}</p>
                </div>
              )}
            </div>

            {/* Progress bar */}
            <div>
              <div className="mb-1 flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Fulfillment</span>
                <span className="font-medium text-foreground">
                  {Math.round(pledge.fulfillmentPct)}%
                </span>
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

        {/* Fulfilled message */}
        {isFulfilled && (
          <Card>
            <CardContent className="py-6 text-center">
              <CheckCircle2 className="mx-auto mb-2 h-10 w-10 text-emerald-500" />
              <h3 className="text-lg font-semibold text-foreground">Pledge Fulfilled!</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Thank you for fulfilling your pledge. Your generosity makes a real difference.
              </p>
            </CardContent>
          </Card>
        )}

        {/* Stripe checkout for selected installment */}
        {payingInstallment && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <CreditCard className="h-5 w-5" />
                Make Payment
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Elements
                stripe={getStripe(payingInstallment.intent.stripeAccountId)}
                options={{
                  clientSecret: payingInstallment.intent.clientSecret,
                  appearance: STRIPE_APPEARANCE,
                }}
              >
                <StripePaymentForm
                  amountCents={payingInstallment.intent.amountCents}
                  token={token}
                  installmentId={payingInstallment.id}
                  onSuccess={() => {
                    setPayingInstallment(null);
                    invalidate();
                  }}
                  onCancel={() => setPayingInstallment(null)}
                />
              </Elements>
            </CardContent>
          </Card>
        )}

        {/* Installments table */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Installments</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {pledge.installments.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                No installments found.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="px-4 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                        Due Date
                      </th>
                      <th className="px-4 py-2.5 text-right text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                        Amount
                      </th>
                      <th className="px-4 py-2.5 text-center text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                        Status
                      </th>
                      <th className="px-4 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                        Paid Date
                      </th>
                      <th className="px-4 py-2.5 text-right text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {pledge.installments.map((inst: PledgeInstallment, idx: number) => {
                      const instStatus = INST_STATUS[inst.status] ?? INST_STATUS.pending!;
                      const canPay = inst.status === 'pending' || inst.status === 'overdue';
                      const isLoadingThis = intentLoading === inst.id;
                      const isPayingThis = payingInstallment?.id === inst.id;

                      return (
                        <tr
                          key={inst.id}
                          className={cn(
                            'border-b border-border/50 last:border-0',
                            isPayingThis && 'bg-blue-500/5'
                          )}
                        >
                          <td className="px-4 py-3 text-[13px] text-foreground">
                            {formatDate(new Date(inst.dueDate))}
                          </td>
                          <td className="px-4 py-3 text-right text-[13px] font-semibold tabular-nums text-foreground">
                            {formatCurrency(inst.amount)}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span
                              className={cn(
                                'inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium',
                                instStatus.cls
                              )}
                            >
                              {instStatus.label}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-[13px] text-muted-foreground">
                            {inst.paidDate ? formatDate(new Date(inst.paidDate)) : '—'}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {canPay && !isPayingThis && (
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-7 text-[12px]"
                                disabled={isLoadingThis || !!payingInstallment}
                                onClick={() => handlePay(inst.id)}
                              >
                                {isLoadingThis ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <>
                                    <CreditCard className="mr-1.5 h-3.5 w-3.5" />
                                    Pay
                                  </>
                                )}
                              </Button>
                            )}
                            {isPayingThis && (
                              <span className="text-[11px] text-blue-400">Paying...</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground">Powered by DonorLens</p>
      </div>
    </div>
  );
}
