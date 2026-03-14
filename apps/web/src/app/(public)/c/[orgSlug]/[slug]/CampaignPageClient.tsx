'use client';

import { Suspense, useState, useEffect, useMemo, useRef, useCallback } from 'react';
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
  Calendar,
  Target,
  Zap,
} from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';
import { formatCurrency, formatDate } from '@/lib/format';
import { useBranding } from '@/providers/BrandingProvider';

// ===== Stripe =====

const STRIPE_KEY = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
const stripeCache = new Map<string, Promise<Stripe | null>>();
function getStripe(connectedAccountId?: string | null) {
  if (!STRIPE_KEY) return Promise.resolve(null);
  const key = connectedAccountId ?? '__platform__';
  if (!stripeCache.has(key)) {
    stripeCache.set(
      key,
      import('@stripe/stripe-js').then((m) =>
        m.loadStripe(
          STRIPE_KEY,
          connectedAccountId ? { stripeAccount: connectedAccountId } : undefined
        )
      )
    );
  }
  return stripeCache.get(key)!;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

// ===== Types =====

interface DonationTier {
  name: string;
  amount: number;
  description?: string;
  emoji?: string;
}

export interface CampaignData {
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

// ===== Spinner =====

function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cn('animate-spin', className)} viewBox="0 0 24 24" fill="none">
      <circle
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        className="opacity-25"
      />
      <path
        d="M12 2a10 10 0 0 1 10 10"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

// ===== Animated Counter =====

function AnimatedValue({
  to,
  prefix = '',
  className,
}: {
  to: number;
  prefix?: string;
  className?: string;
}) {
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
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}

// ===== Confetti =====

async function fireConfetti() {
  try {
    const confetti = (await import('canvas-confetti')).default;
    const end = Date.now() + 2500;
    const colors = ['#34d399', '#60a5fa', '#fbbf24', '#f472b6', '#a78bfa'];
    (function frame() {
      confetti({ particleCount: 4, angle: 60, spread: 55, origin: { x: 0, y: 0.7 }, colors });
      confetti({ particleCount: 4, angle: 120, spread: 55, origin: { x: 1, y: 0.7 }, colors });
      if (Date.now() < end) requestAnimationFrame(frame);
    })();
  } catch {}
}

// ===== Live Badge =====

function LiveBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <div
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums"
      style={{
        backgroundColor: 'rgba(16, 185, 129, 0.1)',
        color: '#059669',
        border: '1px solid rgba(16, 185, 129, 0.15)',
      }}
    >
      <span className="relative flex h-1.5 w-1.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
      </span>
      {count} today
    </div>
  );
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
    if (!stripe || !elements || status === 'processing') return;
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
    <form onSubmit={handleSubmit} className="space-y-4">
      <div
        className="rounded-lg p-4"
        style={{
          backgroundColor: 'var(--brand-bg-light)',
          border: '1px solid color-mix(in srgb, var(--brand-text) 8%, transparent)',
        }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-lg"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--brand-primary) 12%, transparent)',
              }}
            >
              <Heart className="h-4 w-4" style={{ color: 'var(--brand-primary)' }} />
            </div>
            <div>
              <p
                className="text-xs font-medium uppercase tracking-wider"
                style={{ color: 'var(--brand-text-muted)' }}
              >
                Donating to
              </p>
              <p className="text-sm font-semibold" style={{ color: 'var(--brand-text)' }}>
                {campaignName}
              </p>
            </div>
          </div>
          <span className="text-2xl font-bold tabular-nums" style={{ color: 'var(--brand-text)' }}>
            {formatCurrency(amountCents / 100)}
          </span>
        </div>
      </div>

      <div
        className="rounded-lg border p-4"
        style={{
          borderColor: 'color-mix(in srgb, var(--brand-text) 10%, transparent)',
          backgroundColor: 'var(--brand-bg)',
        }}
      >
        <PaymentElement
          onLoadError={() =>
            setErrorMsg('Unable to load payment form. Please refresh and try again.')
          }
        />
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3">
          <p className="text-sm font-medium text-red-700 flex items-center gap-2">
            <XCircle className="h-4 w-4 shrink-0" /> {errorMsg}
          </p>
        </div>
      )}

      <div className="flex gap-3">
        <button
          type="button"
          onClick={onBack}
          disabled={status === 'processing'}
          className="flex-1 flex items-center justify-center gap-2 h-10 text-sm font-medium transition-all duration-200 disabled:opacity-50"
          style={{
            borderRadius: 'var(--brand-radius)',
            border: '1px solid color-mix(in srgb, var(--brand-text) 15%, transparent)',
            color: 'var(--brand-text)',
            backgroundColor: 'transparent',
          }}
        >
          <ChevronLeft className="h-4 w-4" /> Back
        </button>
        <button
          type="submit"
          disabled={!stripe || !elements || status === 'processing'}
          className="flex-[2] flex items-center justify-center gap-2 h-10 text-sm font-semibold text-white transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
          style={{
            borderRadius: 'var(--brand-radius)',
            backgroundColor:
              status === 'processing'
                ? 'color-mix(in srgb, var(--brand-primary) 70%, transparent)'
                : 'var(--brand-primary)',
          }}
          onMouseEnter={(e) => {
            if (status !== 'processing')
              e.currentTarget.style.backgroundColor = 'var(--brand-primary-hover)';
          }}
          onMouseLeave={(e) => {
            if (status !== 'processing')
              e.currentTarget.style.backgroundColor = 'var(--brand-primary)';
          }}
        >
          {status === 'processing' ? (
            <>
              <Spinner className="h-4 w-4" /> Processing...
            </>
          ) : (
            <>
              <Lock className="h-4 w-4" /> Complete donation
            </>
          )}
        </button>
      </div>

      <p
        className="text-center text-xs flex items-center justify-center gap-1.5"
        style={{ color: 'var(--brand-text-muted)' }}
      >
        <Shield className="h-3 w-3" /> Secured by Stripe &middot; 256-bit encryption
      </p>
    </form>
  );
}

// ===== Donation Form =====

type DonationStep = 'amount' | 'info' | 'payment' | 'success';

