'use client';

import { useState, useEffect, useMemo } from 'react';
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
  Clock,
  Share2,
  Copy,
  Check,
  Mail,
  ExternalLink,
  Building2,
  Info,
} from 'lucide-react';
import { Card, CardContent } from '@dl/ui/components/ui/card';
import { Button } from '@dl/ui/components/ui/button';
import { Badge } from '@dl/ui/components/ui/badge';
import { Separator } from '@dl/ui/components/ui/separator';
import { Progress } from '@dl/ui/components/ui/progress';
import { cn } from '@dl/ui/lib/utils';
import { formatCurrency } from '@/lib/format';
import { downloadIcs, googleCalendarUrl } from '@/lib/calendar';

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

// ---- Types ----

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

type Step = 'landing' | 'tickets' | 'info' | 'payment' | 'success';

// ---- Formatters ----

function fmtDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}

function fmtTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
}

function fmtDateRange(start?: string, end?: string) {
  if (!start) return null;
  const s = new Date(start);
  const startDate = fmtDate(start);
  const startTime = fmtTime(start);
  if (!end) return { date: startDate, time: startTime };
  const e = new Date(end);
  const sameDay = s.toDateString() === e.toDateString();
  if (sameDay) return { date: startDate, time: `${startTime} - ${fmtTime(end)}` };
  return { date: `${startDate} - ${fmtDate(end)}`, time: `${startTime} - ${fmtTime(end)}` };
}

function timeUntilEvent(startDate?: string): string | null {
  if (!startDate) return null;
  const now = Date.now();
  const start = new Date(startDate).getTime();
  const diff = start - now;
  if (diff <= 0) return null;
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  if (days > 30) return `${Math.floor(days / 30)} months away`;
  if (days > 1) return `${days} days away`;
  if (days === 1) return 'Tomorrow';
  const hours = Math.floor(diff / (1000 * 60 * 60));
  if (hours > 0) return `Starts in ${hours} hour${hours > 1 ? 's' : ''}`;
  return 'Starting soon';
}

// ---- JSON-LD ----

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
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
  );
}

// ---- Stripe Form ----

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
      setErrorMsg(error.message ?? 'Payment failed.');
    } else {
      onSuccess();
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="rounded-lg border border-border bg-background p-4">
        <PaymentElement />
      </div>
      {status === 'error' && errorMsg && (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive">
          <XCircle className="h-4 w-4 shrink-0" />
          {errorMsg}
        </div>
      )}
      <div className="flex gap-2">
        <Button type="button" variant="outline" onClick={onBack} disabled={status === 'processing'}>
          <ChevronLeft className="h-4 w-4" /> Back
        </Button>
        <Button
          type="submit"
          className="flex-1"
          disabled={!stripe || !elements || status === 'processing'}
          loading={status === 'processing'}
        >
          <Lock className="h-4 w-4" /> Pay {formatCurrency(amountCents / 100)}
        </Button>
      </div>
    </form>
  );
}

// ---- Main ----

