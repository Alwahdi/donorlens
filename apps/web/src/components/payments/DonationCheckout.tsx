'use client';

import { useState, useCallback } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, XCircle, CreditCard, Lock, RefreshCw, Landmark } from 'lucide-react';
import { AgentDots } from '@/components/ui/agent-loader';
import { Button } from '@dl/ui/components/ui/button';
import { cn } from '@dl/ui/lib/utils';
import { usePaymentMutations } from '@dl/api';
import type { RecurringFrequency } from '@dl/api';
import { formatCurrency } from '@/lib/format';
import { useBranding } from '@/providers/BrandingProvider';

const STRIPE_KEY = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
const stripePromise = STRIPE_KEY ? loadStripe(STRIPE_KEY) : null;

// ── Frequency selector ────────────────────────────────────────────────────────

type FrequencyOption = {
  label: string;
  value: 'one-time' | RecurringFrequency;
  description: string;
};

const FREQUENCY_OPTIONS: FrequencyOption[] = [
  { label: 'One-time', value: 'one-time', description: 'Single donation' },
  { label: 'Monthly', value: 'monthly', description: 'Billed every month' },
  { label: 'Quarterly', value: 'quarterly', description: 'Billed every 3 months' },
  { label: 'Annually', value: 'annually', description: 'Billed once a year' },
];

function FrequencySelector({
  value,
  onChange,
}: {
  value: 'one-time' | RecurringFrequency;
  onChange: (v: 'one-time' | RecurringFrequency) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {FREQUENCY_OPTIONS.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={cn(
            'rounded-lg border px-3 py-2.5 text-left transition-all',
            value === opt.value
              ? 'border-primary bg-primary/10 text-primary'
              : 'border-border bg-card text-foreground hover:border-primary'
          )}
        >
          <div className="text-sm font-medium">{opt.label}</div>
          <div className="text-[11px] text-muted-foreground leading-tight">{opt.description}</div>
        </button>
      ))}
    </div>
  );
}

// ── Inner payment form (rendered inside <Elements>) ───────────────────────────

