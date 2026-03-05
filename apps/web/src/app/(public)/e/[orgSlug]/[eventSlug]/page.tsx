'use client';

import { use, Suspense, useState, useEffect } from 'react';
import Image from 'next/image';
import type { Stripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js';
import {
  Calendar,
  MapPin,
  Ticket,
  ArrowRight,
  ChevronLeft,
  Loader2,
  Lock,
  XCircle,
  CheckCircle2,
  Wifi,
  Users,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { formatCurrency } from '@/lib/format';

let stripePromise: Promise<Stripe | null> | null = null;
function getStripe() {
  if (!stripePromise) {
    stripePromise = import('@stripe/stripe-js').then((m) =>
      m.loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '')
    );
  }
  return stripePromise;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

// ─── Types ────────────────────────────────────────────────────────────────────

interface PublicEvent {
  id: string;
  name: string;
  slug: string;
  description?: string;
  start_date?: string;
  end_date?: string;
  cover_image_url?: string;
  is_virtual?: boolean;
  venue_name?: string;
  venue_address?: string;
  virtual_url?: string;
  capacity?: number;
  org_name?: string;
  org_logo?: string;
  org_slug?: string;
}

interface TicketType {
  id: string;
  name: string;
  description?: string;
  price: number;
  capacity?: number;
  sold_count?: number;
  status: string;
}

interface AttendeeInfo {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
}

type Step = 'landing' | 'info' | 'payment' | 'success';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatEventDate(start?: string, end?: string): string {
  if (!start) return 'Date TBD';
  const s = new Date(start);
  const opts: Intl.DateTimeFormatOptions = {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  };
  const time = s.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `${s.toLocaleDateString('en-US', opts)} · ${time}`;
}

// ─── Stripe Payment Form ───────────────────────────────────────────────────────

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
          Completing purchase for {formatCurrency(amountCents / 100)} via Stripe.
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
              <Lock className="h-4 w-4" /> Pay {formatCurrency(amountCents / 100)}
            </>
          )}
        </button>
      </div>

      <p className="text-center text-[11px] text-white/30 flex items-center justify-center gap-1">
        <Lock className="h-3 w-3" />
        Secured by Stripe
      </p>
    </form>
  );
}

// ─── Main Event Page ───────────────────────────────────────────────────────────

