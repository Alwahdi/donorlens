'use client';

import { Suspense, useState, useEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import Image from 'next/image';
import { usePublicCampaignQuery } from '@dl/api';
import type { Stripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { paymentApi } from '@dl/api';
import {
  Heart,
  Users,
  Copy,
  ArrowRight,
  ChevronLeft,
  Lock,
  XCircle,
  CheckCircle2,
  DollarSign,
  Check,
  Mail,
  ExternalLink,
  Building2,
  Shield,
  TrendingUp,
  Sparkles,
  Clock,
  Share2,
} from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';
import { formatCurrency, formatDate } from '@/lib/format';

// ===== Stripe =====

const stripeCache = new Map<string, Promise<Stripe | null>>();
function getStripe(connectedAccountId?: string | null) {
  const key = connectedAccountId ?? '__platform__';
  if (!stripeCache.has(key)) {
    stripeCache.set(
      key,
      import('@stripe/stripe-js').then((m) =>
        m.loadStripe(
          process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '',
          connectedAccountId ? { stripeAccount: connectedAccountId } : undefined
        )
      )
    );
  }
  return stripeCache.get(key)!;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';

// ===== Types =====

interface DonationTier {
  name: string;
  amount: number;
  description?: string;
  emoji?: string;
}

interface CampaignData {
  name: string;
  slug?: string;
  description?: string;
  goalAmount?: number;
  raisedAmount?: number;
  donorCount?: number;
  startDate?: string;
  endDate?: string;
  imageUrl?: string;
  orgName?: string;
  orgLogo?: string;
  isVerified?: boolean;
  ein?: string;
  donationTiers?: DonationTier[] | null;
}

interface RecentDonor {
  displayName: string;
  amount: number;
  createdAt: string;
}

// ===== Helpers =====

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

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function daysRemaining(endDate?: string): number | null {
  if (!endDate) return null;
  return Math.max(0, Math.ceil((new Date(endDate).getTime() - Date.now()) / 86400000));
}

function smartPresets(goal?: number, raised?: number): number[] {
  if (!goal) return [25, 50, 100, 250];
  const remaining = Math.max(goal - (raised ?? 0), 0);
  if (remaining <= 100) return [10, 25, 50, remaining > 0 ? Math.ceil(remaining) : 100];
  if (remaining <= 1000) return [25, 50, 100, 250];
  return [50, 100, 250, 500];
}

// ===== Animated Counter =====

function AnimatedValue({ to, prefix = '', className }: { to: number; prefix?: string; className?: string }) {
  const [val, setVal] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || started.current) return;
        started.current = true;
        const dur = 1800;
        const t0 = Date.now();
        const tick = () => {
          const p = Math.min((Date.now() - t0) / dur, 1);
          const ease = 1 - Math.pow(1 - p, 4);
          setVal(Math.round(ease * to));
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      },
      { threshold: 0.3 }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [to]);

  return (
    <span ref={ref} className={className}>
      {prefix}
      {val.toLocaleString()}
    </span>
  );
}

// ===== JSON-LD =====

function CampaignJsonLd({ campaign }: { campaign: CampaignData }) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'DonateAction',
    name: campaign.name,
    description: campaign.description,
    recipient: { '@type': 'NGO', name: campaign.orgName ?? 'DonorLens' },
    ...(campaign.goalAmount ? { price: campaign.goalAmount, priceCurrency: 'USD' } : {}),
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />;
}

// ===== Confetti =====

async function fireConfetti() {
  try {
    const confetti = (await import('canvas-confetti')).default;
    const end = Date.now() + 2000;
    const colors = ['#34d399', '#60a5fa', '#fbbf24', '#f472b6', '#a78bfa'];
    (function frame() {
      confetti({ particleCount: 3, angle: 60, spread: 55, origin: { x: 0, y: 0.7 }, colors });
      confetti({ particleCount: 3, angle: 120, spread: 55, origin: { x: 1, y: 0.7 }, colors });
      if (Date.now() < end) requestAnimationFrame(frame);
    })();
  } catch {}
}

// ===== Stripe Payment Form =====

