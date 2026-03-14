import { EventRepository, eventRepository } from './repositories/event.repository.js';
import {
  EventTicketRepository,
  eventTicketRepository,
} from './repositories/event-ticket.repository.js';
import {
  EventAttendeeRepository,
  eventAttendeeRepository,
} from './repositories/event-attendee.repository.js';
import {
  EventInvitationRepository,
  eventInvitationRepository,
} from './repositories/event-invitation.repository.js';
import { cache } from '../../infrastructure/cache/redis.js';
import { eventBus } from '../../infrastructure/events/bus.js';
import { DomainEvents } from '../../infrastructure/events/domain-events.js';
import { db, withTransaction } from '../../infrastructure/database/kysely.js';
import {
  NotFoundError,
  ConflictError,
  BadRequestError,
  ForbiddenError,
} from '../../infrastructure/errors/index.js';
import type {
  CreateEventDto,
  UpdateEventDto,
  EventFiltersDto,
  CreateTicketDto,
  UpdateTicketDto,
  CreateAttendeeDto,
  UpdateAttendeeDto,
  SendInvitationsDto,
  InvitationFiltersDto,
  ResendInvitationsDto,
  JoinWaitlistDto,
} from './validation.js';
import type { PaginationResult } from '../../infrastructure/database/base-repository.js';

export class EventService {
  constructor(
    private readonly repository: EventRepository = eventRepository,
    private readonly ticketRepo: EventTicketRepository = eventTicketRepository,
    private readonly attendeeRepo: EventAttendeeRepository = eventAttendeeRepository,
    private readonly invitationRepo: EventInvitationRepository = eventInvitationRepository
  ) {}

  // ── Events CRUD ────────────────────────────────────────────────────────────

