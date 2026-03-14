'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import Image from 'next/image';
import type { Stripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js';
import {
  Calendar,
  MapPin,
  Ticket,
  ArrowRight,
  ChevronLeft,
  Lock,
  XCircle,
  CheckCircle2,
  Users,
  Clock,
  Copy,
  Check,
  Mail,
  ExternalLink,
  Building2,
  Shield,
  Globe,
  Navigation,
  Minus,
  Plus,
  Share2,
} from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';
import { formatCurrency } from '@/lib/format';
import { downloadIcs, googleCalendarUrl } from '@/lib/calendar';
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

interface PublicEvent {
  id: string;
  name: string;
  slug: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  coverImageUrl?: string;
  isVirtual?: boolean;
  venueName?: string;
  venueAddress?: string;
  virtualUrl?: string;
  capacity?: number;
  orgName?: string;
  orgLogo?: string;
  orgSlug?: string;
  organizationId?: string;
  isVerified?: boolean;
  ein?: string;
  branding?: Record<string, unknown>;
  attendeeCount?: number;
}

interface TicketType {
  id: string;
  name: string;
  description?: string;
  price: number;
  capacity?: number;
  soldCount?: number;
  status: string;
}

interface AttendeeInfo {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
}

type Step = 'tickets' | 'info' | 'payment' | 'success';

// ===== Formatters =====

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  });
}

function fmtDateRange(start?: string, end?: string) {
  if (!start) return null;
  const s = new Date(start);
  const startDate = fmtDate(start);
  const startTime = fmtTime(start);
  if (!end) return { date: startDate, time: startTime };
  const e = new Date(end);
  if (s.toDateString() === e.toDateString())
    return { date: startDate, time: `${startTime} – ${fmtTime(end)}` };
  return { date: `${startDate} – ${fmtDate(end)}`, time: `${startTime} – ${fmtTime(end)}` };
}

// ===== Animated Counter =====

function AnimatedValue({
  to,
  prefix = '',
  suffix = '',
  className,
}: {
  to: number;
  prefix?: string;
  suffix?: string;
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
      {suffix}
    </span>
  );
}

// ===== Countdown Timer =====

