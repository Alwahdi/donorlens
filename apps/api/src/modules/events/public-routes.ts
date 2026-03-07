import { FastifyInstance } from 'fastify';
import { sendSuccess, sendCreated } from '../../infrastructure/http/response.js';
import { eventService } from './service.js';
import { eventTicketRepository } from './repositories/event-ticket.repository.js';
import { paymentService } from '../payments/service.js';
import { publicTicketIntentSchema } from '../payments/validation.js';
import { brandingService } from '../branding/service.js';
import { rsvpResponseSchema } from './validation.js';

const BASE = '/public/events';

export async function publicEventRoutes(app: FastifyInstance) {
  // ── Get public event ──────────────────────────────────────────────────────
  app.get(`${BASE}/:orgSlug/:eventSlug`, async (request, reply) => {
    const { orgSlug, eventSlug } = request.params as { orgSlug: string; eventSlug: string };
    const event = await eventService.getPublicEvent(orgSlug, eventSlug);
    const branding = await brandingService.getResolvedBranding(
      event.organizationId,
      'event',
      event.id
    );
    return sendSuccess(reply, { ...event, branding });
  });

  // ── Get tickets for public event ──────────────────────────────────────────
  app.get(`${BASE}/:orgSlug/:eventSlug/tickets`, async (request, reply) => {
    const { orgSlug, eventSlug } = request.params as { orgSlug: string; eventSlug: string };
    const event = await eventService.getPublicEvent(orgSlug, eventSlug);
    const tickets = await eventTicketRepository.findByEvent(event.id);
    const active = tickets.filter((t: any) => t.status !== 'inactive');
    return sendSuccess(reply, active);
  });

  // ── Create ticket payment intent ──────────────────────────────────────────
  app.post(`${BASE}/:orgSlug/:eventSlug/ticket-intent`, async (request, reply) => {
    const { orgSlug, eventSlug } = request.params as { orgSlug: string; eventSlug: string };
    const body = publicTicketIntentSchema.parse(request.body);
    const result = await paymentService.createPublicTicketIntent(orgSlug, eventSlug, body);
    return sendCreated(reply, result);
  });

  // ── RSVP: Get invitation details ───────────────────────────────────────────
  app.get('/public/events/rsvp/:token', async (request, reply) => {
    const { token } = request.params as { token: string };
    const invitation = await eventService.getInvitationByToken(token);
    return sendSuccess(reply, invitation);
  });

  // ── RSVP: Submit response ─────────────────────────────────────────────────
  app.post('/public/events/rsvp/:token', async (request, reply) => {
    const { token } = request.params as { token: string };
    const { response, note } = rsvpResponseSchema.parse(request.body);
    const result = await eventService.respondToInvitation(token, response, note);
    return sendSuccess(reply, result);
  });
}
