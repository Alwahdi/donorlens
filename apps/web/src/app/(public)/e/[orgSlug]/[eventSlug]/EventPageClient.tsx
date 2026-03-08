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
} from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';
import { formatCurrency } from '@/lib/format';
import { downloadIcs, googleCalendarUrl } from '@/lib/calendar';

// ===== Navy Dark Theme Tokens =====
// Instead of CSS variables, we bake the dark navy palette directly.

const T = {
  bg: 'bg-[#0a0f1e]',
  bgCard: 'bg-[#111827]/80',
  bgCardSolid: 'bg-[#111827]',
  bgMuted: 'bg-[#1a2237]',
  bgHover: 'hover:bg-[#1a2237]',
  border: 'border-[#1e293b]',
  borderLight: 'border-[#1e293b]/60',
  borderHover: 'hover:border-[#3b82f6]/40',
  text: 'text-[#f1f5f9]',
  textMuted: 'text-[#94a3b8]',
  textDim: 'text-[#64748b]',
  accent: 'text-[#60a5fa]',
  accentBg: 'bg-[#3b82f6]',
  accentBgSoft: 'bg-[#3b82f6]/10',
  accentBorder: 'border-[#3b82f6]/20',
  ring: 'ring-[#3b82f6]/20',
  success: 'text-[#34d399]',
  successBg: 'bg-[#34d399]/10',
  successBorder: 'border-[#34d399]/20',
  warning: 'text-[#fbbf24]',
  destructive: 'text-[#f87171]',
  destructiveBg: 'bg-[#f87171]/10',
  destructiveBorder: 'border-[#f87171]/20',
} as const;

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
  return new Date(iso).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}

function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
}

function fmtDateRange(start?: string, end?: string) {
  if (!start) return null;
  const s = new Date(start);
  const startDate = fmtDate(start);
  const startTime = fmtTime(start);
  if (!end) return { date: startDate, time: startTime };
  const e = new Date(end);
  if (s.toDateString() === e.toDateString()) return { date: startDate, time: `${startTime} – ${fmtTime(end)}` };
  return { date: `${startDate} – ${fmtDate(end)}`, time: `${startTime} – ${fmtTime(end)}` };
}

// ===== Animated Counter =====

