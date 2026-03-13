import { randomUUID } from 'crypto';
import { FastifyInstance } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import {
  sendSuccess,
  sendCreated,
  sendNotFound,
  sendConflict,
} from '../../infrastructure/http/response.js';
import { db } from '../../infrastructure/database/index.js';
import { storage as storageProvider } from '../../infrastructure/storage/index.js';
import { supportService } from './service.js';
import { csatService, ConflictError } from './csat-service.js';
import { createTicketSchema, updateTicketSchema, createMessageSchema } from './validation.js';
import {
  SUPPORT_ALLOWED_TYPES,
  MAX_SUPPORT_FILE_SIZE,
  validateMagicBytes,
} from '../uploads/validation.js';
import { generateAIResponse, suggestArticles, classifyTicket } from './ai-chatbot.js';

const aiRateLimitConfig = {
  max: 20,
  timeWindow: '1 minute',
  keyGenerator: (request: any) => {
    const userId = request.user?.id;
    return userId ? `ai:${userId}` : `ai:${request.ip}`;
  },
  errorResponseBuilder: (_request: any, context: any) => ({
    error: {
      message: 'Too many AI requests. Please try again later.',
      code: 'AI_RATE_LIMIT_EXCEEDED',
      retryAfter: context.after,
    },
  }),
};

function clampPagination(page?: string, limit?: string) {
  const p = Math.max(1, parseInt(page ?? '1') || 1);
  const l = Math.min(100, Math.max(1, parseInt(limit ?? '20') || 20));
  return { page: p, limit: l, offset: (p - 1) * l };
}

