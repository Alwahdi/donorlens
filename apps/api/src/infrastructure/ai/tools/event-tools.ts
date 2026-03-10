import { z } from 'zod';
import type { AITool } from '../providers/anthropic.js';
import type { ToolContext, ToolModule } from './types.js';

const uuidSchema = z.string().uuid('Invalid UUID format');

const SCHEMAS: Record<string, z.ZodSchema> = {
  search_events: z.object({
    query: z.string().optional(),
    status: z.enum(['draft', 'published', 'cancelled', 'completed', 'all']).optional(),
  }),
  analyze_event: z.object({ eventId: uuidSchema }),
  get_event_details: z.object({ eventId: uuidSchema }),
};

const TOOL_NAMES = Object.keys(SCHEMAS);

const TOOLS: AITool[] = [
  {
    name: 'search_events',
    description: 'Search events by name. Use status filter to narrow results.',
    input_schema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search query' },
        status: { type: 'string', enum: ['draft', 'published', 'cancelled', 'completed', 'all'] },
      },
    },
  },
  {
    name: 'analyze_event',
    description:
      'Get comprehensive event analysis including registration pace, attendee metrics, revenue, risks, and projections.',
    input_schema: {
      type: 'object',
      properties: { eventId: { type: 'string', description: 'Event UUID' } },
      required: ['eventId'],
    },
  },
  {
    name: 'get_event_details',
    description:
      'Get full details for a specific event including stats, tickets, and attendee breakdown.',
    input_schema: {
      type: 'object',
      properties: { eventId: { type: 'string', description: 'Event UUID' } },
      required: ['eventId'],
    },
  },
];

async function execute(
  toolName: string,
  params: Record<string, unknown>,
  context: ToolContext
): Promise<unknown> {
  switch (toolName) {
    case 'search_events': {
      const { query, status } = params as { query?: string; status?: string };
      const { eventRepository } =
        await import('../../../modules/events/repositories/event.repository.js');
      let events: any[];
      if (query) {
        events = await eventRepository.search(context.organizationId, query);
      } else {
        events = await eventRepository.findWithAttendeeCount(context.organizationId, {
          status: status && status !== 'all' ? status : undefined,
        });
      }
      if (status && status !== 'all' && query) {
        events = events.filter((e: any) => e.status === status);
      }
      return events.slice(0, 10).map((e: any) => ({
        id: e.id,
        name: e.name,
        status: e.status,
        type: e.type,
        startDate: e.startDate ?? e.start_date,
        venueName: e.venueName ?? e.venue_name,
        isVirtual: e.isVirtual ?? e.is_virtual,
        attendeeCount: e.attendeeCount ?? e.attendee_count ?? 0,
        capacity: e.capacity,
      }));
    }

    case 'get_event_details': {
      const { eventId } = params as { eventId: string };
      const { eventService } = await import('../../../modules/events/service.js');
      return eventService.getEventWithStats(context.organizationId, eventId);
    }

    case 'analyze_event': {
      const { eventId } = params as { eventId: string };
      const { eventService } = await import('../../../modules/events/service.js');
      const event = await eventService.getEventWithStats(context.organizationId, eventId);

      const { eventAttendeeRepository } =
        await import('../../../modules/events/repositories/event-attendee.repository.js');
      const { eventInvitationRepository } =
        await import('../../../modules/events/repositories/event-invitation.repository.js');

      const [attendeesResult, invitationsResult] = await Promise.all([
        eventAttendeeRepository.findByEvent(eventId, { page: 1, limit: 500 }),
        eventInvitationRepository.findByEvent(eventId, { page: 1, limit: 500 }),
      ]);

      const attendees = (attendeesResult.data ?? attendeesResult).map((a: any) => ({
        id: a.id,
        firstName: a.firstName ?? a.first_name ?? '',
        lastName: a.lastName ?? a.last_name ?? '',
        email: a.email ?? '',
        status: a.status,
        registrationDate: a.registrationDate ?? a.registration_date ?? a.createdAt ?? a.created_at,
        checkInDate: a.checkInDate ?? a.check_in_date ?? null,
        ticketPrice: Number(a.ticketPrice ?? a.ticket_price ?? 0),
        contactId: a.contactId ?? a.contact_id ?? null,
      }));

      const invitations = (invitationsResult.data ?? invitationsResult).map((inv: any) => ({
        id: inv.id,
        email: inv.email ?? '',
        status: inv.status,
        sentAt: inv.sentAt ?? inv.sent_at ?? null,
        respondedAt: inv.respondedAt ?? inv.responded_at ?? null,
      }));

      const { analyzeEvent } = await import('../../../modules/ai/event-nlp.js');
      const stats = event.stats ?? {};
      const analysis = analyzeEvent(
        {
          name: event.name,
          status: event.status,
          type: event.type ?? 'other',
          capacity: event.capacity ?? null,
          startDate: event.startDate ?? event.start_date ?? null,
          endDate: event.endDate ?? event.end_date ?? null,
          createdAt: event.createdAt ?? event.created_at,
          ticketRevenue: Number(stats.ticketRevenue ?? 0),
          ticketsSold: Number(stats.soldCount ?? 0),
          totalTicketCapacity: Number(stats.capacity ?? 0),
        },
        attendees,
        invitations
      );

      return { eventId, eventName: event.name, ...analysis };
    }

    default:
      throw new Error(`Unknown event tool: ${toolName}`);
  }
}

export const eventTools: ToolModule = {
  tools: TOOLS,
  execute,
  handles: (name: string) => TOOL_NAMES.includes(name),
};
