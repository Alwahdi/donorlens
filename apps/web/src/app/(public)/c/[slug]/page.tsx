'use client';

import { use, Suspense, useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import { usePublicCampaignQuery } from '@dl/api';
import type { Stripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { paymentApi } from '@dl/api';
import {
  Heart,
  Calendar,
  Users,
  Target,
  Copy,
  CheckCheck,
  ArrowRight,
  Sparkles,
  ChevronLeft,
  Loader2,
  Lock,
  XCircle,
  CheckCircle2,
  DollarSign,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { formatCurrency, formatDate } from '@/lib/format';

let stripePromise: Promise<Stripe | null> | null = null;
function getStripe() {
  if (!stripePromise) {
    stripePromise = import('@stripe/stripe-js').then((m) =>
      m.loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '')
    );
  }
  return stripePromise;
}

// ─── Types ────────────────────────────────────────────────────────────────────

interface CampaignData {
  name: string;
  description?: string;
  goalAmount?: number;
  raisedAmount?: number;
  donorCount?: number;
  startDate?: string;
  endDate?: string;
  imageUrl?: string;
}

// ─── Query-param hydration ─────────────────────────────────────────────────────

function useParamCampaign(): CampaignData | null {
  const params = useSearchParams();
  const name = params.get('n');
  if (!name) return null;
  return {
    name,
    description: params.get('d') ?? undefined,
    goalAmount: params.get('g') ? Number(params.get('g')) : undefined,
    raisedAmount: params.get('r') ? Number(params.get('r')) : undefined,
    donorCount: params.get('dc') ? Number(params.get('dc')) : undefined,
    startDate: params.get('s') ?? undefined,
    endDate: params.get('e') ?? undefined,
  };
}

// ─── Animated counter ─────────────────────────────────────────────────────────

function Counter({ to, prefix = '' }: { to: number; prefix?: string }) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    const dur = 1400;
    const start = Date.now();
    const id = setInterval(() => {
      const p = Math.min((Date.now() - start) / dur, 1);
      const e = 1 - Math.pow(1 - p, 4);
      setVal(Math.round(e * to));
      if (p >= 1) clearInterval(id);
    }, 16);
    return () => clearInterval(id);
  }, [to]);
  return (
    <>
      {prefix}
      {val.toLocaleString()}
    </>
  );
}

// ─── Progress strip ───────────────────────────────────────────────────────────

function ProgressStrip({ pct }: { pct: number }) {
  return (
    <div className="relative h-[5px] w-full overflow-hidden rounded-full bg-white/10">
      <motion.div
        className="absolute inset-y-0 left-0 rounded-full"
        style={{
          background: 'linear-gradient(90deg, #34d399 0%, #10b981 60%, #6ee7b7 100%)',
          boxShadow: '0 0 14px 2px rgba(52,211,153,.55)',
        }}
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1], delay: 0.5 }}
      />
      <motion.div
        className="absolute inset-y-0 w-16 -skew-x-12 bg-gradient-to-r from-transparent via-white/30 to-transparent"
        initial={{ x: '-100%' }}
        animate={{ x: '800%' }}
        transition={{ duration: 1.0, delay: 1.9, ease: 'easeOut' }}
      />
    </div>
  );
}

// ─── Share actions ─────────────────────────────────────────────────────────────

function openPop(url: string) {
  window.open(url, '_blank', 'noopener,noreferrer,width=600,height=480');
}

