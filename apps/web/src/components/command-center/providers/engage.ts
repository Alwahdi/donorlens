import { Mail, Calendar, Send, Plus, Search, UserCheck, Copy } from 'lucide-react';
import type { Command, CommandProvider } from '../types';

export const engageProvider: CommandProvider = {
  id: 'engage',
  name: 'Engage',
  icon: Send,

  getStaticCommands(): Command[] {
    return [
      {
        id: 'engage:compose-email',
        label: 'Compose Email',
        description: 'Write and send a new email campaign',
        icon: Mail,
        category: 'create',
        keywords: [
          'compose email',
          'new email',
          'send email',
          'write email',
          'draft email',
          'email blast',
        ],
        href: '/dashboard/communications/new',
        providerId: 'engage',
        priority: 10,
      },
      {
        id: 'engage:create-event',
        label: 'Create Event',
        description: 'Schedule a new event',
        icon: Calendar,
        category: 'create',
        keywords: [
          'create event',
          'new event',
          'schedule event',
          'plan event',
          'add event',
          'gala',
          'fundraiser event',
        ],
        href: '/dashboard/events?new=1',
        providerId: 'engage',
        priority: 8,
      },
      {
        id: 'engage:duplicate-email',
        label: 'Duplicate Email Template',
        description: 'Copy an existing email template',
        icon: Copy,
        category: 'action',
        keywords: ['duplicate template', 'copy template', 'clone email', 'reuse template'],
        href: '/dashboard/communications/templates?action=duplicate',
        providerId: 'engage',
      },
      {
        id: 'engage:check-in-attendees',
        label: 'Check In Attendees',
        description: 'Open event check-in for an event',
        icon: UserCheck,
        category: 'action',
        keywords: [
          'check in',
          'checkin',
          'attendance',
          'register attendee',
          'event check-in',
          'scan',
        ],
        href: '/dashboard/events?action=checkin',
        providerId: 'engage',
      },
    ];
  },

  async searchCommands(query: string, signal: AbortSignal): Promise<Command[]> {
    const q = query.trim();
    if (q.length < 3) return [];
    const skipWords = ['event', 'email', 'create', 'compose', 'template', 'check'];
    if (skipWords.some((w) => q.toLowerCase() === w)) return [];

    try {
      const res = await fetch(`/api/events?search=${encodeURIComponent(q)}&limit=5`, { signal });
      if (!res.ok) return [];
      const { data } = await res.json();
      if (!Array.isArray(data)) return [];

      return data.map((event: any) => ({
        id: `engage:event:${event.id}`,
        label: event.name,
        description: `Event — ${event.startDate ?? 'no date'}`,
        icon: Search,
        category: 'search' as const,
        keywords: [],
        href: `/dashboard/events/${event.id}`,
        providerId: 'engage',
      }));
    } catch {
      return [];
    }
  },
};
