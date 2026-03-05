import { EventRepository, eventRepository } from './repositories/event.repository.js';
import {
  EventTicketRepository,
  eventTicketRepository,
} from './repositories/event-ticket.repository.js';
import {
  EventAttendeeRepository,
  eventAttendeeRepository,
} from './repositories/event-attendee.repository.js';
import { cache } from '../../infrastructure/cache/redis.js';
import { eventBus } from '../../infrastructure/events/bus.js';
import { withTransaction } from '../../infrastructure/database/kysely.js';
import {
  NotFoundError,
  ConflictError,
  BadRequestError,
} from '../../infrastructure/errors/index.js';
import type {
  CreateEventDto,
  UpdateEventDto,
  EventFiltersDto,
  CreateTicketDto,
  UpdateTicketDto,
  CreateAttendeeDto,
  UpdateAttendeeDto,
} from './validation.js';
import type { PaginationResult } from '../../infrastructure/database/base-repository.js';

export class EventService {
  constructor(
    private readonly repository: EventRepository = eventRepository,
    private readonly ticketRepo: EventTicketRepository = eventTicketRepository,
    private readonly attendeeRepo: EventAttendeeRepository = eventAttendeeRepository
  ) {}

  // ── Events CRUD ────────────────────────────────────────────────────────────

  async listEvents(
    organizationId: string,
    filters: EventFiltersDto
  ): Promise<PaginationResult<any>> {
    const cacheKey = `events:list:${organizationId}:${JSON.stringify(filters)}`;
    return cache.getOrSet(
      cacheKey,
      () => this.repository.findPaginated(organizationId, filters),
      120
    );
  }