function EventPageInner({ orgSlug, eventSlug }: { orgSlug: string; eventSlug: string }) {
  const [event, setEvent] = useState<PublicEvent | null>(null);
  const [tickets, setTickets] = useState<TicketType[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [step, setStep] = useState<Step>('landing');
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
  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);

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

  const dateInfo = useMemo(() => event?.startDate ? fmtDateRange(event.startDate, event.endDate) : null, [event]);
  const countdown = useMemo(() => timeUntilEvent(event?.startDate), [event]);
  const totalSold = useMemo(() => tickets.reduce((s, t) => s + (t.soldCount ?? 0), 0), [tickets]);
  const totalCapacity = useMemo(() => {
    if (!event?.capacity) return null;
    return event.capacity;
  }, [event]);
  const capacityPct = totalCapacity ? Math.min(100, Math.round((totalSold / totalCapacity) * 100)) : null;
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

  if (loading) return <EventSkeleton />;
  if (notFound || !event) return <NotFoundView />;

  // ---- Render ----

  return (
    <div className="min-h-screen bg-background">
      <EventJsonLd event={event} tickets={tickets} />

      {/* Cover image */}
      {event.coverImageUrl && (
        <div className="relative w-full bg-muted" style={{ height: 'clamp(200px, 35vw, 400px)' }}>
          <Image
            src={event.coverImageUrl}
            alt={event.name}
            fill
            className="object-cover"
            priority
          />
        </div>
      )}

      {/* Main content */}
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:gap-8">

          {/* Left column — event details */}
          <div className="min-w-0 flex-1 space-y-6">

            {/* Title section */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                {countdown && (
                  <Badge variant="info" size="sm" shape="pill">{countdown}</Badge>
                )}
                {event.isVirtual ? (
                  <Badge variant="secondary" size="sm" shape="pill"><Wifi className="h-3 w-3" /> Online event</Badge>
                ) : (
                  <Badge variant="secondary" size="sm" shape="pill"><MapPin className="h-3 w-3" /> In-person</Badge>
                )}
              </div>
              <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                {event.name}
              </h1>
            </div>

            {/* Date and time */}
            {dateInfo && (
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-start gap-4">
                    <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-lg bg-primary/8 text-primary ring-1 ring-primary/10">
                      <span className="text-[10px] font-semibold uppercase leading-none">
                        {new Date(event.startDate!).toLocaleDateString('en-US', { month: 'short' })}
                      </span>
                      <span className="text-lg font-bold leading-none">
                        {new Date(event.startDate!).getDate()}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">{dateInfo.date}</p>
                      <p className="text-sm text-muted-foreground">{dateInfo.time}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Location */}
            <Card>
              <CardContent className="p-4">
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-muted">
                    {event.isVirtual ? (
                      <Wifi className="h-5 w-5 text-muted-foreground" />
                    ) : (
                      <MapPin className="h-5 w-5 text-muted-foreground" />
                    )}
                  </div>
                  <div className="min-w-0">
                    {event.isVirtual ? (
                      <>
                        <p className="text-sm font-medium text-foreground">Online event</p>
                        <p className="text-sm text-muted-foreground">Link provided after registration</p>
                      </>
                    ) : (
                      <>
                        {event.venueName && (
                          <p className="text-sm font-medium text-foreground">{event.venueName}</p>
                        )}
                        {event.venueAddress && (
                          <p className="text-sm text-muted-foreground">{event.venueAddress}</p>
                        )}
                        {!event.venueName && !event.venueAddress && (
                          <p className="text-sm text-muted-foreground">Venue details to be announced</p>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Capacity / attendance */}
            {capacityPct !== null && (
              <Card>
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      <Users className="h-4 w-4" /> Attendance
                    </span>
                    <span className="font-medium text-foreground">
                      {totalSold} / {totalCapacity}
                    </span>
                  </div>
                  <Progress value={capacityPct} className="h-1.5" />
                  {capacityPct >= 80 && (
                    <p className="text-xs font-medium text-warning">
                      {capacityPct >= 95 ? 'Almost sold out' : 'Filling up fast'} — {totalCapacity! - totalSold} spots left
                    </p>
                  )}
                </CardContent>
              </Card>
            )}

            <Separator />

            {/* About this event */}
            {event.description && (
              <div className="space-y-2">
                <h2 className="text-base font-semibold text-foreground">About this event</h2>
                <div className="prose prose-sm max-w-none text-muted-foreground leading-relaxed whitespace-pre-wrap">
                  {event.description}
                </div>
              </div>
            )}

            <Separator />

            {/* Organizer */}
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-foreground">Organized by</h2>
              <div className="flex items-center gap-3">
                {event.orgLogo ? (
                  <Image
                    src={event.orgLogo}
                    alt={event.orgName ?? ''}
                    width={40}
                    height={40}
                    className="rounded-lg object-cover"
                  />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted">
                    <Building2 className="h-5 w-5 text-muted-foreground" />
                  </div>
                )}
                <div>
                  <div className="flex items-center gap-1.5">
                    <p className="text-sm font-medium text-foreground">{event.orgName ?? 'Organization'}</p>
                    {event.isVerified && (
                      <Badge variant="success" size="sm" shape="pill">Verified</Badge>
                    )}
                  </div>
                  {event.ein && (
                    <p className="text-xs text-muted-foreground">EIN: {event.ein}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Share */}
            <Separator />
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-foreground">Share this event</h2>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={handleCopyLink}>
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy link'}
                </Button>
                <Button variant="outline" size="sm" asChild>
                  <a
                    href={`https://x.com/intent/tweet?text=${encodeURIComponent(event.name)}&url=${encodeURIComponent(pageUrl)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> X / Twitter
                  </a>
                </Button>
                <Button variant="outline" size="sm" asChild>
                  <a
                    href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(pageUrl)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Facebook
                  </a>
                </Button>
                <Button variant="outline" size="sm" asChild>
                  <a
                    href={`mailto:?subject=${encodeURIComponent(`Join me at ${event.name}`)}&body=${encodeURIComponent(`Check out this event: ${pageUrl}`)}`}
                  >
                    <Mail className="h-3.5 w-3.5" /> Email
                  </a>
                </Button>
              </div>
            </div>
          </div>

          {/* Right column — ticket sidebar (sticky) */}
          <div className="w-full lg:w-[380px] lg:shrink-0">
            <div className="lg:sticky lg:top-6 space-y-4">
              <Card>
                <CardContent className="p-5 space-y-4">

                  {/* ---- LANDING / TICKET SELECTION ---- */}
                  {step === 'landing' && (
                    <>
                      <div>
                        <h2 className="text-base font-semibold text-foreground">Tickets</h2>
                        {lowestPrice !== null && (
                          <p className="text-sm text-muted-foreground">
                            {lowestPrice === 0 ? 'Free' : `From ${formatCurrency(lowestPrice)}`}
                          </p>
                        )}
                      </div>

                      {tickets.length === 0 ? (
                        <div className="rounded-lg border border-border bg-muted/30 p-6 text-center text-sm text-muted-foreground">
                          No tickets available
                        </div>
                      ) : (
                        <div className="space-y-2">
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
                                  'w-full rounded-lg border p-3 text-left transition-colors',
                                  isSoldOut
                                    ? 'border-border bg-muted/30 opacity-60 cursor-not-allowed'
                                    : 'border-border hover:border-primary/40 hover:bg-primary/[0.02] cursor-pointer'
                                )}
                              >
                                <div className="flex items-center justify-between gap-3">
                                  <div className="min-w-0">
                                    <p className="text-sm font-medium text-foreground truncate">{ticket.name}</p>
                                    {ticket.description && (
                                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{ticket.description}</p>
                                    )}
                                    {isSoldOut && (
                                      <Badge variant="destructive" size="sm" className="mt-1">Sold out</Badge>
                                    )}
                                    {remaining !== null && remaining > 0 && remaining <= 10 && (
                                      <p className="text-xs font-medium text-warning mt-1">{remaining} left</p>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-2 shrink-0">
                                    <span className="text-sm font-semibold text-foreground tabular-nums">
                                      {ticket.price === 0 ? 'Free' : formatCurrency(ticket.price)}
                                    </span>
                                    {!isSoldOut && <ArrowRight className="h-4 w-4 text-muted-foreground" />}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <p className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Lock className="h-3 w-3" /> Secure checkout powered by Stripe
                      </p>
                    </>
                  )}

                  {/* ---- INFO FORM ---- */}
                  {step === 'info' && selectedTicket && (
                    <form onSubmit={handleInfoSubmit} className="space-y-4">
                      <div>
                        <h2 className="text-base font-semibold text-foreground">Your information</h2>
                        <p className="text-sm text-muted-foreground">
                          {selectedTicket.name} · {selectedTicket.price === 0 ? 'Free' : formatCurrency(selectedTicket.price)}
                        </p>
                      </div>

                      {intentError && (
                        <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive">
                          <XCircle className="h-4 w-4 shrink-0" />
                          {intentError}
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-muted-foreground mb-1">First name *</label>
                          <input
                            required
                            type="text"
                            autoComplete="given-name"
                            placeholder="Jane"
                            value={attendeeInfo.firstName}
                            onChange={(e) => setAttendeeInfo((a) => ({ ...a, firstName: e.target.value }))}
                            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none focus:border-ring focus:ring-2 focus:ring-ring/20 transition-colors"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-muted-foreground mb-1">Last name *</label>
                          <input
                            required
                            type="text"
                            autoComplete="family-name"
                            placeholder="Smith"
                            value={attendeeInfo.lastName}
                            onChange={(e) => setAttendeeInfo((a) => ({ ...a, lastName: e.target.value }))}
                            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none focus:border-ring focus:ring-2 focus:ring-ring/20 transition-colors"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-muted-foreground mb-1">Email *</label>
                        <input
                          required
                          type="email"
                          autoComplete="email"
                          placeholder="jane@example.com"
                          value={attendeeInfo.email}
                          onChange={(e) => setAttendeeInfo((a) => ({ ...a, email: e.target.value }))}
                          className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none focus:border-ring focus:ring-2 focus:ring-ring/20 transition-colors"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-muted-foreground mb-1">Phone (optional)</label>
                        <input
                          type="tel"
                          autoComplete="tel"
                          placeholder="+1 (555) 000-0000"
                          value={attendeeInfo.phone}
                          onChange={(e) => setAttendeeInfo((a) => ({ ...a, phone: e.target.value }))}
                          className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none focus:border-ring focus:ring-2 focus:ring-ring/20 transition-colors"
                        />
                      </div>

                      <div className="flex gap-2">
                        <Button type="button" variant="outline" onClick={() => setStep('landing')} disabled={intentLoading}>
                          <ChevronLeft className="h-4 w-4" /> Back
                        </Button>
                        <Button type="submit" className="flex-1" loading={intentLoading}>
                          Continue <ArrowRight className="h-4 w-4" />
                        </Button>
                      </div>
                    </form>
                  )}

                  {/* ---- PAYMENT ---- */}
                  {step === 'payment' && clientSecret && (
                    <div className="space-y-4">
                      <div>
                        <h2 className="text-base font-semibold text-foreground">Payment</h2>
                        <p className="text-sm text-muted-foreground">
                          {selectedTicket?.name} · {formatCurrency(amountCents / 100)}
                        </p>
                      </div>
                      <Elements
                        stripe={getStripe(stripeAccountId)}
                        options={{
                          clientSecret,
                          appearance: {
                            theme: 'stripe',
                            variables: {
                              colorPrimary: '#133F71',
                              borderRadius: '6px',
                              fontFamily: 'Inter, system-ui, sans-serif',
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
                    </div>
                  )}

                  {/* ---- SUCCESS ---- */}
                  {step === 'success' && (
                    <div className="space-y-4 text-center">
                      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success/10 ring-1 ring-success/20">
                        <CheckCircle2 className="h-6 w-6 text-success" />
                      </div>
                      <div>
                        <h2 className="text-lg font-semibold text-foreground">You're registered!</h2>
                        <p className="text-sm text-muted-foreground mt-1">
                          Confirmation sent to <span className="font-medium text-foreground">{attendeeInfo.email}</span>
                        </p>
                      </div>

                      <Card>
                        <CardContent className="p-3 space-y-2 text-left text-sm">
                          <p className="font-medium text-foreground">{event.name}</p>
                          {event.startDate && (
                            <div className="flex items-center gap-2 text-muted-foreground">
                              <Calendar className="h-3.5 w-3.5 shrink-0" />
                              <span>{fmtDate(event.startDate)} · {fmtTime(event.startDate)}</span>
                            </div>
                          )}
                          {event.isVirtual ? (
                            <div className="flex items-center gap-2 text-muted-foreground">
                              <Wifi className="h-3.5 w-3.5 shrink-0" /> Online
                            </div>
                          ) : event.venueName ? (
                            <div className="flex items-center gap-2 text-muted-foreground">
                              <MapPin className="h-3.5 w-3.5 shrink-0" /> {event.venueName}
                            </div>
                          ) : null}
                          {selectedTicket && (
                            <div className="flex items-center gap-2 text-muted-foreground">
                              <Ticket className="h-3.5 w-3.5 shrink-0" />
                              {selectedTicket.name}
                              {amountCents > 0 ? ` · ${formatCurrency(amountCents / 100)}` : ' · Free'}
                            </div>
                          )}
                        </CardContent>
                      </Card>

                      {/* Add to calendar */}
                      {event.startDate && (
                        <div className="space-y-2">
                          <p className="text-xs font-medium text-muted-foreground">Add to calendar</p>
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              className="flex-1"
                              onClick={() => downloadIcs({
                                name: event.name,
                                description: event.description,
                                startDate: event.startDate!,
                                endDate: event.endDate,
                                venueName: event.venueName,
                                venueAddress: event.venueAddress,
                                isVirtual: event.isVirtual,
                                virtualUrl: event.virtualUrl,
                              })}
                            >
                              <Calendar className="h-3.5 w-3.5" /> Apple / Outlook
                            </Button>
                            <Button variant="outline" size="sm" className="flex-1" asChild>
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
                              >
                                <Calendar className="h-3.5 w-3.5" /> Google
                              </a>
                            </Button>
                          </div>
                        </div>
                      )}

                      {/* Share */}
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" className="flex-1" onClick={handleCopyLink}>
                          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                          {copied ? 'Copied' : 'Share link'}
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Refund policy note */}
              {step === 'landing' && (
                <p className="text-center text-xs text-muted-foreground">
                  By registering, you agree to the organizer's terms. Powered by DonorLens.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---- Skeleton ----

function EventSkeleton() {
  return (
    <div className="min-h-screen bg-background">
      <div className="h-[300px] w-full animate-pulse bg-muted" />
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:gap-8">
          <div className="flex-1 space-y-4">
            <div className="h-5 w-24 rounded bg-muted animate-pulse" />
            <div className="h-8 w-3/4 rounded bg-muted animate-pulse" />
            <div className="h-20 rounded-lg bg-muted animate-pulse" />
            <div className="h-20 rounded-lg bg-muted animate-pulse" />
            <div className="h-1 w-full bg-border" />
            <div className="space-y-2">
              <div className="h-4 w-1/3 rounded bg-muted animate-pulse" />
              <div className="h-3 w-full rounded bg-muted animate-pulse" />
              <div className="h-3 w-5/6 rounded bg-muted animate-pulse" />
              <div className="h-3 w-2/3 rounded bg-muted animate-pulse" />
            </div>
          </div>
          <div className="w-full lg:w-[380px]">
            <div className="rounded-lg border border-border p-5 space-y-3">
              <div className="h-5 w-20 rounded bg-muted animate-pulse" />
              <div className="h-14 rounded-lg bg-muted animate-pulse" />
              <div className="h-14 rounded-lg bg-muted animate-pulse" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---- Not Found ----

function NotFoundView() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 text-center bg-background">
      <div className="space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-lg bg-muted">
          <Ticket className="h-6 w-6 text-muted-foreground" />
        </div>
        <h1 className="text-xl font-semibold text-foreground">Event not found</h1>
        <p className="max-w-xs text-sm text-muted-foreground">
          This event may have ended, been cancelled, or the link may be incorrect.
        </p>
      </div>
    </main>
  );
}

// ---- Export ----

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
