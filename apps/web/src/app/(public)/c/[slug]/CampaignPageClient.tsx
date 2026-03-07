'use client';

import { Suspense, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import Image from 'next/image';
import { usePublicCampaignQuery } from '@dl/api';
import type { Stripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { paymentApi } from '@dl/api';
import {
  Heart,
  Calendar,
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
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Summary pill */}
      <div className="flex items-center justify-between rounded-xl bg-gradient-to-r from-primary/[0.04] to-primary/[0.08] border border-primary/10 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
            <Heart className="h-4 w-4 text-primary" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground leading-none">Donating to</p>
            <p className="text-sm font-semibold text-foreground mt-0.5 leading-none">{campaignName}</p>
          </div>
        </div>
        <span className="text-lg font-bold tabular-nums text-primary">{formatCurrency(amountCents / 100)}</span>
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <PaymentElement onLoadError={() => setErrorMsg('Unable to load payment form. Please refresh and try again.')} />
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl bg-destructive/5 border border-destructive/20 p-3 text-sm text-destructive">
          <XCircle className="h-4 w-4 shrink-0" />
          {errorMsg}
        </div>
      )}

      <div className="flex gap-2.5">
        <button
          type="button"
          onClick={onBack}
          disabled={status === 'processing'}
          className="flex items-center gap-1.5 rounded-xl border border-border bg-card px-4 py-3 text-sm font-medium text-muted-foreground hover:bg-muted/50 transition-all disabled:opacity-50"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="submit"
          disabled={!stripe || !elements || status === 'processing'}
          className={cn(
            'flex-1 relative flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold text-white transition-all disabled:cursor-not-allowed overflow-hidden',
            status === 'processing'
              ? 'bg-primary/70'
              : 'bg-primary hover:brightness-110 active:scale-[0.98] shadow-[0_1px_2px_rgba(0,0,0,0.1),0_4px_12px_rgba(0,0,0,0.08)]'
          )}
        >
          {status === 'processing' ? (
            <>
              <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="opacity-25" />
                <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
              Processing securely...
            </>
          ) : (
            <>
              <Lock className="h-3.5 w-3.5" />
              Complete donation
            </>
          )}
        </button>
      </div>

      <div className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground/70">
        <Lock className="h-2.5 w-2.5" />
        <span>Secured by Stripe with 256-bit encryption</span>
      </div>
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
  recentDonors,
}: {
  slug: string;
  campaign: CampaignData;
  donationTiers?: DonationTier[] | null;
  todayCount: number;
  recentDonors: RecentDonor[];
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

  // Estimated processing fee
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

  // Scroll form into view on step change
  useEffect(() => {
    if (step !== 'amount') {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [step]);

  // ---- SUCCESS ----
  if (step === 'success') {
    return (
      <div ref={formRef} className="space-y-6 py-2">
        {/* Celebration header */}
        <div className="text-center space-y-4">
          <div className="relative mx-auto w-20 h-20">
            {/* Ripple rings */}
            <div className="absolute inset-0 rounded-full bg-success/10 animate-[ping_2s_ease-out_infinite]" />
            <div className="absolute inset-2 rounded-full bg-success/15 animate-[ping_2s_ease-out_0.3s_infinite]" />
            <div className="relative w-20 h-20 rounded-full bg-gradient-to-br from-success/20 to-success/5 border border-success/20 flex items-center justify-center">
              <CheckCircle2 className="h-9 w-9 text-success" />
            </div>
          </div>
          <div>
            <h2 className="text-xl font-bold text-foreground tracking-tight">Thank you for your generosity</h2>
            <p className="text-sm text-muted-foreground mt-1.5 max-w-[280px] mx-auto leading-relaxed">
              Your <span className="font-semibold text-foreground">{formatCurrency(amountCents / 100)}</span> donation to {campaign.name} has been confirmed.
            </p>
          </div>
        </div>

        {donorEmail && (
          <div className="flex items-center gap-3 rounded-xl bg-muted/40 border border-border/60 px-4 py-3">
            <Mail className="h-4 w-4 text-muted-foreground shrink-0" />
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Receipt sent to</p>
              <p className="text-sm font-medium text-foreground truncate">{donorEmail}</p>
            </div>
          </div>
        )}

        {/* Donate again */}
        <button
          type="button"
          onClick={() => setStep('amount')}
          className="w-full flex items-center justify-center gap-2 rounded-xl border border-primary/20 bg-primary/[0.04] px-4 py-3 text-sm font-semibold text-primary hover:bg-primary/[0.08] transition-all"
        >
          <Heart className="h-4 w-4" /> Make another donation
        </button>

        {/* Share */}
        <div className="space-y-2.5">
          <p className="text-xs font-medium text-center text-muted-foreground">
            Sharing multiplies your impact
          </p>
          <div className="grid grid-cols-3 gap-2">
            <a
              href={`https://x.com/intent/tweet?text=${encodeURIComponent(`I just donated to ${campaign.name}! Join me:`)}&url=${encodeURIComponent(pageUrl)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 rounded-lg border border-border bg-card py-2.5 text-xs font-medium text-foreground hover:bg-muted/50 transition-colors"
            >
              <ExternalLink className="h-3 w-3" /> Share
            </a>
            <a
              href={`mailto:?subject=${encodeURIComponent(`Support ${campaign.name}`)}&body=${encodeURIComponent(`I just donated and wanted to share: ${pageUrl}`)}`}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-border bg-card py-2.5 text-xs font-medium text-foreground hover:bg-muted/50 transition-colors"
            >
              <Mail className="h-3 w-3" /> Email
            </a>
            <button
              onClick={() => { navigator.clipboard.writeText(pageUrl); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-border bg-card py-2.5 text-xs font-medium text-foreground hover:bg-muted/50 transition-colors"
            >
              {copied ? <Check className="h-3 w-3 text-success" /> : <Copy className="h-3 w-3" />}
              {copied ? 'Copied!' : 'Link'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={formRef} id="donate" className="space-y-5">

      {/* Step indicator — thin elegant bar */}
      <div className="flex gap-1">
        {(['amount', 'info', 'payment'] as DonationStep[]).map((s, i) => {
          const stepIndex = ['amount', 'info', 'payment'].indexOf(step);
          return (
            <div
              key={s}
              className={cn(
                'h-[3px] flex-1 rounded-full transition-all duration-500',
                i <= stepIndex ? 'bg-primary' : 'bg-border/60'
              )}
            />
          );
        })}
      </div>

      {/* ---- AMOUNT STEP ---- */}
      {step === 'amount' && (
        <div className="space-y-5">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[17px] font-bold text-foreground tracking-tight">Choose your gift</h2>
              <p className="text-xs text-muted-foreground mt-0.5">Select or enter an amount</p>
            </div>
            {todayCount > 0 && (
              <div className="flex items-center gap-1.5 rounded-full bg-success/8 border border-success/15 px-2.5 py-1">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-success" />
                </span>
                <span className="text-[11px] font-semibold text-success tabular-nums">{todayCount} today</span>
              </div>
            )}
          </div>

          {/* Tiers or presets */}
          {hasTiers ? (
            <div className="space-y-2">
              {donationTiers.map((tier) => {
                const isSelected = !useCustom && selectedAmount === tier.amount;
                return (
                  <button
                    key={tier.amount}
                    type="button"
                    onClick={() => { setSelectedAmount(tier.amount); setUseCustom(false); }}
                    className={cn(
                      'group w-full rounded-xl border p-3.5 text-left transition-all duration-200',
                      isSelected
                        ? 'border-primary bg-primary/[0.04] ring-1 ring-primary/20'
                        : 'border-border hover:border-primary/30 hover:bg-muted/30'
                    )}
                  >
                    <div className="flex items-center gap-3">
                      {tier.emoji && (
                        <span className={cn(
                          'text-xl transition-transform duration-200',
                          isSelected && 'scale-110'
                        )}>{tier.emoji}</span>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-sm font-semibold text-foreground">{tier.name}</span>
                          <span className={cn(
                            'text-base font-bold tabular-nums transition-colors',
                            isSelected ? 'text-primary' : 'text-foreground'
                          )}>
                            ${tier.amount}
                          </span>
                        </div>
                        {tier.description && (
                          <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{tier.description}</p>
                        )}
                      </div>
                      {/* Selection indicator */}
                      <div className={cn(
                        'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-200',
                        isSelected
                          ? 'border-primary bg-primary'
                          : 'border-border/80 group-hover:border-primary/40'
                      )}>
                        {isSelected && <Check className="h-3 w-3 text-primary-foreground" />}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-2">
              {presets.map((amt) => {
                const isSelected = !useCustom && selectedAmount === amt;
                return (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => { setSelectedAmount(amt); setUseCustom(false); }}
                    className={cn(
                      'relative rounded-xl border py-3 text-center font-semibold tabular-nums transition-all duration-200',
                      isSelected
                        ? 'border-primary bg-primary/[0.06] text-primary ring-1 ring-primary/20'
                        : 'border-border text-foreground hover:border-primary/30 hover:bg-muted/30'
                    )}
                  >
                    <span className="text-[15px]">${amt}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Custom amount */}
          <div
            className={cn(
              'rounded-xl border transition-all duration-200 overflow-hidden',
              useCustom
                ? 'border-primary ring-1 ring-primary/20 bg-primary/[0.03]'
                : 'border-border hover:border-primary/30'
            )}
          >
            <button
              type="button"
              onClick={() => setUseCustom(true)}
              className="w-full flex items-center gap-3 px-4 py-3 text-left"
            >
              <div className={cn(
                'flex h-8 w-8 items-center justify-center rounded-lg transition-colors',
                useCustom ? 'bg-primary/10' : 'bg-muted'
              )}>
                <DollarSign className={cn('h-4 w-4', useCustom ? 'text-primary' : 'text-muted-foreground')} />
              </div>
              {useCustom ? (
                <div className="flex-1 flex items-center gap-1">
                  <span className="text-lg font-bold text-foreground">$</span>
                  <input
                    autoFocus
                    type="number"
                    min="0.50"
                    step="1"
                    placeholder="0"
                    value={customAmount}
                    onChange={(e) => setCustomAmount(e.target.value)}
                    onClick={(e) => e.stopPropagation()}
                    className="flex-1 bg-transparent text-lg font-bold text-foreground placeholder:text-muted-foreground/30 outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>
              ) : (
                <span className="text-sm text-muted-foreground">Custom amount</span>
              )}
            </button>
          </div>

          {/* Impact line */}
          {impactLine && canProceed && (
            <div className="flex items-center justify-center gap-1.5 py-0.5">
              <Sparkles className="h-3 w-3 text-warning" />
              <span className="text-xs font-medium text-muted-foreground italic">{impactLine}</span>
            </div>
          )}

          {/* CTA */}
          <button
            type="button"
            onClick={handleAmountNext}
            disabled={!canProceed}
            className={cn(
              'group w-full flex items-center justify-center gap-2.5 rounded-xl px-6 py-4 text-[15px] font-semibold transition-all duration-200 disabled:opacity-30 disabled:cursor-not-allowed overflow-hidden relative',
              canProceed
                ? 'bg-primary text-primary-foreground shadow-[0_1px_3px_rgba(0,0,0,0.1),0_6px_16px_rgba(0,0,0,0.1)] hover:shadow-[0_2px_4px_rgba(0,0,0,0.12),0_8px_24px_rgba(0,0,0,0.14)] active:scale-[0.98]'
                : 'bg-muted text-muted-foreground'
            )}
          >
            <Heart className={cn('h-4.5 w-4.5 transition-transform duration-300', canProceed && 'group-hover:scale-110')} />
            <span>Donate{canProceed ? ` ${formatCurrency(currentAmountCents / 100)}` : ''}</span>
            <ArrowRight className={cn('h-4 w-4 transition-transform duration-300', canProceed && 'group-hover:translate-x-0.5')} />
          </button>

          {/* Trust signals */}
          <div className="flex items-center justify-center gap-4 text-[11px] text-muted-foreground/60">
            <span className="flex items-center gap-1"><Shield className="h-3 w-3" /> Secure</span>
            <span className="flex items-center gap-1"><Lock className="h-3 w-3" /> Encrypted</span>
            {campaign.ein && <span>Tax-deductible</span>}
          </div>
        </div>
      )}

      {/* ---- INFO STEP ---- */}
      {step === 'info' && (
        <div className="space-y-5">
          <div>
            <h2 className="text-[17px] font-bold text-foreground tracking-tight">Your information</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Just a few details for your <span className="font-semibold text-primary">{formatCurrency(amountCents / 100)}</span> donation
            </p>
          </div>

          {intentError && (
            <div className="flex items-center gap-2 rounded-xl bg-destructive/5 border border-destructive/20 p-3 text-sm text-destructive">
              <XCircle className="h-4 w-4 shrink-0" />
              {intentError}
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-foreground mb-1.5">
                Full name <span className="text-muted-foreground font-normal">(optional)</span>
              </label>
              <input
                type="text"
                autoComplete="name"
                placeholder="Jane Smith"
                value={donorName}
                onChange={(e) => setDonorName(e.target.value)}
                className="w-full rounded-xl border border-input bg-card px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/40 outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 transition-all"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-foreground mb-1.5">
                Email address <span className="text-destructive">*</span>
              </label>
              <input
                required
                type="email"
                autoComplete="email"
                placeholder="jane@example.com"
                value={donorEmail}
                onChange={(e) => setDonorEmail(e.target.value)}
                className="w-full rounded-xl border border-input bg-card px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/40 outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 transition-all"
              />
              <p className="text-[11px] text-muted-foreground mt-1.5 flex items-center gap-1">
                <Lock className="h-2.5 w-2.5" /> We'll send your tax-deductible receipt here
              </p>
            </div>
          </div>

          {/* Cover fees toggle */}
          <button
            type="button"
            onClick={() => setCoverFees(!coverFees)}
            className={cn(
              'w-full flex items-center gap-3 rounded-xl border p-3.5 text-left transition-all duration-200',
              coverFees
                ? 'border-primary/30 bg-primary/[0.04]'
                : 'border-border hover:border-primary/20'
            )}
          >
            <div className={cn(
              'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-all duration-200',
              coverFees ? 'border-primary bg-primary' : 'border-border'
            )}>
              {coverFees && <Check className="h-3 w-3 text-primary-foreground" />}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-foreground">Cover processing fees</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Add ~{formatCurrency(feeCents / 100)} so 100% of your gift reaches the cause
              </p>
            </div>
            <Heart className={cn('h-4 w-4 shrink-0 transition-colors', coverFees ? 'text-primary' : 'text-muted-foreground/40')} />
          </button>

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => setStep('amount')}
              className="flex items-center gap-1.5 rounded-xl border border-border bg-card px-4 py-3 text-sm font-medium text-muted-foreground hover:bg-muted/50 transition-all"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleInfoNext}
              disabled={loadingIntent || !donorEmail}
              className={cn(
                'flex-1 flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold text-primary-foreground transition-all disabled:opacity-40 disabled:cursor-not-allowed',
                loadingIntent
                  ? 'bg-primary/70'
                  : 'bg-primary hover:brightness-110 active:scale-[0.98] shadow-[0_1px_2px_rgba(0,0,0,0.1),0_4px_12px_rgba(0,0,0,0.08)]'
              )}
            >
              {loadingIntent ? (
                <>
                  <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="opacity-25" />
                    <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                  </svg>
                  Setting up...
                </>
              ) : (
                <>Continue to payment <ArrowRight className="h-4 w-4" /></>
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
                borderRadius: '10px',
                fontFamily: '"Inter", system-ui, -apple-system, sans-serif',
                spacingUnit: '4px',
                colorBackground: 'hsl(0, 0%, 100%)',
                colorText: 'hsl(214, 45%, 12%)',
                colorDanger: 'hsl(0, 70%, 60%)',
              },
              rules: {
                '.Input': {
                  borderColor: 'hsl(214, 25%, 88%)',
                  boxShadow: 'none',
                  padding: '12px 16px',
                },
                '.Input:focus': {
                  borderColor: 'hsl(213, 73%, 28%)',
                  boxShadow: '0 0 0 2px hsla(213, 73%, 28%, 0.1)',
                },
                '.Label': {
                  fontWeight: '500',
                  fontSize: '12px',
                  marginBottom: '6px',
                },
              },
            },
          }}
        >
          <StripePaymentForm
            amountCents={amountCents}
            campaignName={campaign.name}
            onSuccess={() => setStep('success')}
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
    'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400',
    'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
    'bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400',
    'bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400',
    'bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400',
  ];

  return (
    <div>
      {donors.slice(0, 8).map((donor, i) => (
        <div
          key={i}
          className="flex items-center gap-3 py-2.5 border-b border-border/40 last:border-0"
        >
          <div className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold', palette[i % palette.length])}>
            {initials(donor.displayName)}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground truncate">{donor.displayName}</p>
            <p className="text-[11px] text-muted-foreground">{relativeTime(donor.createdAt)}</p>
          </div>
          <span className="text-sm font-bold text-foreground tabular-nums">{formatCurrency(donor.amount)}</span>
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
      } catch {}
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
          <div className="relative w-full" style={{ height: 'clamp(240px, 40vw, 420px)' }}>
            <Image
              src={campaign.imageUrl}
              alt={campaign.name}
              fill
              className="object-cover"
              priority
            />
            <div className="absolute inset-0 bg-gradient-to-t from-background via-background/20 to-transparent" />
          </div>
        ) : (
          <div
            className="w-full relative overflow-hidden"
            style={{ height: 'clamp(120px, 20vw, 200px)' }}
          >
            <div className="absolute inset-0 bg-gradient-to-br from-primary/15 via-primary/5 to-transparent" />
            <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)', backgroundSize: '24px 24px' }} />
          </div>
        )}
      </div>

      {/* ===== Content ===== */}
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 -mt-8 relative z-10 pb-20">
        <div className="flex flex-col gap-8 lg:flex-row">

          {/* ===== LEFT COLUMN ===== */}
          <div className="min-w-0 flex-1 space-y-8">

            {/* Org header */}
            <div className="flex items-center gap-3">
              {campaign.orgLogo ? (
                <Image src={campaign.orgLogo} alt={campaign.orgName ?? ''} width={44} height={44} className="rounded-xl object-cover ring-2 ring-background shadow-sm" />
              ) : (
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-muted ring-2 ring-background shadow-sm">
                  <Building2 className="h-5 w-5 text-muted-foreground" />
                </div>
              )}
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-semibold text-foreground">{campaign.orgName ?? 'Organization'}</span>
                  {campaign.isVerified && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-success/10 border border-success/20 px-1.5 py-0.5 text-[10px] font-semibold text-success">
                      <CheckCircle2 className="h-2.5 w-2.5" /> Verified
                    </span>
                  )}
                </div>
                {campaign.ein && <p className="text-[11px] text-muted-foreground">EIN {campaign.ein} · Tax-deductible</p>}
              </div>
            </div>

            {/* Title */}
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl lg:text-[2rem] leading-[1.2]">
              {campaign.name}
            </h1>

            {/* ===== Progress block ===== */}
            {goal ? (
              <div className="rounded-2xl border border-border bg-card p-6 space-y-5">
                <div className="space-y-3">
                  <div className="flex items-baseline justify-between">
                    <p className="text-3xl font-bold tabular-nums text-foreground tracking-tight">
                      <AnimatedValue to={raised} prefix="$" />
                    </p>
                    <p className="text-sm text-muted-foreground">
                      of <span className="font-semibold text-foreground">{formatCurrency(goal)}</span>
                    </p>
                  </div>

                  {/* Progress bar */}
                  <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="absolute inset-y-0 left-0 rounded-full bg-primary transition-all duration-[2s] ease-out"
                      style={{ width: `${pct ?? 0}%` }}
                    />
                  </div>

                  {/* Stats row */}
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    {pct !== null && (
                      <span className="font-semibold text-primary tabular-nums">{pct}% funded</span>
                    )}
                    {campaign.donorCount != null && campaign.donorCount > 0 && (
                      <span className="flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        <strong className="text-foreground tabular-nums">{campaign.donorCount.toLocaleString()}</strong> donors
                      </span>
                    )}
                    {days !== null && days > 0 && (
                      <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        <strong className="text-foreground tabular-nums">{days}</strong> days left
                      </span>
                    )}
                  </div>
                </div>

                {urgencyMessage && (
                  <div className="flex items-center gap-2 rounded-lg bg-warning/8 border border-warning/15 px-3 py-2">
                    <TrendingUp className="h-3.5 w-3.5 text-warning" />
                    <span className="text-sm font-medium text-warning">{urgencyMessage}</span>
                  </div>
                )}

                {days !== null && days === 0 && (
                  <p className="text-sm font-medium text-muted-foreground">This campaign has ended.</p>
                )}
              </div>
            ) : (
              (raised > 0 || (campaign.donorCount ?? 0) > 0) && (
                <div className="flex gap-4">
                  {raised > 0 && (
                    <div className="flex-1 rounded-2xl border border-border bg-card p-5">
                      <p className="text-2xl font-bold tabular-nums text-foreground"><AnimatedValue to={raised} prefix="$" /></p>
                      <p className="text-xs text-muted-foreground mt-1">raised so far</p>
                    </div>
                  )}
                  {(campaign.donorCount ?? 0) > 0 && (
                    <div className="flex-1 rounded-2xl border border-border bg-card p-5">
                      <p className="text-2xl font-bold tabular-nums text-foreground"><AnimatedValue to={campaign.donorCount!} /></p>
                      <p className="text-xs text-muted-foreground mt-1">generous donors</p>
                    </div>
                  )}
                </div>
              )
            )}

            {/* ===== Story ===== */}
            {campaign.description && (
              <div className="space-y-3">
                <h2 className="text-lg font-bold text-foreground">About this campaign</h2>
                <div className="text-[15px] leading-[1.8] text-muted-foreground whitespace-pre-wrap">
                  {campaign.description}
                </div>
              </div>
            )}

            {/* ===== Recent Donors ===== */}
            {donors.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-foreground">Recent supporters</h2>
                  {todayCount > 0 && (
                    <div className="flex items-center gap-1.5 rounded-full bg-success/8 border border-success/15 px-2.5 py-1">
                      <span className="relative flex h-1.5 w-1.5">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
                        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-success" />
                      </span>
                      <span className="text-[11px] font-semibold text-success tabular-nums">{todayCount} today</span>
                    </div>
                  )}
                </div>
                <div className="rounded-2xl border border-border bg-card p-4">
                  <RecentDonorsList donors={donors} />
                </div>
              </div>
            )}

            {/* ===== Share ===== */}
            <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Share this campaign</h3>
                <p className="text-xs text-muted-foreground mt-0.5">Help us reach more people</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground hover:bg-muted/50 transition-colors"
                >
                  {copied ? <Check className="h-3 w-3 text-success" /> : <Copy className="h-3 w-3" />}
                  {copied ? 'Copied!' : 'Copy link'}
                </button>
                <a
                  href={`https://x.com/intent/tweet?text=${encodeURIComponent(campaign.name)}&url=${encodeURIComponent(pageUrl)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground hover:bg-muted/50 transition-colors"
                >
                  <ExternalLink className="h-3 w-3" /> Twitter / X
                </a>
                <a
                  href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(pageUrl)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground hover:bg-muted/50 transition-colors"
                >
                  <ExternalLink className="h-3 w-3" /> Facebook
                </a>
                <a
                  href={`mailto:?subject=${encodeURIComponent(`Support ${campaign.name}`)}&body=${encodeURIComponent(`Check out this campaign: ${pageUrl}`)}`}
                  className="flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground hover:bg-muted/50 transition-colors"
                >
                  <Mail className="h-3 w-3" /> Email
                </a>
              </div>
            </div>
          </div>

          {/* ===== RIGHT COLUMN — DONATION FORM ===== */}
          <div className="w-full lg:w-[400px] lg:shrink-0">
            <div className="lg:sticky lg:top-6 space-y-4">
              <div className="rounded-2xl border border-border bg-card shadow-[0_1px_3px_rgba(0,0,0,0.04),0_4px_16px_rgba(0,0,0,0.04)] p-6">
                <DonationSidebar
                  slug={slug}
                  campaign={campaign}
                  donationTiers={campaign.donationTiers}
                  todayCount={todayCount}
                  recentDonors={donors}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Mobile sticky CTA */}
        <div className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-background/95 backdrop-blur-sm border-t border-border px-4 py-3" style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}>
          <a
            href="#donate"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3.5 text-[15px] font-semibold text-primary-foreground shadow-[0_2px_8px_rgba(0,0,0,0.12)]"
          >
            <Heart className="h-4 w-4" /> Donate now
          </a>
        </div>

        {/* Footer */}
        <div className="mt-16 border-t border-border pt-6 text-center text-xs text-muted-foreground space-y-1">
          <p>Powered by <span className="font-semibold text-foreground">DonorLens</span></p>
          <p>All donations are secure and encrypted. {campaign.ein && `Tax-deductible (EIN: ${campaign.ein}).`}</p>
        </div>
      </div>
    </div>
  );
}

// ===== Skeleton =====

export function CampaignSkeleton() {
  return (
    <div className="min-h-screen bg-background">
      <div className="h-[340px] w-full animate-pulse bg-muted" />
      <div className="mx-auto max-w-5xl px-4 -mt-8 relative z-10 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-8 lg:flex-row">
          <div className="flex-1 space-y-6">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-xl bg-muted animate-pulse" />
              <div className="space-y-1.5">
                <div className="h-3 w-24 rounded bg-muted animate-pulse" />
                <div className="h-2 w-16 rounded bg-muted animate-pulse" />
              </div>
            </div>
            <div className="h-9 w-3/4 rounded-lg bg-muted animate-pulse" />
            <div className="h-36 rounded-2xl border border-border bg-card animate-pulse" />
            <div className="space-y-2">
              <div className="h-5 w-24 rounded bg-muted animate-pulse" />
              <div className="h-3 w-full rounded bg-muted animate-pulse" />
              <div className="h-3 w-5/6 rounded bg-muted animate-pulse" />
              <div className="h-3 w-2/3 rounded bg-muted animate-pulse" />
            </div>
          </div>
          <div className="w-full lg:w-[400px]">
            <div className="rounded-2xl border border-border bg-card p-6 space-y-4 animate-pulse">
              <div className="h-[3px] w-full rounded-full bg-muted" />
              <div className="flex items-center justify-between">
                <div className="h-5 w-32 rounded bg-muted" />
                <div className="h-5 w-16 rounded-full bg-muted" />
              </div>
              <div className="grid grid-cols-4 gap-2">{[0,1,2,3].map(i => <div key={i} className="h-12 rounded-xl bg-muted" />)}</div>
              <div className="h-12 rounded-xl bg-muted" />
              <div className="h-14 rounded-xl bg-primary/20" />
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
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-muted">
          <Heart className="h-7 w-7 text-muted-foreground" />
        </div>
        <h1 className="text-xl font-bold text-foreground">Campaign not found</h1>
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