function ShareRow({ campaign }: { campaign: CampaignData }) {
  const [copied, setCopied] = useState(false);
  const url = typeof window !== 'undefined' ? window.location.href : '';
  const enc = encodeURIComponent(url);
  const name = encodeURIComponent(campaign.name);

  const copy = useCallback(() => {
    navigator.clipboard.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  }, [url]);

  return (
    <div className="flex flex-wrap items-center justify-center gap-2.5">
      <button
        type="button"
        onClick={copy}
        className="group flex items-center gap-2 rounded-full border border-white/[0.10] bg-white/[0.05] px-4 py-2 text-[13px] font-medium text-slate-300 transition-all duration-150 hover:border-white/[0.20] hover:bg-white/[0.08]"
      >
        <AnimatePresence mode="wait" initial={false}>
          {copied ? (
            <motion.span
              key="check"
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              <CheckCheck className="h-3.5 w-3.5 text-emerald-500" />
            </motion.span>
          ) : (
            <motion.span
              key="copy"
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              <Copy className="h-3.5 w-3.5" />
            </motion.span>
          )}
        </AnimatePresence>
        {copied ? 'Copied!' : 'Copy link'}
      </button>

      {/* X */}
      <button
        type="button"
        title="Share on X"
        onClick={() => openPop(`https://x.com/intent/tweet?url=${enc}&text=${name}`)}
        className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.10] bg-white/[0.05] text-slate-300 transition-all duration-150 hover:border-white/[0.20] hover:bg-white/[0.08]"
      >
        <svg viewBox="0 0 24 24" className="h-[15px] w-[15px] fill-current">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.747l7.73-8.835L1.254 2.25H8.08l4.26 5.632 5.904-5.632Zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      </button>

      {/* Facebook */}
      <button
        type="button"
        title="Share on Facebook"
        onClick={() => openPop(`https://www.facebook.com/sharer/sharer.php?u=${enc}`)}
        className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.10] bg-white/[0.05] text-slate-300 transition-all duration-150 hover:border-white/[0.20] hover:bg-white/[0.08]"
      >
        <svg viewBox="0 0 24 24" className="h-[15px] w-[15px] fill-current">
          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
        </svg>
      </button>

      {/* LinkedIn */}
      <button
        type="button"
        title="Share on LinkedIn"
        onClick={() => openPop(`https://www.linkedin.com/sharing/share-offsite/?url=${enc}`)}
        className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.10] bg-white/[0.05] text-slate-300 transition-all duration-150 hover:border-white/[0.20] hover:bg-white/[0.08]"
      >
        <svg viewBox="0 0 24 24" className="h-[15px] w-[15px] fill-current">
          <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
        </svg>
      </button>

      {/* Email */}
      <a
        href={`mailto:?subject=${name}&body=${encodeURIComponent(`Support this campaign: ${url}`)}`}
        title="Share via email"
        className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.10] bg-white/[0.05] text-slate-300 transition-all duration-150 hover:border-white/[0.20] hover:bg-white/[0.08]"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-[15px] w-[15px] fill-none stroke-current"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect width="20" height="16" x="2" y="4" rx="2" />
          <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
        </svg>
      </a>
    </div>
  );
}

// ─── Donation Flow ─────────────────────────────────────────────────────────────

const PRESET_AMOUNTS = [25, 50, 100, 250];

function AmountStep({ onNext }: { onNext: (cents: number) => void }) {
  const [selected, setSelected] = useState<number | null>(50);
  const [custom, setCustom] = useState('');
  const [useCustom, setUseCustom] = useState(false);

  const handleNext = () => {
    const cents = useCustom ? Math.round(parseFloat(custom) * 100) : (selected ?? 0) * 100;
    if (cents < 50) return;
    onNext(cents);
  };

  const customNum = parseFloat(custom);
  const customValid = !isNaN(customNum) && customNum >= 0.5;
  const canProceed = useCustom ? customValid : selected !== null;

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-lg font-bold text-white">Choose an amount</h3>
        <p className="text-[13px] text-white/50 mt-0.5">Every gift makes a difference.</p>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {PRESET_AMOUNTS.map((amt) => (
          <button
            key={amt}
            type="button"
            onClick={() => {
              setSelected(amt);
              setUseCustom(false);
            }}
            className={`rounded-xl border-2 py-3 text-[15px] font-semibold transition-all duration-150 ${
              !useCustom && selected === amt
                ? 'border-emerald-500 bg-emerald-500/[0.15] text-emerald-300'
                : 'border-white/[0.10] bg-white/[0.05] text-slate-300 hover:border-emerald-500/50'
            }`}
          >
            ${amt}
          </button>
        ))}
      </div>

      {/* Custom amount */}
      <div>
        <button
          type="button"
          onClick={() => setUseCustom(true)}
          className={`w-full flex items-center gap-2 rounded-xl border-2 px-4 py-3 text-[14px] font-medium transition-all duration-150 ${
            useCustom
              ? 'border-emerald-500 bg-emerald-500/[0.10]'
              : 'border-white/[0.10] bg-white/[0.05] text-slate-400 hover:border-emerald-500/50'
          }`}
        >
          <DollarSign className="h-4 w-4 text-white/30" />
          {useCustom ? (
            <input
              autoFocus
              type="number"
              min="0.50"
              step="1"
              placeholder="Enter amount"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              onClick={(e) => e.stopPropagation()}
              className="flex-1 bg-transparent text-white placeholder:text-white/30 outline-none"
            />
          ) : (
            <span>Custom amount</span>
          )}
        </button>
      </div>

      <button
        type="button"
        onClick={handleNext}
        disabled={!canProceed}
        className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-3.5 text-[15px] font-semibold text-white transition-all duration-200 hover:bg-emerald-600 active:scale-[0.97] disabled:opacity-40 disabled:cursor-not-allowed"
      >
        Continue
        <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  );
}