function PaymentForm({
  amountCents,
  frequency,
  onSuccess,
  onCancel,
}: {
  amountCents: number;
  frequency: 'one-time' | RecurringFrequency;
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [status, setStatus] = useState<'idle' | 'processing' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isRecurring = frequency !== 'one-time';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!stripe || !elements || status === 'processing') return;

    setStatus('processing');
    setErrorMessage(null);

    try {
      const { error } = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: window.location.href,
        },
        redirect: 'if_required',
      });

      if (error) {
        setStatus('error');
        setErrorMessage(error.message ?? 'Payment failed. Please try again.');
      } else {
        setStatus('success');
        setTimeout(onSuccess, 1500);
      }
    } catch (err) {
      setStatus('error');
      setErrorMessage(err instanceof Error ? err.message : 'Payment failed. Please try again.');
    }
  }

  if (status === 'success') {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex flex-col items-center justify-center py-10 gap-4 text-center"
      >
        <div className="rounded-full bg-primary/10 p-4">
          <CheckCircle2 className="h-10 w-10 text-primary" />
        </div>
        <h3 className="text-xl font-semibold">Thank you for your donation!</h3>
        <p className="text-muted-foreground text-sm">
          {isRecurring
            ? `${formatCurrency(amountCents / 100)} will be charged automatically every ${frequency}. You'll receive a receipt by email.`
            : `${formatCurrency(amountCents / 100)} has been processed successfully. You'll receive a confirmation email shortly.`}
        </p>
      </motion.div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="rounded-lg border bg-card p-4">
        <PaymentElement />
      </div>

      {isRecurring && (
        <div className="flex items-start gap-2 text-sm text-muted-foreground p-3 rounded-lg bg-muted/50 border border-border">
          <RefreshCw className="h-4 w-4 shrink-0 mt-0.5 text-emerald-500" />
          <span>
            You'll be charged{' '}
            <strong className="text-foreground">{formatCurrency(amountCents / 100)}</strong>{' '}
            automatically every <strong className="text-foreground">{frequency}</strong>. You can
            cancel at any time.
          </span>
        </div>
      )}

      {status === 'error' && errorMessage && (
        <div
          role="alert"
          className="flex items-center gap-2 text-destructive text-sm p-3 rounded-lg bg-destructive/10 border border-destructive/20"
        >
          <XCircle className="h-4 w-4 shrink-0" />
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
              <AgentDots size="sm" /> Processing...
            </>
          ) : (
            <>
              <Lock className="h-4 w-4 mr-2" />{' '}
              {isRecurring
                ? `Give ${formatCurrency(amountCents / 100)} / ${frequency}`
                : `Pay ${formatCurrency(amountCents / 100)}`}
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

// ── Public-facing checkout modal ──────────────────────────────────────────────

interface DonationCheckoutProps {
  donationId: string;
  amountCents: number;
  donorEmail?: string;
  donorName?: string;
  campaignId?: string;
  onSuccess?: () => void;
  onCancel?: () => void;
  className?: string;
}

export function DonationCheckout({
  donationId,
  amountCents,
  donorEmail,
  donorName,
  campaignId,
  onSuccess,
  onCancel,
  className,
}: DonationCheckoutProps) {
  const branding = useBranding();
  const [frequency, setFrequency] = useState<'one-time' | RecurringFrequency>('one-time');
  const [paymentType, setPaymentType] = useState<'card' | 'bank'>('card');
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { createDonationIntent } = usePaymentMutations();

  const isRecurring = frequency !== 'one-time';

  const initPayment = useCallback(async () => {
    setLoading(true);
    setError(null);
    createDonationIntent.mutate(
      {
        donationId,
        amountCents,
        donorEmail,
        donorName,
        campaignId,
        isRecurring,
        recurringFrequency: isRecurring ? (frequency as RecurringFrequency) : undefined,
        paymentMethodTypes: paymentType === 'bank' ? ['us_bank_account'] : ['card'],
      },
      {
        onSuccess: (data) => setClientSecret(data.clientSecret),
        onError: (err) => {
          setError(err.message || 'Failed to initialize payment');
          setLoading(false);
        },
        onSettled: () => setLoading(false),
      }
    );
  }, [
    createDonationIntent,
    donationId,
    amountCents,
    donorEmail,
    donorName,
    campaignId,
    frequency,
    isRecurring,
    paymentType,
  ]);

  if (!stripePromise) {
    return (
      <div
        className={cn(
          'rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-center',
          className
        )}
      >
        <XCircle className="h-6 w-6 text-destructive mx-auto mb-2" />
        <p className="text-sm font-medium text-destructive">
          Payment processing is temporarily unavailable.
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          Please try again later or contact support.
        </p>
      </div>
    );
  }

  if (!clientSecret) {
    return (
      <div className={cn('space-y-4', className)}>
        <div className="space-y-2">
          <p className="text-sm font-medium text-foreground">Payment method</p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setPaymentType('card')}
              className={cn(
                'rounded-lg border px-3 py-2.5 text-left transition-all flex items-center gap-2',
                paymentType === 'card'
                  ? 'border-[var(--brand-primary,#10b981)] bg-[color-mix(in_srgb,var(--brand-primary,#10b981)_10%,transparent)] text-[var(--brand-primary,#10b981)]'
                  : 'border-border bg-card text-foreground hover:border-[var(--brand-primary,#10b981)]'
              )}
            >
              <CreditCard className="h-4 w-4" />
              <div>
                <div className="text-sm font-medium">Card</div>
                <div className="text-[11px] text-muted-foreground">Credit or debit</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setPaymentType('bank')}
              className={cn(
                'rounded-lg border px-3 py-2.5 text-left transition-all flex items-center gap-2',
                paymentType === 'bank'
                  ? 'border-[var(--brand-primary,#10b981)] bg-[color-mix(in_srgb,var(--brand-primary,#10b981)_10%,transparent)] text-[var(--brand-primary,#10b981)]'
                  : 'border-border bg-card text-foreground hover:border-[var(--brand-primary,#10b981)]'
              )}
            >
              <Landmark className="h-4 w-4" />
              <div>
                <div className="text-sm font-medium">Bank Transfer</div>
                <div className="text-[11px] text-muted-foreground">ACH (lower fees)</div>
              </div>
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-sm font-medium text-foreground">Donation frequency</p>
          <FrequencySelector value={frequency} onChange={setFrequency} />
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 text-destructive text-sm p-3 rounded-lg bg-destructive/10 border border-destructive/20"
          >
            <XCircle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}
        <Button className="w-full" size="lg" onClick={initPayment} disabled={loading}>
          {loading ? (
            <>
              <AgentDots size="sm" /> Loading...
            </>
          ) : (
            <>
              {isRecurring ? (
                <>
                  <RefreshCw className="h-4 w-4 mr-2" /> Give {formatCurrency(amountCents / 100)} /{' '}
                  {frequency}
                </>
              ) : (
                <>
                  <CreditCard className="h-4 w-4 mr-2" /> Pay {formatCurrency(amountCents / 100)}
                </>
              )}
            </>
          )}
        </Button>
      </div>
    );
  }

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key="checkout"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        className={className}
      >
        <Elements
          stripe={stripePromise}
          options={{
            clientSecret,
            appearance: {
              theme: 'stripe',
              variables: {
                colorPrimary: branding.primaryColor,
                borderRadius: '8px',
              },
            },
          }}
        >
          <PaymentForm
            amountCents={amountCents}
            frequency={frequency}
            onSuccess={onSuccess ?? (() => {})}
            onCancel={() => {
              setClientSecret(null);
              onCancel?.();
            }}
          />
        </Elements>
      </motion.div>
    </AnimatePresence>
  );
}