function StripePaymentForm({
  amountCents,
  campaignName,
  onSuccess,
  onBack,
}: {
  amountCents: number;
  campaignName: string;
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
      setErrorMsg(error.message ?? 'Payment failed.');
    } else {
      onSuccess();
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Summary — matches campaign review card style */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Heart className="h-4 w-4 text-slate-400 flex-shrink-0" />
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Donating to</p>
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{campaignName}</p>
            </div>
          </div>
          <span className="text-2xl font-bold text-slate-800 dark:text-slate-200 tabular-nums">{formatCurrency(amountCents / 100)}</span>
        </div>
      </div>

      <div className="rounded-lg border border-input bg-background p-4">
        <PaymentElement onLoadError={() => setErrorMsg('Unable to load payment form. Please refresh and try again.')} />
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950/30 px-4 py-3">
          <p className="text-sm font-medium text-red-800 dark:text-red-300 flex items-center gap-2">
            <XCircle className="h-4 w-4 shrink-0" /> {errorMsg}
          </p>
        </div>
      )}

      <div className="flex gap-3">
        <button
          type="button"
          onClick={onBack}
          disabled={status === 'processing'}
          className="flex-1 flex items-center justify-center gap-2 rounded-lg h-10 border border-input bg-background text-sm font-medium text-foreground hover:bg-accent hover:text-accent-foreground transition-all duration-150 disabled:opacity-50"
        >
          <ArrowRight className="h-4 w-4 rotate-180" /> Back
        </button>
        <button
          type="submit"
          disabled={!stripe || !elements || status === 'processing'}
          className={cn(
            'flex-1 flex items-center justify-center gap-2 rounded-lg h-10 text-sm font-semibold text-primary-foreground transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed',
            status === 'processing' ? 'bg-primary/70' : 'bg-primary hover:bg-primary/90 active:scale-[0.98]'
          )}
        >
          {status === 'processing' ? (
            <>
              <svg className="h-3.5 w-3.5 animate-spin" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="opacity-25" />
                <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
              Processing...
            </>
          ) : (
            <>
              <Lock className="h-3.5 w-3.5" />
              Complete donation
            </>
          )}
        </button>
      </div>

      <p className="text-center text-[11px] text-slate-400 flex items-center justify-center gap-1">
        <Lock className="h-2.5 w-2.5" /> Secured by Stripe · 256-bit encryption
      </p>
    </form>
  );
}

// ===== Donation Form =====

type DonationStep = 'amount' | 'info' | 'payment' | 'success';

