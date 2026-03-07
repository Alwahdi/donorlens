import { FastifyInstance } from 'fastify';
import { requireAuth, requirePermission } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { Permission } from '../../infrastructure/auth/permissions.js';
import { sendSuccess, sendPaginated, sendCreated } from '../../infrastructure/http/response.js';
import { auditLog } from '../../infrastructure/audit/middleware.js';
import { requireIdempotencyKey } from '../../infrastructure/http/idempotency.js';
import { eventService } from './service.js';
import {
  createEventSchema,
  updateEventSchema,
  eventFiltersSchema,
  createTicketSchema,
  updateTicketSchema,
  createAttendeeSchema,
  updateAttendeeSchema,
  sendInvitationsSchema,
  invitationFiltersSchema,
  resendInvitationsSchema,
} from './validation.js';

export async function eventRoutes(app: FastifyInstance) {
  const BASE = '/api/events';

  // ── List Events ─────────────────────────────────────────────────────────────
  app.get(
    BASE,
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.EVENT_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const filters = eventFiltersSchema.parse(request.query);
      const result = await eventService.listEvents(organizationId, filters);
      return sendPaginated(reply, result.data, result.pagination);
    }
  );

  // ── Get Single Event (with stats) ────────────────────────────────────────────
  app.get(
    `${BASE}/:id`,
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.EVENT_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const event = await eventService.getEventWithStats(organizationId, id);
      return sendSuccess(reply, event);
    }
  );

  // ── Create Event ─────────────────────────────────────────────────────────────
  app.post(
    BASE,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.EVENT_CREATE),
        requireIdempotencyKey(),
        auditLog('event', 'create'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const data = createEventSchema.parse(request.body);
      const event = await eventService.createEvent(organizationId, data, userId);
      reply.header('Location', `${BASE}/${event.id}`);
      return sendCreated(reply, event);
    }
  );

  // ── Update Event ─────────────────────────────────────────────────────────────
  app.put(
    `${BASE}/:id`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.EVENT_UPDATE),
        auditLog('event', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };
      const data = updateEventSchema.parse(request.body);
      const event = await eventService.updateEvent(organizationId, id, data, userId);
      return sendSuccess(reply, event);
    }
  );

  // ── Delete Event ─────────────────────────────────────────────────────────────
  app.delete(
    `${BASE}/:id`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.EVENT_DELETE),
        auditLog('event', 'delete'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };
      await eventService.deleteEvent(organizationId, id, userId);
      return reply.code(204).send();
    }
  );

  // ── Event Stats ──────────────────────────────────────────────────────────────
  app.get(
    `${BASE}/:id/stats`,
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.EVENT_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const stats = await eventService.getStats(organizationId, id);
      return sendSuccess(reply, stats);
    }
  );

  // ── Tickets ──────────────────────────────────────────────────────────────────

  app.get(
    `${BASE}/:id/tickets`,
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.EVENT_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const tickets = await eventService.listTickets(organizationId, id);
      return sendSuccess(reply, tickets);
    }
  );

  app.post(
    `${BASE}/:id/tickets`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.EVENT_MANAGE_ATTENDEES),
        auditLog('event_ticket', 'create'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };
      const data = createTicketSchema.parse(request.body);
      const ticket = await eventService.createTicket(organizationId, id, data, userId);
      reply.header('Location', `${BASE}/${id}/tickets/${ticket.id}`);
      return sendCreated(reply, ticket);
    }
  );

  app.put(
    `${BASE}/:id/tickets/:ticketId`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.EVENT_MANAGE_ATTENDEES),
        auditLog('event_ticket', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id, ticketId } = request.params as { id: string; ticketId: string };
      const data = updateTicketSchema.parse(request.body);
      const ticket = await eventService.updateTicket(organizationId, id, ticketId, data, userId);
      return sendSuccess(reply, ticket);
    }
  );

  // ── Attendees ────────────────────────────────────────────────────────────────

  app.get(
    `${BASE}/:id/attendees`,
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.EVENT_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const { page = 1, limit = 20, status } = request.query as any;
      const result = await eventService.listAttendees(organizationId, id, {
        page: Number(page),
        limit: Number(limit),
        status,
      });
      return sendPaginated(reply, result.data, result.pagination);
    }
  );

  app.post(
    `${BASE}/:id/attendees`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.EVENT_MANAGE_ATTENDEES),
        requireIdempotencyKey(),
        auditLog('event_attendee', 'create'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };
      const data = createAttendeeSchema.parse(request.body);
      const attendee = await eventService.registerAttendee(organizationId, id, data, userId);
      reply.header('Location', `${BASE}/${id}/attendees/${attendee.id}`);
      return sendCreated(reply, attendee);
    }
  );

  app.patch(
    `${BASE}/:id/attendees/:aid/check-in`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.EVENT_MANAGE_ATTENDEES),
        auditLog('event_attendee', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id, aid } = request.params as { id: string; aid: string };
      const attendee = await eventService.checkInAttendee(organizationId, id, aid, userId);
      return sendSuccess(reply, attendee);
    }
  );

  app.patch(
    `${BASE}/:id/attendees/:aid/cancel`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.EVENT_MANAGE_ATTENDEES),
        auditLog('event_attendee', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id, aid } = request.params as { id: string; aid: string };
      const attendee = await eventService.cancelAttendee(organizationId, id, aid, userId);
      return sendSuccess(reply, attendee);
    }
  );

  // ── Invitations ─────────────────────────────────────────────────────────────

  app.post(
    `${BASE}/:id/invitations`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.EVENT_MANAGE_ATTENDEES),
        requireIdempotencyKey(),
        auditLog('event_invitation', 'create'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };
      const data = sendInvitationsSchema.parse(request.body);
      const result = await eventService.sendInvitations(organizationId, id, data, userId);
      return sendCreated(reply, result);
    }
  );

  app.get(
    `${BASE}/:id/invitations`,
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.EVENT_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const filters = invitationFiltersSchema.parse(request.query);
      const result = await eventService.listInvitations(organizationId, id, filters);
      return sendPaginated(reply, result.data, result.pagination);
    }
  );

  app.get(
    `${BASE}/:id/invitations/stats`,
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.EVENT_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const stats = await eventService.getInvitationStats(organizationId, id);
      return sendSuccess(reply, stats);
    }
  );

  app.post(
    `${BASE}/:id/invitations/resend`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.EVENT_MANAGE_ATTENDEES),
        auditLog('event_invitation', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };
      const data = resendInvitationsSchema.parse(request.body);
      const result = await eventService.resendInvitations(organizationId, id, data, userId);
      return sendSuccess(reply, result);
    }
  );
}
