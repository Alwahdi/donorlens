/**
 * Event Detail Library — frontend analytics for event detail pages.
 * Mirrors campaign-detail.tsx patterns.
 */

import { useMemo } from 'react';
import {
  analyzeEvent,
  type EventInput,
  type AttendeeInput,
  type InvitationInput,
  type EventAnalysis,
} from './event-nlp';

// ─── Status Config ──────────────────────────────────────────────────────────

export const STATUS_CONFIG: Record<string, { label: string; dot: string; badge: string }> = {
  draft: { label: 'Draft', dot: 'bg-zinc-400', badge: 'text-zinc-700 bg-zinc-50 ring-zinc-600/20' },
  published: {
    label: 'Published',
    dot: 'bg-emerald-500',
    badge: 'text-emerald-700 bg-emerald-50 ring-emerald-600/20',
  },
  cancelled: {
    label: 'Cancelled',
    dot: 'bg-rose-500',
    badge: 'text-rose-700 bg-rose-50 ring-rose-600/20',
  },
  completed: {
    label: 'Completed',
    dot: 'bg-sky-500',
    badge: 'text-sky-700 bg-sky-50 ring-sky-600/20',
  },
};

export const SENTIMENT_CONFIG: Record<string, { color: string; dot: string }> = {
  strong: { color: 'text-emerald-700', dot: 'bg-emerald-500' },
  steady: { color: 'text-sky-700', dot: 'bg-sky-500' },
  concerning: { color: 'text-amber-700', dot: 'bg-amber-500' },
  critical: { color: 'text-rose-700', dot: 'bg-rose-500' },
};

export const SENTIMENT_FULL: Record<
  string,
  { label: string; color: string; dot: string; bg: string }
> = {
  strong: {
    label: 'Strong',
    color: 'text-emerald-700',
    dot: 'bg-emerald-500',
    bg: 'bg-emerald-50',
  },
  steady: { label: 'On Track', color: 'text-sky-700', dot: 'bg-sky-500', bg: 'bg-sky-50' },
  concerning: {
    label: 'Needs Attention',
    color: 'text-amber-700',
    dot: 'bg-amber-500',
    bg: 'bg-amber-50',
  },
  critical: { label: 'At Risk', color: 'text-rose-700', dot: 'bg-rose-500', bg: 'bg-rose-50' },
};

export const EVENT_TYPE_CONFIG: Record<string, { label: string; icon: string }> = {
  gala: { label: 'Gala', icon: '✨' },
  auction: { label: 'Auction', icon: '🔨' },
  walk_run: { label: 'Walk/Run', icon: '🏃' },
  virtual: { label: 'Virtual', icon: '💻' },
  conference: { label: 'Conference', icon: '🎤' },
  other: { label: 'Other', icon: '📅' },
};

export const RISK_STYLES: Record<string, string> = {
  high: 'border-l-rose-500',
  medium: 'border-l-amber-500',
  low: 'border-l-sky-500',
};

export const OPPORTUNITY_STYLES: Record<string, string> = {
  high: 'border-l-emerald-500',
  medium: 'border-l-sky-500',
  low: 'border-l-zinc-400',
};

// ─── Nudges ─────────────────────────────────────────────────────────────────

export interface Nudge {
  text: string;
  action?: {
    type: 'stream' | 'navigate' | 'edit' | 'share';
    label: string;
    prompt?: string;
    href?: string;
  };
}

export function computeNudges(event: EventInput, analysis: EventAnalysis | null): Nudge[] {
  if (!analysis) return [];
  const nudges: Nudge[] = [];

  if (event.status === 'draft') {
    if (!event.capacity)
      nudges.push({
        text: 'Set event capacity for better planning.',
        action: { type: 'edit', label: 'Edit event' },
      });
    if (!event.startDate)
      nudges.push({
        text: 'Add a start date to publish.',
        action: { type: 'edit', label: 'Edit event' },
      });
    return nudges.slice(0, 4);
  }

  if (event.status === 'cancelled') {
    nudges.push({
      text: 'Consider rescheduling with a new date.',
      action: { type: 'navigate', label: 'Clone event', href: '#clone' },
    });
    return nudges;
  }

  if (event.status === 'completed') {
    nudges.push({
      text: 'Send thank-you emails to attendees.',
      action: {
        type: 'stream',
        label: 'Draft thank-you',
        prompt: 'Draft a thank-you email for attendees of this event',
      },
    });
    nudges.push({
      text: 'Save as template for next time.',
      action: { type: 'navigate', label: 'Save template', href: '#save-template' },
    });
    if (analysis.attendees.noShowRate > 20)
      nudges.push({
        text: `${analysis.attendees.noShowRate}% no-show rate — consider requiring deposits next time.`,
      });
    if (analysis.attendees.checkInRate < 50)
      nudges.push({ text: 'Low check-in rate — review your check-in process.' });
    return nudges.slice(0, 4);
  }

  // Published
  if (analysis.attendees.total === 0 && analysis.timeline.daysSinceCreated > 3) {
    nudges.push({
      text: 'No registrations yet — share your event or send invitations.',
      action: { type: 'share', label: 'Share event' },
    });
  }

  if (analysis.funnel.invitationsSent === 0) {
    nudges.push({
      text: 'Send invitations to your donors.',
      action: {
        type: 'stream',
        label: 'Send invitations',
        prompt: 'Help me send invitations for this event',
      },
    });
  }

  if (analysis.funnel.maybe > 3) {
    nudges.push({
      text: `${analysis.funnel.maybe} undecided invitees — follow up to convert.`,
      action: {
        type: 'stream',
        label: 'Follow up',
        prompt: 'Draft a follow-up for undecided invitees',
      },
    });
  }

  if (analysis.registration.fillRate > 85 && event.capacity) {
    nudges.push({
      text: 'Nearly at capacity — enable waitlist.',
      action: { type: 'edit', label: 'Enable waitlist' },
    });
  }

  if (event.capacity && analysis.registration.projectedAttendance > event.capacity * 1.1) {
    nudges.push({ text: 'Projected to exceed capacity — monitor closely.' });
  }

  if (
    analysis.registration.fillRate < 30 &&
    analysis.timeline.daysUntilEvent <= 14 &&
    analysis.timeline.daysUntilEvent > 0
  ) {
    nudges.push({
      text: 'Under 30% filled with less than 2 weeks out — boost promotion.',
      action: { type: 'share', label: 'Share event' },
    });
  }

  if (analysis.funnel.declineRate > 40) {
    nudges.push({ text: 'High decline rate — review event appeal or timing.' });
  }

  if (analysis.registration.trend === 'rising') {
    nudges.push({
      text: 'Momentum is rising — capitalize with social media.',
      action: { type: 'share', label: 'Share on social' },
    });
  }

  if (analysis.registration.trend === 'falling' && !analysis.registration.isFirstWeek) {
    nudges.push({
      text: 'Registration momentum declining — send a reminder campaign.',
      action: {
        type: 'stream',
        label: 'Draft reminder',
        prompt: 'Draft a reminder email for this event',
      },
    });
  }

  return nudges.slice(0, 4);
}

