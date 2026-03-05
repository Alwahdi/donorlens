import { randomUUID } from 'crypto';
import { FastifyInstance } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { db } from '../../infrastructure/database/index.js';
import { DomainError } from '../../infrastructure/errors/index.js';
import { sendSuccess } from '../../infrastructure/http/response.js';

const ticketStatusEnum = ['open', 'in_progress', 'pending', 'resolved', 'closed'];
const ticketPriorityEnum = ['low', 'medium', 'high', 'urgent'];
const ticketCategoryEnum = ['billing', 'technical', 'account', 'feature', 'other'];
const chatStatusEnum = ['waiting', 'active', 'ended'];

const createTicketSchema = {
  body: {
    type: 'object',
    required: ['title', 'description', 'category'],
    properties: {
      title: { type: 'string', minLength: 1, maxLength: 255 },
      description: { type: 'string', minLength: 1 },
      category: { type: 'string', enum: ticketCategoryEnum },
      priority: { type: 'string', enum: ticketPriorityEnum, default: 'medium' },
    },
  },
};

const updateTicketSchema = {
  body: {
    type: 'object',
    properties: {
      status: { type: 'string', enum: ticketStatusEnum },
      priority: { type: 'string', enum: ticketPriorityEnum },
      assigned_to: { type: 'string', nullable: true },
    },
  },
};

const createMessageSchema = {
  body: {
    type: 'object',
    required: ['message'],
    properties: {
      message: { type: 'string', minLength: 1 },
    },
  },
};

const createChatSessionSchema = {
  body: {
    type: 'object',
    properties: {
      message: { type: 'string', minLength: 1 },
    },
  },
};

const chatMessageSchema = {
  body: {
    type: 'object',
    required: ['message'],
    properties: {
      message: { type: 'string', minLength: 1 },
    },
  },
};

interface CreateTicketBody {
  title: string;
  description: string;
  category: string;
  priority?: string;
}

interface UpdateTicketBody {
  status?: string;
  priority?: string;
  assigned_to?: string | null;
}

interface CreateMessageBody {
  message: string;
}

interface ChatMessageBody {
  message: string;
}

interface TicketParams {
  id: string;
}

interface MessageParams {
  ticketId: string;
}

interface ChatSessionParams {
  id: string;
}