function CountdownTimer({ targetDate }: { targetDate: string }) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const diff = Math.max(0, new Date(targetDate).getTime() - now);
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const minutes = Math.floor((diff % 3600000) / 60000);
  const seconds = Math.floor((diff % 60000) / 1000);

  if (diff === 0 || days > 30) return null;

  const blocks = [
    { value: days, label: 'Days' },
    { value: hours, label: 'Hours' },
    { value: minutes, label: 'Min' },
    { value: seconds, label: 'Sec' },
  ];

  return (
    <div
      className="flex items-center gap-2"
      aria-live="polite"
      aria-label={`${days} days, ${hours} hours, ${minutes} minutes until event`}
    >
      {blocks.map((b, i) => (
        <div key={b.label} className="flex items-center gap-2">
          <div
            className="flex flex-col items-center px-2.5 py-1.5 min-w-[46px] border"
            style={{
              borderRadius: 'var(--brand-radius)',
              backgroundColor: 'color-mix(in srgb, var(--brand-bg-light) 80%, transparent)',
              borderColor: 'color-mix(in srgb, var(--brand-text) 12%, transparent)',
            }}
          >
            <span className="text-lg font-bold tabular-nums leading-none text-[var(--brand-text)]">
              {String(b.value).padStart(2, '0')}
            </span>
            <span
              className="text-[9px] font-semibold uppercase tracking-widest mt-1"
              style={{ color: 'color-mix(in srgb, var(--brand-text) 40%, transparent)' }}
            >
              {b.label}
            </span>
          </div>
          {i < blocks.length - 1 && (
            <span
              className="text-xl font-bold leading-none"
              style={{ color: 'color-mix(in srgb, var(--brand-text) 25%, transparent)' }}
            >
              :
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

// ===== JSON-LD =====

function EventJsonLd({ event, tickets }: { event: PublicEvent; tickets: TicketType[] }) {
  const jsonLd: Record<string, any> = {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: event.name,
    description: event.description,
    startDate: event.startDate,
    endDate: event.endDate,
    eventAttendanceMode: event.isVirtual
      ? 'https://schema.org/OnlineEventAttendanceMode'
      : 'https://schema.org/OfflineEventAttendanceMode',
    location: event.isVirtual
      ? { '@type': 'VirtualLocation', url: event.virtualUrl }
      : { '@type': 'Place', name: event.venueName, address: event.venueAddress },
    organizer: { '@type': 'Organization', name: event.orgName },
    ...(event.coverImageUrl ? { image: event.coverImageUrl } : {}),
  };
  if (tickets.length > 0) {
    jsonLd.offers = tickets.map((t) => ({
      '@type': 'Offer',
      name: t.name,
      price: t.price,
      priceCurrency: 'USD',
      availability:
        (t.soldCount ?? 0) >= (t.capacity ?? Infinity)
          ? 'https://schema.org/SoldOut'
          : 'https://schema.org/InStock',
    }));
  }
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}

// ===== Stripe Payment Form =====

function StripePaymentForm({
  amountCents,
  eventName,
  onSuccess,
  onBack,
}: {
  amountCents: number;
  eventName: string;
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
    <form onSubmit={handleSubmit} className="space-y-4">
      <div
        className="flex items-center justify-between px-4 py-3 border"
        style={{
          borderRadius: 'var(--brand-radius)',
          backgroundColor: 'color-mix(in srgb, var(--brand-primary) 6%, transparent)',
          borderColor: 'color-mix(in srgb, var(--brand-primary) 15%, transparent)',
        }}
      >
        <div className="flex items-center gap-2">
          <div
            className="flex h-8 w-8 items-center justify-center"
            style={{
              borderRadius: 'var(--brand-radius)',
              backgroundColor: 'color-mix(in srgb, var(--brand-primary) 15%, transparent)',
            }}
          >
            <Ticket className="h-4 w-4" style={{ color: 'var(--brand-primary)' }} />
          </div>
          <div>
            <p
              className="text-xs leading-none"
              style={{ color: 'color-mix(in srgb, var(--brand-text) 45%, transparent)' }}
            >
              Registering for
            </p>
            <p className="text-sm font-semibold mt-0.5 leading-none truncate max-w-[180px] text-[var(--brand-text)]">
              {eventName}
            </p>
          </div>
        </div>
        <span className="text-lg font-bold tabular-nums" style={{ color: 'var(--brand-primary)' }}>
          {formatCurrency(amountCents / 100)}
        </span>
      </div>

      <div
        className="p-4 border"
        style={{
          borderRadius: 'var(--brand-radius)',
          borderColor: 'color-mix(in srgb, var(--brand-text) 12%, transparent)',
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
        <div
          className="flex items-center gap-2 p-3 text-sm border"
          style={{
            borderRadius: 'var(--brand-radius)',
            backgroundColor: 'color-mix(in srgb, var(--brand-text) 8%, transparent)',
            borderColor: 'color-mix(in srgb, var(--brand-text) 15%, transparent)',
            color: 'hsl(0 84% 60%)',
          }}
        >
          <XCircle className="h-4 w-4 shrink-0" />
          {errorMsg}
        </div>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={onBack}
          disabled={status === 'processing'}
          className="flex items-center gap-1.5 px-4 py-3 text-sm font-medium transition-all disabled:opacity-50 border"
          style={{
            borderRadius: 'var(--brand-radius)',
            borderColor: 'color-mix(in srgb, var(--brand-text) 12%, transparent)',
            backgroundColor: 'var(--brand-bg-light)',
            color: 'var(--brand-text-muted)',
          }}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="submit"
          disabled={!stripe || !elements || status === 'processing'}
          className={cn(
            'flex-1 relative flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold text-white transition-all disabled:cursor-not-allowed overflow-hidden',
            status === 'processing' ? 'opacity-70' : 'hover:opacity-90 active:scale-[0.98]'
          )}
          style={{
            borderRadius: 'var(--brand-radius)',
            backgroundColor:
              status === 'processing' ? 'var(--brand-primary)' : 'var(--brand-primary)',
            boxShadow:
              status !== 'processing'
                ? '0 0 20px color-mix(in srgb, var(--brand-primary) 25%, transparent)'
                : undefined,
          }}
        >
          {status === 'processing' ? (
            <>
              <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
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
              Processing securely...
            </>
          ) : (
            <>
              <Lock className="h-3.5 w-3.5" />
              Pay {formatCurrency(amountCents / 100)}
            </>
          )}
        </button>
      </div>

      <div
        className="flex items-center justify-center gap-1.5 text-[11px]"
        style={{ color: 'color-mix(in srgb, var(--brand-text) 35%, transparent)' }}
      >
        <Lock className="h-2.5 w-2.5" />
        <span>Secured by Stripe with 256-bit encryption</span>
      </div>
    </form>
  );
}

// ===== Ticket Sidebar =====

function TicketSidebar({
  event,
  tickets,
  orgSlug,
  eventSlug,
}: {
  event: PublicEvent;
  tickets: TicketType[];
  orgSlug: string;
  eventSlug: string;
}) {
  const branding = useBranding();
  const [step, setStep] = useState<Step>('tickets');
  const [selectedTicket, setSelectedTicket] = useState<TicketType | null>(null);
  const [qty, setQty] = useState(1);
  const [attendeeInfo, setAttendeeInfo] = useState<AttendeeInfo>({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
  });
  const [intentLoading, setIntentLoading] = useState(false);
  const [intentError, setIntentError] = useState<string | null>(null);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [stripeAccountId, setStripeAccountId] = useState<string | null>(null);
  const [amountCents, setAmountCents] = useState(0);
  const [copied, setCopied] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);

  const pageUrl = `${APP_URL}/e/${orgSlug}/${eventSlug}`;

  const lowestPrice = useMemo(() => {
    const active = tickets.filter((t) => t.status !== 'inactive');
    if (!active.length) return null;
    return Math.min(...active.map((t) => t.price));
  }, [tickets]);

  function handleCopyLink() {
    navigator.clipboard.writeText(pageUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleSelectTicket(ticket: TicketType) {
    setSelectedTicket(ticket);
    setQty(1);
    setStep('info');
  }

  async function handleInfoSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTicket) return;
    setIntentLoading(true);
    setIntentError(null);
    try {
      const res = await fetch(`${API_BASE}/public/events/${orgSlug}/${eventSlug}/ticket-intent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticketId: selectedTicket.id,
          quantity: qty,
          buyerFirstName: attendeeInfo.firstName,
          buyerLastName: attendeeInfo.lastName,
          buyerEmail: attendeeInfo.email,
          buyerPhone: attendeeInfo.phone || undefined,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error?.message || 'Failed to initialize checkout');
      }
      const json = await res.json();
      const result = json.data ?? json;
      const cents = Math.round((selectedTicket.price ?? 0) * qty * 100);
      setAmountCents(cents);
      if (!result.clientSecret) {
        setStep('success');
      } else {
        setClientSecret(result.clientSecret);
        setStripeAccountId(result.stripeAccountId ?? null);
        setStep('payment');
      }
    } catch (err: any) {
      setIntentError(err.message || 'Failed to initialize checkout.');
    } finally {
      setIntentLoading(false);
    }
  }

  useEffect(() => {
    if (step !== 'tickets') {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [step]);

  const inputStyle: React.CSSProperties = {
    borderRadius: 'var(--brand-radius)',
    borderColor: 'color-mix(in srgb, var(--brand-text) 12%, transparent)',
    backgroundColor: 'var(--brand-bg)',
    color: 'var(--brand-text)',
  };

  // ---- SUCCESS ----
  if (step === 'success') {
    return (
      <div ref={formRef} className="space-y-4 py-2">
        <div className="text-center space-y-4 py-2">
          <div className="relative mx-auto w-16 h-16">
            <div
              className="absolute inset-0 rounded-full animate-[ping_3s_ease-out_infinite] scale-125"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--brand-primary) 20%, transparent)',
              }}
            />
            <div
              className="absolute inset-0 rounded-full animate-[ping_2.5s_ease-out_0.5s_infinite] scale-150"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--brand-secondary) 10%, transparent)',
              }}
            />
            <div
              className="relative w-16 h-16 rounded-full border flex items-center justify-center"
              style={{
                background: `linear-gradient(135deg, color-mix(in srgb, var(--brand-primary) 30%, transparent), color-mix(in srgb, var(--brand-primary) 10%, transparent), transparent)`,
                borderColor: 'color-mix(in srgb, var(--brand-primary) 30%, transparent)',
                boxShadow: '0 0 30px color-mix(in srgb, var(--brand-primary) 15%, transparent)',
              }}
            >
              <CheckCircle2
                className="h-10 w-12"
                style={{
                  color: 'var(--brand-primary)',
                  filter:
                    'drop-shadow(0 0 12px color-mix(in srgb, var(--brand-primary) 40%, transparent))',
                }}
              />
            </div>
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-bold tracking-tight leading-tight text-[var(--brand-text)]">
              You&apos;re registered!
            </h2>
            <p className="text-sm max-w-[280px] mx-auto leading-relaxed text-[var(--brand-text-muted)]">
              Confirmation sent to{' '}
              <span
                className="font-bold px-1.5 py-0.5 rounded-md text-[var(--brand-text)]"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--brand-primary) 10%, transparent)',
                }}
              >
                {attendeeInfo.email}
              </span>
            </p>
          </div>
        </div>

        <div
          className="p-4 space-y-2.5 border"
          style={{
            borderRadius: 'var(--brand-radius)',
            borderColor: 'color-mix(in srgb, var(--brand-text) 12%, transparent)',
            backgroundColor: 'var(--brand-bg)',
          }}
        >
          <p className="text-sm font-semibold text-[var(--brand-text)]">{event.name}</p>
          {event.startDate && (
            <div className="flex items-center gap-2 text-sm text-[var(--brand-text-muted)]">
              <Calendar
                className="h-3.5 w-3.5 shrink-0"
                style={{ color: 'color-mix(in srgb, var(--brand-text) 45%, transparent)' }}
              />
              <span>
                {fmtDate(event.startDate)} &middot; {fmtTime(event.startDate)}
              </span>
            </div>
          )}
          {event.isVirtual ? (
            <div className="flex items-center gap-2 text-sm text-[var(--brand-text-muted)]">
              <Globe
                className="h-3.5 w-3.5 shrink-0"
                style={{ color: 'color-mix(in srgb, var(--brand-text) 45%, transparent)' }}
              />{' '}
              Online event
            </div>
          ) : event.venueName ? (
            <div className="flex items-center gap-2 text-sm text-[var(--brand-text-muted)]">
              <MapPin
                className="h-3.5 w-3.5 shrink-0"
                style={{ color: 'color-mix(in srgb, var(--brand-text) 45%, transparent)' }}
              />{' '}
              {event.venueName}
            </div>
          ) : null}
          {selectedTicket && (
            <div className="flex items-center gap-2 text-sm text-[var(--brand-text-muted)]">
              <Ticket
                className="h-3.5 w-3.5 shrink-0"
                style={{ color: 'color-mix(in srgb, var(--brand-text) 45%, transparent)' }}
              />
              {selectedTicket.name}
              {qty > 1 ? ` \u00D7 ${qty}` : ''}
              {amountCents > 0 ? ` \u00B7 ${formatCurrency(amountCents / 100)}` : ' \u00B7 Free'}
            </div>
          )}
        </div>

        {event.startDate && (
          <div className="space-y-2">
            <p
              className="text-xs font-semibold uppercase tracking-wider text-center"
              style={{ color: 'color-mix(in srgb, var(--brand-text) 45%, transparent)' }}
            >
              Add to calendar
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() =>
                  downloadIcs({
                    name: event.name,
                    description: event.description,
                    startDate: event.startDate!,
                    endDate: event.endDate,
                    venueName: event.venueName,
                    venueAddress: event.venueAddress,
                    isVirtual: event.isVirtual,
                    virtualUrl: event.virtualUrl,
                  })
                }
                className="flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium transition-colors border hover:opacity-80"
                style={{
                  borderRadius: 'var(--brand-radius)',
                  borderColor: 'color-mix(in srgb, var(--brand-text) 12%, transparent)',
                  backgroundColor: 'var(--brand-bg-light)',
                  color: 'var(--brand-text)',
                }}
              >
                <Calendar className="h-3 w-3" /> Apple / Outlook
              </button>
              <a
                href={googleCalendarUrl({
                  name: event.name,
                  description: event.description,
                  startDate: event.startDate!,
                  endDate: event.endDate,
                  venueName: event.venueName,
                  venueAddress: event.venueAddress,
                  isVirtual: event.isVirtual,
                  virtualUrl: event.virtualUrl,
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium transition-colors border hover:opacity-80"
                style={{
                  borderRadius: 'var(--brand-radius)',
                  borderColor: 'color-mix(in srgb, var(--brand-text) 12%, transparent)',
                  backgroundColor: 'var(--brand-bg-light)',
                  color: 'var(--brand-text)',
                }}
              >
                <Calendar className="h-3 w-3" /> Google
              </a>
            </div>
          </div>
        )}

        <div className="space-y-2.5">
          <p
            className="text-xs font-medium text-center"
            style={{ color: 'color-mix(in srgb, var(--brand-text) 45%, transparent)' }}
          >
            Spread the word &mdash; invite others
          </p>
          <div className="grid grid-cols-3 gap-2">
            <a
              href={`https://x.com/intent/tweet?text=${encodeURIComponent(`I'm attending ${event.name}! Join me:`)}&url=${encodeURIComponent(pageUrl)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium transition-colors border hover:opacity-80"
              style={{
                borderRadius: 'var(--brand-radius)',
                borderColor: 'color-mix(in srgb, var(--brand-text) 12%, transparent)',
                backgroundColor: 'var(--brand-bg-light)',
                color: 'var(--brand-text)',
              }}
            >
              <ExternalLink className="h-3 w-3" /> Share
            </a>
            <a
              href={`mailto:?subject=${encodeURIComponent(`Join me at ${event.name}`)}&body=${encodeURIComponent(`Check out this event: ${pageUrl}`)}`}
              className="flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium transition-colors border hover:opacity-80"
              style={{
                borderRadius: 'var(--brand-radius)',
                borderColor: 'color-mix(in srgb, var(--brand-text) 12%, transparent)',
                backgroundColor: 'var(--brand-bg-light)',
                color: 'var(--brand-text)',
              }}
            >
              <Mail className="h-3 w-3" /> Email
            </a>
            <button
              onClick={handleCopyLink}
              className="flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium transition-colors border hover:opacity-80"
              style={{
                borderRadius: 'var(--brand-radius)',
                borderColor: 'color-mix(in srgb, var(--brand-text) 12%, transparent)',
                backgroundColor: 'var(--brand-bg-light)',
                color: 'var(--brand-text)',
              }}
            >
              {copied ? (
                <Check className="h-3 w-3 text-emerald-400" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
              {copied ? 'Copied!' : 'Link'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={formRef} id="register" className="space-y-4">
      {/* Step indicator */}
      <div className="flex gap-1">
        {(['tickets', 'info', 'payment'] as Step[]).map((s, i) => {
          const stepIndex = ['tickets', 'info', 'payment'].indexOf(step);
          return (
            <div
              key={s}
              className="h-[3px] flex-1 rounded-full transition-all duration-500"
              style={{
                backgroundColor:
                  i <= stepIndex
                    ? 'var(--brand-primary)'
                    : 'color-mix(in srgb, var(--brand-text) 12%, transparent)',
              }}
            />
          );
        })}
      </div>

      {/* ---- TICKETS STEP ---- */}
      {step === 'tickets' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[17px] font-bold tracking-tight text-[var(--brand-text)]">
                Get tickets
              </h2>
              <p
                className="text-xs mt-0.5"
                style={{ color: 'color-mix(in srgb, var(--brand-text) 45%, transparent)' }}
              >
                {lowestPrice !== null
                  ? lowestPrice === 0
                    ? 'Free registration'
                    : `From ${formatCurrency(lowestPrice)}`
                  : 'Select a ticket type'}
              </p>
            </div>
            {event.attendeeCount != null && event.attendeeCount > 0 && (
              <div
                className="flex items-center gap-1.5 rounded-full px-2.5 py-1 border"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--brand-primary) 8%, transparent)',
                  borderColor: 'color-mix(in srgb, var(--brand-primary) 15%, transparent)',
                }}
              >
                <span className="relative flex h-1.5 w-1.5">
                  <span
                    className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
                    style={{ backgroundColor: 'var(--brand-primary)' }}
                  />
                  <span
                    className="relative inline-flex h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: 'var(--brand-primary)' }}
                  />
                </span>
                <span
                  className="text-[11px] font-semibold tabular-nums"
                  style={{ color: 'var(--brand-primary)' }}
                >
                  {event.attendeeCount} attending
                </span>
              </div>
            )}
          </div>

          {tickets.length === 0 ? (
            <div
              className="rounded-lg border border-dashed p-8 text-center"
              style={{
                borderColor: 'color-mix(in srgb, var(--brand-text) 12%, transparent)',
                backgroundColor: 'var(--brand-bg)',
              }}
            >
              <Ticket
                className="h-6 w-6 mx-auto mb-2"
                style={{ color: 'color-mix(in srgb, var(--brand-text) 25%, transparent)' }}
              />
              <p
                className="text-sm"
                style={{ color: 'color-mix(in srgb, var(--brand-text) 45%, transparent)' }}
              >
                No tickets available yet
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {tickets.map((ticket) => {
                const sold = ticket.soldCount ?? 0;
                const cap = ticket.capacity ?? null;
                const remaining = cap !== null ? Math.max(0, cap - sold) : null;
                const isSoldOut = remaining !== null && remaining === 0;

                return (
                  <button
                    key={ticket.id}
                    disabled={isSoldOut}
                    onClick={() => handleSelectTicket(ticket)}
                    className={cn(
                      'group w-full rounded-lg border p-3 text-left transition-all duration-200',
                      isSoldOut
                        ? 'opacity-50 cursor-not-allowed'
                        : 'cursor-pointer hover:scale-[1.01] active:scale-[0.99]'
                    )}
                    style={{
                      borderColor: isSoldOut
                        ? 'color-mix(in srgb, var(--brand-text) 10%, transparent)'
                        : 'color-mix(in srgb, var(--brand-text) 12%, transparent)',
                      backgroundColor: isSoldOut
                        ? 'color-mix(in srgb, var(--brand-bg) 50%, transparent)'
                        : 'transparent',
                    }}
                    onMouseEnter={(e) => {
                      if (!isSoldOut) {
                        e.currentTarget.style.borderColor =
                          'color-mix(in srgb, var(--brand-primary) 40%, transparent)';
                        e.currentTarget.style.backgroundColor =
                          'color-mix(in srgb, var(--brand-primary) 4%, transparent)';
                        e.currentTarget.style.boxShadow =
                          '0 0 20px color-mix(in srgb, var(--brand-primary) 8%, transparent)';
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!isSoldOut) {
                        e.currentTarget.style.borderColor =
                          'color-mix(in srgb, var(--brand-text) 12%, transparent)';
                        e.currentTarget.style.backgroundColor = 'transparent';
                        e.currentTarget.style.boxShadow = 'none';
                      }
                    }}
                    aria-label={`${ticket.name} - ${ticket.price === 0 ? 'Free' : formatCurrency(ticket.price)}${remaining !== null ? ` - ${remaining} remaining` : ''}`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold truncate text-[var(--brand-text)]">
                            {ticket.name}
                          </p>
                          {isSoldOut && (
                            <span
                              className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold border"
                              style={{
                                backgroundColor: 'color-mix(in srgb, #f87171 10%, transparent)',
                                borderColor: 'color-mix(in srgb, #f87171 20%, transparent)',
                                color: '#f87171',
                              }}
                            >
                              Sold out
                            </span>
                          )}
                        </div>
                        {ticket.description && (
                          <p
                            className="text-xs mt-1 line-clamp-2 leading-relaxed"
                            style={{
                              color: 'color-mix(in srgb, var(--brand-text) 45%, transparent)',
                            }}
                          >
                            {ticket.description}
                          </p>
                        )}
                        {remaining !== null && remaining > 0 && remaining <= 10 && (
                          <p className="text-[11px] font-semibold text-amber-400 mt-1.5 flex items-center gap-1">
                            <Clock className="h-3 w-3" /> Only {remaining} left
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-base font-bold tabular-nums text-[var(--brand-text)]">
                          {ticket.price === 0 ? 'Free' : formatCurrency(ticket.price)}
                        </span>
                        {!isSoldOut && (
                          <div
                            className="flex h-8 w-8 items-center justify-center transition-colors"
                            style={{
                              borderRadius: 'var(--brand-radius)',
                              backgroundColor:
                                'color-mix(in srgb, var(--brand-primary) 10%, transparent)',
                              color: 'var(--brand-primary)',
                            }}
                          >
                            <ArrowRight className="h-4 w-4" />
                          </div>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex items-center justify-center gap-4 pt-1">
            <span
              className="flex items-center gap-1 text-[11px]"
              style={{ color: 'color-mix(in srgb, var(--brand-text) 35%, transparent)' }}
            >
              <Shield className="h-2.5 w-2.5" /> Secure
            </span>
            <span
              className="flex items-center gap-1 text-[11px]"
              style={{ color: 'color-mix(in srgb, var(--brand-text) 35%, transparent)' }}
            >
              <Lock className="h-2.5 w-2.5" /> Encrypted
            </span>
            {event.ein && (
              <span
                className="text-[11px]"
                style={{ color: 'color-mix(in srgb, var(--brand-text) 35%, transparent)' }}
              >
                Tax-deductible
              </span>
            )}
          </div>
        </div>
      )}

      {/* ---- INFO STEP ---- */}
      {step === 'info' && selectedTicket && (
        <form onSubmit={handleInfoSubmit} className="space-y-4">
          <div>
            <h2 className="text-[17px] font-bold tracking-tight text-[var(--brand-text)]">
              Your information
            </h2>
            <div className="flex items-center gap-2 mt-1">
              <span
                className="text-xs"
                style={{ color: 'color-mix(in srgb, var(--brand-text) 45%, transparent)' }}
              >
                {selectedTicket.name}
              </span>
              <span
                className="text-xs"
                style={{ color: 'color-mix(in srgb, var(--brand-text) 25%, transparent)' }}
              >
                &middot;
              </span>
              <span className="text-xs font-semibold text-[var(--brand-text)]">
                {selectedTicket.price === 0 ? 'Free' : formatCurrency(selectedTicket.price * qty)}
              </span>
              {qty > 1 && (
                <span
                  className="text-xs"
                  style={{ color: 'color-mix(in srgb, var(--brand-text) 45%, transparent)' }}
                >
                  &times; {qty}
                </span>
              )}
            </div>
          </div>

          {intentError && (
            <div
              className="flex items-center gap-2 p-3 text-sm border"
              style={{
                borderRadius: 'var(--brand-radius)',
                backgroundColor: 'color-mix(in srgb, #f87171 10%, transparent)',
                borderColor: 'color-mix(in srgb, #f87171 20%, transparent)',
                color: '#f87171',
              }}
            >
              <XCircle className="h-4 w-4 shrink-0" />
              {intentError}
            </div>
          )}

          <div>
            <label
              className="block text-[11px] font-bold uppercase tracking-wider mb-1.5"
              style={{ color: 'color-mix(in srgb, var(--brand-text) 45%, transparent)' }}
            >
              Quantity
            </label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="flex h-8 w-8 items-center justify-center text-sm transition-colors disabled:opacity-40 border"
                style={{
                  borderRadius: 'var(--brand-radius)',
                  borderColor: 'color-mix(in srgb, var(--brand-text) 12%, transparent)',
                  backgroundColor: 'var(--brand-bg-light)',
                  color: 'var(--brand-text)',
                }}
                disabled={qty <= 1}
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="text-base font-bold tabular-nums min-w-[2ch] text-center text-[var(--brand-text)]">
                {qty}
              </span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(10, q + 1))}
                className="flex h-8 w-8 items-center justify-center text-sm transition-colors disabled:opacity-40 border"
                style={{
                  borderRadius: 'var(--brand-radius)',
                  borderColor: 'color-mix(in srgb, var(--brand-text) 12%, transparent)',
                  backgroundColor: 'var(--brand-bg-light)',
                  color: 'var(--brand-text)',
                }}
                disabled={qty >= 10}
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                className="block text-[11px] font-bold uppercase tracking-wider mb-1.5"
                style={{ color: 'color-mix(in srgb, var(--brand-text) 45%, transparent)' }}
              >
                First name
              </label>
              <input
                required
                type="text"
                autoComplete="given-name"
                placeholder="Jane"
                value={attendeeInfo.firstName}
                onChange={(e) => setAttendeeInfo((a) => ({ ...a, firstName: e.target.value }))}
                className="w-full px-3.5 py-2.5 text-sm border outline-none transition-all placeholder:opacity-40"
                style={{
                  ...inputStyle,
                  boxShadow: 'none',
                }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor =
                    'color-mix(in srgb, var(--brand-primary) 50%, transparent)';
                  e.currentTarget.style.boxShadow =
                    '0 0 0 4px color-mix(in srgb, var(--brand-primary) 10%, transparent)';
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor =
                    'color-mix(in srgb, var(--brand-text) 12%, transparent)';
                  e.currentTarget.style.boxShadow = 'none';
                }}
              />
            </div>
            <div>
              <label
                className="block text-[11px] font-bold uppercase tracking-wider mb-1.5"
                style={{ color: 'color-mix(in srgb, var(--brand-text) 45%, transparent)' }}
              >
                Last name
              </label>
              <input
                required
                type="text"
                autoComplete="family-name"
                placeholder="Smith"
                value={attendeeInfo.lastName}
                onChange={(e) => setAttendeeInfo((a) => ({ ...a, lastName: e.target.value }))}
                className="w-full px-3.5 py-2.5 text-sm border outline-none transition-all placeholder:opacity-40"
                style={{
                  ...inputStyle,
                  boxShadow: 'none',
                }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor =
                    'color-mix(in srgb, var(--brand-primary) 50%, transparent)';
                  e.currentTarget.style.boxShadow =
                    '0 0 0 4px color-mix(in srgb, var(--brand-primary) 10%, transparent)';
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor =
                    'color-mix(in srgb, var(--brand-text) 12%, transparent)';
                  e.currentTarget.style.boxShadow = 'none';
                }}
              />
            </div>
          </div>

          <div>
            <label
              className="block text-[11px] font-bold uppercase tracking-wider mb-1.5"
              style={{ color: 'color-mix(in srgb, var(--brand-text) 45%, transparent)' }}
            >
              Email
            </label>
            <div className="relative">
              <input
                required
                type="email"
                autoComplete="email"
                placeholder="jane@example.com"
                value={attendeeInfo.email}
                onChange={(e) => setAttendeeInfo((a) => ({ ...a, email: e.target.value }))}
                className="w-full px-3.5 py-2.5 pr-10 text-sm border outline-none transition-all placeholder:opacity-40"
                style={{
                  ...inputStyle,
                  boxShadow: 'none',
                }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor =
                    'color-mix(in srgb, var(--brand-primary) 50%, transparent)';
                  e.currentTarget.style.boxShadow =
                    '0 0 0 4px color-mix(in srgb, var(--brand-primary) 10%, transparent)';
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor =
                    'color-mix(in srgb, var(--brand-text) 12%, transparent)';
                  e.currentTarget.style.boxShadow = 'none';
                }}
              />
              <Mail
                className="absolute right-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5"
                style={{ color: 'color-mix(in srgb, var(--brand-text) 25%, transparent)' }}
              />
            </div>
          </div>

          <div>
            <label
              className="block text-[11px] font-bold uppercase tracking-wider mb-1.5"
              style={{ color: 'color-mix(in srgb, var(--brand-text) 45%, transparent)' }}
            >
              Phone <span className="font-normal normal-case tracking-normal">(optional)</span>
            </label>
            <input
              type="tel"
              autoComplete="tel"
              placeholder="+1 (555) 000-0000"
              value={attendeeInfo.phone}
              onChange={(e) => setAttendeeInfo((a) => ({ ...a, phone: e.target.value }))}
              className="w-full px-3.5 py-2.5 text-sm border outline-none transition-all placeholder:opacity-40"
              style={{
                ...inputStyle,
                boxShadow: 'none',
              }}
              onFocus={(e) => {
                e.currentTarget.style.borderColor =
                  'color-mix(in srgb, var(--brand-primary) 50%, transparent)';
                e.currentTarget.style.boxShadow =
                  '0 0 0 4px color-mix(in srgb, var(--brand-primary) 10%, transparent)';
              }}
              onBlur={(e) => {
                e.currentTarget.style.borderColor =
                  'color-mix(in srgb, var(--brand-text) 12%, transparent)';
                e.currentTarget.style.boxShadow = 'none';
              }}
            />
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setStep('tickets')}
              disabled={intentLoading}
              className="flex items-center gap-1.5 px-4 py-3 text-sm font-medium transition-all disabled:opacity-50 border"
              style={{
                borderRadius: 'var(--brand-radius)',
                borderColor: 'color-mix(in srgb, var(--brand-text) 12%, transparent)',
                backgroundColor: 'var(--brand-bg-light)',
                color: 'var(--brand-text-muted)',
              }}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="submit"
              disabled={intentLoading}
              className={cn(
                'flex-1 flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold text-white transition-all',
                intentLoading ? 'opacity-70' : 'hover:opacity-90 active:scale-[0.98]'
              )}
              style={{
                borderRadius: 'var(--brand-radius)',
                backgroundColor: 'var(--brand-primary)',
                boxShadow: !intentLoading
                  ? '0 0 20px color-mix(in srgb, var(--brand-primary) 25%, transparent)'
                  : undefined,
              }}
            >
              {intentLoading ? (
                <>
                  <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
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
                  Processing...
                </>
              ) : (
                <>
                  {selectedTicket.price > 0 ? 'Continue to payment' : 'Complete registration'}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* ---- PAYMENT STEP ---- */}
      {step === 'payment' && clientSecret && (
        <Elements
          stripe={getStripe(stripeAccountId)}
          options={{
            clientSecret,
            appearance: {
              theme: 'night',
              variables: {
                colorPrimary: branding.primaryColor,
                colorBackground: branding.backgroundColor,
                colorText: branding.textColor,
                colorTextSecondary:
                  'color-mix(in srgb, ' + branding.textColor + ' 60%, transparent)',
                colorTextPlaceholder:
                  'color-mix(in srgb, ' + branding.textColor + ' 35%, transparent)',
                colorDanger: '#f87171',
                fontFamily: `'${branding.fontFamily}', system-ui, -apple-system, sans-serif`,
                borderRadius:
                  branding.buttonStyle === 'pill'
                    ? '9999px'
                    : branding.buttonStyle === 'square'
                      ? '4px'
                      : '10px',
                spacingUnit: '4px',
              },
              rules: {
                '.Input': {
                  borderColor: 'color-mix(in srgb, ' + branding.textColor + ' 12%, transparent)',
                  backgroundColor: branding.backgroundColor,
                  boxShadow: 'none',
                  padding: '12px 16px',
                  color: branding.textColor,
                },
                '.Input:focus': {
                  borderColor: branding.primaryColor,
                  boxShadow:
                    '0 0 0 4px color-mix(in srgb, ' + branding.primaryColor + ' 10%, transparent)',
                },
                '.Label': {
                  fontWeight: '500',
                  fontSize: '12px',
                  marginBottom: '6px',
                  color: 'color-mix(in srgb, ' + branding.textColor + ' 60%, transparent)',
                },
                '.Tab': {
                  borderColor: 'color-mix(in srgb, ' + branding.textColor + ' 12%, transparent)',
                  backgroundColor:
                    'color-mix(in srgb, ' +
                    branding.backgroundColor +
                    ' 80%, ' +
                    branding.textColor +
                    ')',
                  color: 'color-mix(in srgb, ' + branding.textColor + ' 60%, transparent)',
                },
                '.Tab--selected': {
                  borderColor: branding.primaryColor,
                  backgroundColor: branding.primaryColor,
                  color: '#ffffff',
                },
              },
            },
          }}
        >
          <StripePaymentForm
            amountCents={amountCents}
            eventName={event.name}
            onSuccess={() => setStep('success')}
            onBack={() => setStep('info')}
          />
        </Elements>
      )}
    </div>
  );
}

// ===== Main Page =====

function EventPageInner({ orgSlug, eventSlug }: { orgSlug: string; eventSlug: string }) {
  const [event, setEvent] = useState<PublicEvent | null>(null);
  const [tickets, setTickets] = useState<TicketType[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [copied, setCopied] = useState(false);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const [showMobileCta, setShowMobileCta] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const [evtRes, tkRes] = await Promise.all([
          fetch(`${API_BASE}/public/events/${orgSlug}/${eventSlug}`),
          fetch(`${API_BASE}/public/events/${orgSlug}/${eventSlug}/tickets`),
        ]);
        if (!evtRes.ok) {
          setNotFound(true);
          return;
        }
        const evtJson = await evtRes.json();
        const tkJson = tkRes.ok ? await tkRes.json() : { data: [] };
        setEvent(evtJson.data ?? evtJson);
        setTickets(tkJson.data ?? tkJson);
      } catch {
        setNotFound(true);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [orgSlug, eventSlug]);

  useEffect(() => {
    if (!sidebarRef.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => setShowMobileCta(!entry.isIntersecting),
      { threshold: 0.1 }
    );
    observer.observe(sidebarRef.current);
    return () => observer.disconnect();
  }, [loading]);

  const dateInfo = useMemo(
    () => (event?.startDate ? fmtDateRange(event.startDate, event.endDate) : null),
    [event]
  );
  const totalSold = useMemo(() => tickets.reduce((s, t) => s + (t.soldCount ?? 0), 0), [tickets]);
  const totalCapacity = event?.capacity ?? null;
  const capacityPct = totalCapacity
    ? Math.min(100, Math.round((totalSold / totalCapacity) * 100))
    : null;
  const spotsLeft = totalCapacity ? Math.max(0, totalCapacity - totalSold) : null;
  const lowestPrice = useMemo(() => {
    const active = tickets.filter((t) => t.status !== 'inactive');
    if (!active.length) return null;
    return Math.min(...active.map((t) => t.price));
  }, [tickets]);

  const pageUrl = `${APP_URL}/e/${orgSlug}/${eventSlug}`;

  function handleCopyLink() {
    navigator.clipboard.writeText(pageUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (loading) return <EventSkeleton />;
  if (notFound || !event) return <NotFoundView />;

  return (
    <div
      className="min-h-screen"
      style={{
        backgroundColor: 'var(--brand-bg)',
        color: 'var(--brand-text)',
        fontFamily: 'var(--brand-font)',
      }}
    >
      <EventJsonLd event={event} tickets={tickets} />

      {/* ===== HERO ===== */}
      <div
        className="relative w-full overflow-hidden"
        style={{ height: event.coverImageUrl ? 'clamp(280px, 42vw, 480px)' : '200px' }}
      >
        {event.coverImageUrl ? (
          <>
            <Image
              src={event.coverImageUrl}
              alt={event.name}
              fill
              className="object-cover"
              priority
            />
            <div
              className="absolute inset-0"
              style={{
                background: `linear-gradient(to top, var(--brand-bg), color-mix(in srgb, var(--brand-bg) 40%, transparent), color-mix(in srgb, var(--brand-bg) 10%, transparent))`,
              }}
            />
            <div
              className="absolute inset-0"
              style={{
                background: `linear-gradient(to right, color-mix(in srgb, var(--brand-bg) 30%, transparent), transparent)`,
              }}
            />
          </>
        ) : (
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(135deg, var(--brand-bg-light), var(--brand-bg), color-mix(in srgb, var(--brand-secondary) 15%, var(--brand-bg)))`,
            }}
          >
            <div
              className="absolute inset-0 opacity-[0.08]"
              style={{
                backgroundImage: `radial-gradient(circle, var(--brand-primary) 1px, transparent 1px)`,
                backgroundSize: '32px 32px',
              }}
            />
            <div
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[300px] rounded-full blur-[120px]"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--brand-primary) 6%, transparent)',
              }}
            />
          </div>
        )}

        {/* Urgency banner */}
        {capacityPct !== null && capacityPct >= 80 && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10">
            <div className="flex items-center gap-2 rounded-full bg-gradient-to-r from-amber-500/90 to-orange-500/90 backdrop-blur-sm px-4 py-1.5 text-white text-xs font-semibold shadow-[0_0_20px_rgba(245,158,11,0.3)]">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-white" />
              </span>
              {capacityPct >= 95
                ? `Almost full \u2014 only ${spotsLeft} spot${spotsLeft !== 1 ? 's' : ''} left`
                : `Filling up fast \u2014 ${spotsLeft} spots remaining`}
            </div>
          </div>
        )}
      </div>

      {/* ===== STICKY ORG BAR ===== */}
      <div
        className="sticky top-0 z-20 backdrop-blur-xl border-b"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--brand-bg) 80%, transparent)',
          borderColor: 'color-mix(in srgb, var(--brand-text) 8%, transparent)',
        }}
      >
        <div className="mx-auto max-w-[1120px] flex items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            {event.orgLogo ? (
              <div className="relative">
                <Image
                  src={event.orgLogo}
                  alt={event.orgName ?? ''}
                  width={32}
                  height={32}
                  className="rounded-lg object-cover"
                  style={{
                    boxShadow: '0 0 0 2px color-mix(in srgb, var(--brand-text) 12%, transparent)',
                  }}
                />
                {event.isVerified && (
                  <div
                    className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full"
                    style={{
                      backgroundColor: 'var(--brand-primary)',
                      boxShadow: '0 0 0 2px var(--brand-bg)',
                    }}
                  >
                    <Check className="h-2 w-2 text-white" />
                  </div>
                )}
              </div>
            ) : (
              <div
                className="flex h-8 w-8 items-center justify-center rounded-lg"
                style={{
                  backgroundColor: 'var(--brand-bg-light)',
                  boxShadow: '0 0 0 2px color-mix(in srgb, var(--brand-text) 12%, transparent)',
                }}
              >
                <Building2
                  className="h-4 w-4"
                  style={{ color: 'color-mix(in srgb, var(--brand-text) 45%, transparent)' }}
                />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="text-sm font-semibold truncate text-[var(--brand-text)]">
                  {event.orgName ?? 'Organization'}
                </p>
                {event.isVerified && !event.orgLogo && (
                  <Shield className="h-3 w-3 shrink-0" style={{ color: 'var(--brand-primary)' }} />
                )}
              </div>
              {event.ein && (
                <p
                  className="text-[10px]"
                  style={{ color: 'color-mix(in srgb, var(--brand-text) 40%, transparent)' }}
                >
                  EIN {event.ein} &middot; Tax-deductible
                </p>
              )}
            </div>
          </div>
          <button
            onClick={handleCopyLink}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium transition-colors border hover:opacity-80"
            style={{
              borderRadius: 'var(--brand-radius)',
              borderColor: 'color-mix(in srgb, var(--brand-text) 12%, transparent)',
              backgroundColor: 'var(--brand-bg-light)',
              color: 'var(--brand-text-muted)',
            }}
          >
            {copied ? (
              <Check className="h-3 w-3 text-emerald-400" />
            ) : (
              <Share2 className="h-3 w-3" />
            )}
            {copied ? 'Copied' : 'Share'}
          </button>
        </div>
      </div>

      {/* ===== MAIN CONTENT ===== */}
      <div className="mx-auto max-w-[1120px] px-4 py-8 sm:px-6 lg:px-8">
        <div
          className={cn(
            'flex flex-col gap-6 lg:flex-row lg:gap-8',
            event.coverImageUrl && '-mt-20 relative z-10'
          )}
        >
          {/* -- LEFT COLUMN -- */}
          <div className="min-w-0 flex-1 space-y-6">
            {/* Title + badges */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                {event.isVirtual ? (
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold border"
                    style={{
                      backgroundColor:
                        'color-mix(in srgb, var(--brand-secondary) 10%, transparent)',
                      borderColor: 'color-mix(in srgb, var(--brand-secondary) 20%, transparent)',
                      color: 'var(--brand-secondary)',
                    }}
                  >
                    <Globe className="h-3 w-3" /> Online
                  </span>
                ) : (
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold border"
                    style={{
                      backgroundColor: 'color-mix(in srgb, var(--brand-primary) 10%, transparent)',
                      borderColor: 'color-mix(in srgb, var(--brand-primary) 20%, transparent)',
                      color: 'var(--brand-primary)',
                    }}
                  >
                    <MapPin className="h-3 w-3" /> In-person
                  </span>
                )}
                {event.attendeeCount != null && event.attendeeCount > 0 && (
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium border"
                    style={{
                      backgroundColor: 'var(--brand-bg-light)',
                      borderColor: 'color-mix(in srgb, var(--brand-text) 12%, transparent)',
                      color: 'var(--brand-text-muted)',
                    }}
                  >
                    <Users className="h-3 w-3" /> <AnimatedValue to={event.attendeeCount} />{' '}
                    attending
                  </span>
                )}
              </div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl lg:text-[2.25rem] leading-[1.1] text-[var(--brand-text)]">
                {event.name}
              </h1>
            </div>

            {/* Countdown */}
            {event.startDate && <CountdownTimer targetDate={event.startDate} />}

            {/* Date & Time card */}
            {dateInfo && (
              <div
                className="rounded-lg border p-5 backdrop-blur-sm"
                style={{
                  borderColor: 'color-mix(in srgb, var(--brand-text) 12%, transparent)',
                  backgroundColor: 'color-mix(in srgb, var(--brand-bg-light) 80%, transparent)',
                }}
              >
                <div className="flex items-start gap-4">
                  <div
                    className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-lg"
                    style={{
                      background: `linear-gradient(135deg, color-mix(in srgb, var(--brand-primary) 20%, transparent), color-mix(in srgb, var(--brand-primary) 5%, transparent))`,
                      color: 'var(--brand-primary)',
                      boxShadow:
                        'inset 0 0 0 1px color-mix(in srgb, var(--brand-primary) 20%, transparent)',
                    }}
                  >
                    <span className="text-[10px] font-bold uppercase leading-none tracking-wide">
                      {new Date(event.startDate!).toLocaleDateString('en-US', { month: 'short' })}
                    </span>
                    <span className="text-xl font-extrabold leading-none mt-0.5">
                      {new Date(event.startDate!).getDate()}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[var(--brand-text)]">
                      {dateInfo.date}
                    </p>
                    <p className="text-sm mt-0.5 flex items-center gap-1.5 text-[var(--brand-text-muted)]">
                      <Clock
                        className="h-3.5 w-3.5 shrink-0"
                        style={{ color: 'color-mix(in srgb, var(--brand-text) 45%, transparent)' }}
                      />
                      {dateInfo.time}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Location card */}
            <div
              className="rounded-lg border p-5 backdrop-blur-sm"
              style={{
                borderColor: 'color-mix(in srgb, var(--brand-text) 12%, transparent)',
                backgroundColor: 'color-mix(in srgb, var(--brand-bg-light) 80%, transparent)',
              }}
            >
              <div className="flex items-start gap-4">
                <div
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg"
                  style={{ backgroundColor: 'var(--brand-bg-light)' }}
                >
                  {event.isVirtual ? (
                    <Globe
                      className="h-6 w-6"
                      style={{ color: 'color-mix(in srgb, var(--brand-text) 45%, transparent)' }}
                    />
                  ) : (
                    <MapPin
                      className="h-6 w-6"
                      style={{ color: 'color-mix(in srgb, var(--brand-text) 45%, transparent)' }}
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  {event.isVirtual ? (
                    <>
                      <p className="text-sm font-semibold text-[var(--brand-text)]">Online event</p>
                      <p className="text-sm mt-0.5 text-[var(--brand-text-muted)]">
                        Link will be provided after registration
                      </p>
                    </>
                  ) : (
                    <>
                      {event.venueName && (
                        <p className="text-sm font-semibold text-[var(--brand-text)]">
                          {event.venueName}
                        </p>
                      )}
                      {event.venueAddress && (
                        <p className="text-sm mt-0.5 text-[var(--brand-text-muted)]">
                          {event.venueAddress}
                        </p>
                      )}
                      {!event.venueName && !event.venueAddress && (
                        <p
                          className="text-sm"
                          style={{
                            color: 'color-mix(in srgb, var(--brand-text) 45%, transparent)',
                          }}
                        >
                          Venue details to be announced
                        </p>
                      )}
                      {event.venueAddress && (
                        <a
                          href={`https://maps.google.com/?q=${encodeURIComponent(event.venueAddress)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 mt-2 text-xs font-medium transition-colors hover:opacity-80"
                          style={{ color: 'var(--brand-primary)' }}
                        >
                          <Navigation className="h-3 w-3" /> Get directions
                        </a>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Capacity */}
            {capacityPct !== null && (
              <div
                className="rounded-lg border p-5 backdrop-blur-sm"
                style={{
                  borderColor: 'color-mix(in srgb, var(--brand-text) 12%, transparent)',
                  backgroundColor: 'color-mix(in srgb, var(--brand-bg-light) 80%, transparent)',
                }}
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="flex items-center gap-1.5 text-sm font-medium text-[var(--brand-text)]">
                    <Users
                      className="h-4 w-4"
                      style={{ color: 'color-mix(in srgb, var(--brand-text) 45%, transparent)' }}
                    />{' '}
                    Attendance
                  </span>
                  <span className="text-sm font-bold tabular-nums text-[var(--brand-text)]">
                    <AnimatedValue to={totalSold} /> / {totalCapacity}
                  </span>
                </div>
                <div
                  className="h-2 rounded-full overflow-hidden"
                  style={{ backgroundColor: 'var(--brand-bg-light)' }}
                >
                  <div
                    className={cn(
                      'h-full rounded-full transition-all duration-1000 ease-out',
                      capacityPct >= 90
                        ? 'bg-gradient-to-r from-red-500 to-orange-500 shadow-[0_0_10px_rgba(239,68,68,0.3)]'
                        : capacityPct >= 70
                          ? 'bg-gradient-to-r from-amber-500 to-yellow-500 shadow-[0_0_10px_rgba(245,158,11,0.2)]'
                          : ''
                    )}
                    style={{
                      width: `${capacityPct}%`,
                      ...(capacityPct < 70
                        ? {
                            background: `linear-gradient(to right, var(--brand-primary), var(--brand-primary-light))`,
                            boxShadow:
                              '0 0 10px color-mix(in srgb, var(--brand-primary) 20%, transparent)',
                          }
                        : {}),
                    }}
                  />
                </div>
                <p
                  className={cn(
                    'text-xs mt-2 font-medium',
                    capacityPct >= 90 ? 'text-red-400' : capacityPct >= 70 ? 'text-amber-400' : ''
                  )}
                  style={
                    capacityPct < 70
                      ? { color: 'color-mix(in srgb, var(--brand-text) 45%, transparent)' }
                      : undefined
                  }
                >
                  {capacityPct >= 95
                    ? `Almost full \u2014 only ${spotsLeft} spot${spotsLeft !== 1 ? 's' : ''} left`
                    : capacityPct >= 70
                      ? `${spotsLeft} spots remaining`
                      : `${capacityPct}% filled`}
                </p>
              </div>
            )}

            {/* Divider */}
            <div
              className="h-px"
              style={{ backgroundColor: 'color-mix(in srgb, var(--brand-text) 10%, transparent)' }}
            />

            {/* About */}
            {event.description && (
              <div className="space-y-3">
                <h2 className="text-base font-bold tracking-tight text-[var(--brand-text)]">
                  About this event
                </h2>
                <div className="text-sm leading-relaxed whitespace-pre-wrap text-[var(--brand-text-muted)]">
                  {event.description}
                </div>
              </div>
            )}

            <div
              className="h-px"
              style={{ backgroundColor: 'color-mix(in srgb, var(--brand-text) 10%, transparent)' }}
            />

            {/* Share */}
            <div className="space-y-3">
              <h2 className="text-base font-bold tracking-tight text-[var(--brand-text)]">
                Share this event
              </h2>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium transition-colors border hover:opacity-80"
                  style={{
                    borderRadius: 'var(--brand-radius)',
                    borderColor: 'color-mix(in srgb, var(--brand-text) 12%, transparent)',
                    backgroundColor: 'var(--brand-bg-light)',
                    color: 'var(--brand-text)',
                  }}
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copied ? 'Copied' : 'Copy link'}
                </button>
                <a
                  href={`https://x.com/intent/tweet?text=${encodeURIComponent(event.name)}&url=${encodeURIComponent(pageUrl)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium transition-colors border hover:opacity-80"
                  style={{
                    borderRadius: 'var(--brand-radius)',
                    borderColor: 'color-mix(in srgb, var(--brand-text) 12%, transparent)',
                    backgroundColor: 'var(--brand-bg-light)',
                    color: 'var(--brand-text)',
                  }}
                >
                  <ExternalLink className="h-3.5 w-3.5" /> X / Twitter
                </a>
                <a
                  href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(pageUrl)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium transition-colors border hover:opacity-80"
                  style={{
                    borderRadius: 'var(--brand-radius)',
                    borderColor: 'color-mix(in srgb, var(--brand-text) 12%, transparent)',
                    backgroundColor: 'var(--brand-bg-light)',
                    color: 'var(--brand-text)',
                  }}
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Facebook
                </a>
                <a
                  href={`mailto:?subject=${encodeURIComponent(`Join me at ${event.name}`)}&body=${encodeURIComponent(`Check out this event: ${pageUrl}`)}`}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium transition-colors border hover:opacity-80"
                  style={{
                    borderRadius: 'var(--brand-radius)',
                    borderColor: 'color-mix(in srgb, var(--brand-text) 12%, transparent)',
                    backgroundColor: 'var(--brand-bg-light)',
                    color: 'var(--brand-text)',
                  }}
                >
                  <Mail className="h-3.5 w-3.5" /> Email
                </a>
              </div>
            </div>
          </div>

          {/* -- RIGHT COLUMN -- Ticket Sidebar */}
          <div ref={sidebarRef} className="w-full lg:w-[400px] lg:shrink-0">
            <div className="lg:sticky lg:top-16">
              <div
                className="rounded-lg border p-6 backdrop-blur-sm"
                style={{
                  borderColor: 'color-mix(in srgb, var(--brand-text) 12%, transparent)',
                  backgroundColor: 'color-mix(in srgb, var(--brand-bg-light) 90%, transparent)',
                  boxShadow:
                    '0 0 40px color-mix(in srgb, var(--brand-bg) 70%, transparent), 0 0 80px color-mix(in srgb, var(--brand-primary) 5%, transparent)',
                }}
              >
                <TicketSidebar
                  event={event}
                  tickets={tickets}
                  orgSlug={orgSlug}
                  eventSlug={eventSlug}
                />
              </div>

              <p
                className="text-center text-[11px] mt-3"
                style={{ color: 'color-mix(in srgb, var(--brand-text) 35%, transparent)' }}
              >
                By registering, you agree to the organizer&apos;s terms.
                <br />
                Powered by{' '}
                <span
                  className="font-medium"
                  style={{ color: 'color-mix(in srgb, var(--brand-text) 50%, transparent)' }}
                >
                  DonorLens
                </span>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ===== MOBILE FIXED CTA ===== */}
      <div
        className={cn(
          'fixed bottom-0 inset-x-0 z-30 border-t backdrop-blur-xl px-4 py-3 transition-all duration-300 lg:hidden',
          showMobileCta ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0'
        )}
        style={{
          backgroundColor: 'color-mix(in srgb, var(--brand-bg) 95%, transparent)',
          borderColor: 'color-mix(in srgb, var(--brand-text) 10%, transparent)',
          paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
        }}
      >
        <div className="flex items-center justify-between gap-4 max-w-md mx-auto">
          <div className="min-w-0">
            <p className="text-sm font-bold truncate text-[var(--brand-text)]">{event.name}</p>
            <p
              className="text-xs"
              style={{ color: 'color-mix(in srgb, var(--brand-text) 45%, transparent)' }}
            >
              {lowestPrice !== null
                ? lowestPrice === 0
                  ? 'Free'
                  : `From ${formatCurrency(lowestPrice)}`
                : 'Registration'}
            </p>
          </div>
          <button
            onClick={() =>
              sidebarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }
            className="shrink-0 flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white active:scale-[0.98] transition-all min-h-[44px]"
            style={{
              borderRadius: 'var(--brand-radius)',
              backgroundColor: 'var(--brand-primary)',
              boxShadow: '0 0 20px color-mix(in srgb, var(--brand-primary) 30%, transparent)',
            }}
          >
            <Ticket className="h-4 w-4" /> Get Tickets
          </button>
        </div>
      </div>
    </div>
  );
}

// ===== Skeleton =====

function EventSkeleton() {
  return (
    <div className="min-h-screen" style={{ backgroundColor: 'var(--brand-bg, #0c1929)' }}>
      <div
        className="relative w-full"
        style={{
          height: 'clamp(280px, 42vw, 480px)',
          background: `linear-gradient(135deg, var(--brand-bg-light, #112240), var(--brand-bg, #0c1929))`,
        }}
      >
        <div
          className="absolute inset-0 animate-pulse"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--brand-bg-light, #112240) 50%, transparent)',
          }}
        />
      </div>

      <div
        className="border-b"
        style={{
          borderColor: 'color-mix(in srgb, var(--brand-text, #fff) 8%, transparent)',
          backgroundColor: 'var(--brand-bg, #0c1929)',
        }}
      >
        <div className="mx-auto max-w-[1120px] flex items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div
            className="h-8 w-8 rounded-lg animate-pulse"
            style={{ backgroundColor: 'var(--brand-bg-light, #112240)' }}
          />
          <div className="space-y-1.5 flex-1">
            <div
              className="h-3.5 w-32 rounded animate-pulse"
              style={{ backgroundColor: 'var(--brand-bg-light, #112240)' }}
            />
            <div
              className="h-2.5 w-20 rounded animate-pulse"
              style={{ backgroundColor: 'var(--brand-bg-light, #112240)' }}
            />
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-[1120px] px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:gap-8 -mt-20 relative z-10">
          <div className="flex-1 space-y-4">
            <div className="space-y-3">
              <div className="flex gap-2">
                <div
                  className="h-5 w-16 rounded-full animate-pulse"
                  style={{ backgroundColor: 'var(--brand-bg-light, #112240)' }}
                />
                <div
                  className="h-5 w-20 rounded-full animate-pulse"
                  style={{ backgroundColor: 'var(--brand-bg-light, #112240)' }}
                />
              </div>
              <div
                className="h-10 w-3/4 rounded animate-pulse"
                style={{ backgroundColor: 'var(--brand-bg-light, #112240)' }}
              />
            </div>
            <div
              className="h-20 rounded-lg animate-pulse"
              style={{
                backgroundColor:
                  'color-mix(in srgb, var(--brand-bg-light, #112240) 80%, transparent)',
              }}
            />
            <div
              className="h-20 rounded-lg animate-pulse"
              style={{
                backgroundColor:
                  'color-mix(in srgb, var(--brand-bg-light, #112240) 80%, transparent)',
              }}
            />
            <div
              className="h-px"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--brand-text, #fff) 10%, transparent)',
              }}
            />
            <div className="space-y-2">
              <div
                className="h-4 w-40 rounded animate-pulse"
                style={{ backgroundColor: 'var(--brand-bg-light, #112240)' }}
              />
              <div
                className="h-3 w-full rounded animate-pulse"
                style={{ backgroundColor: 'var(--brand-bg-light, #112240)' }}
              />
              <div
                className="h-3 w-5/6 rounded animate-pulse"
                style={{ backgroundColor: 'var(--brand-bg-light, #112240)' }}
              />
              <div
                className="h-3 w-2/3 rounded animate-pulse"
                style={{ backgroundColor: 'var(--brand-bg-light, #112240)' }}
              />
            </div>
          </div>
          <div className="w-full lg:w-[400px]">
            <div
              className="rounded-lg border p-6 space-y-4"
              style={{
                borderColor: 'color-mix(in srgb, var(--brand-text, #fff) 12%, transparent)',
                backgroundColor:
                  'color-mix(in srgb, var(--brand-bg-light, #112240) 80%, transparent)',
              }}
            >
              <div
                className="h-5 w-28 rounded animate-pulse"
                style={{ backgroundColor: 'var(--brand-bg-light, #112240)' }}
              />
              <div
                className="h-16 rounded-lg animate-pulse"
                style={{ backgroundColor: 'var(--brand-bg-light, #112240)' }}
              />
              <div
                className="h-16 rounded-lg animate-pulse"
                style={{ backgroundColor: 'var(--brand-bg-light, #112240)' }}
              />
              <div
                className="h-10 rounded-lg animate-pulse"
                style={{
                  backgroundColor:
                    'color-mix(in srgb, var(--brand-primary, #10b981) 20%, transparent)',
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

function NotFoundView() {
  return (
    <main
      className="flex min-h-screen flex-col items-center justify-center px-4 text-center"
      style={{ backgroundColor: 'var(--brand-bg, #0c1929)' }}
    >
      <div className="space-y-4">
        <div className="relative mx-auto w-14 h-14">
          <div
            className="absolute inset-0 rounded-full animate-pulse"
            style={{ backgroundColor: 'var(--brand-bg-light, #112240)' }}
          />
          <div
            className="relative w-14 h-14 rounded-full border flex items-center justify-center"
            style={{
              backgroundColor:
                'color-mix(in srgb, var(--brand-bg-light, #112240) 80%, transparent)',
              borderColor: 'color-mix(in srgb, var(--brand-text, #fff) 12%, transparent)',
            }}
          >
            <Ticket
              className="h-8 w-8"
              style={{ color: 'color-mix(in srgb, var(--brand-text, #fff) 45%, transparent)' }}
            />
          </div>
        </div>
        <div className="space-y-2">
          <h1
            className="text-xl font-bold tracking-tight"
            style={{ color: 'var(--brand-text, #fff)' }}
          >
            Event not found
          </h1>
          <p
            className="max-w-xs text-sm leading-relaxed"
            style={{ color: 'color-mix(in srgb, var(--brand-text, #fff) 45%, transparent)' }}
          >
            This event may have ended, been cancelled, or the link may be incorrect.
          </p>
        </div>
      </div>
    </main>
  );
}

// ===== Export =====

export default function EventPageClient({
  orgSlug,
  eventSlug,
}: {
  orgSlug: string;
  eventSlug: string;
}) {
  return <EventPageInner orgSlug={orgSlug} eventSlug={eventSlug} />;
}

export { EventSkeleton };