// ─── Feed ───────────────────────────────────────────────────────────────────

export type FeedEntry =
  | {
      kind: 'registration';
      attendee: { firstName: string; lastName: string; email: string; ticketPrice: number };
      date: string;
    }
  | { kind: 'milestone'; label: string; date: string; icon: string }
  | { kind: 'time-group'; label: string };

export function buildFeed(attendees: AttendeeInput[], capacity: number | null): FeedEntry[] {
  const active = attendees.filter((a) => a.status !== 'cancelled');
  const sorted = [...active].sort(
    (a, b) => new Date(b.registrationDate).getTime() - new Date(a.registrationDate).getTime()
  );

  const entries: FeedEntry[] = [];
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const weekStart = new Date(todayStart.getTime() - todayStart.getDay() * 86_400_000);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const milestones = new Set<number>();
  if (capacity) {
    for (const pct of [25, 50, 75, 100]) {
      const threshold = Math.floor(capacity * (pct / 100));
      milestones.add(threshold);
    }
  }

  let currentGroup = '';
  let runningCount = active.length;

  for (const att of sorted) {
    const date = new Date(att.registrationDate);
    let group: string;
    if (date >= todayStart) group = 'Today';
    else if (date >= weekStart) group = 'This week';
    else if (date >= monthStart) group = 'This month';
    else group = 'Older';

    if (group !== currentGroup) {
      entries.push({ kind: 'time-group', label: group });
      currentGroup = group;
    }

    if (capacity && milestones.has(runningCount)) {
      const pct = Math.round((runningCount / capacity) * 100);
      entries.push({
        kind: 'milestone',
        label: `${pct}% capacity reached`,
        date: att.registrationDate,
        icon: pct >= 100 ? '🎉' : '📊',
      });
      milestones.delete(runningCount);
    }

    entries.push({
      kind: 'registration',
      attendee: {
        firstName: att.firstName,
        lastName: att.lastName,
        email: att.email,
        ticketPrice: att.ticketPrice,
      },
      date: att.registrationDate,
    });

    runningCount--;
  }

  return entries;
}

// ─── Insight Text ───────────────────────────────────────────────────────────

export function getInsightText(event: EventInput, analysis: EventAnalysis | null): string {
  if (!analysis) return '';

  if (event.status === 'draft') {
    const missing: string[] = [];
    if (!event.startDate) missing.push('date');
    if (!event.capacity) missing.push('capacity');
    return missing.length > 0 ? `Missing: ${missing.join(', ')}` : 'Ready to publish.';
  }

  if (event.status === 'cancelled') return 'This event has been cancelled.';

  if (event.status === 'completed') {
    if (analysis.attendees.checkInRate > 70) return 'Great turnout — strong check-in rate.';
    if (analysis.attendees.noShowRate > 30)
      return 'High no-show rate — review event communication.';
    return `${analysis.attendees.checkedIn} of ${analysis.attendees.total} checked in.`;
  }

  // Published
  if (analysis.registration.trend === 'rising')
    return 'Registrations trending up — momentum building.';
  if (analysis.registration.trend === 'falling')
    return 'Registrations slowing — consider a promotion push.';
  if (analysis.registration.fillRate > 85) return 'Nearly sold out — consider waitlist.';
  if (analysis.attendees.total === 0) return 'No registrations yet — share or send invitations.';
  return `${analysis.attendees.total} registered, ${analysis.registration.fillRate.toFixed(0)}% filled.`;
}

// ─── Hooks ──────────────────────────────────────────────────────────────────

export { useEventAnalysis } from './event-nlp';

export function useEventNudges(
  event: EventInput | null,
  attendees: AttendeeInput[],
  invitations: InvitationInput[]
): { analysis: EventAnalysis | null; nudges: Nudge[] } {
  const analysis = useMemo(() => {
    if (!event) return null;
    return analyzeEvent(event, attendees, invitations);
  }, [event, attendees, invitations]);

  const nudges = useMemo(() => {
    if (!event || !analysis) return [];
    return computeNudges(event, analysis);
  }, [event, analysis]);

  return { analysis, nudges };
}