  async listEvents(
    organizationId: string,
    filters: EventFiltersDto
  ): Promise<PaginationResult<any>> {
    const cacheKey = `events:list:${organizationId}:${JSON.stringify(filters, Object.keys(filters).sort())}`;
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
    const event = await this.createWithUniqueSlug(
      organizationId,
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
    const [, ticket] = await Promise.all([
      this.getEvent(organizationId, eventId),
      this.ticketRepo.findById(ticketId),
    ]);
    if (!ticket || ticket.eventId !== eventId) {
      throw new NotFoundError('Ticket not found', 'TICKET_NOT_FOUND');
    }
    const updated = await this.ticketRepo.update(ticketId, data, userId);
    if (!updated) throw new NotFoundError('Ticket not found', 'TICKET_NOT_FOUND');
    return updated;
  }

  async deleteTicket(
    organizationId: string,
    eventId: string,
    ticketId: string,
    userId: string
  ): Promise<void> {
    const [, ticket] = await Promise.all([
      this.getEvent(organizationId, eventId),
      this.ticketRepo.findById(ticketId),
    ]);
    if (!ticket || ticket.eventId !== eventId) {
      throw new NotFoundError('Ticket not found', 'TICKET_NOT_FOUND');
    }

    const soldCount = await this.ticketRepo.getSoldCount(ticketId);
    if (soldCount > 0) {
      throw new BadRequestError(
        'Cannot delete ticket with existing sales. Deactivate it instead.',
        'TICKET_HAS_SALES'
      );
    }

    const deleted = await this.ticketRepo.delete(ticketId);
    if (!deleted) throw new NotFoundError('Ticket not found', 'TICKET_NOT_FOUND');

    await this.invalidateListCache(organizationId);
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

    const attendee = await withTransaction(async (trx) => {
      // Check inside transaction to prevent race condition with concurrent registrations
      const existing = await this.attendeeRepo.findByEmail(eventId, data.email);
      if (existing)
        throw new ConflictError(
          'Attendee with this email is already registered',
          'ATTENDEE_DUPLICATE'
        );

      if (data.ticket_id) {
        const reserved = await this.ticketRepo.tryIncrementSoldCount(data.ticket_id, 1);
        if (!reserved) {
          throw new BadRequestError('Ticket tier is sold out', 'TICKET_SOLD_OUT');
        }
      }
      return this.attendeeRepo.create({ ...data, event_id: eventId }, userId);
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
    const [event, attendee] = await Promise.all([
      this.getEvent(organizationId, eventId),
      this.attendeeRepo.findById(attendeeId),
    ]);
    if (event.status === 'cancelled' || event.status === 'completed') {
      throw new BadRequestError(
        `Cannot check in attendees to a ${event.status} event`,
        'EVENT_NOT_ACTIVE'
      );
    }
    if (!attendee || attendee.eventId !== eventId) {
      throw new NotFoundError('Attendee not found', 'ATTENDEE_NOT_FOUND');
    }

    if (attendee.status === 'checked_in') {
      throw new BadRequestError('Attendee is already checked in', 'ATTENDEE_ALREADY_CHECKED_IN');
    }

    if (attendee.status === 'cancelled') {
      throw new BadRequestError('Cannot check in a cancelled attendee', 'ATTENDEE_CANCELLED');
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
    const [, attendee] = await Promise.all([
      this.getEvent(organizationId, eventId),
      this.attendeeRepo.findById(attendeeId),
    ]);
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

  async updateAttendee(
    organizationId: string,
    eventId: string,
    attendeeId: string,
    data: UpdateAttendeeDto,
    userId: string
  ): Promise<any> {
    const [, attendee] = await Promise.all([
      this.getEvent(organizationId, eventId),
      this.attendeeRepo.findById(attendeeId),
    ]);
    if (!attendee || attendee.eventId !== eventId) {
      throw new NotFoundError('Attendee not found', 'ATTENDEE_NOT_FOUND');
    }

    const updated = await this.attendeeRepo.update(attendeeId, data, userId);
    if (!updated) throw new NotFoundError('Attendee not found', 'ATTENDEE_NOT_FOUND');

    await eventBus.publish('event.attendee_updated', {
      eventId,
      organizationId,
      userId,
      attendeeId,
      before: attendee,
      after: updated,
      changes: data,
    });

    return updated;
  }

  // ── Stats ──────────────────────────────────────────────────────────────────

  async getStats(organizationId: string, eventId: string) {
    await this.getEvent(organizationId, eventId);
    return this.repository.getStats(eventId);
  }

  // ── Invitations ────────────────────────────────────────────────────────

  async sendInvitations(
    organizationId: string,
    eventId: string,
    data: SendInvitationsDto,
    userId: string
  ): Promise<{ sent: number; skipped: number; invitations: any[] }> {
    const event = await this.getEvent(organizationId, eventId);

    const emailEntries: Array<{
      email: string;
      first_name?: string;
      last_name?: string;
      contact_id?: string;
    }> = [];

    if (data.contact_ids && data.contact_ids.length > 0) {
      const contacts = await db
        .selectFrom('contacts')
        .where('id', 'in', data.contact_ids)
        .where('organization_id', '=', organizationId)
        .where('deleted_at', 'is', null)
        .select(['id', 'first_name', 'last_name', 'email'])
        .execute();

      for (const c of contacts) {
        const cc = c as any;
        if (cc.email) {
          emailEntries.push({
            email: cc.email,
            first_name: cc.firstName ?? cc.first_name ?? undefined,
            last_name: cc.lastName ?? cc.last_name ?? undefined,
            contact_id: cc.id,
          });
        }
      }
    }

    if (data.emails && data.emails.length > 0) {
      for (const e of data.emails) {
        emailEntries.push({
          email: e.email,
          first_name: e.first_name,
          last_name: e.last_name,
        });
      }
    }

    const uniqueEmails = new Map<string, (typeof emailEntries)[0]>();
    for (const entry of emailEntries) {
      const key = entry.email.toLowerCase();
      if (!uniqueEmails.has(key)) uniqueEmails.set(key, entry);
    }

    const existingAttendees = await db
      .selectFrom('event_attendees')
      .where('event_id', '=', eventId)
      .where('status', '!=', 'cancelled')
      .select(['email'])
      .execute();
    const attendeeEmails = new Set(
      existingAttendees.map((a: any) => (a.email ?? '').toLowerCase())
    );

    const toInsert: any[] = [];
    let skipped = 0;

    for (const [, entry] of uniqueEmails) {
      if (attendeeEmails.has(entry.email.toLowerCase())) {
        skipped++;
        continue;
      }
      toInsert.push({
        event_id: eventId,
        organization_id: organizationId,
        contact_id: (entry as any).contact_id ?? null,
        email: entry.email,
        first_name: entry.first_name ?? null,
        last_name: entry.last_name ?? null,
        status: 'pending',
        custom_message: data.custom_message ?? null,
        ticket_id: data.ticket_id ?? null,
        created_by: userId,
      });
    }

    const invitations = await this.invitationRepo.createBulk(toInsert);
    const insertedCount = invitations.length;
    skipped += toInsert.length - insertedCount;

    if (invitations.length > 0) {
      await eventBus.publish(DomainEvents.EVENT_INVITATION_SENT, {
        eventId,
        organizationId,
        userId,
        invitations: invitations.map((inv: any) => ({
          id: inv.id,
          email: inv.email,
          firstName: inv.firstName ?? inv.first_name,
          lastName: inv.lastName ?? inv.last_name,
          rsvpToken: inv.rsvpToken ?? inv.rsvp_token,
          customMessage: inv.customMessage ?? inv.custom_message,
        })),
        eventName: event.name,
        startDate: event.startDate ?? event.start_date,
        venue: event.venueName ?? event.venue_name ?? 'TBD',
        isVirtual: event.isVirtual ?? event.is_virtual ?? false,
        virtualUrl: event.virtualUrl ?? event.virtual_url,
      });
    }

    return { sent: insertedCount, skipped, invitations };
  }

  async listInvitations(
    organizationId: string,
    eventId: string,
    filters: InvitationFiltersDto
  ): Promise<PaginationResult<any>> {
    await this.getEvent(organizationId, eventId);
    return this.invitationRepo.findByEvent(eventId, filters);
  }

  async getInvitationStats(organizationId: string, eventId: string) {
    await this.getEvent(organizationId, eventId);
    return this.invitationRepo.getStats(eventId);
  }

  async resendInvitations(
    organizationId: string,
    eventId: string,
    data: ResendInvitationsDto,
    userId: string
  ): Promise<{ resent: number }> {
    const event = await this.getEvent(organizationId, eventId);

    let invitations: any[];
    if (data.invitation_ids && data.invitation_ids.length > 0) {
      const all = await Promise.all(
        data.invitation_ids.map((id) => this.invitationRepo.findById(id))
      );
      invitations = all.filter((inv) => inv && inv.eventId === eventId);
    } else {
      invitations = await this.invitationRepo.findPendingForResend(eventId);
    }

    if (invitations.length === 0) return { resent: 0 };

    const ids = invitations.map((inv: any) => inv.id);
    await this.invitationRepo.bulkUpdateStatus(ids, {
      status: 'pending',
      sent_at: null,
    });

    await eventBus.publish(DomainEvents.EVENT_INVITATION_SENT, {
      eventId,
      organizationId,
      userId,
      invitations: invitations.map((inv: any) => ({
        id: inv.id,
        email: inv.email,
        firstName: inv.firstName ?? inv.first_name,
        lastName: inv.lastName ?? inv.last_name,
        rsvpToken: inv.rsvpToken ?? inv.rsvp_token,
        customMessage: inv.customMessage ?? inv.custom_message,
      })),
      eventName: event.name,
      startDate: event.startDate ?? event.start_date,
      venue: event.venueName ?? event.venue_name ?? 'TBD',
      isVirtual: event.isVirtual ?? event.is_virtual ?? false,
      virtualUrl: event.virtualUrl ?? event.virtual_url,
    });

    return { resent: invitations.length };
  }

  async getInvitationByToken(token: string): Promise<any> {
    const row = await this.invitationRepo.findByToken(token);
    if (!row) {
      throw new NotFoundError('Invitation not found', 'INVITATION_NOT_FOUND');
    }
    return {
      invitation: {
        id: row.id,
        eventId: row.eventId,
        organizationId: row.organizationId,
        contactId: row.contactId,
        email: row.email,
        firstName: row.firstName,
        lastName: row.lastName,
        status: row.status,
        rsvpToken: row.rsvpToken,
        customMessage: row.customMessage,
        ticketId: row.ticketId,
        sentAt: row.sentAt,
        openedAt: row.openedAt,
        respondedAt: row.respondedAt,
        responseNote: row.responseNote,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      },
      event: {
        id: row.eventId,
        name: row.eventName,
        description: row.eventDescription ?? null,
        startDate: row.eventStartDate,
        endDate: row.eventEndDate ?? null,
        venueName: row.eventVenueName ?? null,
        venueAddress: row.eventVenueAddress ?? null,
        isVirtual: row.eventIsVirtual ?? false,
        virtualUrl: row.eventVirtualUrl ?? null,
        coverImageUrl: row.eventCoverImageUrl ?? null,
        organizationName: row.organizationName,
        organizationLogo: null,
      },
    };
  }

  async respondToInvitation(
    token: string,
    response: 'accepted' | 'declined' | 'maybe',
    note?: string
  ): Promise<any> {
    const invitation = await this.invitationRepo.findByToken(token);
    if (!invitation) {
      throw new NotFoundError('Invitation not found', 'INVITATION_NOT_FOUND');
    }

    const updated = await this.invitationRepo.updateByToken(token, {
      status: response,
      responded_at: new Date(),
      response_note: note ?? null,
    });

    if (response === 'accepted') {
      const existingAttendee = await this.attendeeRepo.findByEmail(
        invitation.eventId,
        invitation.email
      );

      if (!existingAttendee) {
        try {
          await withTransaction(async () => {
            const attendee = await this.attendeeRepo.create(
              {
                event_id: invitation.eventId,
                contact_id: invitation.contactId ?? null,
                first_name: invitation.firstName ?? invitation.email.split('@')[0],
                last_name: invitation.lastName ?? '',
                email: invitation.email,
                ticket_id: invitation.ticketId ?? null,
                status: 'registered',
              },
              invitation.createdBy ?? 'system'
            );

            if (invitation.ticketId) {
              await this.ticketRepo.incrementSoldCount(invitation.ticketId, 1);
            }

            return attendee;
          });
        } catch {
          // Attendee already exists (race condition) — acceptable
        }
      }
    }

    await eventBus.publish(DomainEvents.EVENT_INVITATION_RSVP, {
      eventId: invitation.eventId,
      organizationId: invitation.organizationId,
      invitationId: invitation.id,
      email: invitation.email,
      response,
      note,
    });

    return updated;
  }

  // ── Clone & Templates ────────────────────────────────────────────────────

  async cloneEvent(
    organizationId: string,
    eventId: string,
    data: { name?: string },
    userId: string
  ): Promise<any> {
    const source = await this.getEvent(organizationId, eventId);
    const timestamp = Date.now().toString(36);
    const cloneName = data.name ?? `${source.name} (Copy)`;
    const cloneSlug = `${source.slug ?? source.name.toLowerCase().replace(/\s+/g, '-')}-${timestamp}`;

    const event = await this.createWithUniqueSlug(
      organizationId,
      {
        organization_id: organizationId,
        name: cloneName,
        slug: cloneSlug,
        description: source.description,
        type: source.type,
        status: 'draft',
        venue_name: source.venueName ?? source.venue_name ?? null,
        venue_address: source.venueAddress ?? source.venue_address ?? null,
        is_virtual: source.isVirtual ?? source.is_virtual ?? false,
        virtual_url: source.virtualUrl ?? source.virtual_url ?? null,
        capacity: source.capacity,
        cover_image_url: source.coverImageUrl ?? source.cover_image_url ?? null,
        registration_required: source.registrationRequired ?? source.registration_required ?? false,
        campaign_id: source.campaignId ?? source.campaign_id ?? null,
      } as any,
      userId
    );

    // Clone ticket tiers
    const tickets = await this.ticketRepo.findByEvent(eventId);
    for (const ticket of tickets) {
      await this.ticketRepo.create(
        {
          event_id: event.id,
          name: ticket.name,
          description: ticket.description,
          price: ticket.price,
          capacity: ticket.capacity,
          sort_order: ticket.sortOrder ?? ticket.sort_order ?? 0,
        },
        userId
      );
    }

    await eventBus.publish('event.created', {
      eventId: event.id,
      organizationId,
      userId,
      data: event,
      clonedFrom: eventId,
    });
    await this.invalidateListCache(organizationId);
    return event;
  }

  async saveAsTemplate(
    organizationId: string,
    eventId: string,
    templateName: string,
    userId: string
  ): Promise<any> {
    const event = await this.getEvent(organizationId, eventId);
    const updated = await this.repository.update(
      eventId,
      { is_template: true, template_name: templateName, name: `[Template] ${event.name}` } as any,
      userId
    );
    if (!updated) throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    await this.invalidateListCache(organizationId);
    return updated;
  }

  async listTemplates(organizationId: string, filters: { page: number; limit: number }) {
    return this.repository.findTemplates(organizationId, filters);
  }

  async createFromTemplate(
    organizationId: string,
    templateId: string,
    overrides: {
      name: string;
      start_date: Date;
      end_date?: Date;
      venue_name?: string;
      venue_address?: string;
    },
    userId: string
  ): Promise<any> {
    const template = await this.getEvent(organizationId, templateId);
    const slug =
      overrides.name
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '')
        .replace(/\s+/g, '-')
        .slice(0, 80) +
      '-' +
      Date.now().toString(36);

    const event = await this.createWithUniqueSlug(
      organizationId,
      {
        organization_id: organizationId,
        name: overrides.name,
        slug,
        description: template.description,
        type: template.type,
        status: 'draft',
        venue_name: overrides.venue_name ?? template.venueName ?? template.venue_name ?? null,
        venue_address:
          overrides.venue_address ?? template.venueAddress ?? template.venue_address ?? null,
        is_virtual: template.isVirtual ?? template.is_virtual ?? false,
        virtual_url: template.virtualUrl ?? template.virtual_url ?? null,
        start_date: overrides.start_date,
        end_date: overrides.end_date ?? null,
        capacity: template.capacity,
        cover_image_url: template.coverImageUrl ?? template.cover_image_url ?? null,
        registration_required:
          template.registrationRequired ?? template.registration_required ?? false,
        campaign_id: template.campaignId ?? template.campaign_id ?? null,
      } as any,
      userId
    );

    // Clone ticket tiers from template
    const tickets = await this.ticketRepo.findByEvent(templateId);
    for (const ticket of tickets) {
      await this.ticketRepo.create(
        {
          event_id: event.id,
          name: ticket.name,
          description: ticket.description,
          price: ticket.price,
          capacity: ticket.capacity,
          sort_order: ticket.sortOrder ?? ticket.sort_order ?? 0,
        },
        userId
      );
    }

    await eventBus.publish('event.created', {
      eventId: event.id,
      organizationId,
      userId,
      data: event,
      fromTemplate: templateId,
    });
    await this.invalidateListCache(organizationId);
    return event;
  }

  async deleteTemplate(organizationId: string, templateId: string, userId: string): Promise<void> {
    await this.getEvent(organizationId, templateId);
    await this.repository.softDelete(templateId, userId);
    await this.invalidateListCache(organizationId);
  }

  // ── Bulk Operations ──────────────────────────────────────────────────────

  async bulkStatusChange(
    organizationId: string,
    eventIds: string[],
    targetStatus: string,
    userId: string
  ): Promise<{ updated: number; failed: number; errors: string[] }> {
    const VALID_TRANSITIONS: Record<string, string[]> = {
      draft: ['published', 'cancelled'],
      published: ['cancelled', 'completed'],
      cancelled: [],
      completed: [],
    };

    let updated = 0;
    let failed = 0;
    const errors: string[] = [];

    for (const id of eventIds) {
      try {
        const event = await this.getEvent(organizationId, id);
        const allowed = VALID_TRANSITIONS[event.status] ?? [];
        if (!allowed.includes(targetStatus)) {
          errors.push(`${event.name}: cannot transition from ${event.status} to ${targetStatus}`);
          failed++;
          continue;
        }
        await this.repository.update(id, { status: targetStatus } as any, userId);
        await eventBus.publish('event.updated', {
          eventId: id,
          organizationId,
          userId,
          before: event,
          after: { ...event, status: targetStatus },
          changes: { status: targetStatus },
        });
        updated++;
      } catch {
        failed++;
        errors.push(`Event ${id}: not found or update failed`);
      }
    }

    await this.invalidateListCache(organizationId);
    return { updated, failed, errors };
  }

  // ── Activity ─────────────────────────────────────────────────────────────

  async getActivity(
    organizationId: string,
    eventId: string,
    filters: { limit: number; offset: number }
  ): Promise<any[]> {
    await this.getEvent(organizationId, eventId);
    try {
      return await db
        .selectFrom('event_activity' as any)
        .where('event_id', '=', eventId)
        .where('organization_id', '=', organizationId)
        .selectAll()
        .orderBy('created_at', 'desc')
        .offset(filters.offset)
        .limit(filters.limit)
        .execute();
    } catch {
      return [];
    }
  }

  // ── Waitlist ─────────────────────────────────────────────────────────────

  async joinWaitlist(
    organizationId: string,
    eventId: string,
    data: JoinWaitlistDto,
    userId: string
  ): Promise<any> {
    await this.getEvent(organizationId, eventId);

    const entry = await withTransaction(async (trx) => {
      const maxPosition = await (trx as any)
        .selectFrom('event_waitlist')
        .where('event_id', '=', eventId)
        .select((eb: any) => eb.fn.max('position').as('max_pos'))
        .executeTakeFirst();
      const nextPosition = ((maxPosition as any)?.max_pos ?? (maxPosition as any)?.maxPos ?? 0) + 1;

      return (trx as any)
        .insertInto('event_waitlist')
        .values({
          event_id: eventId,
          organization_id: organizationId,
          ticket_id: data.ticket_id ?? null,
          contact_id: data.contact_id ?? null,
          first_name: data.first_name,
          last_name: data.last_name,
          email: data.email,
          phone: data.phone ?? null,
          position: nextPosition,
          status: 'waiting',
          notes: data.notes ?? null,
        })
        .returningAll()
        .executeTakeFirstOrThrow();
    });

    return entry;
  }

  async getWaitlist(organizationId: string, eventId: string): Promise<any[]> {
    await this.getEvent(organizationId, eventId);
    return (db as any)
      .selectFrom('event_waitlist')
      .where('event_id', '=', eventId)
      .where('organization_id', '=', organizationId)
      .selectAll()
      .orderBy('position', 'asc')
      .execute();
  }

  async removeFromWaitlist(
    organizationId: string,
    eventId: string,
    entryId: string,
    userId: string
  ): Promise<void> {
    await this.getEvent(organizationId, eventId);
    const result = await (db as any)
      .deleteFrom('event_waitlist')
      .where('id', '=', entryId)
      .where('event_id', '=', eventId)
      .where('organization_id', '=', organizationId)
      .executeTakeFirst();
    if ((result?.numDeletedRows ?? 0n) === 0n) {
      throw new NotFoundError('Waitlist entry not found', 'WAITLIST_ENTRY_NOT_FOUND');
    }
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  private async createWithUniqueSlug(
    organizationId: string,
    data: Record<string, any>,
    userId: string
  ): Promise<any> {
    const baseSlug = data.slug;
    const MAX_RETRIES = 5;

    for (let i = 0; i <= MAX_RETRIES; i++) {
      const slug = i === 0 ? baseSlug : `${baseSlug}-${i}`;
      try {
        return await this.repository.create({ ...data, slug } as any, userId);
      } catch (err: any) {
        const isUniqueViolation = err.code === '23505' || err.constraint?.includes('slug');
        if (!isUniqueViolation || i === MAX_RETRIES) {
          if (isUniqueViolation) {
            throw new ConflictError(
              `An event with slug '${baseSlug}' already exists. Please choose a different name.`
            );
          }
          throw err;
        }
      }
    }
    throw new ConflictError(`An event with slug '${baseSlug}' already exists.`);
  }

  private async invalidateListCache(organizationId: string): Promise<void> {
    // deletePattern is optional on CacheService (Redis-only)
    await cache.deletePattern(`events:list:${organizationId}:*`);
  }
}

export const eventService = new EventService();
