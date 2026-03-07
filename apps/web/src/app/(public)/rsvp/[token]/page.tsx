'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Calendar,
  MapPin,
  Wifi,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Loader2,
  MessageSquare,
  ChevronDown,
  ChevronUp,
  PartyPopper,
  Clock,
  Building2,
} from 'lucide-react';
import { Card, CardContent } from '@dl/ui/components/ui/card';
import { Button } from '@dl/ui/components/ui/button';
import { cn } from '@dl/ui/lib/utils';
import {
  useInvitationByTokenQuery,
  useInvitationMutations,
} from '@dl/api';
import type { RsvpResponse } from '@dl/api';

type ResponseType = RsvpResponse['response'];

const RESPONSE_CONFIG: Record<
  ResponseType,
  { label: string; icon: typeof CheckCircle2; color: string; bgClass: string; borderClass: string; ringClass: string }
> = {
  accepted: {
    label: 'Accept',
    icon: CheckCircle2,
    color: 'text-emerald-700',
    bgClass: 'bg-emerald-50 hover:bg-emerald-100',
    borderClass: 'border-emerald-200',
    ringClass: 'ring-emerald-500/30',
  },
  maybe: {
    label: 'Maybe',
    icon: HelpCircle,
    color: 'text-amber-700',
    bgClass: 'bg-amber-50 hover:bg-amber-100',
    borderClass: 'border-amber-200',
    ringClass: 'ring-amber-500/30',
  },
  declined: {
    label: 'Decline',
    icon: XCircle,
    color: 'text-slate-500',
    bgClass: 'bg-slate-50 hover:bg-slate-100',
    borderClass: 'border-slate-200',
    ringClass: 'ring-slate-400/30',
  },
};

const ALREADY_RESPONDED: ResponseType[] = ['accepted', 'declined', 'maybe'];

function formatEventDate(dateStr: string | null | undefined): string {
  if (!dateStr) return 'Date TBD';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatEventTime(dateStr: string | null | undefined): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

interface RsvpPageProps {
  params: Promise<{ token: string }>;
}

export default function RsvpPage({ params }: RsvpPageProps) {
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    params.then((p) => setToken(p.token));
  }, [params]);

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[hsl(var(--background))]">
        <Loader2 className="h-6 w-6 animate-spin text-[hsl(var(--muted-foreground))]" />
      </div>
    );
  }

  return <RsvpContent token={token} />;
}

