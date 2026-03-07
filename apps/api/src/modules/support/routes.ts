import { FastifyInstance } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { sendSuccess, sendCreated, sendNotFound } from '../../infrastructure/http/response.js';
import { supportService } from './service.js';
import { createTicketSchema, updateTicketSchema, createMessageSchema } from './validation.js';

export async function supportRoutes(fastify: FastifyInstance) {
  const preHandler = [requireAuth, requireTenantContext()];

  // ── Tickets ──────────────────────────────────────────────────────────────

  fastify.get('/api/support/tickets', { preHandler }, async (request, reply) => {
    const { organizationId, userId } = request.tenant!;
    const tickets = await supportService.listTickets(organizationId, userId);
    return sendSuccess(reply, tickets);
  });

  fastify.get<{ Params: { id: string } }>(
    '/api/support/tickets/:id',
    { preHandler },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const result = await supportService.getTicketWithMessages(request.params.id, organizationId);
      if (!result) return sendNotFound(reply, 'Ticket not found');
      return sendSuccess(reply, result);
    }
  );

  fastify.post('/api/support/tickets', { preHandler }, async (request, reply) => {
    const { organizationId, userId } = request.tenant!;
    const dto = createTicketSchema.parse(request.body);
    const ticket = await supportService.createTicket(organizationId, userId, dto);
    return sendCreated(reply, ticket);
  });

  fastify.patch<{ Params: { id: string } }>(
    '/api/support/tickets/:id',
    { preHandler },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const dto = updateTicketSchema.parse(request.body);
      const ticket = await supportService.updateTicket(request.params.id, organizationId, dto);
      if (!ticket) return sendNotFound(reply, 'Ticket not found');
      return sendSuccess(reply, ticket);
    }
  );

  fastify.post<{ Params: { ticketId: string } }>(
    '/api/support/tickets/:ticketId/messages',
    { preHandler },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const dto = createMessageSchema.parse(request.body);
      const message = await supportService.addTicketMessage(
        request.params.ticketId, organizationId, userId, dto
      );
      if (!message) return sendNotFound(reply, 'Ticket not found');
      return sendSuccess(reply, message);
    }
  );

  // ── Chat Sessions ────────────────────────────────────────────────────────

  fastify.get('/api/support/chat/sessions', { preHandler }, async (request, reply) => {
    const { organizationId, userId } = request.tenant!;
    const sessions = await supportService.listChatSessions(organizationId, userId);
    return sendSuccess(reply, sessions);
  });

  fastify.post('/api/support/chat/sessions', { preHandler }, async (request, reply) => {
    const { organizationId, userId } = request.tenant!;
    const { session, created } = await supportService.getOrCreateChatSession(organizationId, userId);
    if (created) return sendCreated(reply, session);
    return sendSuccess(reply, session);
  });

  fastify.get<{ Params: { id: string } }>(
    '/api/support/chat/sessions/:id',
    { preHandler },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const result = await supportService.getChatSessionWithMessages(request.params.id, organizationId);
      if (!result) return sendNotFound(reply, 'Chat session not found');
      return sendSuccess(reply, result);
    }
  );

  fastify.post<{ Params: { id: string } }>(
    '/api/support/chat/sessions/:id/messages',
    { preHandler },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { message } = createMessageSchema.parse(request.body);
      const chatMessage = await supportService.sendChatMessage(
        request.params.id, organizationId, userId, message
      );
      if (!chatMessage) return sendNotFound(reply, 'Chat session not found');
      return sendSuccess(reply, chatMessage);
    }
  );

  fastify.post<{ Params: { id: string } }>(
    '/api/support/chat/sessions/:id/end',
    { preHandler },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const session = await supportService.endChatSession(request.params.id, organizationId);
      if (!session) return sendNotFound(reply, 'Chat session not found');
      return sendSuccess(reply, session);
    }
  );
}