export async function supportRoutes(fastify: FastifyInstance) {
  const preHandler = [requireAuth, requireTenantContext()];

  // ── Tickets ──────────────────────────────────────────────────────────────

  fastify.get('/api/support/tickets', { preHandler }, async (request, reply) => {
    const { organizationId, userId } = request.tenant!;
    const {
      page: rawPage,
      limit: rawLimit,
      status,
      sort,
    } = request.query as {
      page?: string;
      limit?: string;
      status?: string;
      sort?: string;
    };
    const { page, limit, offset } = clampPagination(rawPage, rawLimit);

    let query = db
      .selectFrom('supportTickets')
      .selectAll()
      .where('organization_id', '=', organizationId)
      .where('user_id', '=', userId);

    if (status) {
      query = query.where('status', '=', status);
    }

    const orderDir = sort === 'oldest' ? ('asc' as const) : ('desc' as const);
    query = query.orderBy('created_at', orderDir);

    const tickets = await query.limit(limit).offset(offset).execute();

    let countQuery = db
      .selectFrom('supportTickets')
      .select((eb) => eb.fn.countAll().as('count'))
      .where('organization_id', '=', organizationId)
      .where('user_id', '=', userId);

    if (status) {
      countQuery = countQuery.where('status', '=', status);
    }

    const totalResult = await countQuery.executeTakeFirst();
    const total = Number(totalResult?.count || 0);

    return sendSuccess(reply, {
      data: tickets,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  });

  fastify.get<{ Params: { id: string } }>(
    '/api/support/tickets/:id',
    { preHandler },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const result = await supportService.getTicketWithMessages(request.params.id, organizationId);
      if (!result) return sendNotFound(reply, 'Ticket not found');

      const attachments = await db
        .selectFrom('supportAttachments')
        .selectAll()
        .where('entity_type', 'in', ['ticket', 'ticket_message'])
        .where('entity_id', 'in', [request.params.id, ...result.messages.map((m: any) => m.id)])
        .execute();

      return sendSuccess(reply, { ...result, attachments });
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
        request.params.ticketId,
        organizationId,
        userId,
        dto
      );
      if (!message) return sendNotFound(reply, 'Ticket not found');
      return sendSuccess(reply, message);
    }
  );

  // ── Attachments ─────────────────────────────────────────────────────────

  fastify.post<{ Params: { ticketId: string } }>(
    '/api/support/tickets/:ticketId/attachments',
    { preHandler },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;

      const ticket = await db
        .selectFrom('supportTickets')
        .select('id')
        .where('id', '=', request.params.ticketId)
        .where('organization_id', '=', organizationId)
        .executeTakeFirst();

      if (!ticket) return sendNotFound(reply, 'Ticket not found');

      const MAX_ATTACHMENTS = 5;
      const parts = request.parts();
      const attachments: any[] = [];

      for await (const part of parts) {
        if (part.type !== 'file') continue;
        if (attachments.length >= MAX_ATTACHMENTS) {
          return reply
            .status(422)
            .send({ error: { message: `Maximum ${MAX_ATTACHMENTS} files per upload` } });
        }
        if (!SUPPORT_ALLOWED_TYPES.includes(part.mimetype)) {
          return reply
            .status(422)
            .send({ error: { message: `File type ${part.mimetype} not allowed` } });
        }

        const chunks: Buffer[] = [];
        let totalSize = 0;
        for await (const chunk of part.file) {
          totalSize += chunk.length;
          if (totalSize > MAX_SUPPORT_FILE_SIZE) {
            return reply.status(422).send({ error: { message: 'File too large (max 10MB)' } });
          }
          chunks.push(chunk);
        }
        const buffer = Buffer.concat(chunks);

        if (
          validateMagicBytes(buffer, part.mimetype) === false &&
          [
            'image/png',
            'image/jpeg',
            'image/webp',
            'image/gif',
            'application/pdf',
            'application/zip',
          ].includes(part.mimetype)
        ) {
          return reply
            .status(422)
            .send({ error: { message: 'File content does not match declared type' } });
        }

        const ext = (
          part.filename.includes('.') ? part.filename.slice(part.filename.lastIndexOf('.')) : ''
        ).toLowerCase();
        const safeFilename = `${randomUUID()}${ext}`;
        const storageKey = `support/${organizationId}/${safeFilename}`;
        await storageProvider.put(storageKey, buffer, part.mimetype);
        const fileUrl = storageProvider.getPublicUrl(storageKey);

        const [attachment] = await db
          .insertInto('supportAttachments')
          .values({
            id: randomUUID(),
            entity_type: 'ticket',
            entity_id: request.params.ticketId,
            file_name: part.filename,
            storage_key: storageKey,
            file_url: fileUrl,
            file_size: buffer.length,
            mime_type: part.mimetype,
            uploaded_by: userId,
            created_at: new Date(),
          })
          .returningAll()
          .execute();

        attachments.push(attachment);
      }

      return sendCreated(reply, attachments);
    }
  );

  fastify.get<{ Params: { ticketId: string } }>(
    '/api/support/tickets/:ticketId/attachments',
    { preHandler },
    async (request, reply) => {
      const { organizationId } = request.tenant!;

      const ticket = await db
        .selectFrom('supportTickets')
        .select('id')
        .where('id', '=', request.params.ticketId)
        .where('organization_id', '=', organizationId)
        .executeTakeFirst();

      if (!ticket) return sendNotFound(reply, 'Ticket not found');

      const attachments = await db
        .selectFrom('supportAttachments')
        .selectAll()
        .where('entity_type', '=', 'ticket')
        .where('entity_id', '=', request.params.ticketId)
        .orderBy('created_at', 'asc')
        .execute();

      return sendSuccess(reply, attachments);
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
    const { session, created } = await supportService.getOrCreateChatSession(
      organizationId,
      userId
    );
    if (created) return sendCreated(reply, session);
    return sendSuccess(reply, session);
  });

  fastify.get<{ Params: { id: string } }>(
    '/api/support/chat/sessions/:id',
    { preHandler },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const result = await supportService.getChatSessionWithMessages(
        request.params.id,
        organizationId
      );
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
        request.params.id,
        organizationId,
        userId,
        message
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

  // ── CSAT Surveys ──────────────────────────────────────────────────────

  fastify.post<{ Params: { ticketId: string }; Body: { rating: number; comment?: string } }>(
    '/api/support/tickets/:ticketId/survey',
    { preHandler },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { ticketId } = request.params;
      const { rating, comment } = request.body;

      if (!rating || rating < 1 || rating > 5 || !Number.isInteger(rating)) {
        return reply
          .status(422)
          .send({ error: { message: 'Rating must be an integer between 1 and 5' } });
      }

      const ticket = await db
        .selectFrom('supportTickets')
        .select('id')
        .where('id', '=', ticketId)
        .where('organization_id', '=', organizationId)
        .executeTakeFirst();

      if (!ticket) return sendNotFound(reply, 'Ticket not found');

      try {
        const survey = await csatService.submitSurvey(ticketId, userId, rating, comment);
        return sendCreated(reply, survey);
      } catch (err) {
        if (err instanceof ConflictError) {
          return sendConflict(reply, err.message);
        }
        throw err;
      }
    }
  );

  fastify.get<{ Params: { ticketId: string } }>(
    '/api/support/tickets/:ticketId/survey',
    { preHandler },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { ticketId } = request.params;

      const ticket = await db
        .selectFrom('supportTickets')
        .select('id')
        .where('id', '=', ticketId)
        .where('organization_id', '=', organizationId)
        .executeTakeFirst();

      if (!ticket) return sendNotFound(reply, 'Ticket not found');

      const survey = await csatService.getSurveyForTicket(ticketId);
      return sendSuccess(reply, survey ?? null);
    }
  );

  // ── AI Chatbot ──────────────────────────────────────────────────────────

  fastify.post<{ Params: { id: string } }>(
    '/api/support/chat/sessions/:id/ai-response',
    { preHandler, config: { rateLimit: aiRateLimitConfig } },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { message } = createMessageSchema.parse(request.body);

      const result = await supportService.getChatSessionWithMessages(
        request.params.id,
        organizationId
      );
      if (!result) return sendNotFound(reply, 'Chat session not found');

      const previousMessages = (result.messages as any[]).map((m: any) => ({
        message: m.message,
        isAdminMessage: m.isAdminMessage ?? m.is_admin_message ?? false,
      }));

      const aiResponse = await generateAIResponse(previousMessages, message);
      return sendSuccess(reply, { response: aiResponse });
    }
  );

  fastify.post(
    '/api/support/ai/suggest-articles',
    { preHandler, config: { rateLimit: aiRateLimitConfig } },
    async (request, reply) => {
      const { query } = request.body as { query: string };
      if (!query || query.length < 3) return sendSuccess(reply, []);
      const articles = await suggestArticles(query);
      return sendSuccess(reply, articles);
    }
  );

  fastify.post(
    '/api/support/ai/classify-ticket',
    { preHandler, config: { rateLimit: aiRateLimitConfig } },
    async (request, reply) => {
      const { title, description } = request.body as { title: string; description: string };
      if (!title || !description)
        return sendSuccess(reply, { category: 'other', priority: 'medium' });
      const result = await classifyTicket(title, description);
      return sendSuccess(reply, result);
    }
  );

  // ── Chat Transcript Export ─────────────────────────────────────────────

  fastify.get<{ Params: { id: string } }>(
    '/api/support/chat/sessions/:id/transcript',
    { preHandler },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params;

      const session = await db
        .selectFrom('supportChatSessions')
        .leftJoin('users', 'users.id', 'supportChatSessions.user_id')
        .select([
          'supportChatSessions.id',
          'supportChatSessions.status',
          'supportChatSessions.started_at',
          'supportChatSessions.ended_at',
          'users.email as userEmail',
          'users.first_name as userFirstName',
          'users.last_name as userLastName',
        ])
        .where('supportChatSessions.id', '=', id)
        .where('supportChatSessions.organization_id', '=', organizationId)
        .executeTakeFirst();

      if (!session) return sendNotFound(reply, 'Chat session not found');

      const messages = await db
        .selectFrom('supportChatMessages')
        .leftJoin('users', 'users.id', 'supportChatMessages.user_id')
        .select([
          'supportChatMessages.message',
          'supportChatMessages.created_at',
          'supportChatMessages.is_admin_message',
          'users.email as senderEmail',
          'users.first_name as senderFirstName',
          'users.last_name as senderLastName',
        ])
        .where('supportChatMessages.session_id', '=', id)
        .orderBy('supportChatMessages.created_at', 'asc')
        .execute();

      const lines: string[] = [];
      lines.push('=== Chat Transcript ===');
      lines.push(`Session ID: ${session.id}`);
      const userName =
        [(session as any).userFirstName, (session as any).userLastName].filter(Boolean).join(' ') ||
        (session as any).userEmail ||
        'N/A';
      lines.push(`User: ${userName}`);
      lines.push(`Status: ${session.status}`);
      lines.push(
        `Started: ${session.started_at ? new Date(session.started_at as any).toISOString() : 'N/A'}`
      );
      lines.push(
        `Ended: ${session.ended_at ? new Date(session.ended_at as any).toISOString() : 'N/A'}`
      );
      lines.push('');
      lines.push('--- Messages ---');
      lines.push('');

      for (const msg of messages) {
        const isAdmin = (msg as any).is_admin_message ?? false;
        const senderName =
          [(msg as any).senderFirstName, (msg as any).senderLastName].filter(Boolean).join(' ') ||
          (msg as any).senderEmail ||
          'Unknown';
        const role = isAdmin ? `[Admin] ${senderName}` : `[User] ${senderName}`;
        const time = msg.created_at ? new Date(msg.created_at as any).toISOString() : '';
        lines.push(`${time} ${role}:`);
        lines.push(`  ${msg.message}`);
        lines.push('');
      }

      const transcript = lines.join('\n');

      reply.header('Content-Type', 'text/plain');
      reply.header('Content-Disposition', `attachment; filename=chat-transcript-${id}.txt`);
      return reply.send(transcript);
    }
  );
}