function RsvpContent({ token }: { token: string }) {
  const searchParams = useSearchParams();
  const autoResponse = searchParams.get('response') as ResponseType | null;

  const { data, isLoading, error } = useInvitationByTokenQuery(token);
  const { respond } = useInvitationMutations();

  const [selectedResponse, setSelectedResponse] = useState<ResponseType | null>(null);
  const [note, setNote] = useState('');
  const [showNote, setShowNote] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submittedResponse, setSubmittedResponse] = useState<ResponseType | null>(null);
  const autoSubmitAttempted = useRef(false);

  const alreadyResponded = data?.invitation
    ? ALREADY_RESPONDED.includes(data.invitation.status as ResponseType)
    : false;

  const handleSubmit = useCallback(
    async (response: ResponseType, noteText?: string) => {
      if (respond.isPending) return;
      try {
        await respond.mutateAsync({ token, data: { response, note: noteText } });
        setSubmittedResponse(response);
        setSubmitted(true);
      } catch {
        // Error handled by mutation state
      }
    },
    [respond, token],
  );

  // Auto-submit from email link
  useEffect(() => {
    if (
      autoResponse &&
      ALREADY_RESPONDED.includes(autoResponse) &&
      data &&
      !alreadyResponded &&
      !autoSubmitAttempted.current &&
      !submitted
    ) {
      autoSubmitAttempted.current = true;
      handleSubmit(autoResponse);
    }
  }, [autoResponse, data, alreadyResponded, submitted, handleSubmit]);

  // ── Loading ──
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[hsl(var(--background))]">
        <div className="text-center space-y-3">
          <Loader2 className="h-8 w-8 animate-spin text-[hsl(var(--primary))] mx-auto" />
          <p className="text-sm text-[hsl(var(--muted-foreground))]">Loading invitation...</p>
        </div>
      </div>
    );
  }

  // ── Error / Invalid token ──
  if (error || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[hsl(var(--background))] p-4">
        <Card className="max-w-md w-full shadow-[var(--shadow-lg)]">
          <CardContent className="p-8 text-center space-y-4">
            <div className="mx-auto w-14 h-14 rounded-full bg-red-50 flex items-center justify-center">
              <XCircle className="h-7 w-7 text-red-500" />
            </div>
            <h1 className="text-xl font-semibold text-[hsl(var(--foreground))]">
              Invitation Not Found
            </h1>
            <p className="text-sm text-[hsl(var(--muted-foreground))]">
              This invitation link is invalid or has expired. Please contact the event organizer
              if you believe this is an error.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const { invitation, event } = data;

  // ── Already responded (prior session) ──
  if (alreadyResponded && !submitted) {
    const config = RESPONSE_CONFIG[invitation.status as ResponseType];
    const Icon = config.icon;
    return (
      <RsvpShell event={event} orgName={event.organizationName}>
        <div className="text-center space-y-4 py-4">
          <div className={cn('mx-auto w-16 h-16 rounded-full flex items-center justify-center', config.bgClass)}>
            <Icon className={cn('h-8 w-8', config.color)} />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-[hsl(var(--foreground))]">
              You already responded
            </h2>
            <p className="text-sm text-[hsl(var(--muted-foreground))]">
              Your response:{' '}
              <span className={cn('font-medium', config.color)}>
                {config.label}
                {invitation.status === 'accepted' ? 'ed' : invitation.status === 'declined' ? 'd' : ''}
              </span>
            </p>
            {invitation.respondedAt && (
              <p className="text-xs text-[hsl(var(--muted-foreground))]">
                Responded on {new Date(invitation.respondedAt).toLocaleDateString('en-US', {
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </p>
            )}
          </div>
        </div>
      </RsvpShell>
    );
  }

  // ── Success state ──
  if (submitted && submittedResponse) {
    const config = RESPONSE_CONFIG[submittedResponse];
    const Icon = config.icon;
    return (
      <RsvpShell event={event} orgName={event.organizationName}>
        <div className="text-center space-y-5 py-4">
          <div className="relative mx-auto w-20 h-20">
            <div className={cn(
              'absolute inset-0 rounded-full animate-ping opacity-20',
              submittedResponse === 'accepted' ? 'bg-emerald-400' :
              submittedResponse === 'maybe' ? 'bg-amber-400' : 'bg-slate-300',
            )} />
            <div className={cn(
              'relative w-20 h-20 rounded-full flex items-center justify-center',
              config.bgClass,
            )}>
              {submittedResponse === 'accepted' ? (
                <PartyPopper className="h-9 w-9 text-emerald-600" />
              ) : (
                <Icon className={cn('h-9 w-9', config.color)} />
              )}
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold text-[hsl(var(--foreground))]">
              {submittedResponse === 'accepted'
                ? 'See you there!'
                : submittedResponse === 'maybe'
                  ? 'Thanks for letting us know'
                  : 'Maybe next time'}
            </h2>
            <p className="text-sm text-[hsl(var(--muted-foreground))] max-w-xs mx-auto">
              {submittedResponse === 'accepted'
                ? `Your attendance for ${event.name} has been confirmed. You'll receive a confirmation email shortly.`
                : submittedResponse === 'maybe'
                  ? `We'll keep a spot for you at ${event.name}. You can change your response anytime.`
                  : `We're sorry you can't make it to ${event.name}. Hope to see you at a future event!`}
            </p>
          </div>
        </div>
      </RsvpShell>
    );
  }

  // ── RSVP Form ──
  return (
    <RsvpShell event={event} orgName={event.organizationName}>
      {/* Auto-submit loading */}
      {autoResponse && respond.isPending && (
        <div className="text-center py-6 space-y-3">
          <Loader2 className="h-7 w-7 animate-spin text-[hsl(var(--primary))] mx-auto" />
          <p className="text-sm text-[hsl(var(--muted-foreground))]">
            Submitting your response...
          </p>
        </div>
      )}

      {/* Error */}
      {respond.isError && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700">
          Something went wrong. Please try again.
        </div>
      )}

      {/* Response buttons */}
      {!(autoResponse && respond.isPending) && (
        <div className="space-y-4">
          <p className="text-sm font-medium text-[hsl(var(--foreground))] text-center">
            Will you attend?
          </p>

          <div className="grid grid-cols-3 gap-3">
            {(Object.entries(RESPONSE_CONFIG) as [ResponseType, typeof RESPONSE_CONFIG.accepted][]).map(
              ([key, config]) => {
                const Icon = config.icon;
                const isSelected = selectedResponse === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedResponse(key)}
                    disabled={respond.isPending}
                    className={cn(
                      'flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all duration-150',
                      'focus-visible:outline-none focus-visible:ring-2',
                      config.ringClass,
                      isSelected
                        ? cn(config.bgClass, config.borderClass, 'ring-2', config.ringClass)
                        : 'border-[hsl(var(--border))] bg-white hover:border-[hsl(var(--border))] hover:bg-[hsl(var(--muted))]',
                    )}
                  >
                    <Icon className={cn('h-6 w-6', isSelected ? config.color : 'text-[hsl(var(--muted-foreground))]')} />
                    <span className={cn(
                      'text-sm font-medium',
                      isSelected ? config.color : 'text-[hsl(var(--foreground))]',
                    )}>
                      {config.label}
                    </span>
                  </button>
                );
              },
            )}
          </div>

          {/* Note toggle */}
          {selectedResponse && (
            <div className="space-y-3 animate-[fade-in_200ms_ease-out]">
              <button
                type="button"
                onClick={() => setShowNote(!showNote)}
                className="flex items-center gap-1.5 text-xs text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] transition-colors mx-auto"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Add a note (optional)
                {showNote ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
              </button>

              {showNote && (
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Any message for the organizer..."
                  rows={2}
                  className={cn(
                    'w-full rounded-lg border border-[hsl(var(--input))] bg-white px-3 py-2',
                    'text-sm text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))]',
                    'focus:outline-none focus:ring-2 focus:ring-[hsl(var(--ring))]/20 focus:border-[hsl(var(--ring))]',
                    'resize-none transition-all animate-[fade-in_150ms_ease-out]',
                  )}
                />
              )}

              <Button
                onClick={() => handleSubmit(selectedResponse, note || undefined)}
                disabled={respond.isPending}
                className="w-full"
                size="lg"
              >
                {respond.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  `Confirm — ${RESPONSE_CONFIG[selectedResponse].label}`
                )}
              </Button>
            </div>
          )}
        </div>
      )}
    </RsvpShell>
  );
}

