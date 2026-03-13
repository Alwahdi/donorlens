import { randomUUID } from 'crypto';
import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requirePlatformAdmin } from '../../infrastructure/auth/platform-admin.js';
import { requireSupportAgent } from '../../infrastructure/auth/support-roles.js';
import { db } from '../../infrastructure/database/index.js';
import {
  sendSuccess,
  sendCreated,
  sendNotFound,
  sendNoContent,
} from '../../infrastructure/http/response.js';
import { eventBus } from '../../infrastructure/events/bus.js';
import { DomainEvents } from '../../infrastructure/events/domain-events.js';
import { emitToOrg, emitToSupportChat } from '../../infrastructure/socket.js';
import { slaService } from './sla-service.js';
import { csatService } from './csat-service.js';
import { cannedResponseService } from './canned-response-service.js';
import { auditService } from './audit-service.js';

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
  // Agent-level: view tickets/chats, reply, use canned responses
  const agentPreHandler = [requireAuth, requireSupportAgent('agent')];
  // Manager-level: assign, escalate, manage SLA/canned responses, analytics
  const managerPreHandler = [requireAuth, requireSupportAgent('manager')];
  // Platform admin: full access (export, tags, system config)
  const adminPreHandler = [requireAuth, requirePlatformAdmin];

  // Get all tickets — agent+ access
  fastify.get(
    '/api/admin/support/tickets',
    { preHandler: agentPreHandler },
    async (request, reply) => {
      const {
        status,
        priority,
        search,
        page: rawPage,
        limit: rawLimit,
      } = request.query as {
        status?: string;
        priority?: string;
        search?: string;
        page?: string;
        limit?: string;
      };
      const { page, limit, offset } = clampPagination(rawPage, rawLimit);

      let query = db
        .selectFrom('supportTickets')
        .leftJoin('users', 'users.id', 'supportTickets.user_id')
        .leftJoin('organizations', 'organizations.id', 'supportTickets.organization_id')
        .select([
          'supportTickets.id',
          'supportTickets.title',
          'supportTickets.description',
          'supportTickets.category',
          'supportTickets.priority',
          'supportTickets.status',
          'supportTickets.assigned_to',
          'supportTickets.created_at',
          'supportTickets.updated_at',
          'supportTickets.resolved_at',
          'supportTickets.user_id',
          'supportTickets.organization_id',
          'users.email as userEmail',
          'users.first_name as userFirstName',
          'users.last_name as userLastName',
          'organizations.name as organizationName',
        ]);

      if (status) {
        query = query.where('supportTickets.status', '=', status);
      }
      if (priority) {
        query = query.where('supportTickets.priority', '=', priority);
      }
      if (search) {
        const escaped = search.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
        query = query.where((eb) =>
          eb.or([
            eb('supportTickets.title', 'ilike', `%${escaped}%`),
            eb('supportTickets.description', 'ilike', `%${escaped}%`),
          ])
        );
      }

      const tickets = await query
        .orderBy('supportTickets.created_at', 'desc')
        .limit(limit)
        .offset(offset)
        .execute();

      let countQuery = db.selectFrom('supportTickets').select((eb) => eb.fn.countAll().as('count'));

      if (status) {
        countQuery = countQuery.where('status', '=', status);
      }
      if (priority) {
        countQuery = countQuery.where('priority', '=', priority);
      }
      if (search) {
        const escaped = search.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
        countQuery = countQuery.where((eb) =>
          eb.or([eb('title', 'ilike', `%${escaped}%`), eb('description', 'ilike', `%${escaped}%`)])
        );
      }

      const totalResult = await countQuery.executeTakeFirst();
      const total = totalResult?.count || 0;

      return sendSuccess(reply, {
        tickets,
        meta: {
          page,
          limit,
          total,
          totalPages: Math.ceil(Number(total) / limit),
        },
      });
    }
  );

  // Get single ticket with messages — agent+ access
  fastify.get<{ Params: { id: string } }>(
    '/api/admin/support/tickets/:id',
    { preHandler: agentPreHandler },
    async (request, reply) => {
      const { id } = request.params;

      const ticket = await db
        .selectFrom('supportTickets')
        .leftJoin('users', 'users.id', 'supportTickets.user_id')
        .leftJoin('organizations', 'organizations.id', 'supportTickets.organization_id')
        .select([
          'supportTickets.id',
          'supportTickets.title',
          'supportTickets.description',
          'supportTickets.category',
          'supportTickets.priority',
          'supportTickets.status',
          'supportTickets.assigned_to',
          'supportTickets.created_at',
          'supportTickets.updated_at',
          'supportTickets.resolved_at',
          'supportTickets.user_id',
          'supportTickets.organization_id',
          'users.email as userEmail',
          'users.first_name as userFirstName',
          'users.last_name as userLastName',
          'organizations.name as organizationName',
        ])
        .where('supportTickets.id', '=', id)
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

  // Update ticket — agent+ can update status, manager+ can assign
  fastify.patch<{ Params: { id: string } }>(
    '/api/admin/support/tickets/:id',
    { preHandler: agentPreHandler },
    async (request, reply) => {
      const { id } = request.params;
      const { status, priority, assigned_to } = updateTicketSchema.parse(request.body);

      const existing = await db
        .selectFrom('supportTickets')
        .selectAll()
        .where('id', '=', id)
        .executeTakeFirst();

      if (!existing) {
        return reply.status(404).send({ error: { message: 'Ticket not found' } });
      }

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

      const orgId = (existing as any).organizationId ?? existing.organization_id;
      const ticketUserId = (existing as any).userId ?? existing.user_id;

      if (status && status !== existing.status) {
        eventBus.publish(DomainEvents.SUPPORT_TICKET_STATUS_CHANGED, {
          organizationId: orgId,
          userId: ticketUserId,
          ticketTitle: existing.title,
          oldStatus: existing.status,
          newStatus: status,
        });

        emitToOrg(orgId, 'support:ticket-updated', {
          ticketId: id,
          status,
        });
      }

      return sendSuccess(reply, ticket);
    }
  );

  // Add admin reply to ticket — agent+ access
  fastify.post<{ Params: { id: string }; Body: { message: string } }>(
    '/api/admin/support/tickets/:id/messages',
    { preHandler: agentPreHandler },
    async (request, reply) => {
      const { id } = request.params;
      const { message } = request.body;
      const adminUserId = (request.user as any)?.id;

      const existing = await db
        .selectFrom('supportTickets')
        .selectAll()
        .where('id', '=', id)
        .executeTakeFirst();

      if (!existing) {
        return reply.status(404).send({ error: { message: 'Ticket not found' } });
      }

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

      const orgId = (existing as any).organizationId ?? existing.organization_id;
      const ticketUserId = (existing as any).userId ?? existing.user_id;

      eventBus.publish(DomainEvents.SUPPORT_TICKET_REPLY, {
        organizationId: orgId,
        ticketId: id,
        ticketTitle: existing.title,
        recipientUserId: ticketUserId,
        replierUserId: adminUserId,
        message,
        isAdminReply: true,
      });

      emitToOrg(orgId, 'support:ticket-message', {
        ticketId: id,
        messageId: ticketMessage.id,
        userId: adminUserId,
        isAdminReply: true,
      });

      return sendSuccess(reply, ticketMessage, 201);
    }
  );

  // Get all chat sessions — agent+ access
  fastify.get(
    '/api/admin/support/chat/sessions',
    { preHandler: agentPreHandler },
    async (request, reply) => {
      const {
        status,
        page: rawPage,
        limit: rawLimit,
      } = request.query as {
        status?: string;
        page?: string;
        limit?: string;
      };
      const { page, limit, offset } = clampPagination(rawPage, rawLimit);

      let query = db
        .selectFrom('supportChatSessions')
        .leftJoin('users', 'users.id', 'supportChatSessions.user_id')
        .select([
          'supportChatSessions.id',
          'supportChatSessions.organization_id',
          'supportChatSessions.user_id',
          'supportChatSessions.status',
          'supportChatSessions.started_at',
          'supportChatSessions.ended_at',
          'users.email as userEmail',
          'users.first_name as userFirstName',
          'users.last_name as userLastName',
        ]);

      if (status) {
        query = query.where('supportChatSessions.status', '=', status);
      }

      const sessions = await query
        .orderBy('supportChatSessions.started_at', 'desc')
        .limit(limit)
        .offset(offset)
        .execute();

      return sendSuccess(reply, { sessions });
    }
  );

  // Get chat session with messages — agent+ access
  fastify.get<{ Params: { id: string } }>(
    '/api/admin/support/chat/sessions/:id',
    { preHandler: agentPreHandler },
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

  // Send message in chat — agent+ access
  fastify.post<{ Params: { id: string }; Body: { message: string } }>(
    '/api/admin/support/chat/sessions/:id/messages',
    { preHandler: agentPreHandler },
    async (request, reply) => {
      const { id } = request.params;
      const { message } = request.body;
      const adminUserId = (request.user as any)?.id;

      const session = await db
        .selectFrom('supportChatSessions')
        .selectAll()
        .where('id', '=', id)
        .executeTakeFirst();

      if (!session) {
        return reply.status(404).send({ error: { message: 'Chat session not found' } });
      }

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

      await db
        .updateTable('supportChatSessions')
        .set({ status: 'active' })
        .where('id', '=', id)
        .execute();

      const orgId = (session as any).organizationId ?? session.organization_id;
      emitToSupportChat(id, 'support:chat-message', {
        sessionId: id,
        message: chatMessage,
      });
      emitToOrg(orgId, 'support:chat-activity', {
        sessionId: id,
        type: 'new-message',
      });

      return sendSuccess(reply, chatMessage, 201);
    }
  );

  // End chat session — agent+ access
  fastify.post<{ Params: { id: string } }>(
    '/api/admin/support/chat/sessions/:id/end',
    { preHandler: agentPreHandler },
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

      const [updatedSession] = await db
        .updateTable('supportChatSessions')
        .set({
          status: 'ended',
          ended_at: new Date(),
        })
        .where('id', '=', id)
        .returningAll()
        .execute();

      const orgId = (session as any).organizationId ?? session.organization_id;
      emitToSupportChat(id, 'support:chat-ended', { sessionId: id });
      emitToOrg(orgId, 'support:chat-ended', { sessionId: id });

      return sendSuccess(reply, updatedSession);
    }
  );

  // Get support stats — manager+ access
  fastify.get(
    '/api/admin/support/stats',
    { preHandler: managerPreHandler },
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

  // Get SLA metrics — manager+ access
  fastify.get(
    '/api/admin/support/sla/metrics',
    { preHandler: managerPreHandler },
    async (request, reply) => {
      const metrics = await slaService.getSlaMetrics();
      return sendSuccess(reply, metrics);
    }
  );

  // List SLA policies — manager+ access
  fastify.get(
    '/api/admin/support/sla/policies',
    { preHandler: managerPreHandler },
    async (request, reply) => {
      const policies = await db
        .selectFrom('supportSlaPolicies')
        .selectAll()
        .orderBy('first_response_minutes', 'asc')
        .execute();
      return sendSuccess(reply, policies);
    }
  );

  // ── CSAT Stats — manager+ access ────────────────────────────────────────

  fastify.get(
    '/api/admin/support/csat/stats',
    { preHandler: managerPreHandler },
    async (request, reply) => {
      const stats = await csatService.getAggregateStats();
      return sendSuccess(reply, stats);
    }
  );

  // ── Canned Responses — agent+ can list, manager+ can create/update/delete

  fastify.get(
    '/api/admin/support/canned-responses',
    { preHandler: agentPreHandler },
    async (request, reply) => {
      const { category, shared } = request.query as { category?: string; shared?: string };
      const responses = await cannedResponseService.list({
        category,
        isShared: shared !== undefined ? shared === 'true' : undefined,
      });
      return sendSuccess(reply, responses);
    }
  );

  fastify.post(
    '/api/admin/support/canned-responses',
    { preHandler: managerPreHandler },
    async (request, reply) => {
      const { title, content, category, shortcut_code } = request.body as {
        title: string;
        content: string;
        category?: string;
        shortcut_code?: string;
      };

      if (!title || !content) {
        return reply.status(422).send({ error: { message: 'Title and content are required' } });
      }

      const adminUserId = (request.user as any)?.id;
      const response = await cannedResponseService.create({
        title,
        content,
        category,
        shortcutCode: shortcut_code,
        createdBy: adminUserId,
      });
      return sendCreated(reply, response);
    }
  );

  fastify.put<{ Params: { id: string } }>(
    '/api/admin/support/canned-responses/:id',
    { preHandler: managerPreHandler },
    async (request, reply) => {
      const { id } = request.params;
      const { title, content, category, shortcut_code, is_shared } = request.body as {
        title?: string;
        content?: string;
        category?: string;
        shortcut_code?: string;
        is_shared?: boolean;
      };

      const existing = await cannedResponseService.get(id);
      if (!existing) return sendNotFound(reply, 'Canned response not found');

      const updated = await cannedResponseService.update(id, {
        title,
        content,
        category,
        shortcutCode: shortcut_code,
        isShared: is_shared,
      });
      return sendSuccess(reply, updated);
    }
  );

  fastify.delete<{ Params: { id: string } }>(
    '/api/admin/support/canned-responses/:id',
    { preHandler: managerPreHandler },
    async (request, reply) => {
      const { id } = request.params;
      const deleted = await cannedResponseService.delete(id);
      if (!deleted) return sendNotFound(reply, 'Canned response not found');
      return sendNoContent(reply);
    }
  );

  // ── Audit Log — agent+ can view audit trail ─────────────────────────

  fastify.get<{ Params: { id: string } }>(
    '/api/admin/support/tickets/:id/audit',
    { preHandler: agentPreHandler },
    async (request, reply) => {
      const { id } = request.params;

      const ticket = await db
        .selectFrom('supportTickets')
        .select('id')
        .where('id', '=', id)
        .executeTakeFirst();

      if (!ticket) return sendNotFound(reply, 'Ticket not found');

      const auditLog = await auditService.getTicketAuditLog(id);
      return sendSuccess(reply, auditLog);
    }
  );

  // ── Ticket Escalation — manager+ access ─────────────────────────────────

  fastify.post<{ Params: { id: string } }>(
    '/api/admin/support/tickets/:id/escalate',
    { preHandler: managerPreHandler },
    async (request, reply) => {
      const { id } = request.params;
      const adminUserId = (request.user as any)?.id;

      const escalateSchema = z.object({
        level: z.number().int().min(1).max(5),
        reason: z.string().min(1).max(1000),
      });
      const { level, reason } = escalateSchema.parse(request.body);

      const existing = await db
        .selectFrom('supportTickets')
        .selectAll()
        .where('id', '=', id)
        .executeTakeFirst();

      if (!existing) {
        return reply.status(404).send({ error: { message: 'Ticket not found' } });
      }

      const oldLevel = existing.escalation_level ?? 1;

      const [ticket] = await db
        .updateTable('supportTickets')
        .set({
          escalation_level: level,
          escalated_at: new Date(),
          updated_at: new Date(),
        })
        .where('id', '=', id)
        .returningAll()
        .execute();

      await db
        .insertInto('supportAuditLog')
        .values({
          id: randomUUID(),
          ticket_id: id,
          admin_user_id: adminUserId,
          action: 'escalated',
          old_value: String(oldLevel),
          new_value: String(level),
          created_at: new Date(),
        })
        .execute();

      const orgId = existing.organization_id ?? (existing as any).organizationId;
      emitToOrg(orgId, 'support:ticket-updated', {
        ticketId: id,
        escalationLevel: level,
      });

      return sendSuccess(reply, ticket);
    }
  );

  // ── Tags ────────────────────────────────────────────────────────────────

  fastify.get(
    '/api/admin/support/tags',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const tags = await db.selectFrom('supportTags').selectAll().orderBy('name', 'asc').execute();
      return sendSuccess(reply, tags);
    }
  );

  fastify.post(
    '/api/admin/support/tags',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const createTagSchema = z.object({
        name: z.string().min(1).max(100),
        color: z
          .string()
          .regex(/^#[0-9a-fA-F]{6}$/)
          .optional(),
      });
      const { name, color } = createTagSchema.parse(request.body);

      const [tag] = await db
        .insertInto('supportTags')
        .values({
          id: randomUUID(),
          name,
          ...(color ? { color } : {}),
          created_at: new Date(),
        })
        .returningAll()
        .execute();

      return sendSuccess(reply, tag, 201);
    }
  );

  fastify.delete<{ Params: { id: string } }>(
    '/api/admin/support/tags/:id',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params;

      const existing = await db
        .selectFrom('supportTags')
        .select('id')
        .where('id', '=', id)
        .executeTakeFirst();

      if (!existing) {
        return reply.status(404).send({ error: { message: 'Tag not found' } });
      }

      await db.deleteFrom('supportTags').where('id', '=', id).execute();

      return sendSuccess(reply, { deleted: true });
    }
  );

  fastify.post<{ Params: { id: string } }>(
    '/api/admin/support/tickets/:id/tags',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params;
      const addTagSchema = z.object({ tagId: z.string().uuid() });
      const { tagId } = addTagSchema.parse(request.body);

      const ticket = await db
        .selectFrom('supportTickets')
        .select('id')
        .where('id', '=', id)
        .executeTakeFirst();

      if (!ticket) {
        return reply.status(404).send({ error: { message: 'Ticket not found' } });
      }

      const tag = await db
        .selectFrom('supportTags')
        .select('id')
        .where('id', '=', tagId)
        .executeTakeFirst();

      if (!tag) {
        return reply.status(404).send({ error: { message: 'Tag not found' } });
      }

      await db
        .insertInto('supportTicketTags')
        .values({ ticket_id: id, tag_id: tagId })
        .onConflict((oc) => oc.columns(['ticket_id', 'tag_id']).doNothing())
        .execute();

      const tags = await db
        .selectFrom('supportTicketTags')
        .innerJoin('supportTags', 'supportTags.id', 'supportTicketTags.tag_id')
        .select(['supportTags.id', 'supportTags.name', 'supportTags.color'])
        .where('supportTicketTags.ticket_id', '=', id)
        .execute();

      return sendSuccess(reply, tags, 201);
    }
  );

  fastify.delete<{ Params: { id: string; tagId: string } }>(
    '/api/admin/support/tickets/:id/tags/:tagId',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id, tagId } = request.params;

      await db
        .deleteFrom('supportTicketTags')
        .where('ticket_id', '=', id)
        .where('tag_id', '=', tagId)
        .execute();

      const tags = await db
        .selectFrom('supportTicketTags')
        .innerJoin('supportTags', 'supportTags.id', 'supportTicketTags.tag_id')
        .select(['supportTags.id', 'supportTags.name', 'supportTags.color'])
        .where('supportTicketTags.ticket_id', '=', id)
        .execute();

      return sendSuccess(reply, tags);
    }
  );

  // ── Ticket CSV Export ──────────────────────────────────────────────────

  fastify.get(
    '/api/admin/support/tickets/export/csv',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { status, priority, from, to } = request.query as {
        status?: string;
        priority?: string;
        from?: string;
        to?: string;
      };

      let query = db
        .selectFrom('supportTickets')
        .leftJoin('users', 'users.id', 'supportTickets.user_id')
        .select([
          'supportTickets.id',
          'supportTickets.title',
          'supportTickets.category',
          'supportTickets.priority',
          'supportTickets.status',
          'supportTickets.created_at',
          'supportTickets.resolved_at',
          'users.email as userEmail',
        ]);

      if (status) query = query.where('supportTickets.status', '=', status);
      if (priority) query = query.where('supportTickets.priority', '=', priority);
      if (from) query = query.where('supportTickets.created_at', '>=', new Date(from));
      if (to) query = query.where('supportTickets.created_at', '<=', new Date(to));

      const tickets = await query.orderBy('supportTickets.created_at', 'desc').execute();

      const dateStr = new Date().toISOString().split('T')[0];
      reply.raw.writeHead(200, {
        'Content-Type': 'text/csv',
        'Content-Disposition': `attachment; filename=support-tickets-${dateStr}.csv`,
      });

      reply.raw.write('ID,Title,Category,Priority,Status,Created,Resolved,User Email\n');

      for (const t of tickets) {
        const escapeCsv = (val: unknown) => {
          const s = val == null ? '' : String(val);
          return s.includes(',') || s.includes('"') || s.includes('\n')
            ? `"${s.replace(/"/g, '""')}"`
            : s;
        };

        const createdAt = t.created_at ? new Date(t.created_at as any).toISOString() : '';
        const resolvedAt = t.resolved_at ? new Date(t.resolved_at as any).toISOString() : '';

        reply.raw.write(
          `${escapeCsv(t.id)},${escapeCsv(t.title)},${escapeCsv(t.category)},${escapeCsv(t.priority)},${escapeCsv(t.status)},${escapeCsv(createdAt)},${escapeCsv(resolvedAt)},${escapeCsv((t as any).userEmail)}\n`
        );
      }

      reply.raw.end();
      reply.hijack();
    }
  );

  // ── Chat Transcript Export (Admin) ──────────────────────────────────────

  fastify.get<{ Params: { id: string } }>(
    '/api/admin/support/chat/sessions/:id/transcript',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params;

      const session = await db
        .selectFrom('supportChatSessions')
        .leftJoin('users', 'users.id', 'supportChatSessions.user_id')
        .leftJoin('organizations', 'organizations.id', 'supportChatSessions.organization_id')
        .select([
          'supportChatSessions.id',
          'supportChatSessions.status',
          'supportChatSessions.started_at',
          'supportChatSessions.ended_at',
          'users.email as userEmail',
          'users.first_name as userFirstName',
          'users.last_name as userLastName',
          'organizations.name as organizationName',
        ])
        .where('supportChatSessions.id', '=', id)
        .executeTakeFirst();

      if (!session) {
        return reply.status(404).send({ error: { message: 'Chat session not found' } });
      }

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
      lines.push(`Organization: ${(session as any).organizationName || 'N/A'}`);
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

  // ── Support Agent Management — platform admin only ─────────────────────

  fastify.get(
    '/api/admin/support/agents',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const agents = await db
        .selectFrom('supportAgents')
        .leftJoin('users', 'users.id', 'supportAgents.user_id')
        .select([
          'supportAgents.id',
          'supportAgents.user_id',
          'supportAgents.role',
          'supportAgents.is_available',
          'supportAgents.max_concurrent_chats',
          'supportAgents.specialties',
          'supportAgents.created_at',
          'users.email as userEmail',
          'users.first_name as userFirstName',
          'users.last_name as userLastName',
        ])
        .orderBy('supportAgents.created_at', 'desc')
        .execute();
      return sendSuccess(reply, agents);
    }
  );

  fastify.post(
    '/api/admin/support/agents',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const schema = z.object({
        userId: z.string().uuid(),
        role: z.enum(['agent', 'manager']).default('agent'),
        maxConcurrentChats: z.number().int().min(1).max(20).default(5),
        specialties: z.array(z.string()).default([]),
      });
      const data = schema.parse(request.body);

      const user = await db
        .selectFrom('users')
        .select('id')
        .where('id', '=', data.userId)
        .executeTakeFirst();

      if (!user) return sendNotFound(reply, 'User not found');

      const [agent] = await db
        .insertInto('supportAgents')
        .values({
          id: randomUUID(),
          user_id: data.userId,
          role: data.role,
          max_concurrent_chats: data.maxConcurrentChats,
          specialties: data.specialties,
          created_at: new Date(),
          updated_at: new Date(),
        })
        .onConflict((oc) =>
          oc.column('user_id').doUpdateSet({
            role: data.role,
            max_concurrent_chats: data.maxConcurrentChats,
            specialties: data.specialties,
            updated_at: new Date(),
          })
        )
        .returningAll()
        .execute();

      return sendCreated(reply, agent);
    }
  );

  fastify.patch<{ Params: { id: string } }>(
    '/api/admin/support/agents/:id',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params;
      const schema = z.object({
        role: z.enum(['agent', 'manager']).optional(),
        isAvailable: z.boolean().optional(),
        maxConcurrentChats: z.number().int().min(1).max(20).optional(),
        specialties: z.array(z.string()).optional(),
      });
      const data = schema.parse(request.body);

      const updateData: Record<string, unknown> = { updated_at: new Date() };
      if (data.role !== undefined) updateData.role = data.role;
      if (data.isAvailable !== undefined) updateData.is_available = data.isAvailable;
      if (data.maxConcurrentChats !== undefined)
        updateData.max_concurrent_chats = data.maxConcurrentChats;
      if (data.specialties !== undefined) updateData.specialties = data.specialties;

      const [agent] = await db
        .updateTable('supportAgents')
        .set(updateData)
        .where('id', '=', id)
        .returningAll()
        .execute();

      if (!agent) return sendNotFound(reply, 'Support agent not found');
      return sendSuccess(reply, agent);
    }
  );

  fastify.delete<{ Params: { id: string } }>(
    '/api/admin/support/agents/:id',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const result = await db
        .deleteFrom('supportAgents')
        .where('id', '=', request.params.id)
        .executeTakeFirst();

      if (!result.numDeletedRows || Number(result.numDeletedRows) === 0) {
        return sendNotFound(reply, 'Support agent not found');
      }
      return sendNoContent(reply);
    }
  );
}

export { adminSupportRoutes };