function DonationCard({
  orgSlug,
  slug,
  campaign,
  donationTiers,
  todayCount,
}: {
  orgSlug: string;
  slug: string;
  campaign: CampaignData;
  donationTiers?: DonationTier[] | null;
  todayCount: number;
}) {
  const branding = useBranding();
  const searchParams = useSearchParams();
  const hasTiers = donationTiers && donationTiers.length > 0;
  const presets = useMemo(
    () => smartPresets(campaign.goalAmount, campaign.raisedAmount),
    [campaign.goalAmount, campaign.raisedAmount]
  );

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

  const pageUrl = `${APP_URL}/c/${orgSlug}/${slug}`;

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
      const result = await paymentApi.createPublicDonationIntent(orgSlug, slug, {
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
      const fieldErrors = err.details?.fieldErrors as
        | Array<{ field: string; message: string }>
        | undefined;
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

  const stepIndex = ['amount', 'info', 'payment'].indexOf(step);

  // ---- SUCCESS ----
  if (step === 'success') {
    return (
      <div ref={formRef} className="space-y-4">
        <div className="text-center space-y-4 py-4">
          <div className="relative mx-auto w-16 h-16">
            <div
              className="absolute inset-0 rounded-full animate-[ping_3s_ease-out_infinite]"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--brand-primary) 10%, transparent)',
              }}
            />
            <div
              className="absolute -inset-3 rounded-full animate-[pulse_2s_ease-in-out_infinite]"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--brand-primary) 5%, transparent)',
              }}
            />
            <div
              className="relative w-16 h-16 rounded-full flex items-center justify-center"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--brand-primary) 10%, transparent)',
                border: '1px solid color-mix(in srgb, var(--brand-primary) 20%, transparent)',
              }}
            >
              <CheckCircle2 className="h-8 w-8" style={{ color: 'var(--brand-primary)' }} />
            </div>
          </div>
          <div>
            <h2 className="text-xl font-bold" style={{ color: 'var(--brand-text)' }}>
              Thank you!
            </h2>
            <p
              className="text-sm mt-2 max-w-[300px] mx-auto leading-relaxed"
              style={{ color: 'var(--brand-text-muted)' }}
            >
              Your{' '}
              <span className="font-bold" style={{ color: 'var(--brand-text)' }}>
                {formatCurrency(amountCents / 100)}
              </span>{' '}
              donation to{' '}
              <span className="font-semibold" style={{ color: 'var(--brand-text)' }}>
                {campaign.name}
              </span>{' '}
              is making a real difference.
            </p>
          </div>
        </div>

        {donorEmail && (
          <div
            className="flex items-center gap-3 rounded-lg p-3.5"
            style={{
              backgroundColor: 'var(--brand-bg-light)',
              border: '1px solid color-mix(in srgb, var(--brand-text) 8%, transparent)',
            }}
          >
            <div
              className="flex h-9 w-9 items-center justify-center rounded-lg shrink-0"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--brand-primary) 12%, transparent)',
              }}
            >
              <Mail className="h-4 w-4" style={{ color: 'var(--brand-primary)' }} />
            </div>
            <div className="min-w-0">
              <p
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--brand-text-muted)' }}
              >
                Receipt sent to
              </p>
              <p className="text-sm font-medium truncate" style={{ color: 'var(--brand-text)' }}>
                {donorEmail}
              </p>
            </div>
          </div>
        )}

        <div className="space-y-2.5">
          <p
            className="text-xs font-semibold text-center uppercase tracking-wider"
            style={{ color: 'var(--brand-text-muted)' }}
          >
            Share &amp; multiply your impact
          </p>
          <div className="grid grid-cols-4 gap-2">
            {[
              {
                label: 'Copy',
                icon: copied ? (
                  <Check className="h-4 w-4" style={{ color: '#059669' }} />
                ) : (
                  <Copy className="h-4 w-4" />
                ),
                onClick: () => {
                  navigator.clipboard.writeText(pageUrl);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                },
              },
              {
                label: 'X',
                icon: <ExternalLink className="h-4 w-4" />,
                href: `https://x.com/intent/tweet?text=${encodeURIComponent(`I just donated to ${campaign.name}! Join me:`)}&url=${encodeURIComponent(pageUrl)}`,
              },
              {
                label: 'Facebook',
                icon: <Share2 className="h-4 w-4" />,
                href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(pageUrl)}`,
              },
              {
                label: 'Email',
                icon: <Mail className="h-4 w-4" />,
                href: `mailto:?subject=${encodeURIComponent(`Support ${campaign.name}`)}&body=${encodeURIComponent(`I just donated and wanted to share: ${pageUrl}`)}`,
              },
            ].map((item) => {
              const cls =
                'flex flex-col items-center justify-center gap-1.5 rounded-md py-2 text-xs font-medium transition-all duration-200';
              const style: React.CSSProperties = {
                color: 'var(--brand-text)',
                border: '1px solid color-mix(in srgb, var(--brand-text) 10%, transparent)',
                backgroundColor: 'transparent',
              };
              if (item.href) {
                return (
                  <a
                    key={item.label}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cls}
                    style={style}
                  >
                    {item.icon}
                    {item.label}
                  </a>
                );
              }
              return (
                <button key={item.label} onClick={item.onClick} className={cls} style={style}>
                  {item.icon}
                  {copied && item.label === 'Copy' ? 'Copied!' : item.label}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setStep('amount');
            setCopied(false);
          }}
          className="w-full flex items-center justify-center gap-2 h-10 text-sm font-semibold transition-all duration-200"
          style={{
            borderRadius: 'var(--brand-radius)',
            color: 'var(--brand-primary)',
            border: '1px solid color-mix(in srgb, var(--brand-primary) 25%, transparent)',
            backgroundColor: 'color-mix(in srgb, var(--brand-primary) 5%, transparent)',
          }}
        >
          <Heart className="h-4 w-4" /> Make another donation
        </button>
      </div>
    );
  }

  return (
    <div ref={formRef} id="donate" className="space-y-4">
      {/* Step indicator */}
      <div className="flex gap-1.5">
        {(['amount', 'info', 'payment'] as DonationStep[]).map((s, i) => (
          <div
            key={s}
            className="h-1 flex-1 rounded-full transition-all duration-500"
            style={{
              backgroundColor:
                i <= stepIndex
                  ? 'var(--brand-primary)'
                  : 'color-mix(in srgb, var(--brand-text) 10%, transparent)',
            }}
          />
        ))}
      </div>

      {/* ---- AMOUNT STEP ---- */}
      {step === 'amount' && (
        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between">
              <h3
                className="text-lg font-bold tracking-tight"
                style={{ color: 'var(--brand-text)' }}
              >
                Choose your gift
              </h3>
              {todayCount > 0 && <LiveBadge count={todayCount} />}
            </div>
            <p className="text-sm mt-0.5" style={{ color: 'var(--brand-text-muted)' }}>
              Select an amount or enter your own.
            </p>
          </div>

          {hasTiers ? (
            <div className="grid grid-cols-2 gap-2">
              {donationTiers.map((tier) => {
                const isSelected = !useCustom && selectedAmount === tier.amount;
                return (
                  <button
                    key={tier.amount}
                    type="button"
                    onClick={() => {
                      setSelectedAmount(tier.amount);
                      setUseCustom(false);
                    }}
                    className="text-left rounded-lg p-3 transition-all duration-200 cursor-pointer relative group"
                    style={{
                      border: isSelected
                        ? '1.5px solid var(--brand-primary)'
                        : '1px solid color-mix(in srgb, var(--brand-text) 10%, transparent)',
                      backgroundColor: isSelected
                        ? 'color-mix(in srgb, var(--brand-primary) 6%, transparent)'
                        : 'transparent',
                    }}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        {tier.emoji && <span className="text-lg">{tier.emoji}</span>}
                        <p
                          className="text-lg font-semibold tabular-nums"
                          style={{
                            color: isSelected ? 'var(--brand-primary)' : 'var(--brand-text)',
                          }}
                        >
                          ${tier.amount}
                        </p>
                      </div>
                      {isSelected && (
                        <div
                          className="flex h-5 w-5 items-center justify-center rounded-full"
                          style={{ backgroundColor: 'var(--brand-primary)' }}
                        >
                          <Check className="h-3 w-3 text-white" />
                        </div>
                      )}
                    </div>
                    <p className="text-xs mt-1" style={{ color: 'var(--brand-text-muted)' }}>
                      {tier.name}
                    </p>
                    {tier.description && (
                      <p className="text-xs mt-0.5" style={{ color: 'var(--brand-text-muted)' }}>
                        {tier.description}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {presets.map((amt) => {
                const isSelected = !useCustom && selectedAmount === amt;
                const tierLabel =
                  amt >= 250
                    ? 'Major gift'
                    : amt >= 100
                      ? 'Generous gift'
                      : amt >= 50
                        ? 'Standard gift'
                        : 'Starter gift';
                return (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => {
                      setSelectedAmount(amt);
                      setUseCustom(false);
                    }}
                    className="text-left rounded-lg p-3 transition-all duration-200 cursor-pointer"
                    style={{
                      border: isSelected
                        ? '1.5px solid var(--brand-primary)'
                        : '1px solid color-mix(in srgb, var(--brand-text) 10%, transparent)',
                      backgroundColor: isSelected
                        ? 'color-mix(in srgb, var(--brand-primary) 6%, transparent)'
                        : 'transparent',
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <p
                        className="text-lg font-semibold tabular-nums"
                        style={{ color: isSelected ? 'var(--brand-primary)' : 'var(--brand-text)' }}
                      >
                        ${amt}
                      </p>
                      {isSelected && (
                        <div
                          className="flex h-5 w-5 items-center justify-center rounded-full"
                          style={{ backgroundColor: 'var(--brand-primary)' }}
                        >
                          <Check className="h-3 w-3 text-white" />
                        </div>
                      )}
                    </div>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--brand-text-muted)' }}>
                      {tierLabel}
                    </p>
                  </button>
                );
              })}
            </div>
          )}

          {/* Custom amount */}
          <div>
            <label
              className="text-xs font-semibold uppercase tracking-wider block mb-2"
              style={{ color: 'var(--brand-text-muted)' }}
            >
              Or enter a custom amount
            </label>
            <div className="relative">
              <div
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold"
                style={{ color: 'var(--brand-text-muted)' }}
              >
                $
              </div>
              <input
                type="number"
                min="0.50"
                step="1"
                placeholder="0.00"
                value={useCustom ? customAmount : ''}
                onFocus={() => setUseCustom(true)}
                onChange={(e) => {
                  setUseCustom(true);
                  setCustomAmount(e.target.value);
                }}
                className="w-full h-10 rounded-lg pl-8 pr-4 text-sm font-medium outline-none transition-all duration-200 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                style={{
                  border: useCustom
                    ? '1.5px solid var(--brand-primary)'
                    : '1px solid color-mix(in srgb, var(--brand-text) 10%, transparent)',
                  backgroundColor: useCustom
                    ? 'color-mix(in srgb, var(--brand-primary) 4%, transparent)'
                    : 'transparent',
                  color: 'var(--brand-text)',
                }}
              />
            </div>
          </div>

          {impactLine && canProceed && (
            <div className="flex items-center justify-center gap-2 py-1">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              <span className="text-xs font-medium" style={{ color: 'var(--brand-text-muted)' }}>
                {impactLine}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={handleAmountNext}
            disabled={!canProceed}
            className="w-full flex items-center justify-center gap-2 h-10 text-sm font-semibold text-white transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98]"
            style={{
              borderRadius: 'var(--brand-radius)',
              backgroundColor: canProceed
                ? 'var(--brand-primary)'
                : 'color-mix(in srgb, var(--brand-text) 20%, transparent)',
            }}
            onMouseEnter={(e) => {
              if (canProceed) e.currentTarget.style.backgroundColor = 'var(--brand-primary-hover)';
            }}
            onMouseLeave={(e) => {
              if (canProceed) e.currentTarget.style.backgroundColor = 'var(--brand-primary)';
            }}
          >
            Donate{canProceed ? ` ${formatCurrency(currentAmountCents / 100)}` : ''}{' '}
            <ArrowRight className="ml-1 h-4 w-4" />
          </button>

          <div
            className="flex items-center justify-center gap-5 text-xs"
            style={{ color: 'color-mix(in srgb, var(--brand-text-muted) 60%, transparent)' }}
          >
            <span className="flex items-center gap-1">
              <Shield className="h-3 w-3" /> Secure
            </span>
            <span className="flex items-center gap-1">
              <Lock className="h-3 w-3" /> Encrypted
            </span>
            {campaign.ein && <span>Tax-deductible</span>}
          </div>
        </div>
      )}

      {/* ---- INFO STEP ---- */}
      {step === 'info' && (
        <div className="space-y-4">
          <div>
            <h3 className="text-lg font-bold tracking-tight" style={{ color: 'var(--brand-text)' }}>
              Your information
            </h3>
            <p className="text-sm mt-0.5" style={{ color: 'var(--brand-text-muted)' }}>
              A few details for your{' '}
              <span className="font-bold" style={{ color: 'var(--brand-primary)' }}>
                {formatCurrency(amountCents / 100)}
              </span>{' '}
              donation.
            </p>
          </div>

          {intentError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3">
              <p className="text-sm font-medium text-red-700 flex items-center gap-2">
                <XCircle className="h-4 w-4 shrink-0" /> {intentError}
              </p>
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label
                className="text-xs font-semibold uppercase tracking-wider block mb-2"
                style={{ color: 'var(--brand-text-muted)' }}
              >
                Full name <span style={{ opacity: 0.5 }}>(optional)</span>
              </label>
              <input
                type="text"
                autoComplete="name"
                placeholder="Jane Smith"
                value={donorName}
                onChange={(e) => setDonorName(e.target.value)}
                className="w-full h-10 rounded-lg px-4 text-sm font-medium outline-none transition-all duration-200"
                style={{
                  border: '1px solid color-mix(in srgb, var(--brand-text) 10%, transparent)',
                  backgroundColor: 'transparent',
                  color: 'var(--brand-text)',
                }}
                onFocus={(e) => (e.currentTarget.style.borderColor = 'var(--brand-primary)')}
                onBlur={(e) =>
                  (e.currentTarget.style.borderColor =
                    'color-mix(in srgb, var(--brand-text) 10%, transparent)')
                }
              />
            </div>
            <div>
              <label
                className="text-xs font-semibold uppercase tracking-wider block mb-2"
                style={{ color: 'var(--brand-text-muted)' }}
              >
                Email address <span className="text-red-500">*</span>
              </label>
              <input
                required
                type="email"
                autoComplete="email"
                placeholder="jane@example.com"
                value={donorEmail}
                onChange={(e) => setDonorEmail(e.target.value)}
                className="w-full h-10 rounded-lg px-4 text-sm font-medium outline-none transition-all duration-200"
                style={{
                  border: '1px solid color-mix(in srgb, var(--brand-text) 10%, transparent)',
                  backgroundColor: 'transparent',
                  color: 'var(--brand-text)',
                }}
                onFocus={(e) => (e.currentTarget.style.borderColor = 'var(--brand-primary)')}
                onBlur={(e) =>
                  (e.currentTarget.style.borderColor =
                    'color-mix(in srgb, var(--brand-text) 10%, transparent)')
                }
              />
              <p
                className="text-xs mt-2 flex items-center gap-1.5"
                style={{ color: 'var(--brand-text-muted)' }}
              >
                <CheckCircle2 className="h-3 w-3" style={{ color: '#059669' }} /> Tax-deductible
                receipt sent here
              </p>
            </div>
          </div>

          {/* Cover fees */}
          <button
            type="button"
            onClick={() => setCoverFees(!coverFees)}
            className="w-full text-left rounded-lg p-3 transition-all duration-200 cursor-pointer"
            style={{
              border: coverFees
                ? '1.5px solid var(--brand-primary)'
                : '1px solid color-mix(in srgb, var(--brand-text) 10%, transparent)',
              backgroundColor: coverFees
                ? 'color-mix(in srgb, var(--brand-primary) 6%, transparent)'
                : 'transparent',
            }}
          >
            <div className="flex items-center gap-3">
              <div
                className={cn(
                  'flex h-5 w-5 shrink-0 items-center justify-center rounded transition-all duration-200'
                )}
                style={{
                  border: coverFees
                    ? '1.5px solid var(--brand-primary)'
                    : '1px solid color-mix(in srgb, var(--brand-text) 25%, transparent)',
                  backgroundColor: coverFees ? 'var(--brand-primary)' : 'transparent',
                  borderRadius: '4px',
                }}
              >
                {coverFees && <Check className="h-3 w-3 text-white" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold" style={{ color: 'var(--brand-text)' }}>
                  Cover processing fees
                </p>
                <p className="text-xs mt-0.5" style={{ color: 'var(--brand-text-muted)' }}>
                  Add ~{formatCurrency(feeCents / 100)} so 100% reaches the cause
                </p>
              </div>
            </div>
          </button>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setStep('amount')}
              className="flex-1 flex items-center justify-center gap-2 h-10 text-sm font-medium transition-all duration-200"
              style={{
                borderRadius: 'var(--brand-radius)',
                border: '1px solid color-mix(in srgb, var(--brand-text) 15%, transparent)',
                color: 'var(--brand-text)',
              }}
            >
              <ChevronLeft className="h-4 w-4" /> Back
            </button>
            <button
              type="button"
              onClick={handleInfoNext}
              disabled={loadingIntent || !donorEmail}
              className="flex-[2] flex items-center justify-center gap-2 h-10 text-sm font-semibold text-white transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98]"
              style={{
                borderRadius: 'var(--brand-radius)',
                backgroundColor: loadingIntent
                  ? 'color-mix(in srgb, var(--brand-primary) 70%, transparent)'
                  : 'var(--brand-primary)',
              }}
              onMouseEnter={(e) => {
                if (!loadingIntent)
                  e.currentTarget.style.backgroundColor = 'var(--brand-primary-hover)';
              }}
              onMouseLeave={(e) => {
                if (!loadingIntent) e.currentTarget.style.backgroundColor = 'var(--brand-primary)';
              }}
            >
              {loadingIntent ? (
                <>
                  <Spinner className="h-4 w-4" /> Setting up...
                </>
              ) : (
                <>
                  Continue <ArrowRight className="ml-1 h-4 w-4" />
                </>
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
                colorPrimary: branding.primaryColor,
                borderRadius: '6px',
                fontFamily: `'${branding.fontFamily}', system-ui, -apple-system, sans-serif`,
                spacingUnit: '4px',
                colorBackground: '#ffffff',
                colorText: '#1a1a2e',
                colorDanger: '#dc2626',
              },
              rules: {
                '.Input': {
                  borderColor: '#e2e8f0',
                  boxShadow: 'none',
                  padding: '12px 14px',
                },
                '.Input:focus': {
                  borderColor: branding.primaryColor,
                  boxShadow: `0 0 0 2px ${branding.primaryColor}20`,
                },
                '.Label': {
                  fontWeight: '600',
                  fontSize: '11px',
                  textTransform: 'uppercase' as const,
                  letterSpacing: '0.06em',
                  marginBottom: '8px',
                },
              },
            },
          }}
        >
          <StripePaymentForm
            amountCents={amountCents}
            campaignName={campaign.name}
            onSuccess={() => {
              fireConfetti();
              setStep('success');
            }}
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
    { bg: 'rgba(99, 102, 241, 0.1)', text: '#6366f1' },
    { bg: 'rgba(244, 63, 94, 0.1)', text: '#f43f5e' },
    { bg: 'rgba(245, 158, 11, 0.1)', text: '#f59e0b' },
    { bg: 'rgba(14, 165, 233, 0.1)', text: '#0ea5e9' },
    { bg: 'rgba(168, 85, 247, 0.1)', text: '#a855f7' },
    { bg: 'rgba(20, 184, 166, 0.1)', text: '#14b8a6' },
  ];

  return (
    <div className="space-y-1">
      {donors.slice(0, 8).map((donor, i) => (
        <div
          key={i}
          className="flex items-center gap-3 py-2.5 px-2 rounded-lg transition-all duration-150"
          style={{
            borderBottom:
              i < Math.min(donors.length, 8) - 1
                ? '1px solid color-mix(in srgb, var(--brand-text) 6%, transparent)'
                : 'none',
          }}
        >
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold"
            style={{
              backgroundColor: palette[i % palette.length].bg,
              color: palette[i % palette.length].text,
            }}
          >
            {initials(donor.displayName)}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate" style={{ color: 'var(--brand-text)' }}>
              {donor.displayName}
            </p>
            <p className="text-xs" style={{ color: 'var(--brand-text-muted)' }}>
              {relativeTime(donor.createdAt)}
            </p>
          </div>
          <span className="text-sm font-bold tabular-nums" style={{ color: 'var(--brand-text)' }}>
            {formatCurrency(donor.amount)}
          </span>
        </div>
      ))}
    </div>
  );
}

// ===== Main Campaign View =====

function CampaignView({
  campaign,
  orgSlug,
  slug,
}: {
  campaign: CampaignData;
  orgSlug: string;
  slug: string;
}) {
  const branding = useBranding();
  const [copied, setCopied] = useState(false);
  const [donors, setDonors] = useState<RecentDonor[]>([]);
  const [todayCount, setTodayCount] = useState(0);
  const [showMobileCta, setShowMobileCta] = useState(false);

  const raised = campaign.raisedAmount ?? 0;
  const goal = campaign.goalAmount;
  const pct = goal && goal > 0 ? Math.min(Math.round((raised / goal) * 100), 100) : null;
  const days = daysRemaining(campaign.endDate);
  const pageUrl = `${APP_URL}/c/${orgSlug}/${slug}`;

  const urgencyMessage = useMemo(() => {
    if (days !== null && days <= 3 && days > 0)
      return `Only ${days} day${days !== 1 ? 's' : ''} left!`;
    if (pct !== null && pct >= 90 && pct < 100) return `${100 - pct}% to go — so close!`;
    if (pct !== null && pct >= 75) return `${pct}% funded — help us cross the finish line`;
    return null;
  }, [days, pct]);

  // Fetch recent donors with polling
  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`${API_BASE}/public/campaigns/${orgSlug}/${slug}/recent-donors`);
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
  }, [orgSlug, slug]);

  // Mobile sticky CTA visibility
  useEffect(() => {
    const donateSection = document.getElementById('donate');
    if (!donateSection) return;
    const observer = new IntersectionObserver(
      ([entry]) => setShowMobileCta(!entry.isIntersecting),
      { threshold: 0.1 }
    );
    observer.observe(donateSection);
    return () => observer.disconnect();
  }, []);

  function handleCopy() {
    navigator.clipboard.writeText(pageUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const descriptionParagraphs = campaign.description?.split(/\n\n+/).filter(Boolean) ?? [];

  return (
    <div
      className="min-h-screen"
      style={{ backgroundColor: 'var(--brand-bg)', fontFamily: 'var(--brand-font)' }}
    >
      <CampaignJsonLd campaign={campaign} />

      {/* ===== Hero ===== */}
      <div className="relative">
        {campaign.imageUrl ? (
          <div className="relative w-full" style={{ height: 'clamp(280px, 45vw, 480px)' }}>
            <Image
              src={campaign.imageUrl}
              alt={campaign.name}
              fill
              className="object-cover"
              priority
              sizes="100vw"
            />
            {/* Cinematic gradient overlay */}
            <div
              className="absolute inset-0"
              style={{
                background: `linear-gradient(to top, var(--brand-bg) 0%, color-mix(in srgb, var(--brand-bg) 80%, transparent) 30%, color-mix(in srgb, var(--brand-bg) 20%, transparent) 60%, transparent 100%)`,
              }}
            />
            {/* Org badge floating on hero */}
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 w-full max-w-[1120px] px-4 sm:px-6 lg:px-8">
              <div className="flex items-center gap-3">
                {campaign.orgLogo ? (
                  <div
                    className="h-10 w-12 rounded-lg overflow-hidden ring-2 shadow-lg"
                    style={
                      {
                        '--tw-ring-color': 'color-mix(in srgb, var(--brand-bg) 50%, transparent)',
                      } as React.CSSProperties
                    }
                  >
                    <Image
                      src={campaign.orgLogo}
                      alt={campaign.orgName ?? ''}
                      width={48}
                      height={48}
                      className="object-cover w-full h-full"
                    />
                  </div>
                ) : (
                  <div
                    className="flex h-10 w-12 items-center justify-center rounded-lg shadow-lg"
                    style={{
                      backgroundColor: 'var(--brand-bg-light)',
                      border: '1px solid color-mix(in srgb, var(--brand-text) 10%, transparent)',
                    }}
                  >
                    <Building2 className="h-6 w-6" style={{ color: 'var(--brand-text-muted)' }} />
                  </div>
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className="text-sm font-bold drop-shadow-sm"
                      style={{ color: 'var(--brand-text)' }}
                    >
                      {campaign.orgName ?? 'Organization'}
                    </span>
                    {campaign.isVerified && (
                      <div
                        className="flex items-center gap-1 rounded-full px-2 py-0.5 backdrop-blur-sm"
                        style={{
                          backgroundColor:
                            'color-mix(in srgb, var(--brand-primary) 15%, transparent)',
                          border:
                            '1px solid color-mix(in srgb, var(--brand-primary) 25%, transparent)',
                        }}
                      >
                        <CheckCircle2
                          className="h-3 w-3"
                          style={{ color: 'var(--brand-primary)' }}
                        />
                        <span
                          className="text-xs font-bold uppercase tracking-wider"
                          style={{ color: 'var(--brand-primary)' }}
                        >
                          Verified
                        </span>
                      </div>
                    )}
                  </div>
                  {campaign.ein && (
                    <p
                      className="flex items-center gap-1 text-xs mt-0.5"
                      style={{ color: 'var(--brand-text-muted)' }}
                    >
                      <Shield className="h-2.5 w-2.5" /> EIN {campaign.ein} &middot; Tax-deductible
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Elegant abstract gradient hero when no cover image */
          <div
            className="w-full relative overflow-hidden"
            style={{ height: 'clamp(120px, 20vw, 200px)' }}
          >
            <div
              className="absolute inset-0"
              style={{
                background: `
                radial-gradient(ellipse 80% 60% at 20% 40%, color-mix(in srgb, var(--brand-primary) 15%, transparent), transparent),
                radial-gradient(ellipse 60% 80% at 80% 60%, color-mix(in srgb, var(--brand-secondary) 10%, transparent), transparent),
                linear-gradient(135deg, var(--brand-bg) 0%, var(--brand-bg-light) 100%)
              `,
              }}
            />
            {/* Subtle grain texture */}
            <div
              className="absolute inset-0 opacity-[0.03]"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)',
                backgroundSize: '24px 24px',
                color: 'var(--brand-text)',
              }}
            />
            {/* Animated mesh line */}
            <div
              className="absolute bottom-0 left-0 right-0 h-px"
              style={{
                background: `linear-gradient(90deg, transparent 0%, var(--brand-primary) 50%, transparent 100%)`,
                opacity: 0.15,
              }}
            />
            {/* Bottom gradient fade */}
            <div
              className="absolute inset-x-0 bottom-0 h-20"
              style={{ background: `linear-gradient(to top, var(--brand-bg), transparent)` }}
            />
            {/* Org badge */}
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 w-full max-w-[1120px] px-4 sm:px-6 lg:px-8">
              <div className="flex items-center gap-3">
                {campaign.orgLogo ? (
                  <div
                    className="h-11 w-11 rounded-lg overflow-hidden ring-1"
                    style={
                      {
                        '--tw-ring-color': 'color-mix(in srgb, var(--brand-text) 10%, transparent)',
                      } as React.CSSProperties
                    }
                  >
                    <Image
                      src={campaign.orgLogo}
                      alt={campaign.orgName ?? ''}
                      width={44}
                      height={44}
                      className="object-cover w-full h-full"
                    />
                  </div>
                ) : (
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-lg"
                    style={{
                      backgroundColor: 'var(--brand-bg-light)',
                      border: '1px solid color-mix(in srgb, var(--brand-text) 10%, transparent)',
                    }}
                  >
                    <Building2 className="h-5 w-5" style={{ color: 'var(--brand-text-muted)' }} />
                  </div>
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold" style={{ color: 'var(--brand-text)' }}>
                      {campaign.orgName ?? 'Organization'}
                    </span>
                    {campaign.isVerified && (
                      <div
                        className="flex items-center gap-1 rounded-full px-2 py-0.5"
                        style={{
                          backgroundColor:
                            'color-mix(in srgb, var(--brand-primary) 12%, transparent)',
                          border:
                            '1px solid color-mix(in srgb, var(--brand-primary) 20%, transparent)',
                        }}
                      >
                        <CheckCircle2
                          className="h-3 w-3"
                          style={{ color: 'var(--brand-primary)' }}
                        />
                        <span
                          className="text-xs font-bold uppercase tracking-wider"
                          style={{ color: 'var(--brand-primary)' }}
                        >
                          Verified
                        </span>
                      </div>
                    )}
                  </div>
                  {campaign.ein && (
                    <p
                      className="flex items-center gap-1 text-xs mt-0.5"
                      style={{ color: 'var(--brand-text-muted)' }}
                    >
                      <Shield className="h-2.5 w-2.5" /> EIN {campaign.ein} &middot; Tax-deductible
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ===== Content ===== */}
      <div className="mx-auto max-w-[1120px] px-4 sm:px-6 lg:px-8 pt-8 pb-28 relative z-10">
        <div className="flex flex-col gap-6 lg:flex-row lg:gap-8">
          {/* ===== LEFT COLUMN ===== */}
          <div className="min-w-0 flex-1 space-y-6">
            {/* Title */}
            <h1
              className="text-3xl font-bold tracking-tight leading-[1.15] sm:text-4xl"
              style={{ color: 'var(--brand-text)' }}
            >
              {campaign.name}
            </h1>

            {/* ===== Progress block ===== */}
            {goal ? (
              <div
                className="rounded-lg p-4 space-y-3"
                style={{
                  backgroundColor: 'var(--brand-bg-light)',
                  border: '1px solid color-mix(in srgb, var(--brand-text) 6%, transparent)',
                }}
              >
                <div className="space-y-4">
                  <div className="flex items-baseline justify-between gap-4 flex-wrap">
                    <p
                      className="text-2xl font-semibold tabular-nums tracking-tight"
                      style={{ color: 'var(--brand-text)' }}
                    >
                      <AnimatedValue to={raised} prefix="$" />
                    </p>
                    <p className="text-sm" style={{ color: 'var(--brand-text-muted)' }}>
                      of{' '}
                      <span className="font-bold" style={{ color: 'var(--brand-text)' }}>
                        {formatCurrency(goal)}
                      </span>{' '}
                      goal
                    </p>
                  </div>

                  {/* Progress bar with glow */}
                  <div
                    className="relative h-2 w-full overflow-hidden rounded-full"
                    style={{
                      backgroundColor: 'color-mix(in srgb, var(--brand-text) 8%, transparent)',
                    }}
                  >
                    <div
                      className="absolute inset-y-0 left-0 rounded-full transition-all duration-[2s] ease-out"
                      style={{
                        width: `${pct ?? 0}%`,
                        backgroundColor: 'var(--brand-primary)',
                        boxShadow: `0 0 12px color-mix(in srgb, var(--brand-primary) 40%, transparent), 0 0 4px color-mix(in srgb, var(--brand-primary) 20%, transparent)`,
                      }}
                    ></div>
                  </div>

                  {/* Stats row */}
                  <div className="flex items-center gap-5 flex-wrap">
                    {pct !== null && (
                      <div className="flex items-center gap-1.5">
                        <Target className="h-3.5 w-3.5" style={{ color: 'var(--brand-primary)' }} />
                        <span
                          className="text-sm font-bold tabular-nums"
                          style={{ color: 'var(--brand-primary)' }}
                        >
                          {pct}%
                        </span>
                        <span className="text-xs" style={{ color: 'var(--brand-text-muted)' }}>
                          funded
                        </span>
                      </div>
                    )}
                    {campaign.donorCount != null && campaign.donorCount > 0 && (
                      <div className="flex items-center gap-1.5">
                        <Users
                          className="h-3.5 w-3.5"
                          style={{ color: 'var(--brand-text-muted)' }}
                        />
                        <span
                          className="text-sm font-bold tabular-nums"
                          style={{ color: 'var(--brand-text)' }}
                        >
                          {campaign.donorCount.toLocaleString()}
                        </span>
                        <span className="text-xs" style={{ color: 'var(--brand-text-muted)' }}>
                          donors
                        </span>
                      </div>
                    )}
                    {days !== null && days > 0 && (
                      <div className="flex items-center gap-1.5">
                        <Clock
                          className="h-3.5 w-3.5"
                          style={{ color: 'var(--brand-text-muted)' }}
                        />
                        <span
                          className="text-sm font-bold tabular-nums"
                          style={{ color: 'var(--brand-text)' }}
                        >
                          {days}
                        </span>
                        <span className="text-xs" style={{ color: 'var(--brand-text-muted)' }}>
                          days left
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {urgencyMessage && (
                  <div
                    className="flex items-center gap-2.5 rounded-lg px-4 py-3"
                    style={{
                      backgroundColor: 'rgba(245, 158, 11, 0.08)',
                      border: '1px solid rgba(245, 158, 11, 0.12)',
                    }}
                  >
                    <Zap className="h-4 w-4 text-amber-500 shrink-0" />
                    <span className="text-sm font-semibold text-amber-600">{urgencyMessage}</span>
                  </div>
                )}

                {days !== null && days === 0 && (
                  <p className="text-sm font-medium" style={{ color: 'var(--brand-text-muted)' }}>
                    This campaign has ended.
                  </p>
                )}
              </div>
            ) : (
              (raised > 0 || (campaign.donorCount ?? 0) > 0) && (
                <div className="flex gap-4">
                  {raised > 0 && (
                    <div
                      className="flex-1 rounded-lg p-4"
                      style={{
                        backgroundColor: 'var(--brand-bg-light)',
                        borderLeft: '4px solid var(--brand-primary)',
                        border: '1px solid color-mix(in srgb, var(--brand-text) 6%, transparent)',
                        borderLeftWidth: '4px',
                        borderLeftColor: 'var(--brand-primary)',
                      }}
                    >
                      <p
                        className="text-2xl font-bold tabular-nums"
                        style={{ color: 'var(--brand-text)' }}
                      >
                        <AnimatedValue to={raised} prefix="$" />
                      </p>
                      <p
                        className="text-xs font-semibold uppercase tracking-wider mt-1"
                        style={{ color: 'var(--brand-text-muted)' }}
                      >
                        raised so far
                      </p>
                    </div>
                  )}
                  {(campaign.donorCount ?? 0) > 0 && (
                    <div
                      className="flex-1 rounded-lg p-4"
                      style={{
                        backgroundColor: 'var(--brand-bg-light)',
                        border: '1px solid color-mix(in srgb, var(--brand-text) 6%, transparent)',
                        borderLeftWidth: '4px',
                        borderLeftColor: '#059669',
                      }}
                    >
                      <p
                        className="text-2xl font-bold tabular-nums"
                        style={{ color: 'var(--brand-text)' }}
                      >
                        <AnimatedValue to={campaign.donorCount!} />
                      </p>
                      <p
                        className="text-xs font-semibold uppercase tracking-wider mt-1"
                        style={{ color: 'var(--brand-text-muted)' }}
                      >
                        generous donors
                      </p>
                    </div>
                  )}
                </div>
              )
            )}

            {/* ===== Story ===== */}
            {campaign.description && (
              <div className="space-y-4">
                <h2 className="text-lg font-bold" style={{ color: 'var(--brand-text)' }}>
                  About this campaign
                </h2>
                <div className="space-y-4">
                  {descriptionParagraphs.length > 1 ? (
                    descriptionParagraphs.map((para, i) => (
                      <p
                        key={i}
                        className="text-base leading-relaxed"
                        style={{ color: 'var(--brand-text-muted)' }}
                      >
                        {para}
                      </p>
                    ))
                  ) : (
                    <p
                      className="text-base leading-relaxed whitespace-pre-wrap"
                      style={{ color: 'var(--brand-text-muted)' }}
                    >
                      {campaign.description}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* ===== Recent Supporters ===== */}
            {donors.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold" style={{ color: 'var(--brand-text)' }}>
                    Recent supporters
                  </h2>
                  {todayCount > 0 && <LiveBadge count={todayCount} />}
                </div>
                <div
                  className="rounded-lg p-4"
                  style={{
                    backgroundColor: 'var(--brand-bg-light)',
                    border: '1px solid color-mix(in srgb, var(--brand-text) 6%, transparent)',
                  }}
                >
                  <RecentDonorsList donors={donors} />
                </div>
              </div>
            )}

            {/* ===== Share ===== */}
            <div
              className="rounded-lg p-4 space-y-3"
              style={{
                backgroundColor: 'var(--brand-bg-light)',
                border: '1px solid color-mix(in srgb, var(--brand-text) 6%, transparent)',
              }}
            >
              <div>
                <h3 className="text-sm font-bold" style={{ color: 'var(--brand-text)' }}>
                  Share this campaign
                </h3>
                <p className="text-xs mt-0.5" style={{ color: 'var(--brand-text-muted)' }}>
                  Help us reach more people
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  {
                    label: copied ? 'Copied!' : 'Copy link',
                    icon: copied ? (
                      <Check className="h-3.5 w-3.5" style={{ color: '#059669' }} />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    ),
                    onClick: handleCopy,
                  },
                  {
                    label: 'Twitter / X',
                    icon: <ExternalLink className="h-3.5 w-3.5" />,
                    href: `https://x.com/intent/tweet?text=${encodeURIComponent(campaign.name)}&url=${encodeURIComponent(pageUrl)}`,
                  },
                  {
                    label: 'Facebook',
                    icon: <Share2 className="h-3.5 w-3.5" />,
                    href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(pageUrl)}`,
                  },
                  {
                    label: 'Email',
                    icon: <Mail className="h-3.5 w-3.5" />,
                    href: `mailto:?subject=${encodeURIComponent(`Support ${campaign.name}`)}&body=${encodeURIComponent(`Check out this campaign: ${pageUrl}`)}`,
                  },
                ].map((item) => {
                  const style: React.CSSProperties = {
                    border: '1px solid color-mix(in srgb, var(--brand-text) 10%, transparent)',
                    color: 'var(--brand-text)',
                    borderRadius: 'var(--brand-radius)',
                  };
                  const cls =
                    'flex items-center gap-2 px-4 py-2.5 text-xs font-semibold transition-all duration-200';
                  if (item.href) {
                    return (
                      <a
                        key={item.label}
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={cls}
                        style={style}
                      >
                        {item.icon} {item.label}
                      </a>
                    );
                  }
                  return (
                    <button key={item.label} onClick={item.onClick} className={cls} style={style}>
                      {item.icon} {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ===== RIGHT COLUMN — DONATION CARD ===== */}
          <div className="w-full lg:w-[400px] lg:shrink-0">
            <div className="lg:sticky lg:top-6">
              {/* Glassmorphism card */}
              <div
                className="rounded-lg p-5 shadow-lg"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--brand-bg-light) 85%, transparent)',
                  backdropFilter: 'blur(16px)',
                  WebkitBackdropFilter: 'blur(16px)',
                  border: '1px solid color-mix(in srgb, var(--brand-text) 8%, transparent)',
                  boxShadow:
                    '0 4px 24px color-mix(in srgb, var(--brand-bg) 40%, transparent), 0 1px 2px color-mix(in srgb, var(--brand-text) 5%, transparent)',
                }}
              >
                <DonationCard
                  orgSlug={orgSlug}
                  slug={slug}
                  campaign={campaign}
                  donationTiers={campaign.donationTiers}
                  todayCount={todayCount}
                />
              </div>

              {/* Social proof below card */}
              {donors.length >= 3 && (
                <div className="flex items-center justify-center gap-2.5 py-4">
                  <div className="flex -space-x-2">
                    {donors.slice(0, 4).map((d, i) => {
                      const palette = [
                        { bg: 'rgba(99, 102, 241, 0.15)', text: '#6366f1' },
                        { bg: 'rgba(244, 63, 94, 0.15)', text: '#f43f5e' },
                        { bg: 'rgba(245, 158, 11, 0.15)', text: '#f59e0b' },
                        { bg: 'rgba(14, 165, 233, 0.15)', text: '#0ea5e9' },
                      ];
                      return (
                        <div
                          key={i}
                          className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ring-2"
                          style={
                            {
                              backgroundColor: palette[i % 4].bg,
                              color: palette[i % 4].text,
                              '--tw-ring-color': 'var(--brand-bg)',
                            } as React.CSSProperties
                          }
                        >
                          {d.displayName === 'Anonymous'
                            ? '?'
                            : d.displayName.charAt(0).toUpperCase()}
                        </div>
                      );
                    })}
                  </div>
                  <span
                    className="text-xs font-medium"
                    style={{ color: 'var(--brand-text-muted)' }}
                  >
                    {donors.length}+ donated recently
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile sticky CTA */}
        <div
          className="lg:hidden fixed bottom-0 left-0 right-0 z-50 px-4 py-3 transition-all duration-300"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--brand-bg) 95%, transparent)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            borderTop: '1px solid color-mix(in srgb, var(--brand-text) 8%, transparent)',
            paddingBottom: 'max(12px, env(safe-area-inset-bottom))',
            transform: showMobileCta ? 'translateY(0)' : 'translateY(100%)',
            opacity: showMobileCta ? 1 : 0,
          }}
        >
          <a
            href="#donate"
            className="flex w-full items-center justify-center gap-2 h-10 text-sm font-semibold text-white active:scale-[0.98] transition-transform"
            style={{
              borderRadius: 'var(--brand-radius)',
              backgroundColor: 'var(--brand-primary)',
            }}
          >
            <Heart className="h-4 w-4" /> Donate now
          </a>
        </div>

        {/* Footer */}
        <div
          className="mt-16 pt-6 text-center space-y-2"
          style={{ borderTop: '1px solid color-mix(in srgb, var(--brand-text) 6%, transparent)' }}
        >
          {branding.showPoweredBy && (
            <p className="text-xs" style={{ color: 'var(--brand-text-muted)' }}>
              Powered by{' '}
              <span className="font-bold" style={{ color: 'var(--brand-text)' }}>
                DonorLens
              </span>
            </p>
          )}
          <p className="text-xs" style={{ color: 'var(--brand-text-muted)' }}>
            All donations are secure and encrypted.
            {campaign.ein && ` Tax-deductible (EIN: ${campaign.ein}).`}
          </p>
        </div>
      </div>
    </div>
  );
}

// ===== Skeleton =====

export function CampaignSkeleton() {
  return (
    <div className="min-h-screen bg-[var(--brand-bg,#0c1929)]">
      {/* Hero skeleton */}
      <div
        className="w-full animate-pulse"
        style={{
          height: 'clamp(120px, 20vw, 200px)',
          backgroundColor: 'color-mix(in srgb, var(--brand-text, #ffffff) 5%, transparent)',
        }}
      />

      <div className="mx-auto max-w-[1120px] px-4 sm:px-6 lg:px-8 pt-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:gap-8">
          {/* Left column */}
          <div className="flex-1 space-y-4">
            {/* Title skeleton */}
            <div className="space-y-3">
              <div
                className="h-9 w-3/4 rounded-lg animate-pulse"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--brand-text, #ffffff) 8%, transparent)',
                }}
              />
              <div
                className="h-9 w-1/2 rounded-lg animate-pulse"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--brand-text, #ffffff) 6%, transparent)',
                }}
              />
            </div>

            {/* Progress skeleton */}
            <div
              className="rounded-lg p-4 space-y-3"
              style={{
                border: '1px solid color-mix(in srgb, var(--brand-text, #ffffff) 6%, transparent)',
              }}
            >
              <div className="flex items-baseline justify-between">
                <div
                  className="h-8 w-32 rounded-lg animate-pulse"
                  style={{
                    backgroundColor:
                      'color-mix(in srgb, var(--brand-text, #ffffff) 8%, transparent)',
                  }}
                />
                <div
                  className="h-4 w-24 rounded animate-pulse"
                  style={{
                    backgroundColor:
                      'color-mix(in srgb, var(--brand-text, #ffffff) 6%, transparent)',
                  }}
                />
              </div>
              <div
                className="h-3 w-full rounded-full animate-pulse"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--brand-text, #ffffff) 6%, transparent)',
                }}
              />
              <div className="flex gap-4">
                <div
                  className="h-4 w-16 rounded animate-pulse"
                  style={{
                    backgroundColor:
                      'color-mix(in srgb, var(--brand-text, #ffffff) 6%, transparent)',
                  }}
                />
                <div
                  className="h-4 w-20 rounded animate-pulse"
                  style={{
                    backgroundColor:
                      'color-mix(in srgb, var(--brand-text, #ffffff) 6%, transparent)',
                  }}
                />
                <div
                  className="h-4 w-20 rounded animate-pulse"
                  style={{
                    backgroundColor:
                      'color-mix(in srgb, var(--brand-text, #ffffff) 6%, transparent)',
                  }}
                />
              </div>
            </div>

            {/* Description skeleton */}
            <div className="space-y-3">
              <div
                className="h-5 w-40 rounded animate-pulse"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--brand-text, #ffffff) 8%, transparent)',
                }}
              />
              <div
                className="h-4 w-full rounded animate-pulse"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--brand-text, #ffffff) 5%, transparent)',
                }}
              />
              <div
                className="h-4 w-5/6 rounded animate-pulse"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--brand-text, #ffffff) 5%, transparent)',
                }}
              />
              <div
                className="h-4 w-2/3 rounded animate-pulse"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--brand-text, #ffffff) 5%, transparent)',
                }}
              />
            </div>
          </div>

          {/* Right column */}
          <div className="w-full lg:w-[400px]">
            <div
              className="rounded-lg p-4 space-y-3"
              style={{
                border: '1px solid color-mix(in srgb, var(--brand-text, #ffffff) 6%, transparent)',
              }}
            >
              <div className="flex gap-1.5">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-1 flex-1 rounded-full animate-pulse"
                    style={{
                      backgroundColor:
                        'color-mix(in srgb, var(--brand-text, #ffffff) 8%, transparent)',
                    }}
                  />
                ))}
              </div>
              <div className="flex items-center justify-between">
                <div
                  className="h-5 w-28 rounded animate-pulse"
                  style={{
                    backgroundColor:
                      'color-mix(in srgb, var(--brand-text, #ffffff) 8%, transparent)',
                  }}
                />
                <div
                  className="h-6 w-16 rounded-full animate-pulse"
                  style={{
                    backgroundColor:
                      'color-mix(in srgb, var(--brand-text, #ffffff) 6%, transparent)',
                  }}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-20 rounded-lg animate-pulse"
                    style={{
                      backgroundColor:
                        'color-mix(in srgb, var(--brand-text, #ffffff) 5%, transparent)',
                    }}
                  />
                ))}
              </div>
              <div
                className="h-10 rounded-lg animate-pulse"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--brand-text, #ffffff) 5%, transparent)',
                }}
              />
              <div
                className="h-10 rounded-lg animate-pulse"
                style={{
                  backgroundColor:
                    'color-mix(in srgb, var(--brand-primary, #10b981) 15%, transparent)',
                }}
              />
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
    <main
      className="flex min-h-screen flex-col items-center justify-center px-4 text-center"
      style={{ backgroundColor: 'var(--brand-bg)' }}
    >
      <div className="space-y-4">
        <div
          className="mx-auto flex h-16 w-16 items-center justify-center rounded-lg"
          style={{
            backgroundColor: 'var(--brand-bg-light)',
            border: '1px solid color-mix(in srgb, var(--brand-text) 8%, transparent)',
          }}
        >
          <Heart className="h-7 w-7" style={{ color: 'var(--brand-text-muted)' }} />
        </div>
        <div>
          <h1 className="text-xl font-bold" style={{ color: 'var(--brand-text)' }}>
            Campaign not found
          </h1>
          <p className="max-w-xs text-sm mt-2" style={{ color: 'var(--brand-text-muted)' }}>
            This campaign may have ended or the link may be incorrect.
          </p>
        </div>
      </div>
    </main>
  );
}

// ===== Inner =====

function CampaignPageInner({
  orgSlug,
  slug,
  initialCampaign,
}: {
  orgSlug: string;
  slug: string;
  initialCampaign?: CampaignData;
}) {
  const paramCampaign = useParamCampaign();
  const { data: apiCampaign, isLoading } = usePublicCampaignQuery(slug, orgSlug);

  // Priority: API (freshest) > SSR initial > URL params (fallback only)
  const mappedApiCampaign: CampaignData | null = apiCampaign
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
    : null;

  const campaign: CampaignData | null = mappedApiCampaign ?? initialCampaign ?? paramCampaign;

  if (!campaign && isLoading) return <CampaignSkeleton />;
  if (!campaign) return <NotFound />;
  return <CampaignView campaign={campaign} orgSlug={orgSlug} slug={slug} />;
}

// ===== Export =====

export default function CampaignPageClient({
  orgSlug,
  slug,
  initialCampaign,
}: {
  orgSlug: string;
  slug: string;
  initialCampaign?: CampaignData;
}) {
  return (
    <Suspense fallback={<CampaignSkeleton />}>
      <CampaignPageInner orgSlug={orgSlug} slug={slug} initialCampaign={initialCampaign} />
    </Suspense>
  );
}