// ── Shell wrapper with event details ──
function RsvpShell({
  event,
  orgName,
  children,
}: {
  event: {
    name: string;
    startDate: string;
    endDate: string | null;
    venueName: string | null;
    venueAddress: string | null;
    isVirtual: boolean;
    virtualUrl: string | null;
    coverImageUrl: string | null;
    organizationName: string;
    organizationLogo: string | null;
    description?: string | null;
  };
  orgName: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[hsl(var(--background))] flex items-start justify-center px-4 py-12 sm:py-20">
      {/* Subtle top gradient */}
      <div
        className="fixed inset-x-0 top-0 h-64 pointer-events-none"
        style={{
          background: 'linear-gradient(180deg, hsl(213 73% 28% / 0.04) 0%, transparent 100%)',
        }}
      />

      <Card className="relative w-full max-w-md shadow-[var(--shadow-xl)] overflow-hidden">
        {/* Cover image */}
        {event.coverImageUrl && (
          <div className="h-40 overflow-hidden">
            <img
              src={event.coverImageUrl}
              alt={event.name}
              className="w-full h-full object-cover"
            />
          </div>
        )}

        <CardContent className={cn('p-6 space-y-6', !event.coverImageUrl && 'pt-8')}>
          {/* Org badge */}
          <div className="flex items-center gap-2">
            {event.organizationLogo ? (
              <img
                src={event.organizationLogo}
                alt={orgName}
                className="h-5 w-5 rounded-full object-cover"
              />
            ) : (
              <Building2 className="h-4 w-4 text-[hsl(var(--muted-foreground))]" />
            )}
            <span className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
              {orgName}
            </span>
          </div>

          {/* Event name */}
          <h1 className="text-2xl font-bold text-[hsl(var(--foreground))] leading-tight -mt-2">
            {event.name}
          </h1>

          {/* Event details */}
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <Calendar className="h-4 w-4 text-[hsl(var(--primary))] mt-0.5 shrink-0" />
              <div className="text-sm">
                <p className="font-medium text-[hsl(var(--foreground))]">
                  {formatEventDate(event.startDate)}
                </p>
                {formatEventTime(event.startDate) && (
                  <p className="text-[hsl(var(--muted-foreground))] flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {formatEventTime(event.startDate)}
                    {event.endDate && ` — ${formatEventTime(event.endDate)}`}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-start gap-3">
              {event.isVirtual ? (
                <Wifi className="h-4 w-4 text-[hsl(var(--primary))] mt-0.5 shrink-0" />
              ) : (
                <MapPin className="h-4 w-4 text-[hsl(var(--primary))] mt-0.5 shrink-0" />
              )}
              <div className="text-sm">
                {event.isVirtual ? (
                  <p className="font-medium text-[hsl(var(--foreground))]">Virtual Event</p>
                ) : (
                  <>
                    {event.venueName && (
                      <p className="font-medium text-[hsl(var(--foreground))]">{event.venueName}</p>
                    )}
                    {event.venueAddress && (
                      <p className="text-[hsl(var(--muted-foreground))]">{event.venueAddress}</p>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Divider */}
          <div className="border-t border-[hsl(var(--border))]" />

          {/* Children (RSVP form / success / already responded) */}
          {children}
        </CardContent>

        {/* Footer */}
        <div className="px-6 py-3 bg-[hsl(var(--muted))] border-t border-[hsl(var(--border))]">
          <p className="text-[11px] text-center text-[hsl(var(--muted-foreground))]">
            Powered by{' '}
            <span className="font-semibold text-[hsl(var(--foreground))]">DonorLens</span>
          </p>
        </div>
      </Card>
    </div>
  );
}
