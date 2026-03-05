import { randomUUID } from 'crypto';
import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requirePlatformAdmin } from '../../infrastructure/auth/platform-admin.js';
import { db } from '../../infrastructure/database/index.js';
import { sendSuccess } from '../../infrastructure/http/response.js';

const updateTicketSchema = z.object({
  status: z.enum(['open', 'in_progress', 'resolved', 'closed']).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  assigned_to: z.string().uuid().nullable().optional(),
});

function clampPagination(page?: string, limit?: string) {
  const p = Math.max(1, parseInt(page ?? '1') || 1);
  const l = Math.min(100, Math.max(1, parseInt(limit ?? '20') || 20));
  return { page: p, limit: l, offset: (p - 1) * l };
}

async function adminSupportRoutes(fastify: FastifyInstance) {
  const adminPreHandler = [requireAuth, requirePlatformAdmin];

  // Get all tickets (admin view)
  fastify.get(
    '/api/admin/support/tickets',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { status, priority, search, page: rawPage, limit: rawLimit } = request.query as {
        status?: string;
        priority?: string;
        search?: string;
        page?: string;
        limit?: string;
      };
      const { page, limit, offset } = clampPagination(rawPage, rawLimit);

      let query = db.selectFrom('supportTickets').selectAll();

      if (status) {
        query = query.where('status', '=', status);
      }
      if (priority) {
        query = query.where('priority', '=', priority);
      }
      if (search) {
        query = query.where((eb) =>
          eb.or([
            eb('title', 'ilike', `%${search}%`),
            eb('description', 'ilike', `%${search}%`),
          ])
        );
      }

      const tickets = await query
        .orderBy('created_at', 'desc')
        .limit(limit)
        .offset(offset)
        .execute();

      const countQuery = db
        .selectFrom('supportTickets')
        .select((eb) => eb.fn.countAll().as('count'));

      let filteredCount = countQuery;
      if (status) {
        filteredCount = filteredCount.where('status', '=', status);
      }
      if (priority) {
        filteredCount = filteredCount.where('priority', '=', priority);
      }

      const totalResult = await filteredCount.executeTakeFirst();
      const total = totalResult?.count || 0;

      return sendSuccess(reply, {
        tickets,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(Number(total) / limit),
        },
      });
    }
  );

  // Get single ticket with messages (admin view)
  fastify.get<{ Params: { id: string } }>(
    '/api/admin/support/tickets/:id',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params;

      const ticket = await db
        .selectFrom('supportTickets')
        .selectAll()
        .where('id', '=', id)
        .executeTakeFirst();

      if (!ticket) {
        return reply.status(404).send({ error: { message: 'Ticket not found' } });
      }

      const messages = await db
        .selectFrom('supportTicketMessages')
        .selectAll()
        .where('ticket_id', '=', id)
        .orderBy('created_at', 'asc')
        .execute();

      return sendSuccess(reply, { ticket, messages });
    }
  );

  // Update ticket (admin)
  fastify.patch<{ Params: { id: string } }>(
    '/api/admin/support/tickets/:id',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params;
      const { status, priority, assigned_to } = updateTicketSchema.parse(request.body);

      const updateData: Record<string, unknown> = {
        updated_at: new Date(),
      };

      if (status) {
        updateData.status = status;
        if (status === 'resolved') {
          updateData.resolved_at = new Date();
        }
      }
      if (priority) updateData.priority = priority;
      if (assigned_to !== undefined) updateData.assigned_to = assigned_to;

      const [ticket] = await db
        .updateTable('supportTickets')
        .set(updateData)
        .where('id', '=', id)
        .returningAll()
        .execute();

      return sendSuccess(reply, ticket);
    }
  );

  // Add admin reply to ticket
  fastify.post<{ Params: { id: string }; Body: { message: string } }>(
    '/api/admin/support/tickets/:id/messages',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params;
      const { message } = request.body;
      const adminUserId = (request.user as any)?.id;

      const [ticketMessage] = await db
        .insertInto('supportTicketMessages')
        .values({
          id: randomUUID(),
          ticket_id: id,
          user_id: adminUserId,
          message,
          is_admin_reply: true,
          created_at: new Date(),
        })
        .returningAll()
        .execute();

      await db
        .updateTable('supportTickets')
        .set({ updated_at: new Date(), status: 'in_progress' })
        .where('id', '=', id)
        .execute();

      return sendSuccess(reply, ticketMessage, 201);
    }
  );

  // Get all chat sessions (admin view)
  fastify.get(
    '/api/admin/support/chat/sessions',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { status, page: rawPage, limit: rawLimit } = request.query as {
        status?: string;
        page?: string;
        limit?: string;
      };
      const { page, limit, offset } = clampPagination(rawPage, rawLimit);

      let query = db.selectFrom('supportChatSessions').selectAll();

      if (status) {
        query = query.where('status', '=', status);
      }

      const sessions = await query
        .orderBy('started_at', 'desc')
        .limit(limit)
        .offset(offset)
        .execute();

      return sendSuccess(reply, { sessions });
    }
  );

  // Get chat session with messages (admin view)
  fastify.get<{ Params: { id: string } }>(
    '/api/admin/support/chat/sessions/:id',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params;

      const session = await db
        .selectFrom('supportChatSessions')
        .selectAll()
        .where('id', '=', id)
        .executeTakeFirst();

      if (!session) {
        return reply.status(404).send({ error: { message: 'Chat session not found' } });
      }

      const messages = await db
        .selectFrom('supportChatMessages')
        .selectAll()
        .where('session_id', '=', id)
        .orderBy('created_at', 'asc')
        .execute();

      return sendSuccess(reply, { session, messages });
    }
  );

  // Send message in chat (admin)
  fastify.post<{ Params: { id: string }; Body: { message: string } }>(
    '/api/admin/support/chat/sessions/:id/messages',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params;
      const { message } = request.body;
      const adminUserId = (request.user as any)?.id;

      const [chatMessage] = await db
        .insertInto('supportChatMessages')
        .values({
          id: randomUUID(),
          session_id: id,
          user_id: adminUserId,
          message,
          is_admin_message: true,
          created_at: new Date(),
        })
        .returningAll()
        .execute();

      // Update session status to active
      await db
        .updateTable('supportChatSessions')
        .set({ status: 'active' })
        .where('id', '=', id)
        .execute();

      return sendSuccess(reply, chatMessage, 201);
    }
  );

  // End chat session (admin)
  fastify.post<{ Params: { id: string } }>(
    '/api/admin/support/chat/sessions/:id/end',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params;

      const [updatedSession] = await db
        .updateTable('supportChatSessions')
        .set({
          status: 'ended',
          ended_at: new Date(),
        })
        .where('id', '=', id)
        .returningAll()
        .execute();

      return sendSuccess(reply, updatedSession);
    }
  );

  // Get support stats (admin)
  fastify.get(
    '/api/admin/support/stats',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const openTickets = await db
        .selectFrom('supportTickets')
        .select((eb) => eb.fn.countAll().as('count'))
        .where('status', '=', 'open')
        .executeTakeFirst();

      const inProgressTickets = await db
        .selectFrom('supportTickets')
        .select((eb) => eb.fn.countAll().as('count'))
        .where('status', '=', 'in_progress')
        .executeTakeFirst();

      const resolvedToday = await db
        .selectFrom('supportTickets')
        .select((eb) => eb.fn.countAll().as('count'))
        .where('status', '=', 'resolved')
        .where('resolved_at', '>=', new Date(new Date().setHours(0, 0, 0, 0)))
        .executeTakeFirst();

      const activeChats = await db
        .selectFrom('supportChatSessions')
        .select((eb) => eb.fn.countAll().as('count'))
        .where('status', 'in', ['waiting', 'active'])
        .executeTakeFirst();

      return sendSuccess(reply, {
        openTickets: openTickets?.count || 0,
        inProgressTickets: inProgressTickets?.count || 0,
        resolvedToday: resolvedToday?.count || 0,
        activeChats: activeChats?.count || 0,
      });
    }
  );
}

export { adminSupportRoutes };