async function supportRoutes(fastify: FastifyInstance) {
  // Get all tickets for organization (user)
  fastify.get(
    '/api/support/tickets',
    {
      preHandler: [requireAuth, requireTenantContext()],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const userId = (request.user as any)?.id;

      const tickets = await db
        .selectFrom('supportTickets')
        .selectAll()
        .where('organization_id', '=', organizationId)
        .where('user_id', '=', userId)
        .orderBy('created_at', 'desc')
        .execute();

      return sendSuccess(reply, tickets);
    }
  );

  // Get single ticket with messages
  fastify.get<{ Params: TicketParams }>(
    '/api/support/tickets/:id',
    {
      preHandler: [requireAuth, requireTenantContext()],
    },
    async (request, reply) => {
      const { id } = request.params;
      const { organizationId } = request.tenant!;

      const ticket = await db
        .selectFrom('supportTickets')
        .selectAll()
        .where('id', '=', id)
        .where('organization_id', '=', organizationId)
        .executeTakeFirst();

      if (!ticket) {
        throw new DomainError({
          code: 'TICKET_NOT_FOUND',
          message: 'Ticket not found',
          statusCode: 404,
        });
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

  // Create new ticket
  fastify.post<{ Body: CreateTicketBody }>(
    '/api/support/tickets',
    { schema: createTicketSchema, preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const userId = (request.user as any)?.id;
      const { title, description, category, priority = 'medium' } = request.body;

      const [ticket] = await db
        .insertInto('supportTickets')
        .values({
          id: randomUUID(),
          organization_id: organizationId,
          user_id: userId,
          title,
          description,
          category,
          priority,
          status: 'open',
          created_at: new Date(),
          updated_at: new Date(),
        })
        .returningAll()
        .execute();

      return sendSuccess(reply, ticket, 201);
    }
  );

  // Update ticket (status, priority, assignment)
  fastify.patch<{ Params: TicketParams; Body: UpdateTicketBody }>(
    '/api/support/tickets/:id',
    { schema: updateTicketSchema, preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { id } = request.params;
      const { status, priority, assigned_to } = request.body;
      const { organizationId } = request.tenant!;

      const existing = await db
        .selectFrom('supportTickets')
        .selectAll()
        .where('id', '=', id)
        .where('organization_id', '=', organizationId)
        .executeTakeFirst();

      if (!existing) {
        throw new DomainError({
          code: 'TICKET_NOT_FOUND',
          message: 'Ticket not found',
          statusCode: 404,
        });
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

      return sendSuccess(reply, ticket);
    }
  );

  // Add message to ticket
  fastify.post<{ Params: MessageParams; Body: CreateMessageBody }>(
    '/api/support/tickets/:ticketId/messages',
    { schema: createMessageSchema, preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { ticketId } = request.params;
      const { message } = request.body;
      const { organizationId } = request.tenant!;
      const userId = (request.user as any)?.id;

      const ticket = await db
        .selectFrom('supportTickets')
        .selectAll()
        .where('id', '=', ticketId)
        .where('organization_id', '=', organizationId)
        .executeTakeFirst();

      if (!ticket) {
        throw new DomainError({
          code: 'TICKET_NOT_FOUND',
          message: 'Ticket not found',
          statusCode: 404,
        });
      }

      const [ticketMessage] = await db
        .insertInto('supportTicketMessages')
        .values({
          id: randomUUID(),
          ticket_id: ticketId,
          user_id: userId,
          message,
          is_admin_reply: false,
          created_at: new Date(),
        })
        .returningAll()
        .execute();

      await db
        .updateTable('supportTickets')
        .set({ updated_at: new Date() })
        .where('id', '=', ticketId)
        .execute();

      return sendSuccess(reply, ticketMessage);
    }
  );

  // Create or get chat session
  fastify.post(
    '/api/support/chat/sessions',
    { schema: createChatSessionSchema, preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const userId = (request.user as any)?.id;

      // Check for existing active session
      const existingSession = await db
        .selectFrom('supportChatSessions')
        .selectAll()
        .where('organization_id', '=', organizationId)
        .where('user_id', '=', userId)
        .where('status', '=', 'waiting')
        .executeTakeFirst();

      if (existingSession) {
        return sendSuccess(reply, existingSession);
      }

      // Create new session
      const [session] = await db
        .insertInto('supportChatSessions')
        .values({
          id: randomUUID(),
          organization_id: organizationId,
          user_id: userId,
          status: 'waiting',
          started_at: new Date(),
        })
        .returningAll()
        .execute();

      return sendSuccess(reply, session, 201);
    }
  );

  // Get all chat sessions for user
  fastify.get(
    '/api/support/chat/sessions',
    {
      preHandler: [requireAuth, requireTenantContext()],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const userId = (request.user as any)?.id;

      const sessions = await db
        .selectFrom('supportChatSessions')
        .selectAll()
        .where('organization_id', '=', organizationId)
        .where('user_id', '=', userId)
        .orderBy('started_at', 'desc')
        .limit(20)
        .execute();

      return sendSuccess(reply, sessions);
    }
  );

  // Get chat session with messages
  fastify.get<{ Params: ChatSessionParams }>(
    '/api/support/chat/sessions/:id',
    {
      preHandler: [requireAuth, requireTenantContext()],
    },
    async (request, reply) => {
      const { id } = request.params;
      const { organizationId } = request.tenant!;

      const session = await db
        .selectFrom('supportChatSessions')
        .selectAll()
        .where('id', '=', id)
        .where('organization_id', '=', organizationId)
        .executeTakeFirst();

      if (!session) {
        throw new DomainError({
          code: 'SESSION_NOT_FOUND',
          message: 'Chat session not found',
          statusCode: 404,
        });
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

  // Send chat message
  fastify.post<{ Params: ChatSessionParams; Body: ChatMessageBody }>(
    '/api/support/chat/sessions/:id/messages',
    { schema: chatMessageSchema, preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { id } = request.params;
      const { message } = request.body;
      const { organizationId } = request.tenant!;
      const userId = (request.user as any)?.id;

      const session = await db
        .selectFrom('supportChatSessions')
        .selectAll()
        .where('id', '=', id)
        .where('organization_id', '=', organizationId)
        .executeTakeFirst();

      if (!session) {
        throw new DomainError({
          code: 'SESSION_NOT_FOUND',
          message: 'Chat session not found',
          statusCode: 404,
        });
      }

      const [chatMessage] = await db
        .insertInto('supportChatMessages')
        .values({
          id: randomUUID(),
          session_id: id,
          user_id: userId,
          message,
          is_admin_message: false,
          created_at: new Date(),
        })
        .returningAll()
        .execute();

      return sendSuccess(reply, chatMessage);
    }
  );

  // End chat session
  fastify.post<{ Params: ChatSessionParams }>(
    '/api/support/chat/sessions/:id/end',
    {
      preHandler: [requireAuth, requireTenantContext()],
    },
    async (request, reply) => {
      const { id } = request.params;
      const { organizationId } = request.tenant!;

      const session = await db
        .selectFrom('supportChatSessions')
        .selectAll()
        .where('id', '=', id)
        .where('organization_id', '=', organizationId)
        .executeTakeFirst();

      if (!session) {
        throw new DomainError({
          code: 'SESSION_NOT_FOUND',
          message: 'Chat session not found',
          statusCode: 404,
        });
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

      return sendSuccess(reply, updatedSession);
    }
  );
}

export { supportRoutes };