function InfoStep({
  amountCents,
  onNext,
  onBack,
}: {
  amountCents: number;
  onNext: (name: string, email: string) => void;
  onBack: () => void;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-lg font-bold text-white">Your info</h3>
        <p className="text-[13px] text-white/50 mt-0.5">
          Donating {formatCurrency(amountCents / 100)} · Optional but helpful for your receipt.
        </p>
      </div>

      <div className="space-y-3">
        <div>
          <label className="block text-[12px] font-semibold uppercase tracking-wider text-white/40 mb-1.5">
            Full name
          </label>
          <input
            type="text"
            autoComplete="name"
            placeholder="Jane Smith"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-white/[0.10] bg-white/[0.06] px-4 py-2.5 text-[14px] text-white placeholder:text-white/25 outline-none focus:border-emerald-400/60 focus:ring-2 focus:ring-emerald-500/[0.15] transition-all"
          />
        </div>
        <div>
          <label className="block text-[12px] font-semibold uppercase tracking-wider text-white/40 mb-1.5">
            Email address
          </label>
          <input
            type="email"
            autoComplete="email"
            placeholder="jane@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl border border-white/[0.10] bg-white/[0.06] px-4 py-2.5 text-[14px] text-white placeholder:text-white/25 outline-none focus:border-emerald-400/60 focus:ring-2 focus:ring-emerald-500/[0.15] transition-all"
          />
        </div>
      </div>

      <div className="flex gap-2.5">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 rounded-xl border border-white/[0.10] bg-white/[0.05] px-4 py-3 text-[14px] font-medium text-slate-300 hover:border-white/[0.20] transition-all"
        >
          <ChevronLeft className="h-4 w-4" />
          Back
        </button>
        <button
          type="button"
          onClick={() => onNext(name, email)}
          className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-[15px] font-semibold text-white transition-all duration-200 hover:bg-emerald-600 active:scale-[0.97]"
        >
          Continue to payment
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function StripePaymentForm({
  amountCents,
  onSuccess,
  onBack,
}: {
  amountCents: number;
  onSuccess: () => void;
  onBack: () => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [status, setStatus] = useState<'idle' | 'processing' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;

    setStatus('processing');
    setErrorMsg(null);

    const { error } = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: window.location.href },
      redirect: 'if_required',
    });

    if (error) {
      setStatus('error');
      setErrorMsg(error.message ?? 'Payment failed. Please try again.');
    } else {
      onSuccess();
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <h3 className="text-lg font-bold text-white">Payment details</h3>
        <p className="text-[13px] text-white/50 mt-0.5">
          Donating {formatCurrency(amountCents / 100)} securely via Stripe.
        </p>
      </div>

      <div className="rounded-xl border border-white/[0.10] bg-white/[0.04] p-4">
        <PaymentElement />
      </div>

      {status === 'error' && errorMsg && (
        <div className="flex items-center gap-2 rounded-xl bg-red-500/[0.10] border border-red-500/[0.20] p-3 text-[13px] text-red-400">
          <XCircle className="h-4 w-4 shrink-0" />
          {errorMsg}
        </div>
      )}

      <div className="flex gap-2.5">
        <button
          type="button"
          onClick={onBack}
          disabled={status === 'processing'}
          className="flex items-center gap-1.5 rounded-xl border border-white/[0.10] bg-white/[0.05] px-4 py-3 text-[14px] font-medium text-slate-300 hover:border-white/[0.20] transition-all disabled:opacity-50"
        >
          <ChevronLeft className="h-4 w-4" />
          Back
        </button>
        <button
          type="submit"
          disabled={!stripe || !elements || status === 'processing'}
          className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-[15px] font-semibold text-white transition-all duration-200 hover:bg-emerald-600 active:scale-[0.97] disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {status === 'processing' ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Processing…
            </>
          ) : (
            <>
              <Lock className="h-4 w-4" /> Give {formatCurrency(amountCents / 100)}
            </>
          )}
        </button>
      </div>

      <p className="text-center text-[11px] text-white/30 flex items-center justify-center gap-1">
        <Lock className="h-3 w-3" />
        Secured by Stripe · Tax-deductible
      </p>
    </form>
  );
}