function DonationSidebar({
  slug,
  campaign,
  donationTiers,
  todayCount,
}: {
  slug: string;
  campaign: CampaignData;
  donationTiers?: DonationTier[] | null;
  todayCount: number;
}) {
  const searchParams = useSearchParams();
  const hasTiers = donationTiers && donationTiers.length > 0;
  const presets = useMemo(() => smartPresets(campaign.goalAmount, campaign.raisedAmount), [campaign.goalAmount, campaign.raisedAmount]);

  const [step, setStep] = useState<DonationStep>('amount');
  const [selectedAmount, setSelectedAmount] = useState<number | null>(() => {
    const prefill = searchParams.get('amount');
    if (prefill) return parseFloat(prefill);
    if (hasTiers) return donationTiers[1]?.amount ?? donationTiers[0].amount;
    return presets[1];
  });
  const [customAmount, setCustomAmount] = useState('');
  const [useCustom, setUseCustom] = useState(false);
  const [donorName, setDonorName] = useState('');
  const [donorEmail, setDonorEmail] = useState('');
  const [coverFees, setCoverFees] = useState(false);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [stripeAccountId, setStripeAccountId] = useState<string | null>(null);
  const [loadingIntent, setLoadingIntent] = useState(false);
  const [intentError, setIntentError] = useState<string | null>(null);
  const [amountCents, setAmountCents] = useState(0);
  const [copied, setCopied] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);

  const pageUrl = `${APP_URL}/c/${slug}`;

  const currentAmountCents = useMemo(() => {
    if (useCustom) {
      const n = parseFloat(customAmount);
      return isNaN(n) ? 0 : Math.round(n * 100);
    }
    return (selectedAmount ?? 0) * 100;
  }, [useCustom, customAmount, selectedAmount]);

  const canProceed = currentAmountCents >= 50;

  const impactLine = useMemo(() => {
    const amt = currentAmountCents / 100;
    if (amt >= 500) return 'A transformational gift';
    if (amt >= 250) return 'An extraordinary act of generosity';
    if (amt >= 100) return 'Creating lasting change';
    if (amt >= 50) return 'A meaningful contribution';
    if (amt >= 25) return 'Every dollar matters';
    return null;
  }, [currentAmountCents]);

  const feeCents = useMemo(() => {
    if (!canProceed) return 0;
    return Math.round(currentAmountCents * 0.029 + 30);
  }, [currentAmountCents, canProceed]);

  function handleAmountNext() {
    if (!canProceed) return;
    setAmountCents(currentAmountCents);
    setStep('info');
  }

  async function handleInfoNext() {
    setLoadingIntent(true);
    setIntentError(null);
    try {
      const result = await paymentApi.createPublicDonationIntent(slug, {
        amountCents: currentAmountCents,
        donorName: donorName || undefined,
        donorEmail: donorEmail || undefined,
        coverFees,
      });
      setClientSecret(result.clientSecret);
      setStripeAccountId(result.stripeAccountId);
      setAmountCents(currentAmountCents);
      setStep('payment');
    } catch (err: any) {
      const fieldErrors = err.details?.fieldErrors as Array<{ field: string; message: string }> | undefined;
      if (fieldErrors?.length) {
        setIntentError(fieldErrors.map((e) => e.message).join('. '));
      } else {
        setIntentError(err.message || 'Failed to initialize payment.');
      }
    } finally {
      setLoadingIntent(false);
    }
  }

  useEffect(() => {
    if (step !== 'amount') {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [step]);

  // ---- SUCCESS ----
  if (step === 'success') {
    return (
      <div ref={formRef} className="space-y-5">
        <div className="text-center space-y-4 py-3">
          <div className="relative mx-auto w-16 h-16">
            <div className="absolute inset-0 rounded-full bg-emerald-500/15 animate-[ping_3s_ease-out_infinite]" />
            <div className="relative w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
              <CheckCircle2 className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
            </div>
          </div>
          <div>
            <h2 className="text-lg font-semibold text-foreground">Thank you!</h2>
            <p className="text-sm text-muted-foreground mt-1 max-w-[280px] mx-auto">
              Your <span className="font-semibold text-foreground">{formatCurrency(amountCents / 100)}</span> donation to {campaign.name} is making a difference.
            </p>
          </div>
        </div>

        {donorEmail && (
          <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/30 px-3 py-2.5">
            <Mail className="h-4 w-4 text-muted-foreground shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-[0.04em]">Receipt sent to</p>
              <p className="text-sm font-medium text-foreground truncate">{donorEmail}</p>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => setStep('amount')}
          className="w-full flex items-center justify-center gap-2 rounded-lg border border-primary/20 bg-primary/5 h-10 text-sm font-semibold text-primary hover:bg-primary/10 transition-all duration-150"
        >
          <Heart className="h-3.5 w-3.5" /> Make another donation
        </button>

        <div className="space-y-2">
          <p className="text-[11px] font-medium text-center text-muted-foreground uppercase tracking-[0.04em]">Share & multiply your impact</p>
          <div className="grid grid-cols-3 gap-2">
            <a
              href={`https://x.com/intent/tweet?text=${encodeURIComponent(`I just donated to ${campaign.name}! Join me:`)}&url=${encodeURIComponent(pageUrl)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 rounded-lg border border-border bg-card h-9 text-xs font-medium text-foreground hover:bg-muted/50 transition-all duration-150"
            >
              <ExternalLink className="h-3 w-3" /> Share
            </a>
            <a
              href={`mailto:?subject=${encodeURIComponent(`Support ${campaign.name}`)}&body=${encodeURIComponent(`I just donated and wanted to share: ${pageUrl}`)}`}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-border bg-card h-9 text-xs font-medium text-foreground hover:bg-muted/50 transition-all duration-150"
            >
              <Mail className="h-3 w-3" /> Email
            </a>
            <button
              onClick={() => { navigator.clipboard.writeText(pageUrl); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-border bg-card h-9 text-xs font-medium text-foreground hover:bg-muted/50 transition-all duration-150"
            >
              {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
              {copied ? 'Copied!' : 'Link'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={formRef} id="donate" className="space-y-5">

      {/* Step indicator */}
      <div className="flex gap-1">
        {(['amount', 'info', 'payment'] as DonationStep[]).map((s, i) => {
          const stepIndex = ['amount', 'info', 'payment'].indexOf(step);
          return (
            <div
              key={s}
              className={cn(
                'h-[3px] flex-1 rounded-full transition-all duration-500',
                i <= stepIndex ? 'bg-primary' : 'bg-border'
              )}
            />
          );
        })}
      </div>

      {/* ---- AMOUNT STEP ---- */}
      {step === 'amount' && (
        <div className="space-y-6">
          <div>
            <h3 className="text-lg font-semibold tracking-tight">Choose your gift</h3>
            <p className="text-sm text-muted-foreground mt-0.5">
              Select an amount or enter your own.
            </p>
          </div>

          {/* Amount label */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-slate-600 dark:text-slate-400">
                Donation amount <span className="text-red-500">*</span>
              </label>
              {todayCount > 0 && (
                <div className="flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/15 px-2 py-0.5">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  </span>
                  <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 tabular-nums">{todayCount} today</span>
                </div>
              )}
            </div>

            {hasTiers ? (
              <div className="grid grid-cols-2 gap-2.5">
                {donationTiers.map((tier) => {
                  const isSelected = !useCustom && selectedAmount === tier.amount;
                  return (
                    <button
                      key={tier.amount}
                      type="button"
                      data-selected={isSelected ? '' : undefined}
                      onClick={() => { setSelectedAmount(tier.amount); setUseCustom(false); }}
                      className={cn(
                        'text-left rounded-xl border-2 p-3.5 transition-all duration-200 cursor-pointer',
                        'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50',
                        isSelected
                          ? 'border-primary bg-primary/5 dark:bg-primary/10'
                          : 'border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500'
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          {tier.emoji && <span className="text-lg mr-1.5">{tier.emoji}</span>}
                          <span className={cn('text-lg font-bold tabular-nums', isSelected ? 'text-primary' : 'text-slate-800 dark:text-slate-200')}>${tier.amount}</span>
                        </div>
                        {isSelected && (
                          <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary">
                            <Check className="h-3 w-3 text-primary-foreground" />
                          </div>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{tier.name}</p>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                {presets.map((amt) => {
                  const isSelected = !useCustom && selectedAmount === amt;
                  return (
                    <button
                      key={amt}
                      type="button"
                      data-selected={isSelected ? '' : undefined}
                      onClick={() => { setSelectedAmount(amt); setUseCustom(false); }}
                      className={cn(
                        'text-left rounded-xl border-2 p-3.5 transition-all duration-200 cursor-pointer',
                        'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50',
                        isSelected
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30'
                          : 'border-slate-200 dark:border-slate-700 hover:border-emerald-400 dark:hover:border-emerald-600'
                      )}
                    >
                      <p className={cn('text-sm font-semibold tabular-nums leading-tight', isSelected ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-800 dark:text-slate-200')}>
                        ${amt}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {amt >= 250 ? 'Major gift' : amt >= 100 ? 'Generous gift' : amt >= 50 ? 'Standard gift' : 'Starter gift'}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Custom amount */}
          <div>
            <label className="text-sm font-medium text-slate-600 dark:text-slate-400 block mb-2">
              Or enter a custom amount
            </label>
            <div className="relative">
              <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                type="number"
                min="0.50"
                step="1"
                placeholder="0.00"
                value={useCustom ? customAmount : ''}
                onFocus={() => setUseCustom(true)}
                onChange={(e) => { setUseCustom(true); setCustomAmount(e.target.value); }}
                className="w-full h-10 rounded-lg border border-input bg-background pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground/40 outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-all duration-150 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
            </div>
          </div>

          {impactLine && canProceed && (
            <div className="flex items-center justify-center gap-1.5">
              <Sparkles className="h-3 w-3 text-amber-500" />
              <span className="text-xs text-slate-500 dark:text-slate-400">{impactLine}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleAmountNext}
            disabled={!canProceed}
            className={cn(
              'w-full flex items-center justify-center gap-2 rounded-lg h-10 text-sm font-semibold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed',
              canProceed
                ? 'bg-primary text-primary-foreground hover:bg-primary/90 active:scale-[0.98]'
                : 'bg-muted text-muted-foreground'
            )}
          >
            Donate{canProceed ? ` ${formatCurrency(currentAmountCents / 100)}` : ''} <ArrowRight className="ml-1 h-4 w-4" />
          </button>

          <div className="flex items-center justify-center gap-4 text-[11px] text-muted-foreground/50">
            <span className="flex items-center gap-1"><Shield className="h-3 w-3" /> Secure</span>
            <span className="flex items-center gap-1"><Lock className="h-3 w-3" /> Encrypted</span>
            {campaign.ein && <span>Tax-deductible</span>}
          </div>
        </div>
      )}

      {/* ---- INFO STEP ---- */}
      {step === 'info' && (
        <div className="space-y-6">
          <div>
            <h3 className="text-lg font-semibold tracking-tight">Your information</h3>
            <p className="text-sm text-muted-foreground mt-0.5">
              A few details for your <span className="font-semibold text-primary">{formatCurrency(amountCents / 100)}</span> donation.
            </p>
          </div>

          {intentError && (
            <div className="rounded-lg border border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950/30 px-4 py-3">
              <p className="text-sm font-medium text-red-800 dark:text-red-300 flex items-center gap-2">
                <XCircle className="h-4 w-4 shrink-0" /> {intentError}
              </p>
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium text-slate-600 dark:text-slate-400 block mb-1.5">
                Full name <span className="text-slate-400 dark:text-slate-500">(optional)</span>
              </label>
              <input
                type="text"
                autoComplete="name"
                placeholder="Jane Smith"
                value={donorName}
                onChange={(e) => setDonorName(e.target.value)}
                className="w-full h-10 rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground/40 outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-all duration-150"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-600 dark:text-slate-400 block mb-1.5">
                Email address <span className="text-red-500">*</span>
              </label>
              <input
                required
                type="email"
                autoComplete="email"
                placeholder="jane@example.com"
                value={donorEmail}
                onChange={(e) => setDonorEmail(e.target.value)}
                className="w-full h-10 rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground/40 outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-all duration-150"
              />
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3 text-emerald-500/60" /> Tax-deductible receipt sent here
              </p>
            </div>
          </div>

          {/* Cover fees — matches campaign type card style */}
          <div>
            <label className="text-sm font-medium text-slate-600 dark:text-slate-400 block mb-2">Processing fees</label>
            <button
              type="button"
              data-selected={coverFees ? '' : undefined}
              onClick={() => setCoverFees(!coverFees)}
              className={cn(
                'w-full text-left rounded-xl border-2 p-3.5 transition-all duration-200 cursor-pointer',
                'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50',
                coverFees
                  ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30'
                  : 'border-slate-200 dark:border-slate-700 hover:border-emerald-400 dark:hover:border-emerald-600'
              )}
            >
              <div className="flex items-center gap-3">
                <div className={cn(
                  'flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 transition-all duration-200',
                  coverFees ? 'border-emerald-500 bg-emerald-500' : 'border-slate-300 dark:border-slate-600'
                )}>
                  {coverFees && <Check className="h-3 w-3 text-white" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 leading-tight">Cover processing fees</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Add ~{formatCurrency(feeCents / 100)} so 100% reaches the cause
                  </p>
                </div>
              </div>
            </button>
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setStep('amount')}
              className="flex-1 flex items-center justify-center gap-2 rounded-lg h-10 border border-input bg-background text-sm font-medium text-foreground hover:bg-accent hover:text-accent-foreground transition-all duration-150"
            >
              <ArrowRight className="h-4 w-4 rotate-180" /> Back
            </button>
            <button
              type="button"
              onClick={handleInfoNext}
              disabled={loadingIntent || !donorEmail}
              className={cn(
                'flex-1 flex items-center justify-center gap-2 rounded-lg h-10 text-sm font-semibold text-primary-foreground transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed',
                loadingIntent ? 'bg-primary/70' : 'bg-primary hover:bg-primary/90 active:scale-[0.98]'
              )}
            >
              {loadingIntent ? (
                <>
                  <svg className="h-3.5 w-3.5 animate-spin" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="opacity-25" />
                    <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                  </svg>
                  Setting up...
                </>
              ) : (
                <>Continue <ArrowRight className="ml-1 h-4 w-4" /></>
              )}
            </button>
          </div>
        </div>
      )}

      {/* ---- PAYMENT STEP ---- */}
      {step === 'payment' && clientSecret && (
        <Elements
          stripe={getStripe(stripeAccountId)}
          options={{
            clientSecret,
            appearance: {
              theme: 'stripe',
              variables: {
                colorPrimary: 'hsl(213, 73%, 28%)',
                borderRadius: '8px',
                fontFamily: '"Inter", system-ui, -apple-system, sans-serif',
                spacingUnit: '4px',
                colorBackground: 'hsl(0, 0%, 100%)',
                colorText: 'hsl(215, 28%, 9%)',
                colorDanger: 'hsl(0, 70%, 55%)',
              },
              rules: {
                '.Input': {
                  borderColor: 'hsl(214, 14%, 88%)',
                  boxShadow: 'none',
                  padding: '10px 12px',
                },
                '.Input:focus': {
                  borderColor: 'hsl(213, 73%, 28%)',
                  boxShadow: '0 0 0 2px hsla(213, 73%, 28%, 0.1)',
                },
                '.Label': {
                  fontWeight: '500',
                  fontSize: '11px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                  marginBottom: '6px',
                },
              },
            },
          }}
        >
          <StripePaymentForm
            amountCents={amountCents}
            campaignName={campaign.name}
            onSuccess={() => { fireConfetti(); setStep('success'); }}
            onBack={() => setStep('info')}
          />
        </Elements>
      )}
    </div>
  );
}

// ===== Recent Donors =====

function RecentDonorsList({ donors }: { donors: RecentDonor[] }) {
  if (!donors.length) return null;

  const initials = (name: string) => {
    if (name === 'Anonymous') return '?';
    return name.charAt(0).toUpperCase();
  };

  const palette = [
    'bg-primary/10 text-primary',
    'bg-rose-500/10 text-rose-600 dark:text-rose-400',
    'bg-amber-500/10 text-amber-600 dark:text-amber-400',
    'bg-sky-500/10 text-sky-600 dark:text-sky-400',
    'bg-violet-500/10 text-violet-600 dark:text-violet-400',
    'bg-teal-500/10 text-teal-600 dark:text-teal-400',
  ];

  return (
    <div>
      {donors.slice(0, 8).map((donor, i) => (
        <div
          key={i}
          className="group flex items-center gap-3 py-2.5 px-1 border-b border-border/50 last:border-0 hover:bg-muted/20 rounded transition-all duration-150"
        >
          <div className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold', palette[i % palette.length])}>
            {initials(donor.displayName)}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground truncate">{donor.displayName}</p>
            <p className="text-[11px] text-muted-foreground">{relativeTime(donor.createdAt)}</p>
          </div>
          <span className="text-sm font-semibold text-foreground tabular-nums">{formatCurrency(donor.amount)}</span>
        </div>
      ))}
    </div>
  );
}

// ===== Main Campaign View =====

function CampaignView({ campaign, slug }: { campaign: CampaignData; slug: string }) {
  const [copied, setCopied] = useState(false);
  const [donors, setDonors] = useState<RecentDonor[]>([]);
  const [todayCount, setTodayCount] = useState(0);

  const raised = campaign.raisedAmount ?? 0;
  const goal = campaign.goalAmount;
  const pct = goal && goal > 0 ? Math.min(Math.round((raised / goal) * 100), 100) : null;
  const days = daysRemaining(campaign.endDate);
  const pageUrl = `${APP_URL}/c/${slug}`;

  const urgencyMessage = useMemo(() => {
    if (days !== null && days <= 3 && days > 0) return `Only ${days} day${days !== 1 ? 's' : ''} left!`;
    if (pct !== null && pct >= 90 && pct < 100) return `${100 - pct}% to go — so close!`;
    if (pct !== null && pct >= 75) return `${pct}% funded — help us cross the finish line`;
    return null;
  }, [days, pct]);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`${API_BASE}/public/campaigns/${slug}/recent-donors`);
        if (!res.ok) return;
        const json = await res.json();
        const data = json.data ?? json;
        setDonors(data.donors ?? []);
        setTodayCount(data.todayCount ?? 0);
      } catch { }
    }
    load();
    const id = setInterval(load, 30000);
    return () => clearInterval(id);
  }, [slug]);

  function handleCopy() {
    navigator.clipboard.writeText(pageUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="min-h-screen bg-background">
      <CampaignJsonLd campaign={campaign} />

      {/* ===== Hero ===== */}
      <div className="relative">
        {campaign.imageUrl ? (
          <div className="relative w-full" style={{ height: 'clamp(240px, 40vw, 400px)' }}>
            <Image src={campaign.imageUrl} alt={campaign.name} fill className="object-cover" priority />
            <div className="absolute inset-0 bg-gradient-to-t from-background via-background/30 to-transparent" />
          </div>
        ) : (
          <div className="w-full relative overflow-hidden" style={{ height: 'clamp(100px, 18vw, 180px)' }}>
            <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-muted/50 to-transparent" />
            <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)', backgroundSize: '22px 22px' }} />
          </div>
        )}
      </div>

      {/* ===== Content ===== */}
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 -mt-8 relative z-10 pb-20">
        <div className="flex flex-col gap-6 lg:flex-row lg:gap-8">

          {/* ===== LEFT COLUMN ===== */}
          <div className="min-w-0 flex-1 space-y-6">

            {/* Org header */}
            <div className="flex items-center gap-3">
              {campaign.orgLogo ? (
                <Image src={campaign.orgLogo} alt={campaign.orgName ?? ''} width={40} height={40} className="rounded-lg object-cover ring-1 ring-border" />
              ) : (
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted border border-border">
                  <Building2 className="h-5 w-5 text-muted-foreground" />
                </div>
              )}
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-foreground">{campaign.orgName ?? 'Organization'}</span>
                  {campaign.isVerified && (
                    <div className="flex items-center gap-1 rounded-full bg-primary/10 border border-primary/20 px-2 py-0.5">
                      <CheckCircle2 className="h-3 w-3 text-primary" />
                      <span className="text-[10px] font-semibold uppercase tracking-[0.04em] text-primary">Verified</span>
                    </div>
                  )}
                </div>
                {campaign.ein && (
                  <p className="flex items-center gap-1 text-[11px] text-muted-foreground mt-0.5">
                    <Shield className="h-2.5 w-2.5" /> EIN {campaign.ein} · Tax-deductible
                  </p>
                )}
              </div>
            </div>

            {/* Title */}
            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl leading-[1.2]">
              {campaign.name}
            </h1>

            {/* ===== Progress block ===== */}
            {goal ? (
              <div className="rounded-lg border border-border bg-card p-5 space-y-4">
                <div className="space-y-3">
                  <div className="flex items-baseline justify-between">
                    <p className="text-[22px] font-semibold tabular-nums text-foreground tracking-tight">
                      <AnimatedValue to={raised} prefix="$" />
                    </p>
                    <p className="text-sm text-muted-foreground">
                      of <span className="font-semibold text-foreground">{formatCurrency(goal)}</span>
                    </p>
                  </div>

                  <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="absolute inset-y-0 left-0 rounded-full bg-primary transition-all duration-[2s] ease-out"
                      style={{ width: `${pct ?? 0}%` }}
                    />
                  </div>

                  <div className="flex items-center gap-4 text-[12px] text-muted-foreground">
                    {pct !== null && (
                      <span className="font-semibold text-primary tabular-nums">{pct}%</span>
                    )}
                    {campaign.donorCount != null && campaign.donorCount > 0 && (
                      <span className="flex items-center gap-1">
                        <Users className="h-3 w-3" />
                        <strong className="text-foreground tabular-nums">{campaign.donorCount.toLocaleString()}</strong> donors
                      </span>
                    )}
                    {days !== null && days > 0 && (
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        <strong className="text-foreground tabular-nums">{days}</strong> days left
                      </span>
                    )}
                  </div>
                </div>

                {urgencyMessage && (
                  <div className="flex items-center gap-2 rounded-lg bg-amber-500/10 border border-amber-500/15 px-3 py-2">
                    <TrendingUp className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                    <span className="text-sm font-medium text-amber-600 dark:text-amber-400">{urgencyMessage}</span>
                  </div>
                )}

                {days !== null && days === 0 && (
                  <p className="text-sm font-medium text-muted-foreground">This campaign has ended.</p>
                )}
              </div>
            ) : (
              (raised > 0 || (campaign.donorCount ?? 0) > 0) && (
                <div className="flex gap-3">
                  {raised > 0 && (
                    <div className="flex-1 rounded-lg border border-border border-l-[3px] border-l-primary bg-card px-4 py-3.5">
                      <p className="text-[22px] font-semibold tabular-nums text-foreground"><AnimatedValue to={raised} prefix="$" /></p>
                      <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-[0.04em] mt-0.5">raised so far</p>
                    </div>
                  )}
                  {(campaign.donorCount ?? 0) > 0 && (
                    <div className="flex-1 rounded-lg border border-border border-l-[3px] border-l-emerald-500 bg-card px-4 py-3.5">
                      <p className="text-[22px] font-semibold tabular-nums text-foreground"><AnimatedValue to={campaign.donorCount!} /></p>
                      <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-[0.04em] mt-0.5">generous donors</p>
                    </div>
                  )}
                </div>
              )
            )}

            {/* ===== Story ===== */}
            {campaign.description && (
              <div className="space-y-2">
                <h2 className="text-[15px] font-semibold text-foreground">About this campaign</h2>
                <div className="text-sm leading-[1.7] text-muted-foreground whitespace-pre-wrap">
                  {campaign.description}
                </div>
              </div>
            )}

            {/* ===== Recent Donors ===== */}
            {donors.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="text-[15px] font-semibold text-foreground">Recent supporters</h2>
                  {todayCount > 0 && (
                    <div className="flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/15 px-2.5 py-1">
                      <span className="relative flex h-1.5 w-1.5">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      </span>
                      <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">{todayCount} today</span>
                    </div>
                  )}
                </div>
                <div className="rounded-lg border border-border bg-card p-3">
                  <RecentDonorsList donors={donors} />
                </div>
              </div>
            )}

            {/* ===== Share ===== */}
            <div className="rounded-lg border border-border bg-card p-4 space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Share this campaign</h3>
                <p className="text-[11px] text-muted-foreground mt-0.5">Help us reach more people</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground hover:bg-muted/50 transition-all duration-150"
                >
                  {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                  {copied ? 'Copied!' : 'Copy link'}
                </button>
                <a
                  href={`https://x.com/intent/tweet?text=${encodeURIComponent(campaign.name)}&url=${encodeURIComponent(pageUrl)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground hover:bg-muted/50 transition-all duration-150"
                >
                  <ExternalLink className="h-3 w-3" /> Twitter / X
                </a>
                <a
                  href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(pageUrl)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground hover:bg-muted/50 transition-all duration-150"
                >
                  <ExternalLink className="h-3 w-3" /> Facebook
                </a>
                <a
                  href={`mailto:?subject=${encodeURIComponent(`Support ${campaign.name}`)}&body=${encodeURIComponent(`Check out this campaign: ${pageUrl}`)}`}
                  className="flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground hover:bg-muted/50 transition-all duration-150"
                >
                  <Mail className="h-3 w-3" /> Email
                </a>
              </div>
            </div>
          </div>

          {/* ===== RIGHT COLUMN — DONATION FORM ===== */}
          <div className="w-full lg:w-[380px] lg:shrink-0">
            <div className="lg:sticky lg:top-4">
              <div className="rounded-lg border border-border bg-card p-5">
                <DonationSidebar
                  slug={slug}
                  campaign={campaign}
                  donationTiers={campaign.donationTiers}
                  todayCount={todayCount}
                />
              </div>

              {donors.length >= 3 && (
                <div className="flex items-center justify-center gap-2 py-3">
                  <div className="flex -space-x-1.5">
                    {donors.slice(0, 4).map((d, i) => (
                      <div
                        key={i}
                        className={cn(
                          'flex h-6 w-6 items-center justify-center rounded-full text-[9px] font-semibold ring-2 ring-background',
                          ['bg-primary/10 text-primary', 'bg-rose-500/10 text-rose-600', 'bg-amber-500/10 text-amber-600', 'bg-sky-500/10 text-sky-600'][i % 4]
                        )}
                      >
                        {d.displayName === 'Anonymous' ? '?' : d.displayName.charAt(0).toUpperCase()}
                      </div>
                    ))}
                  </div>
                  <span className="text-[11px] text-muted-foreground">
                    {donors.length}+ donated recently
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile sticky CTA */}
        <div className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-background/95 backdrop-blur-sm border-t border-border px-4 py-3" style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}>
          <a
            href="#donate"
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 h-10 text-sm font-semibold text-primary-foreground"
          >
            <Heart className="h-4 w-4" /> Donate now
          </a>
        </div>

        {/* Footer */}
        <div className="mt-12 border-t border-border pt-5 text-center text-[11px] text-muted-foreground space-y-1">
          <p>Powered by <span className="font-semibold text-foreground">DonorLens</span></p>
          <p>All donations are secure and encrypted.{campaign.ein && ` Tax-deductible (EIN: ${campaign.ein}).`}</p>
        </div>
      </div>
    </div>
  );
}

// ===== Skeleton =====

export function CampaignSkeleton() {
  return (
    <div className="min-h-screen bg-background">
      <div className="h-[320px] w-full bg-muted/30 animate-pulse" />
      <div className="mx-auto max-w-5xl px-4 -mt-8 relative z-10 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:gap-8">
          <div className="flex-1 space-y-6">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-muted animate-pulse" />
              <div className="space-y-1.5">
                <div className="h-3.5 w-24 rounded bg-muted animate-pulse" />
                <div className="h-2.5 w-16 rounded bg-muted/70 animate-pulse" />
              </div>
            </div>
            <div className="h-8 w-3/4 rounded bg-muted animate-pulse" />
            <div className="rounded-lg border border-border bg-card p-5 space-y-3">
              <div className="h-7 w-40 rounded bg-muted animate-pulse" />
              <div className="h-2.5 w-full rounded-full bg-muted animate-pulse" />
              <div className="flex gap-3">
                <div className="h-3 w-12 rounded bg-muted animate-pulse" />
                <div className="h-3 w-20 rounded bg-muted animate-pulse" />
              </div>
            </div>
            <div className="space-y-2">
              <div className="h-4 w-32 rounded bg-muted animate-pulse" />
              <div className="h-3 w-full rounded bg-muted/60 animate-pulse" />
              <div className="h-3 w-5/6 rounded bg-muted/60 animate-pulse" />
              <div className="h-3 w-2/3 rounded bg-muted/60 animate-pulse" />
            </div>
          </div>
          <div className="w-full lg:w-[380px]">
            <div className="rounded-lg border border-border bg-card p-5 space-y-4">
              <div className="h-[3px] w-full rounded-full bg-muted animate-pulse" />
              <div className="flex items-center justify-between">
                <div className="h-4 w-28 rounded bg-muted animate-pulse" />
                <div className="h-5 w-16 rounded-full bg-muted animate-pulse" />
              </div>
              <div className="grid grid-cols-4 gap-2">{[0, 1, 2, 3].map(i => <div key={i} className="h-10 rounded-lg bg-muted animate-pulse" />)}</div>
              <div className="h-10 rounded-lg bg-muted animate-pulse" />
              <div className="h-10 rounded-lg bg-primary/10 animate-pulse" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ===== Not Found =====

function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 text-center bg-background">
      <div className="space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-lg bg-muted border border-border">
          <Heart className="h-6 w-6 text-muted-foreground" />
        </div>
        <h1 className="text-lg font-semibold text-foreground">Campaign not found</h1>
        <p className="max-w-xs text-sm text-muted-foreground">
          This campaign may have ended or the link may be incorrect.
        </p>
      </div>
    </main>
  );
}

// ===== Inner =====

function CampaignPageInner({ slug }: { slug: string }) {
  const paramCampaign = useParamCampaign();
  const { data: apiCampaign, isLoading } = usePublicCampaignQuery(paramCampaign ? '' : slug);

  const campaign: CampaignData | null =
    paramCampaign ??
    (apiCampaign
      ? {
        name: apiCampaign.name,
        slug: apiCampaign.slug,
        description: apiCampaign.description,
        goalAmount: Number(apiCampaign.goalAmount) || undefined,
        raisedAmount: Number(apiCampaign.raisedAmount) || undefined,
        donorCount: apiCampaign.donorCount,
        startDate: apiCampaign.startDate,
        endDate: apiCampaign.endDate,
        imageUrl: apiCampaign.imageUrl,
        orgName: (apiCampaign as any).orgName,
        orgLogo: (apiCampaign as any).orgLogo,
        isVerified: (apiCampaign as any).isVerified,
        ein: (apiCampaign as any).ein,
        donationTiers: apiCampaign.donationTiers ?? null,
      }
      : null);

  if (!paramCampaign && isLoading) return <CampaignSkeleton />;
  if (!campaign) return <NotFound />;
  return <CampaignView campaign={campaign} slug={slug} />;
}

// ===== Export =====

export default function CampaignPageClient({ slug }: { slug: string }) {
  return (
    <Suspense fallback={<CampaignSkeleton />}>
      <CampaignPageInner slug={slug} />
    </Suspense>
  );
}
