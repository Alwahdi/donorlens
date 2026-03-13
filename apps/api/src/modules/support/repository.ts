import { randomUUID } from 'crypto';
import { db } from '../../infrastructure/database/index.js';
import type { CreateTicketDto, UpdateTicketDto, CreateMessageDto } from './validation.js';

// ── Tickets ──────────────────────────────────────────────────────────────────

async function listTickets(organizationId: string, userId: string) {
  return db
    .selectFrom('supportTickets')
    .selectAll()
    .where('organization_id', '=', organizationId)
    .where('user_id', '=', userId)
    .orderBy('created_at', 'desc')
    .execute();
}

async function getTicket(id: string, organizationId: string) {
  return db
    .selectFrom('supportTickets')
    .selectAll()
    .where('id', '=', id)
    .where('organization_id', '=', organizationId)
    .executeTakeFirst();
}

async function getTicketWithMessages(id: string, organizationId: string) {
  const ticket = await getTicket(id, organizationId);
  if (!ticket) return null;

  const messages = await db
    .selectFrom('supportTicketMessages')
    .selectAll()
    .where('ticket_id', '=', id)
    .orderBy('created_at', 'asc')
    .execute();

  return { ticket, messages };
}

async function createTicket(organizationId: string, userId: string, dto: CreateTicketDto) {
  const [ticket] = await db
    .insertInto('supportTickets')
    .values({
      id: randomUUID(),
      organization_id: organizationId,
      user_id: userId,
      title: dto.title,
      description: dto.description,
      category: dto.category,
      priority: dto.priority,
      status: 'open',
      created_at: new Date(),
      updated_at: new Date(),
    })
    .returningAll()
    .execute();

  return ticket;
}

async function updateTicket(id: string, dto: UpdateTicketDto) {
  const updateData: Record<string, unknown> = { updated_at: new Date() };

  if (dto.status) {
    updateData.status = dto.status;
    if (dto.status === 'resolved') updateData.resolved_at = new Date();
  }
  if (dto.priority) updateData.priority = dto.priority;
  if (dto.assignedTo !== undefined) updateData.assigned_to = dto.assignedTo;

  const [ticket] = await db
    .updateTable('supportTickets')
    .set(updateData)
    .where('id', '=', id)
    .returningAll()
    .execute();

  return ticket;
}

// ── Ticket Messages ──────────────────────────────────────────────────────────

async function addTicketMessage(ticketId: string, userId: string, dto: CreateMessageDto) {
  const [message] = await db
    .insertInto('supportTicketMessages')
    .values({
      id: randomUUID(),
      ticket_id: ticketId,
      user_id: userId,
      message: dto.message,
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

  return message;
}

// ── Chat Sessions ────────────────────────────────────────────────────────────

async function listChatSessions(organizationId: string, userId: string) {
  return db
    .selectFrom('supportChatSessions')
    .selectAll()
    .where('organization_id', '=', organizationId)
    .where('user_id', '=', userId)
    .orderBy('started_at', 'desc')
    .limit(20)
    .execute();
}

async function getActiveSession(organizationId: string, userId: string) {
  return db
    .selectFrom('supportChatSessions')
    .selectAll()
    .where('organization_id', '=', organizationId)
    .where('user_id', '=', userId)
    .where('status', '=', 'waiting')
    .executeTakeFirst();
}

async function getChatSession(id: string, organizationId: string) {
  return db
    .selectFrom('supportChatSessions')
    .selectAll()
    .where('id', '=', id)
    .where('organization_id', '=', organizationId)
    .executeTakeFirst();
}

async function getChatSessionWithMessages(id: string, organizationId: string) {
  const session = await getChatSession(id, organizationId);
  if (!session) return null;

  const messages = await db
    .selectFrom('supportChatMessages')
    .selectAll()
    .where('session_id', '=', id)
    .orderBy('created_at', 'asc')
    .execute();

  return { session, messages };
}

async function createChatSession(organizationId: string, userId: string) {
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

  return session;
}

async function addChatMessage(sessionId: string, userId: string, message: string) {
  const [chatMessage] = await db
    .insertInto('supportChatMessages')
    .values({
      id: randomUUID(),
      session_id: sessionId,
      user_id: userId,
      message,
      is_admin_message: false,
      created_at: new Date(),
    })
    .returningAll()
    .execute();

  return chatMessage;
}

async function setFirstResponse(ticketId: string) {
  const [ticket] = await db
    .updateTable('supportTickets')
    .set({ first_response_at: new Date() })
    .where('id', '=', ticketId)
    .where('first_response_at', 'is', null)
    .returningAll()
    .execute();

  return ticket ?? null;
}

async function endChatSession(id: string) {
  const [session] = await db
    .updateTable('supportChatSessions')
    .set({ status: 'ended', ended_at: new Date() })
    .where('id', '=', id)
    .returningAll()
    .execute();

  return session;
}

export const supportRepository = {
  listTickets,
  getTicket,
  getTicketWithMessages,
  createTicket,
  updateTicket,
  addTicketMessage,
  setFirstResponse,
  listChatSessions,
  getActiveSession,
  getChatSession,
  getChatSessionWithMessages,
  createChatSession,
  addChatMessage,
  endChatSession,
};