type DonationStep = 'amount' | 'info' | 'payment' | 'success';

function DonationPanel({ slug, onClose }: { slug: string; onClose: () => void }) {
  const [step, setStep] = useState<DonationStep>('amount');
  const [amountCents, setAmountCents] = useState(0);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [loadingIntent, setLoadingIntent] = useState(false);
  const [intentError, setIntentError] = useState<string | null>(null);

  const handleAmountNext = (cents: number) => {
    setAmountCents(cents);
    setStep('info');
  };

  const handleInfoNext = async (name: string, email: string) => {
    setLoadingIntent(true);
    setIntentError(null);
    try {
      const result = await paymentApi.createPublicDonationIntent(slug, {
        amountCents,
        donorName: name || undefined,
        donorEmail: email || undefined,
      });
      setClientSecret(result.clientSecret);
      setStep('payment');
    } catch (err: any) {
      setIntentError(err.message || 'Failed to initialize payment. Please try again.');
    } finally {
      setLoadingIntent(false);
    }
  };

  if (step === 'success') {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex flex-col items-center justify-center py-10 text-center space-y-4"
      >
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/[0.20] ring-1 ring-emerald-400/[0.25]">
          <CheckCircle2 className="h-8 w-8 text-emerald-400" />
        </div>
        <div>
          <h3 className="text-xl font-bold text-white">Thank you!</h3>
          <p className="text-[14px] text-white/50 mt-1">
            Your gift of {formatCurrency(amountCents / 100)} was received.
            <br />
            Check your email for a confirmation.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl bg-emerald-500 px-6 py-2.5 text-[14px] font-semibold text-white hover:bg-emerald-600 transition-colors"
        >
          Done
        </button>
      </motion.div>
    );
  }

  return (
    <div className="space-y-0">
      {/* Step indicator */}
      <div className="flex items-center gap-1.5 mb-5">
        {(['amount', 'info', 'payment'] as DonationStep[]).map((s, i) => (
          <div
            key={s}
            className={`h-1 flex-1 rounded-full transition-all duration-300 ${
              step === s
                ? 'bg-emerald-500'
                : ['amount', 'info', 'payment'].indexOf(step) > i
                  ? 'bg-emerald-500/50'
                  : 'bg-white/[0.10]'
            }`}
          />
        ))}
      </div>

      <AnimatePresence mode="wait">
        {step === 'amount' && (
          <motion.div
            key="amount"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
          >
            <AmountStep onNext={handleAmountNext} />
          </motion.div>
        )}

        {step === 'info' && (
          <motion.div
            key="info"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
          >
            {intentError && (
              <div className="mb-4 flex items-center gap-2 rounded-xl bg-red-500/[0.10] border border-red-500/[0.20] p-3 text-[13px] text-red-400">
                <XCircle className="h-4 w-4 shrink-0" />
                {intentError}
              </div>
            )}
            <InfoStep
              amountCents={amountCents}
              onNext={handleInfoNext}
              onBack={() => setStep('amount')}
            />
            {loadingIntent && (
              <div className="mt-3 flex items-center justify-center gap-2 text-[13px] text-white/40">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Setting up payment…
              </div>
            )}
          </motion.div>
        )}

        {step === 'payment' && clientSecret && (
          <motion.div
            key="payment"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
          >
            <Elements
              stripe={getStripe()}
              options={{
                clientSecret,
                appearance: {
                  theme: 'night',
                  variables: {
                    colorPrimary: '#10b981',
                    colorBackground: '#0f172a',
                    colorText: '#f1f5f9',
                    colorTextSecondary: '#94a3b8',
                    borderRadius: '10px',
                    fontFamily: 'inherit',
                  },
                },
              }}
            >
              <StripePaymentForm
                amountCents={amountCents}
                onSuccess={() => setStep('success')}
                onBack={() => setStep('info')}
              />
            </Elements>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Main campaign view ────────────────────────────────────────────────────────

function CampaignView({ campaign, slug }: { campaign: CampaignData; slug: string }) {
  const [donating, setDonating] = useState(false);
  const raised = campaign.raisedAmount ?? 0;
  const pct =
    campaign.goalAmount && campaign.goalAmount > 0
      ? Math.min((raised / campaign.goalAmount) * 100, 100)
      : 0;
  const daysLeft = campaign.endDate
    ? Math.max(0, Math.ceil((new Date(campaign.endDate).getTime() - Date.now()) / 86400000))
    : null;

  const stagger = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } };
  const container = {
    hidden: {},
    show: { transition: { staggerChildren: 0.08, delayChildren: 0.15 } },
  };

  return (
    <div className="relative min-h-screen">
      {/* ── HERO ─────────────────────────────────────────────────────────── */}
      <div
        className="relative overflow-hidden"
        style={{
          background: 'linear-gradient(155deg, #0c1929 0%, #0f2d2a 50%, #0c2318 100%)',
          minHeight: 'min(72vh, 580px)',
        }}
      >
        {/* Noise texture */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.035]"
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 512 512' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.75' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E\")",
          }}
        />

        {/* Orbs */}
        <div className="pointer-events-none absolute inset-0">
          <motion.div
            className="absolute -top-24 -left-24 h-96 w-96 rounded-full"
            style={{
              background: 'radial-gradient(circle, rgba(16,185,129,.18) 0%, transparent 70%)',
            }}
            animate={{ scale: [1, 1.12, 1], opacity: [0.6, 1, 0.6] }}
            transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.div
            className="absolute -bottom-16 -right-16 h-80 w-80 rounded-full"
            style={{
              background: 'radial-gradient(circle, rgba(20,184,166,.15) 0%, transparent 70%)',
            }}
            animate={{ scale: [1, 1.08, 1], opacity: [0.5, 0.9, 0.5] }}
            transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut', delay: 2 }}
          />
          <motion.div
            className="absolute top-1/2 left-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              background: 'radial-gradient(circle, rgba(52,211,153,.07) 0%, transparent 65%)',
            }}
            animate={{ scale: [1, 1.15, 1] }}
            transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
          />
        </div>

        {/* Hero content */}
        <div
          className="relative z-10 flex h-full flex-col justify-between px-5 pb-10 pt-10 sm:px-8 sm:pt-12"
          style={{ minHeight: 'inherit' }}
        >
          {/* Brand mark */}
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="flex items-center gap-2.5"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/20 ring-1 ring-emerald-400/30">
              <Heart className="h-3.5 w-3.5 fill-emerald-400 text-emerald-400" />
            </div>
            <span className="text-[13px] font-semibold tracking-wide text-white/50">DonorLens</span>
          </motion.div>

          {/* Campaign identity */}
          <motion.div
            variants={container}
            initial="hidden"
            animate="show"
            className="mt-auto space-y-5 pt-16"
          >
            {/* Pill label */}
            <motion.div variants={stagger}>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold tracking-widest text-emerald-300 ring-1 ring-emerald-400/20">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                ACTIVE CAMPAIGN
              </span>
            </motion.div>

            {/* Title */}
            <motion.h1
              variants={stagger}
              className="text-balance text-3xl font-bold leading-[1.12] tracking-tight text-white sm:text-4xl md:text-5xl"
              style={{ textShadow: '0 2px 32px rgba(0,0,0,.4)' }}
            >
              {campaign.name}
            </motion.h1>

            {/* Description preview */}
            {campaign.description && (
              <motion.p
                variants={stagger}
                className="max-w-lg text-[15px] leading-relaxed text-white/55"
              >
                {campaign.description.length > 160
                  ? campaign.description.slice(0, 157) + '…'
                  : campaign.description}
              </motion.p>
            )}

            {/* Progress */}
            {campaign.goalAmount ? (
              <motion.div variants={stagger} className="space-y-3 pt-2">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-3xl font-bold tabular-nums text-white sm:text-4xl">
                    <Counter to={raised} prefix="$" />
                  </span>
                  <span className="text-[13px] text-white/40">
                    of {formatCurrency(campaign.goalAmount)}
                  </span>
                </div>
                <ProgressStrip pct={pct} />
                <p className="text-[12px] font-medium text-emerald-400">
                  {pct.toFixed(0)}% of goal reached
                </p>
              </motion.div>
            ) : null}
          </motion.div>
        </div>

        {/* Bottom fade */}
        <div
          className="pointer-events-none absolute bottom-0 left-0 right-0 h-24"
          style={{ background: 'linear-gradient(to top, rgba(2,6,23,1) 0%, transparent 100%)' }}
        />
      </div>

      {/* ── BODY ─────────────────────────────────────────────────────────── */}
      <div className="bg-slate-950 px-4 pb-20 pt-8 sm:px-6">
        <div className="mx-auto max-w-xl space-y-6">
          {/* ── STATS ROW ─────────────────────────────────────────────── */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.4 }}
            className="grid grid-cols-3 gap-3"
          >
            {[
              {
                icon: <Target className="h-4 w-4" />,
                label: 'Goal',
                value: campaign.goalAmount ? formatCurrency(campaign.goalAmount) : '—',
                color: 'text-violet-400',
                bg: 'bg-violet-500/[0.12]',
                ring: 'ring-violet-500/[0.18]',
              },
              {
                icon: <Users className="h-4 w-4" />,
                label: 'Donors',
                value: campaign.donorCount ? String(campaign.donorCount) : '—',
                color: 'text-sky-400',
                bg: 'bg-sky-500/[0.12]',
                ring: 'ring-sky-500/[0.18]',
              },
              {
                icon: <Calendar className="h-4 w-4" />,
                label: daysLeft !== null ? 'Days left' : 'Started',
                value:
                  daysLeft !== null
                    ? daysLeft > 0
                      ? `${daysLeft}`
                      : 'Ended'
                    : campaign.startDate
                      ? formatDate(campaign.startDate)
                      : '—',
                color: 'text-amber-400',
                bg: 'bg-amber-500/[0.12]',
                ring: 'ring-amber-500/[0.18]',
              },
            ].map((stat, i) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.5 + i * 0.07 }}
                className="flex flex-col items-center gap-2 rounded-2xl border border-white/[0.07] bg-white/[0.04] px-2 py-4 text-center backdrop-blur-sm"
              >
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-xl ${stat.bg} ring-1 ${stat.ring} ${stat.color}`}
                >
                  {stat.icon}
                </div>
                <p className="text-[13px] font-bold tabular-nums text-white sm:text-sm">
                  {stat.value}
                </p>
                <p className="text-[10px] font-medium uppercase tracking-wider text-white/40">
                  {stat.label}
                </p>
              </motion.div>
            ))}
          </motion.div>

          {/* ── DESCRIPTION ───────────────────────────────────────────── */}
          {campaign.description && campaign.description.length > 160 && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.6 }}
              className="rounded-2xl border border-white/[0.07] bg-white/[0.04] p-5 backdrop-blur-sm"
            >
              <p className="text-sm font-semibold text-white/40 mb-2 uppercase tracking-wider text-[11px]">
                About this campaign
              </p>
              <p className="text-[15px] leading-relaxed text-slate-300">{campaign.description}</p>
            </motion.div>
          )}

          {/* ── DONATE CTA / DONATION PANEL ───────────────────────────── */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.7 }}
          >
            <AnimatePresence mode="wait">
              {donating ? (
                <motion.div
                  key="panel"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                  className="rounded-2xl border border-white/[0.07] bg-white/[0.04] p-6 backdrop-blur-sm"
                >
                  <DonationPanel slug={slug} onClose={() => setDonating(false)} />
                </motion.div>
              ) : (
                <motion.div
                  key="cta"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                >
                  <div
                    className="relative overflow-hidden rounded-2xl p-px"
                    style={{ background: 'linear-gradient(135deg, #34d399, #10b981, #0d9488)' }}
                  >
                    <div
                      className="relative rounded-[15px] overflow-hidden"
                      style={{ background: 'linear-gradient(155deg, #065f46 0%, #134e4a 100%)' }}
                    >
                      {/* Noise */}
                      <div
                        className="pointer-events-none absolute inset-0 opacity-[0.04]"
                        style={{
                          backgroundImage:
                            "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E\")",
                        }}
                      />
                      {/* Glow orb */}
                      <div
                        className="pointer-events-none absolute -top-10 -right-10 h-40 w-40 rounded-full opacity-40"
                        style={{
                          background:
                            'radial-gradient(circle, rgba(52,211,153,.5) 0%, transparent 70%)',
                        }}
                      />

                      <div className="relative z-10 p-6 text-center sm:p-8">
                        <motion.div
                          animate={{ scale: [1, 1.06, 1] }}
                          transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
                          className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-400/20 ring-1 ring-emerald-300/30"
                        >
                          <Heart className="h-6 w-6 fill-emerald-300 text-emerald-300" />
                        </motion.div>

                        <h2 className="text-lg font-bold text-white">Make your gift today</h2>
                        <p className="mt-1 text-[13px] text-emerald-200/70">
                          Every donation brings us closer to the goal.
                        </p>

                        <button
                          type="button"
                          onClick={() => setDonating(true)}
                          className="group mt-5 flex w-full items-center justify-center gap-2.5 rounded-xl bg-emerald-400 px-6 py-3.5 text-[15px] font-semibold text-emerald-950 transition-all duration-200 hover:bg-emerald-300 active:scale-[0.97]"
                          style={{ boxShadow: '0 4px 24px rgba(52,211,153,.4)' }}
                        >
                          <Heart className="h-4 w-4 fill-current" />
                          Donate Now
                          <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                        </button>

                        <p className="mt-3.5 text-[11px] text-emerald-300/50">
                          Secure · Tax-deductible · 100% goes to the cause
                        </p>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          {/* ── SHARE ─────────────────────────────────────────────────── */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4, delay: 0.9 }}
            className="rounded-2xl border border-white/[0.07] bg-white/[0.04] px-5 py-5 backdrop-blur-sm"
          >
            <div className="mb-4 flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              <p className="text-[11px] font-semibold uppercase tracking-widest text-white/40">
                Spread the word
              </p>
            </div>
            <ShareRow campaign={campaign} />
          </motion.div>

          {/* ── FOOTER ────────────────────────────────────────────────── */}
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4, delay: 1.0 }}
            className="text-center text-[11px] text-white/30"
          >
            Powered by <span className="font-semibold text-white/50">DonorLens</span> · Secure
            fundraising platform
          </motion.p>
        </div>
      </div>
    </div>
  );
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function Skeleton() {
  return (
    <div
      className="min-h-screen"
      style={{ background: 'linear-gradient(155deg, #0c1929 0%, #0f2d2a 50%, #0c2318 100%)' }}
    >
      <div className="flex h-[72vh] flex-col justify-end px-5 pb-10">
        <div className="space-y-4 animate-pulse">
          <div className="h-4 w-24 rounded-full bg-white/10" />
          <div className="h-8 w-3/4 rounded-lg bg-white/10" />
          <div className="h-4 w-full rounded bg-white/5" />
          <div className="h-1.5 w-full rounded-full bg-white/10" />
        </div>
      </div>
      <div className="bg-slate-950 px-5 pt-8 space-y-4 animate-pulse">
        <div className="grid grid-cols-3 gap-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-white/[0.06]" />
          ))}
        </div>
        <div className="h-36 rounded-2xl bg-white/[0.06]" />
      </div>
    </div>
  );
}

// ─── Not found ────────────────────────────────────────────────────────────────

function NotFound() {
  return (
    <main
      className="flex min-h-screen flex-col items-center justify-center px-4 text-center"
      style={{ background: 'linear-gradient(155deg, #0c1929 0%, #0f2d2a 60%, #0c2318 100%)' }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
        className="space-y-4"
      >
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white/5 ring-1 ring-white/10">
          <Heart className="h-7 w-7 text-white/30" />
        </div>
        <h1 className="text-2xl font-bold text-white">Campaign not found</h1>
        <p className="max-w-xs text-[14px] text-white/40">
          This campaign may have ended or the link may be incorrect.
        </p>
      </motion.div>
    </main>
  );
}

// ─── Inner (needs Suspense for useSearchParams) ────────────────────────────────

function CampaignPageInner({ slug }: { slug: string }) {
  const paramCampaign = useParamCampaign();
  const { data: apiCampaign, isLoading } = usePublicCampaignQuery(paramCampaign ? '' : slug);

  const campaign: CampaignData | null =
    paramCampaign ??
    (apiCampaign
      ? {
          name: apiCampaign.name,
          description: apiCampaign.description,
          goalAmount: apiCampaign.goal_amount,
          raisedAmount: apiCampaign.raised_amount,
          donorCount: apiCampaign.donor_count,
          startDate: apiCampaign.start_date,
          endDate: apiCampaign.end_date,
          imageUrl: apiCampaign.image_url,
        }
      : null);

  if (!paramCampaign && isLoading) return <Skeleton />;
  if (!campaign) return <NotFound />;
  return <CampaignView campaign={campaign} slug={slug} />;
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function PublicCampaignPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  return (
    <Suspense fallback={<Skeleton />}>
      <CampaignPageInner slug={slug} />
    </Suspense>
  );
}