function AnimatedValue({ to, prefix = '', suffix = '', className }: { to: number; prefix?: string; suffix?: string; className?: string }) {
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
      {prefix}{val.toLocaleString()}{suffix}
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
    <div className="flex items-center gap-2" aria-live="polite" aria-label={`${days} days, ${hours} hours, ${minutes} minutes until event`}>
      {blocks.map((b, i) => (
        <div key={b.label} className="flex items-center gap-2">
          <div className="flex flex-col items-center rounded-xl bg-[#1a2237] border border-[#1e293b] px-3 py-2 min-w-[52px]">
            <span className="text-xl font-bold tabular-nums leading-none text-white">
              {String(b.value).padStart(2, '0')}
            </span>
            <span className="text-[9px] font-semibold uppercase tracking-widest text-[#64748b] mt-1">{b.label}</span>
          </div>
          {i < blocks.length - 1 && (
            <span className="text-[#334155] text-xl font-bold leading-none">:</span>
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
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />;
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
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Summary pill */}
      <div className="flex items-center justify-between rounded-xl bg-[#3b82f6]/[0.06] border border-[#3b82f6]/15 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#3b82f6]/15">
            <Ticket className="h-4 w-4 text-[#60a5fa]" />
          </div>
          <div>
            <p className="text-xs text-[#64748b] leading-none">Registering for</p>
            <p className="text-sm font-semibold text-[#f1f5f9] mt-0.5 leading-none truncate max-w-[180px]">{eventName}</p>
          </div>
        </div>
        <span className="text-lg font-bold tabular-nums text-[#60a5fa]">{formatCurrency(amountCents / 100)}</span>
      </div>

      <div className="rounded-xl border border-[#1e293b] bg-[#0f172a] p-4">
        <PaymentElement onLoadError={() => setErrorMsg('Unable to load payment form. Please refresh and try again.')} />
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl bg-[#f87171]/10 border border-[#f87171]/20 p-3 text-sm text-[#f87171]">
          <XCircle className="h-4 w-4 shrink-0" />
          {errorMsg}
        </div>
      )}

      <div className="flex gap-2.5">
        <button
          type="button"
          onClick={onBack}
          disabled={status === 'processing'}
          className="flex items-center gap-1.5 rounded-xl border border-[#1e293b] bg-[#111827] px-4 py-3 text-sm font-medium text-[#94a3b8] hover:bg-[#1a2237] transition-all disabled:opacity-50"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="submit"
          disabled={!stripe || !elements || status === 'processing'}
          className={cn(
            'flex-1 relative flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold text-white transition-all disabled:cursor-not-allowed overflow-hidden',
            status === 'processing'
              ? 'bg-[#3b82f6]/70'
              : 'bg-[#3b82f6] hover:bg-[#2563eb] active:scale-[0.98] shadow-[0_0_20px_rgba(59,130,246,0.25)]'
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
              Pay {formatCurrency(amountCents / 100)}
            </>
          )}
        </button>
      </div>

      <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#475569]">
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
  const [step, setStep] = useState<Step>('tickets');
  const [selectedTicket, setSelectedTicket] = useState<TicketType | null>(null);
  const [qty, setQty] = useState(1);
  const [attendeeInfo, setAttendeeInfo] = useState<AttendeeInfo>({ firstName: '', lastName: '', email: '', phone: '' });
  const [intentLoading, setIntentLoading] = useState(false);
  const [intentError, setIntentError] = useState<string | null>(null);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [stripeAccountId, setStripeAccountId] = useState<string | null>(null);
  const [amountCents, setAmountCents] = useState(0);
  const [copied, setCopied] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);

  const pageUrl = `${APP_URL}/e/${orgSlug}/${eventSlug}`;

  const lowestPrice = useMemo(() => {
    const active = tickets.filter(t => t.status !== 'inactive');
    if (!active.length) return null;
    return Math.min(...active.map(t => t.price));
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

  const inputCls = 'w-full rounded-xl border border-[#1e293b] bg-[#0f172a] px-3.5 py-2.5 text-sm text-[#f1f5f9] placeholder:text-[#475569] outline-none focus:border-[#3b82f6]/50 focus:ring-4 focus:ring-[#3b82f6]/10 transition-all';
  const labelCls = 'block text-[11px] font-bold uppercase tracking-wider text-[#64748b] mb-1.5';

  // ---- SUCCESS ----
  if (step === 'success') {
    return (
      <div ref={formRef} className="space-y-6 py-2">
        <div className="text-center space-y-5 py-2">
          <div className="relative mx-auto w-24 h-24">
            <div className="absolute inset-0 rounded-full bg-[#34d399]/20 animate-[ping_3s_ease-out_infinite] scale-125" />
            <div className="absolute inset-0 rounded-full bg-[#3b82f6]/10 animate-[ping_2.5s_ease-out_0.5s_infinite] scale-150" />
            <div className="relative w-24 h-24 rounded-full bg-gradient-to-br from-[#34d399]/30 via-[#34d399]/10 to-transparent border border-[#34d399]/30 flex items-center justify-center shadow-[0_0_30px_rgba(52,211,153,0.15)]">
              <CheckCircle2 className="h-12 w-12 text-[#34d399] drop-shadow-[0_0_12px_rgba(52,211,153,0.4)]" />
            </div>
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-extrabold text-white tracking-tight leading-tight">You&apos;re registered!</h2>
            <p className="text-sm text-[#94a3b8] max-w-[280px] mx-auto leading-relaxed">
              Confirmation sent to <span className="font-bold text-white bg-[#3b82f6]/10 px-1.5 py-0.5 rounded-md">{attendeeInfo.email}</span>
            </p>
          </div>
        </div>

        {/* Event summary */}
        <div className="rounded-xl border border-[#1e293b] bg-[#0f172a] p-4 space-y-2.5">
          <p className="text-sm font-semibold text-white">{event.name}</p>
          {event.startDate && (
            <div className="flex items-center gap-2 text-sm text-[#94a3b8]">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-[#64748b]" />
              <span>{fmtDate(event.startDate)} · {fmtTime(event.startDate)}</span>
            </div>
          )}
          {event.isVirtual ? (
            <div className="flex items-center gap-2 text-sm text-[#94a3b8]">
              <Globe className="h-3.5 w-3.5 shrink-0 text-[#64748b]" /> Online event
            </div>
          ) : event.venueName ? (
            <div className="flex items-center gap-2 text-sm text-[#94a3b8]">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#64748b]" /> {event.venueName}
            </div>
          ) : null}
          {selectedTicket && (
            <div className="flex items-center gap-2 text-sm text-[#94a3b8]">
              <Ticket className="h-3.5 w-3.5 shrink-0 text-[#64748b]" />
              {selectedTicket.name}{qty > 1 ? ` × ${qty}` : ''}
              {amountCents > 0 ? ` · ${formatCurrency(amountCents / 100)}` : ' · Free'}
            </div>
          )}
        </div>

        {/* Add to calendar */}
        {event.startDate && (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748b] text-center">Add to calendar</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => downloadIcs({
                  name: event.name, description: event.description, startDate: event.startDate!,
                  endDate: event.endDate, venueName: event.venueName, venueAddress: event.venueAddress,
                  isVirtual: event.isVirtual, virtualUrl: event.virtualUrl,
                })}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-[#1e293b] bg-[#111827] py-2.5 text-xs font-medium text-[#e2e8f0] hover:bg-[#1a2237] transition-colors"
              >
                <Calendar className="h-3 w-3" /> Apple / Outlook
              </button>
              <a
                href={googleCalendarUrl({
                  name: event.name, description: event.description, startDate: event.startDate!,
                  endDate: event.endDate, venueName: event.venueName, venueAddress: event.venueAddress,
                  isVirtual: event.isVirtual, virtualUrl: event.virtualUrl,
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-1.5 rounded-xl border border-[#1e293b] bg-[#111827] py-2.5 text-xs font-medium text-[#e2e8f0] hover:bg-[#1a2237] transition-colors"
              >
                <Calendar className="h-3 w-3" /> Google
              </a>
            </div>
          </div>
        )}

        {/* Share */}
        <div className="space-y-2.5">
          <p className="text-xs font-medium text-center text-[#64748b]">Spread the word — invite others</p>
          <div className="grid grid-cols-3 gap-2">
            <a
              href={`https://x.com/intent/tweet?text=${encodeURIComponent(`I'm attending ${event.name}! Join me:`)}&url=${encodeURIComponent(pageUrl)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 rounded-lg border border-[#1e293b] bg-[#111827] py-2.5 text-xs font-medium text-[#e2e8f0] hover:bg-[#1a2237] transition-colors"
            >
              <ExternalLink className="h-3 w-3" /> Share
            </a>
            <a
              href={`mailto:?subject=${encodeURIComponent(`Join me at ${event.name}`)}&body=${encodeURIComponent(`Check out this event: ${pageUrl}`)}`}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-[#1e293b] bg-[#111827] py-2.5 text-xs font-medium text-[#e2e8f0] hover:bg-[#1a2237] transition-colors"
            >
              <Mail className="h-3 w-3" /> Email
            </a>
            <button
              onClick={handleCopyLink}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-[#1e293b] bg-[#111827] py-2.5 text-xs font-medium text-[#e2e8f0] hover:bg-[#1a2237] transition-colors"
            >
              {copied ? <Check className="h-3 w-3 text-[#34d399]" /> : <Copy className="h-3 w-3" />}
              {copied ? 'Copied!' : 'Link'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={formRef} id="register" className="space-y-5">

      {/* Step indicator */}
      <div className="flex gap-1">
        {(['tickets', 'info', 'payment'] as Step[]).map((s, i) => {
          const stepIndex = ['tickets', 'info', 'payment'].indexOf(step);
          return (
            <div
              key={s}
              className={cn(
                'h-[3px] flex-1 rounded-full transition-all duration-500',
                i <= stepIndex ? 'bg-[#3b82f6]' : 'bg-[#1e293b]'
              )}
            />
          );
        })}
      </div>

      {/* ---- TICKETS STEP ---- */}
      {step === 'tickets' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[17px] font-bold text-white tracking-tight">Get tickets</h2>
              <p className="text-xs text-[#64748b] mt-0.5">
                {lowestPrice !== null
                  ? lowestPrice === 0 ? 'Free registration' : `From ${formatCurrency(lowestPrice)}`
                  : 'Select a ticket type'}
              </p>
            </div>
            {event.attendeeCount != null && event.attendeeCount > 0 && (
              <div className="flex items-center gap-1.5 rounded-full bg-[#3b82f6]/[0.08] border border-[#3b82f6]/15 px-2.5 py-1">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#3b82f6] opacity-75" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#3b82f6]" />
                </span>
                <span className="text-[11px] font-semibold text-[#60a5fa] tabular-nums">{event.attendeeCount} attending</span>
              </div>
            )}
          </div>

          {tickets.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#1e293b] bg-[#0f172a] p-8 text-center">
              <Ticket className="h-6 w-6 mx-auto text-[#334155] mb-2" />
              <p className="text-sm text-[#64748b]">No tickets available yet</p>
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
                      'group w-full rounded-2xl border p-4 text-left transition-all duration-200',
                      isSoldOut
                        ? 'border-[#1e293b] bg-[#0f172a]/50 opacity-50 cursor-not-allowed'
                        : 'border-[#1e293b] hover:border-[#3b82f6]/40 hover:bg-[#3b82f6]/[0.04] hover:shadow-[0_0_20px_rgba(59,130,246,0.08)] hover:scale-[1.01] cursor-pointer active:scale-[0.99]'
                    )}
                    aria-label={`${ticket.name} - ${ticket.price === 0 ? 'Free' : formatCurrency(ticket.price)}${remaining !== null ? ` - ${remaining} remaining` : ''}`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-[#f1f5f9] truncate">{ticket.name}</p>
                          {isSoldOut && (
                            <span className="shrink-0 rounded-full bg-[#f87171]/10 border border-[#f87171]/20 px-2 py-0.5 text-[10px] font-semibold text-[#f87171]">
                              Sold out
                            </span>
                          )}
                        </div>
                        {ticket.description && (
                          <p className="text-xs text-[#64748b] mt-1 line-clamp-2 leading-relaxed">{ticket.description}</p>
                        )}
                        {remaining !== null && remaining > 0 && remaining <= 10 && (
                          <p className="text-[11px] font-semibold text-[#fbbf24] mt-1.5 flex items-center gap-1">
                            <Clock className="h-3 w-3" /> Only {remaining} left
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-base font-bold text-white tabular-nums">
                          {ticket.price === 0 ? 'Free' : formatCurrency(ticket.price)}
                        </span>
                        {!isSoldOut && (
                          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#3b82f6]/10 text-[#60a5fa] group-hover:bg-[#3b82f6]/20 transition-colors">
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

          {/* Trust signals */}
          <div className="flex items-center justify-center gap-4 pt-1">
            <span className="flex items-center gap-1 text-[11px] text-[#475569]">
              <Shield className="h-2.5 w-2.5" /> Secure
            </span>
            <span className="flex items-center gap-1 text-[11px] text-[#475569]">
              <Lock className="h-2.5 w-2.5" /> Encrypted
            </span>
            {event.ein && (
              <span className="text-[11px] text-[#475569]">Tax-deductible</span>
            )}
          </div>
        </div>
      )}

      {/* ---- INFO STEP ---- */}
      {step === 'info' && selectedTicket && (
        <form onSubmit={handleInfoSubmit} className="space-y-5">
          <div>
            <h2 className="text-[17px] font-bold text-white tracking-tight">Your information</h2>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xs text-[#64748b]">{selectedTicket.name}</span>
              <span className="text-xs text-[#334155]">·</span>
              <span className="text-xs font-semibold text-[#f1f5f9]">
                {selectedTicket.price === 0 ? 'Free' : formatCurrency(selectedTicket.price * qty)}
              </span>
              {qty > 1 && <span className="text-xs text-[#64748b]">× {qty}</span>}
            </div>
          </div>

          {intentError && (
            <div className="flex items-center gap-2 rounded-xl bg-[#f87171]/10 border border-[#f87171]/20 p-3 text-sm text-[#f87171]">
              <XCircle className="h-4 w-4 shrink-0" />
              {intentError}
            </div>
          )}

          {/* Quantity */}
          <div>
            <label className={labelCls}>Quantity</label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setQty(q => Math.max(1, q - 1))}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#1e293b] bg-[#111827] text-[#e2e8f0] hover:bg-[#1a2237] transition-colors disabled:opacity-40"
                disabled={qty <= 1}
              >
                −
              </button>
              <span className="text-base font-bold tabular-nums text-white min-w-[2ch] text-center">{qty}</span>
              <button
                type="button"
                onClick={() => setQty(q => Math.min(10, q + 1))}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#1e293b] bg-[#111827] text-[#e2e8f0] hover:bg-[#1a2237] transition-colors disabled:opacity-40"
                disabled={qty >= 10}
              >
                +
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>First name</label>
              <input required type="text" autoComplete="given-name" placeholder="Jane"
                value={attendeeInfo.firstName}
                onChange={(e) => setAttendeeInfo((a) => ({ ...a, firstName: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Last name</label>
              <input required type="text" autoComplete="family-name" placeholder="Smith"
                value={attendeeInfo.lastName}
                onChange={(e) => setAttendeeInfo((a) => ({ ...a, lastName: e.target.value }))}
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className={labelCls}>Email</label>
            <div className="relative">
              <input required type="email" autoComplete="email" placeholder="jane@example.com"
                value={attendeeInfo.email}
                onChange={(e) => setAttendeeInfo((a) => ({ ...a, email: e.target.value }))}
                className={cn(inputCls, 'pr-10')}
              />
              <Mail className="absolute right-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#334155]" />
            </div>
          </div>

          <div>
            <label className={labelCls}>Phone <span className="font-normal normal-case tracking-normal">(optional)</span></label>
            <input type="tel" autoComplete="tel" placeholder="+1 (555) 000-0000"
              value={attendeeInfo.phone}
              onChange={(e) => setAttendeeInfo((a) => ({ ...a, phone: e.target.value }))}
              className={inputCls}
            />
          </div>

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => setStep('tickets')}
              disabled={intentLoading}
              className="flex items-center gap-1.5 rounded-xl border border-[#1e293b] bg-[#111827] px-4 py-3 text-sm font-medium text-[#94a3b8] hover:bg-[#1a2237] transition-all disabled:opacity-50"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="submit"
              disabled={intentLoading}
              className={cn(
                'flex-1 flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold text-white transition-all',
                intentLoading
                  ? 'bg-[#3b82f6]/70'
                  : 'bg-[#3b82f6] hover:bg-[#2563eb] active:scale-[0.98] shadow-[0_0_20px_rgba(59,130,246,0.25)]'
              )}
            >
              {intentLoading ? (
                <>
                  <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="opacity-25" />
                    <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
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
                colorPrimary: '#3b82f6',
                colorBackground: '#0f172a',
                colorText: '#f1f5f9',
                colorTextSecondary: '#94a3b8',
                colorTextPlaceholder: '#475569',
                colorDanger: '#f87171',
                fontFamily: '"Inter", system-ui, -apple-system, sans-serif',
                borderRadius: '10px',
                spacingUnit: '4px',
              },
              rules: {
                '.Input': { borderColor: '#1e293b', backgroundColor: '#0a0f1e', boxShadow: 'none', padding: '12px 16px', color: '#f1f5f9' },
                '.Input:focus': { borderColor: '#3b82f6', boxShadow: '0 0 0 4px rgba(59,130,246,0.1)' },
                '.Label': { fontWeight: '500', fontSize: '12px', marginBottom: '6px', color: '#94a3b8' },
                '.Tab': { borderColor: '#1e293b', backgroundColor: '#111827', color: '#94a3b8' },
                '.Tab--selected': { borderColor: '#3b82f6', backgroundColor: '#3b82f6', color: '#ffffff' },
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
        if (!evtRes.ok) { setNotFound(true); return; }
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

  const dateInfo = useMemo(() => event?.startDate ? fmtDateRange(event.startDate, event.endDate) : null, [event]);
  const totalSold = useMemo(() => tickets.reduce((s, t) => s + (t.soldCount ?? 0), 0), [tickets]);
  const totalCapacity = event?.capacity ?? null;
  const capacityPct = totalCapacity ? Math.min(100, Math.round((totalSold / totalCapacity) * 100)) : null;
  const spotsLeft = totalCapacity ? Math.max(0, totalCapacity - totalSold) : null;
  const lowestPrice = useMemo(() => {
    const active = tickets.filter(t => t.status !== 'inactive');
    if (!active.length) return null;
    return Math.min(...active.map(t => t.price));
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
    <div className="min-h-screen bg-[#0a0f1e] text-[#f1f5f9]">
      <EventJsonLd event={event} tickets={tickets} />

      {/* ===== HERO ===== */}
      <div className="relative w-full overflow-hidden" style={{ height: event.coverImageUrl ? 'clamp(280px, 42vw, 480px)' : '200px' }}>
        {event.coverImageUrl ? (
          <>
            <Image src={event.coverImageUrl} alt={event.name} fill className="object-cover" priority />
            {/* Navy gradient overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0a0f1e] via-[#0a0f1e]/40 to-[#0a0f1e]/10" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0a0f1e]/30 to-transparent" />
          </>
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#0f172a] via-[#0a0f1e] to-[#1e1b4b]">
            <div
              className="absolute inset-0 opacity-[0.08]"
              style={{
                backgroundImage: 'radial-gradient(circle, #3b82f6 1px, transparent 1px)',
                backgroundSize: '32px 32px',
              }}
            />
            {/* Ambient glow */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[300px] bg-[#3b82f6]/[0.06] rounded-full blur-[120px]" />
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
                ? `Almost full — only ${spotsLeft} spot${spotsLeft !== 1 ? 's' : ''} left`
                : `Filling up fast — ${spotsLeft} spots remaining`}
            </div>
          </div>
        )}
      </div>

      {/* ===== STICKY ORG BAR ===== */}
      <div className="sticky top-0 z-20 bg-[#0a0f1e]/80 backdrop-blur-xl border-b border-[#1e293b]/60">
        <div className="mx-auto max-w-5xl flex items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            {event.orgLogo ? (
              <div className="relative">
                <Image
                  src={event.orgLogo}
                  alt={event.orgName ?? ''}
                  width={32}
                  height={32}
                  className="rounded-lg object-cover ring-2 ring-[#1e293b]"
                />
                {event.isVerified && (
                  <div className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#3b82f6] ring-2 ring-[#0a0f1e]">
                    <Check className="h-2 w-2 text-white" />
                  </div>
                )}
              </div>
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1a2237] ring-2 ring-[#1e293b]">
                <Building2 className="h-4 w-4 text-[#64748b]" />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="text-sm font-semibold text-[#e2e8f0] truncate">{event.orgName ?? 'Organization'}</p>
                {event.isVerified && !event.orgLogo && (
                  <Shield className="h-3 w-3 text-[#3b82f6] shrink-0" />
                )}
              </div>
              {event.ein && (
                <p className="text-[10px] text-[#64748b]">EIN {event.ein} · Tax-deductible</p>
              )}
            </div>
          </div>
          <button
            onClick={handleCopyLink}
            className="flex items-center gap-1.5 rounded-lg border border-[#1e293b] bg-[#111827] px-2.5 py-1.5 text-xs font-medium text-[#94a3b8] hover:bg-[#1a2237] hover:text-[#e2e8f0] transition-colors"
          >
            {copied ? <Check className="h-3 w-3 text-[#34d399]" /> : <Copy className="h-3 w-3" />}
            {copied ? 'Copied' : 'Share'}
          </button>
        </div>
      </div>

      {/* ===== MAIN CONTENT ===== */}
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <div className={cn(
          'flex flex-col gap-8 lg:flex-row lg:gap-10',
          event.coverImageUrl && '-mt-20 relative z-10'
        )}>

          {/* ── LEFT COLUMN ── */}
          <div className="min-w-0 flex-1 space-y-8">

            {/* Title + badges */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                {event.isVirtual ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/10 border border-violet-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-violet-400">
                    <Globe className="h-3 w-3" /> Online
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-400">
                    <MapPin className="h-3 w-3" /> In-person
                  </span>
                )}
                {event.attendeeCount != null && event.attendeeCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#1a2237] border border-[#1e293b] px-2.5 py-0.5 text-[11px] font-medium text-[#94a3b8]">
                    <Users className="h-3 w-3" /> <AnimatedValue to={event.attendeeCount} /> attending
                  </span>
                )}
              </div>
              <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-[2.75rem] leading-[1.1]">
                {event.name}
              </h1>
            </div>

            {/* Countdown */}
            {event.startDate && (
              <CountdownTimer targetDate={event.startDate} />
            )}

            {/* Date & Time card */}
            {dateInfo && (
              <div className="rounded-2xl border border-[#1e293b] bg-[#111827]/80 p-5 backdrop-blur-sm">
                <div className="flex items-start gap-4">
                  <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-gradient-to-br from-[#3b82f6]/20 to-[#3b82f6]/5 text-[#60a5fa] ring-1 ring-[#3b82f6]/20">
                    <span className="text-[10px] font-bold uppercase leading-none tracking-wide">
                      {new Date(event.startDate!).toLocaleDateString('en-US', { month: 'short' })}
                    </span>
                    <span className="text-xl font-extrabold leading-none mt-0.5">
                      {new Date(event.startDate!).getDate()}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#f1f5f9]">{dateInfo.date}</p>
                    <p className="text-sm text-[#94a3b8] mt-0.5 flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 shrink-0 text-[#64748b]" /> {dateInfo.time}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Location card */}
            <div className="rounded-2xl border border-[#1e293b] bg-[#111827]/80 p-5 backdrop-blur-sm">
              <div className="flex items-start gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#1a2237]">
                  {event.isVirtual ? (
                    <Globe className="h-6 w-6 text-[#64748b]" />
                  ) : (
                    <MapPin className="h-6 w-6 text-[#64748b]" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  {event.isVirtual ? (
                    <>
                      <p className="text-sm font-semibold text-[#f1f5f9]">Online event</p>
                      <p className="text-sm text-[#94a3b8] mt-0.5">Link will be provided after registration</p>
                    </>
                  ) : (
                    <>
                      {event.venueName && <p className="text-sm font-semibold text-[#f1f5f9]">{event.venueName}</p>}
                      {event.venueAddress && <p className="text-sm text-[#94a3b8] mt-0.5">{event.venueAddress}</p>}
                      {!event.venueName && !event.venueAddress && (
                        <p className="text-sm text-[#64748b]">Venue details to be announced</p>
                      )}
                      {event.venueAddress && (
                        <a
                          href={`https://maps.google.com/?q=${encodeURIComponent(event.venueAddress)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 mt-2 text-xs font-medium text-[#60a5fa] hover:text-[#93bbfd] transition-colors"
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
              <div className="rounded-2xl border border-[#1e293b] bg-[#111827]/80 p-5 backdrop-blur-sm">
                <div className="flex items-center justify-between mb-3">
                  <span className="flex items-center gap-1.5 text-sm font-medium text-[#e2e8f0]">
                    <Users className="h-4 w-4 text-[#64748b]" /> Attendance
                  </span>
                  <span className="text-sm font-bold text-white tabular-nums">
                    <AnimatedValue to={totalSold} /> / {totalCapacity}
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-[#1a2237] overflow-hidden">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all duration-1000 ease-out',
                      capacityPct >= 90
                        ? 'bg-gradient-to-r from-red-500 to-orange-500 shadow-[0_0_10px_rgba(239,68,68,0.3)]'
                        : capacityPct >= 70
                          ? 'bg-gradient-to-r from-amber-500 to-yellow-500 shadow-[0_0_10px_rgba(245,158,11,0.2)]'
                          : 'bg-gradient-to-r from-[#3b82f6] via-[#3b82f6] to-[#60a5fa] shadow-[0_0_10px_rgba(59,130,246,0.2)]'
                    )}
                    style={{ width: `${capacityPct}%` }}
                  />
                </div>
                <p className={cn(
                  'text-xs mt-2 font-medium',
                  capacityPct >= 90 ? 'text-red-400' : capacityPct >= 70 ? 'text-amber-400' : 'text-[#64748b]'
                )}>
                  {capacityPct >= 95
                    ? `Almost full — only ${spotsLeft} spot${spotsLeft !== 1 ? 's' : ''} left`
                    : capacityPct >= 70
                      ? `${spotsLeft} spots remaining`
                      : `${capacityPct}% filled`}
                </p>
              </div>
            )}

            {/* Divider */}
            <div className="h-px bg-[#1e293b]" />

            {/* About */}
            {event.description && (
              <div className="space-y-3">
                <h2 className="text-base font-bold text-white tracking-tight">About this event</h2>
                <div className="text-sm text-[#94a3b8] leading-relaxed whitespace-pre-wrap">
                  {event.description}
                </div>
              </div>
            )}

            <div className="h-px bg-[#1e293b]" />

            {/* Share */}
            <div className="space-y-3">
              <h2 className="text-base font-bold text-white tracking-tight">Share this event</h2>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#1e293b] bg-[#111827] px-3 py-2 text-xs font-medium text-[#e2e8f0] hover:bg-[#1a2237] transition-colors"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-[#34d399]" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy link'}
                </button>
                <a
                  href={`https://x.com/intent/tweet?text=${encodeURIComponent(event.name)}&url=${encodeURIComponent(pageUrl)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#1e293b] bg-[#111827] px-3 py-2 text-xs font-medium text-[#e2e8f0] hover:bg-[#1a2237] transition-colors"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> X / Twitter
                </a>
                <a
                  href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(pageUrl)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#1e293b] bg-[#111827] px-3 py-2 text-xs font-medium text-[#e2e8f0] hover:bg-[#1a2237] transition-colors"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Facebook
                </a>
                <a
                  href={`mailto:?subject=${encodeURIComponent(`Join me at ${event.name}`)}&body=${encodeURIComponent(`Check out this event: ${pageUrl}`)}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#1e293b] bg-[#111827] px-3 py-2 text-xs font-medium text-[#e2e8f0] hover:bg-[#1a2237] transition-colors"
                >
                  <Mail className="h-3.5 w-3.5" /> Email
                </a>
              </div>
            </div>
          </div>

          {/* ── RIGHT COLUMN — Ticket Sidebar ── */}
          <div ref={sidebarRef} className="w-full lg:w-[400px] lg:shrink-0">
            <div className="lg:sticky lg:top-16">
              <div className="rounded-2xl border border-[#1e293b] bg-[#111827]/90 backdrop-blur-sm p-6 shadow-[0_0_40px_rgba(0,0,0,0.3),0_0_80px_rgba(59,130,246,0.05)]">
                <TicketSidebar
                  event={event}
                  tickets={tickets}
                  orgSlug={orgSlug}
                  eventSlug={eventSlug}
                />
              </div>

              <p className="text-center text-[11px] text-[#475569] mt-3">
                By registering, you agree to the organizer&apos;s terms.
                <br />Powered by <span className="font-medium text-[#64748b]">DonorLens</span>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ===== MOBILE FIXED CTA ===== */}
      <div
        className={cn(
          'fixed bottom-0 inset-x-0 z-30 border-t border-[#1e293b] bg-[#0a0f1e]/95 backdrop-blur-xl px-4 py-3 transition-all duration-300 lg:hidden',
          showMobileCta ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0'
        )}
      >
        <div className="flex items-center justify-between gap-4 max-w-md mx-auto">
          <div className="min-w-0">
            <p className="text-sm font-bold text-white truncate">{event.name}</p>
            <p className="text-xs text-[#64748b]">
              {lowestPrice !== null
                ? lowestPrice === 0 ? 'Free' : `From ${formatCurrency(lowestPrice)}`
                : 'Registration'}
            </p>
          </div>
          <button
            onClick={() => sidebarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            className="shrink-0 flex items-center gap-2 rounded-xl bg-[#3b82f6] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_0_20px_rgba(59,130,246,0.3)] active:scale-[0.98] transition-all"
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
    <div className="min-h-screen bg-[#0a0f1e]">
      <div className="relative w-full bg-gradient-to-br from-[#0f172a] to-[#1e1b4b]" style={{ height: 'clamp(280px, 42vw, 480px)' }}>
        <div className="absolute inset-0 animate-pulse bg-[#111827]/50" />
      </div>

      <div className="border-b border-[#1e293b]/60 bg-[#0a0f1e]">
        <div className="mx-auto max-w-5xl flex items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="h-8 w-8 rounded-lg bg-[#1a2237] animate-pulse" />
          <div className="space-y-1.5 flex-1">
            <div className="h-3.5 w-32 rounded bg-[#1a2237] animate-pulse" />
            <div className="h-2.5 w-20 rounded bg-[#1a2237] animate-pulse" />
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-8 lg:flex-row lg:gap-10 -mt-20 relative z-10">
          <div className="flex-1 space-y-6">
            <div className="space-y-3">
              <div className="flex gap-2">
                <div className="h-5 w-16 rounded-full bg-[#1a2237] animate-pulse" />
                <div className="h-5 w-20 rounded-full bg-[#1a2237] animate-pulse" />
              </div>
              <div className="h-10 w-3/4 rounded bg-[#1a2237] animate-pulse" />
            </div>
            <div className="h-20 rounded-2xl bg-[#111827] animate-pulse" />
            <div className="h-20 rounded-2xl bg-[#111827] animate-pulse" />
            <div className="h-px bg-[#1e293b]" />
            <div className="space-y-2">
              <div className="h-4 w-40 rounded bg-[#1a2237] animate-pulse" />
              <div className="h-3 w-full rounded bg-[#1a2237] animate-pulse" />
              <div className="h-3 w-5/6 rounded bg-[#1a2237] animate-pulse" />
              <div className="h-3 w-2/3 rounded bg-[#1a2237] animate-pulse" />
            </div>
          </div>
          <div className="w-full lg:w-[400px]">
            <div className="rounded-2xl border border-[#1e293b] bg-[#111827] p-6 space-y-4">
              <div className="h-5 w-28 rounded bg-[#1a2237] animate-pulse" />
              <div className="h-16 rounded-2xl bg-[#1a2237] animate-pulse" />
              <div className="h-16 rounded-2xl bg-[#1a2237] animate-pulse" />
              <div className="h-12 rounded-xl bg-[#3b82f6]/20 animate-pulse" />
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
    <main className="flex min-h-screen flex-col items-center justify-center px-4 text-center bg-[#0a0f1e]">
      <div className="space-y-5">
        <div className="relative mx-auto w-20 h-20">
          <div className="absolute inset-0 rounded-full bg-[#1a2237] animate-pulse" />
          <div className="relative w-20 h-20 rounded-full bg-[#111827] border border-[#1e293b] flex items-center justify-center">
            <Ticket className="h-8 w-8 text-[#64748b]" />
          </div>
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-bold text-white tracking-tight">Event not found</h1>
          <p className="max-w-xs text-sm text-[#64748b] leading-relaxed">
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