function EventPageInner({ orgSlug, eventSlug }: { orgSlug: string; eventSlug: string }) {
  const [event, setEvent] = useState<PublicEvent | null>(null);
  const [tickets, setTickets] = useState<TicketType[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [step, setStep] = useState<Step>('landing');
  const [selectedTicket, setSelectedTicket] = useState<TicketType | null>(null);
  const [attendeeInfo, setAttendeeInfo] = useState<AttendeeInfo>({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
  });
  const [intentLoading, setIntentLoading] = useState(false);
  const [intentError, setIntentError] = useState<string | null>(null);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [amountCents, setAmountCents] = useState(0);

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

  async function handleSelectTicket(ticket: TicketType) {
    setSelectedTicket(ticket);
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
          quantity: 1,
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
      const cents = Math.round((selectedTicket.price ?? 0) * 100);
      setAmountCents(cents);

      if (!result.clientSecret) {
        // Free ticket — skip payment
        setStep('success');
      } else {
        setClientSecret(result.clientSecret);
        setStep('payment');
      }
    } catch (err: any) {
      setIntentError(err.message || 'Failed to initialize checkout. Please try again.');
    } finally {
      setIntentLoading(false);
    }
  }

  if (loading) return <EventSkeleton />;
  if (notFound || !event) return <NotFoundView />;

  const steps: Step[] =
    selectedTicket && Math.round((selectedTicket.price ?? 0) * 100) > 0
      ? ['landing', 'info', 'payment']
      : ['landing', 'info'];
  const stepIndex = steps.indexOf(step);

  return (
    <div
      className="relative min-h-screen"
      style={{ background: 'linear-gradient(155deg, #0c1929 0%, #0a1e2e 60%, #0a1a2a 100%)' }}
    >
      {/* Hero */}
      <div className="relative overflow-hidden" style={{ minHeight: 'min(60vh, 480px)' }}>
        {event.cover_image_url ? (
          <Image
            src={event.cover_image_url}
            alt={event.name}
            fill
            className="object-cover"
            priority
          />
        ) : null}
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(180deg, rgba(12,25,41,0.55) 0%, rgba(10,26,42,0.95) 100%)',
          }}
        />
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.035]"
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 512 512' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.75' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E\")",
          }}
        />

        <div
          className="relative z-10 flex h-full flex-col justify-end px-5 pb-8 pt-10 sm:px-8"
          style={{ minHeight: 'inherit' }}
        >
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="absolute top-6 left-5 sm:left-8 flex items-center gap-2"
          >
            {event.org_logo ? (
              <Image
                src={event.org_logo}
                alt={event.org_name ?? ''}
                width={28}
                height={28}
                className="rounded-lg object-cover"
              />
            ) : (
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-500/20 ring-1 ring-violet-400/30">
                <Ticket className="h-3.5 w-3.5 text-violet-400" />
              </div>
            )}
            <span className="text-[13px] font-semibold tracking-wide text-white/50">
              {event.org_name ?? 'DonorLens'}
            </span>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="space-y-3 mt-auto pt-16"
          >
            <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-500/15 px-3 py-1 text-[11px] font-semibold tracking-widest text-violet-300 ring-1 ring-violet-400/20">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-violet-400" />
              {event.is_virtual ? 'VIRTUAL EVENT' : 'IN-PERSON EVENT'}
            </span>

            <h1
              className="text-balance text-3xl font-bold leading-[1.12] tracking-tight text-white sm:text-4xl"
              style={{ textShadow: '0 2px 32px rgba(0,0,0,.4)' }}
            >
              {event.name}
            </h1>

            <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[13px] text-white/55">
              {event.start_date && (
                <span className="flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-violet-400" />
                  {formatEventDate(event.start_date)}
                </span>
              )}
              {event.is_virtual ? (
                <span className="flex items-center gap-1.5">
                  <Wifi className="h-3.5 w-3.5 text-emerald-400" />
                  Online
                </span>
              ) : event.venue_name ? (
                <span className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-amber-400" />
                  {event.venue_name}
                </span>
              ) : null}
            </div>
          </motion.div>
        </div>

        <div
          className="pointer-events-none absolute bottom-0 left-0 right-0 h-16"
          style={{ background: 'linear-gradient(to top, rgba(10,26,42,1) 0%, transparent 100%)' }}
        />
      </div>

      {/* Body */}
      <div className="px-4 pb-20 pt-6 sm:px-6" style={{ background: 'rgba(10,26,42,1)' }}>
        <div className="mx-auto max-w-xl space-y-5">
          {/* Description */}
          {event.description && step === 'landing' && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="rounded-2xl border border-white/[0.07] bg-white/[0.04] p-5"
            >
              <p className="text-[11px] font-semibold uppercase tracking-wider text-white/40 mb-2">
                About this event
              </p>
              <p className="text-[15px] leading-relaxed text-slate-300">{event.description}</p>
            </motion.div>
          )}

          {/* Step indicator */}
          {step !== 'landing' && step !== 'success' && (
            <div className="flex items-center gap-1.5">
              {steps.slice(1).map((s, i) => (
                <div
                  key={s}
                  className={`h-1 flex-1 rounded-full transition-all duration-300 ${
                    steps.indexOf(step) - 1 === i
                      ? 'bg-violet-500'
                      : steps.indexOf(step) - 1 > i
                        ? 'bg-violet-500/50'
                        : 'bg-white/[0.10]'
                  }`}
                />
              ))}
            </div>
          )}

          {/* ── LANDING: Ticket selection ──────────────────────────────── */}
          {step === 'landing' && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
              className="space-y-3"
            >
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-white/40 flex items-center gap-2">
                <Ticket className="h-3.5 w-3.5" />
                Tickets
              </h2>

              {tickets.length === 0 ? (
                <div className="rounded-2xl border border-white/[0.07] bg-white/[0.04] p-6 text-center text-[14px] text-white/40">
                  No tickets available
                </div>
              ) : (
                tickets.map((ticket, i) => {
                  const sold = ticket.sold_count ?? 0;
                  const cap = ticket.capacity ?? null;
                  const remaining = cap !== null ? Math.max(0, cap - sold) : null;
                  const isSoldOut = remaining !== null && remaining === 0;
                  const priceCents = Math.round((ticket.price ?? 0) * 100);

                  return (
                    <motion.div
                      key={ticket.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.3 + i * 0.06 }}
                      className={`rounded-2xl border p-4 transition-all duration-150 ${
                        isSoldOut
                          ? 'border-white/[0.05] bg-white/[0.02] opacity-60 cursor-not-allowed'
                          : 'border-white/[0.07] bg-white/[0.04] hover:border-violet-500/40 hover:bg-white/[0.06] cursor-pointer'
                      }`}
                      onClick={() => !isSoldOut && handleSelectTicket(ticket)}
                    >
                      <div className="flex items-center justify-between gap-4">
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-white text-[15px] truncate">
                            {ticket.name}
                          </p>
                          {ticket.description && (
                            <p className="text-[13px] text-white/50 mt-0.5 line-clamp-2">
                              {ticket.description}
                            </p>
                          )}
                          {remaining !== null && remaining <= 10 && !isSoldOut && (
                            <p className="text-[12px] text-amber-400 mt-1 font-medium">
                              Only {remaining} left!
                            </p>
                          )}
                          {isSoldOut && (
                            <p className="text-[12px] text-red-400 mt-1 font-medium">Sold out</p>
                          )}
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-[17px] font-bold text-white tabular-nums">
                            {priceCents === 0 ? 'Free' : formatCurrency(ticket.price)}
                          </span>
                          {!isSoldOut && (
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-violet-500/20 ring-1 ring-violet-400/30">
                              <ArrowRight className="h-4 w-4 text-violet-400" />
                            </div>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  );
                })
              )}
            </motion.div>
          )}

          {/* ── INFO: Attendee info form ───────────────────────────────── */}
          <AnimatePresence mode="wait">
            {step === 'info' && selectedTicket && (
              <motion.div
                key="info"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.2 }}
                className="rounded-2xl border border-white/[0.07] bg-white/[0.04] p-5"
              >
                <form onSubmit={handleInfoSubmit} className="space-y-5">
                  <div>
                    <h3 className="text-lg font-bold text-white">Your information</h3>
                    <p className="text-[13px] text-white/50 mt-0.5">
                      {selectedTicket.name} ·{' '}
                      {Math.round((selectedTicket.price ?? 0) * 100) === 0
                        ? 'Free'
                        : formatCurrency(selectedTicket.price)}
                    </p>
                  </div>

                  {intentError && (
                    <div className="flex items-center gap-2 rounded-xl bg-red-500/[0.10] border border-red-500/[0.20] p-3 text-[13px] text-red-400">
                      <XCircle className="h-4 w-4 shrink-0" />
                      {intentError}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-white/40 mb-1.5">
                        First name *
                      </label>
                      <input
                        required
                        type="text"
                        autoComplete="given-name"
                        placeholder="Jane"
                        value={attendeeInfo.firstName}
                        onChange={(e) =>
                          setAttendeeInfo((a) => ({ ...a, firstName: e.target.value }))
                        }
                        className="w-full rounded-xl border border-white/[0.10] bg-white/[0.06] px-3.5 py-2.5 text-[14px] text-white placeholder:text-white/25 outline-none focus:border-violet-400/60 focus:ring-2 focus:ring-violet-500/[0.15] transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-white/40 mb-1.5">
                        Last name *
                      </label>
                      <input
                        required
                        type="text"
                        autoComplete="family-name"
                        placeholder="Smith"
                        value={attendeeInfo.lastName}
                        onChange={(e) =>
                          setAttendeeInfo((a) => ({ ...a, lastName: e.target.value }))
                        }
                        className="w-full rounded-xl border border-white/[0.10] bg-white/[0.06] px-3.5 py-2.5 text-[14px] text-white placeholder:text-white/25 outline-none focus:border-violet-400/60 focus:ring-2 focus:ring-violet-500/[0.15] transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-white/40 mb-1.5">
                      Email *
                    </label>
                    <input
                      required
                      type="email"
                      autoComplete="email"
                      placeholder="jane@example.com"
                      value={attendeeInfo.email}
                      onChange={(e) => setAttendeeInfo((a) => ({ ...a, email: e.target.value }))}
                      className="w-full rounded-xl border border-white/[0.10] bg-white/[0.06] px-3.5 py-2.5 text-[14px] text-white placeholder:text-white/25 outline-none focus:border-violet-400/60 focus:ring-2 focus:ring-violet-500/[0.15] transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-white/40 mb-1.5">
                      Phone <span className="normal-case font-normal">(optional)</span>
                    </label>
                    <input
                      type="tel"
                      autoComplete="tel"
                      placeholder="+1 (555) 000-0000"
                      value={attendeeInfo.phone}
                      onChange={(e) => setAttendeeInfo((a) => ({ ...a, phone: e.target.value }))}
                      className="w-full rounded-xl border border-white/[0.10] bg-white/[0.06] px-3.5 py-2.5 text-[14px] text-white placeholder:text-white/25 outline-none focus:border-violet-400/60 focus:ring-2 focus:ring-violet-500/[0.15] transition-all"
                    />
                  </div>

                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => setStep('landing')}
                      disabled={intentLoading}
                      className="flex items-center gap-1.5 rounded-xl border border-white/[0.10] bg-white/[0.05] px-4 py-3 text-[14px] font-medium text-slate-300 hover:border-white/[0.20] transition-all disabled:opacity-50"
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={intentLoading}
                      className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-violet-500 px-6 py-3 text-[15px] font-semibold text-white transition-all duration-200 hover:bg-violet-600 active:scale-[0.97] disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {intentLoading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" /> Setting up…
                        </>
                      ) : (
                        <>
                          Continue <ArrowRight className="h-4 w-4" />
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </motion.div>
            )}

            {/* ── PAYMENT: Stripe checkout ──────────────────────────────── */}
            {step === 'payment' && clientSecret && (
              <motion.div
                key="payment"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.2 }}
                className="rounded-2xl border border-white/[0.07] bg-white/[0.04] p-5"
              >
                <Elements
                  stripe={getStripe()}
                  options={{
                    clientSecret,
                    appearance: {
                      theme: 'night',
                      variables: {
                        colorPrimary: '#8b5cf6',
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

            {/* ── SUCCESS ───────────────────────────────────────────────── */}
            {step === 'success' && (
              <motion.div
                key="success"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="rounded-2xl border border-white/[0.07] bg-white/[0.04] p-8 flex flex-col items-center text-center space-y-5"
              >
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 280, damping: 18, delay: 0.1 }}
                  className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/[0.20] ring-1 ring-emerald-400/[0.25]"
                >
                  <CheckCircle2 className="h-8 w-8 text-emerald-400" />
                </motion.div>

                <div>
                  <h3 className="text-xl font-bold text-white">You&apos;re registered!</h3>
                  <p className="text-[14px] text-white/50 mt-1.5">
                    A confirmation has been sent to{' '}
                    <strong className="text-white/70">{attendeeInfo.email}</strong>
                  </p>
                </div>

                <div className="w-full rounded-xl border border-white/[0.07] bg-white/[0.03] p-4 text-left space-y-2.5 text-[13px]">
                  <p className="font-semibold text-white">{event.name}</p>
                  {event.start_date && (
                    <div className="flex items-center gap-2 text-white/55">
                      <Calendar className="h-3.5 w-3.5 text-violet-400 shrink-0" />
                      {formatEventDate(event.start_date)}
                    </div>
                  )}
                  {event.is_virtual ? (
                    <div className="flex items-center gap-2 text-white/55">
                      <Wifi className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                      Virtual Event
                    </div>
                  ) : event.venue_name ? (
                    <div className="flex items-center gap-2 text-white/55">
                      <MapPin className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                      {event.venue_name}
                    </div>
                  ) : null}
                  {selectedTicket && (
                    <div className="flex items-center gap-2 text-white/55">
                      <Ticket className="h-3.5 w-3.5 text-violet-400 shrink-0" />
                      {selectedTicket.name}
                      {amountCents > 0 ? ` · ${formatCurrency(amountCents / 100)}` : ' · Free'}
                    </div>
                  )}
                </div>

                <p className="text-[11px] text-white/30">
                  Check your email for your ticket confirmation
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Footer */}
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.8 }}
            className="text-center text-[11px] text-white/30"
          >
            Powered by <span className="font-semibold text-white/50">DonorLens</span>
          </motion.p>
        </div>
      </div>
    </div>
  );
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function EventSkeleton() {
  return (
    <div
      className="min-h-screen animate-pulse"
      style={{ background: 'linear-gradient(155deg, #0c1929 0%, #0a1e2e 100%)' }}
    >
      <div className="flex h-[55vh] flex-col justify-end px-5 pb-8">
        <div className="space-y-3">
          <div className="h-4 w-28 rounded-full bg-white/10" />
          <div className="h-8 w-3/4 rounded-lg bg-white/10" />
          <div className="h-4 w-1/2 rounded bg-white/5" />
        </div>
      </div>
      <div style={{ background: 'rgba(10,26,42,1)' }} className="px-5 pt-6 space-y-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-20 rounded-2xl bg-white/[0.05]" />
        ))}
      </div>
    </div>
  );
}

// ─── Not Found ────────────────────────────────────────────────────────────────

function NotFoundView() {
  return (
    <main
      className="flex min-h-screen flex-col items-center justify-center px-4 text-center"
      style={{ background: 'linear-gradient(155deg, #0c1929 0%, #0a1e2e 100%)' }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
        className="space-y-4"
      >
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white/5 ring-1 ring-white/10">
          <Ticket className="h-7 w-7 text-white/30" />
        </div>
        <h1 className="text-2xl font-bold text-white">Event not found</h1>
        <p className="max-w-xs text-[14px] text-white/40">
          This event may have ended, been cancelled, or the link may be incorrect.
        </p>
      </motion.div>
    </main>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function PublicEventPage({
  params,
}: {
  params: Promise<{ orgSlug: string; eventSlug: string }>;
}) {
  const { orgSlug, eventSlug } = use(params);
  return (
    <Suspense fallback={<EventSkeleton />}>
      <EventPageInner orgSlug={orgSlug} eventSlug={eventSlug} />
    </Suspense>
  );
}