  async getEvent(organizationId: string, eventId: string): Promise<any> {
    const event = await this.repository.findById(eventId);
    if (!event || event.organizationId !== organizationId) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    }
    return event;
  }

  async getPublicEvent(orgSlug: string, eventSlug: string): Promise<any> {
    const event = await this.repository.findPublicBySlug(orgSlug, eventSlug);
    if (!event) throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    return event;
  }

  async getEventWithStats(organizationId: string, eventId: string): Promise<any> {
    const event = await this.getEvent(organizationId, eventId);
    const [stats, tickets] = await Promise.all([
      this.repository.getStats(eventId),
      this.ticketRepo.findByEvent(eventId),
    ]);
    return { ...event, stats, tickets };
  }

  async createEvent(organizationId: string, data: CreateEventDto, userId: string): Promise<any> {
    const event = await this.repository.create(
      { ...data, organization_id: organizationId } as any,
      userId
    );

    await eventBus.publish('event.created', {
      eventId: event.id,
      organizationId,
      userId,
      data: event,
    });
    await this.invalidateListCache(organizationId);
    return event;
  }

  async updateEvent(
    organizationId: string,
    eventId: string,
    data: UpdateEventDto,
    userId: string
  ): Promise<any> {
    const existing = await this.getEvent(organizationId, eventId);
    const updated = await this.repository.update(eventId, data as any, userId);
    if (!updated) throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');

    await eventBus.publish('event.updated', {
      eventId: updated.id,
      organizationId,
      userId,
      before: existing,
      after: updated,
      changes: data,
    });
    await this.invalidateListCache(organizationId);
    return updated;
  }

  async deleteEvent(organizationId: string, eventId: string, userId: string): Promise<void> {
    const existing = await this.getEvent(organizationId, eventId);
    const success = await this.repository.softDelete(eventId, userId);
    if (!success) throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');

    await eventBus.publish('event.deleted', { eventId, organizationId, userId, data: existing });

    await this.invalidateListCache(organizationId);
  }

  // ── Tickets ────────────────────────────────────────────────────────────────

  async listTickets(organizationId: string, eventId: string): Promise<any[]> {
    await this.getEvent(organizationId, eventId);
    return this.ticketRepo.findByEvent(eventId);
  }

  async createTicket(
    organizationId: string,
    eventId: string,
    data: CreateTicketDto,
    userId: string
  ): Promise<any> {
    await this.getEvent(organizationId, eventId);
    return this.ticketRepo.create({ ...data, event_id: eventId }, userId);
  }

  async updateTicket(
    organizationId: string,
    eventId: string,
    ticketId: string,
    data: UpdateTicketDto,
    userId: string
  ): Promise<any> {
    await this.getEvent(organizationId, eventId);
    const ticket = await this.ticketRepo.findById(ticketId);
    if (!ticket || ticket.eventId !== eventId) {
      throw new NotFoundError('Ticket not found', 'TICKET_NOT_FOUND');
    }
    const updated = await this.ticketRepo.update(ticketId, data, userId);
    if (!updated) throw new NotFoundError('Ticket not found', 'TICKET_NOT_FOUND');
    return updated;
  }

  // ── Attendees ──────────────────────────────────────────────────────────────

  async listAttendees(
    organizationId: string,
    eventId: string,
    filters: any
  ): Promise<PaginationResult<any>> {
    await this.getEvent(organizationId, eventId);
    return this.attendeeRepo.findByEvent(eventId, filters);
  }

  async registerAttendee(
    organizationId: string,
    eventId: string,
    data: CreateAttendeeDto,
    userId: string
  ): Promise<any> {
    await this.getEvent(organizationId, eventId);

    const existing = await this.attendeeRepo.findByEmail(eventId, data.email);
    if (existing)
      throw new ConflictError(
        'Attendee with this email is already registered',
        'ATTENDEE_DUPLICATE'
      );

    if (data.ticket_id) {
      const remaining = await this.ticketRepo.getRemainingCapacity(data.ticket_id);
      if (remaining !== null && remaining <= 0) {
        throw new BadRequestError('Ticket tier is sold out', 'TICKET_SOLD_OUT');
      }
    }

    const attendee = await withTransaction(async (trx) => {
      const row = await this.attendeeRepo.create({ ...data, event_id: eventId }, userId);
      if (data.ticket_id) {
        await this.ticketRepo.incrementSoldCount(data.ticket_id, 1);
      }
      return row;
    });

    await eventBus.publish('event.attendee_registered', {
      eventId,
      organizationId,
      userId,
      attendeeId: attendee.id,
      data: attendee,
    });

    return attendee;
  }

  async checkInAttendee(
    organizationId: string,
    eventId: string,
    attendeeId: string,
    userId: string
  ): Promise<any> {
    await this.getEvent(organizationId, eventId);
    const attendee = await this.attendeeRepo.findById(attendeeId);
    if (!attendee || attendee.eventId !== eventId) {
      throw new NotFoundError('Attendee not found', 'ATTENDEE_NOT_FOUND');
    }

    const updated = await this.attendeeRepo.checkIn(attendeeId, userId);
    await eventBus.publish('event.attendee_checked_in', {
      eventId,
      organizationId,
      userId,
      attendeeId,
    });
    return updated;
  }

  async cancelAttendee(
    organizationId: string,
    eventId: string,
    attendeeId: string,
    userId: string
  ): Promise<any> {
    await this.getEvent(organizationId, eventId);
    const attendee = await this.attendeeRepo.findById(attendeeId);
    if (!attendee || attendee.eventId !== eventId) {
      throw new NotFoundError('Attendee not found', 'ATTENDEE_NOT_FOUND');
    }

    const updated = await withTransaction(async (trx) => {
      const row = await this.attendeeRepo.update(attendeeId, { status: 'cancelled' }, userId);
      if (attendee.ticketId && attendee.status === 'registered') {
        await this.ticketRepo.incrementSoldCount(attendee.ticketId, -1);
      }
      return row;
    });

    await eventBus.publish('event.attendee_canceled', {
      eventId,
      organizationId,
      userId,
      attendeeId,
      data: attendee,
    });

    return updated;
  }

  // ── Stats ──────────────────────────────────────────────────────────────────

  async getStats(organizationId: string, eventId: string) {
    await this.getEvent(organizationId, eventId);
    return this.repository.getStats(eventId);
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  private async invalidateListCache(organizationId: string): Promise<void> {
    // deletePattern is optional on CacheService (Redis-only)
    await cache.deletePattern(`events:list:${organizationId}:*`);
  }
}

export const eventService = new EventService();
