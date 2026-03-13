import { supportRepository } from './repository.js';
import { eventBus } from '../../infrastructure/events/bus.js';
import { DomainEvents } from '../../infrastructure/events/domain-events.js';
import { emitToOrg, emitToSupportChat } from '../../infrastructure/socket.js';
import type { CreateTicketDto, UpdateTicketDto, CreateMessageDto } from './validation.js';

export const supportService = {
  // ── Tickets ──────────────────────────────────────────────────────────────

  async listTickets(organizationId: string, userId: string) {
    return supportRepository.listTickets(organizationId, userId);
  },

  async getTicketWithMessages(id: string, organizationId: string) {
    return supportRepository.getTicketWithMessages(id, organizationId);
  },

  async createTicket(organizationId: string, userId: string, dto: CreateTicketDto) {
    const ticket = await supportRepository.createTicket(organizationId, userId, dto);

    eventBus.publish(DomainEvents.SUPPORT_TICKET_CREATED, {
      organizationId,
      userId,
      ticketId: ticket.id,
      ticketTitle: dto.title,
      ticketCategory: dto.category,
      ticketPriority: dto.priority,
    });

    emitToOrg(organizationId, 'support:ticket-created', {
      ticketId: ticket.id,
      title: dto.title,
      userId,
    });

    return ticket;
  },

  async updateTicket(id: string, organizationId: string, dto: UpdateTicketDto) {
    const existing = await supportRepository.getTicket(id, organizationId);
    if (!existing) return null;

    const ticket = await supportRepository.updateTicket(id, dto);

    if (dto.status && dto.status !== existing.status) {
      eventBus.publish(DomainEvents.SUPPORT_TICKET_STATUS_CHANGED, {
        organizationId,
        userId: (existing as any).userId ?? existing.user_id,
        ticketTitle: existing.title,
        oldStatus: existing.status,
        newStatus: dto.status,
      });

      emitToOrg(organizationId, 'support:ticket-updated', {
        ticketId: id,
        status: dto.status,
      });
    }

    return ticket;
  },

  async addTicketMessage(
    ticketId: string,
    organizationId: string,
    userId: string,
    dto: CreateMessageDto
  ) {
    const ticket = await supportRepository.getTicket(ticketId, organizationId);
    if (!ticket) return null;

    const message = await supportRepository.addTicketMessage(ticketId, userId, dto);
    const ticketUserId = (ticket as any).userId ?? ticket.user_id;

    eventBus.publish(DomainEvents.SUPPORT_TICKET_REPLY, {
      organizationId,
      ticketId,
      ticketTitle: ticket.title,
      recipientUserId: ticketUserId,
      replierUserId: userId,
      message: dto.message,
      isAdminReply: false,
    });

    emitToOrg(organizationId, 'support:ticket-message', {
      ticketId,
      messageId: message.id,
      userId,
      isAdminReply: false,
    });

    return message;
  },

  // ── Chat Sessions ────────────────────────────────────────────────────────

  async listChatSessions(organizationId: string, userId: string) {
    return supportRepository.listChatSessions(organizationId, userId);
  },

  async getOrCreateChatSession(organizationId: string, userId: string) {
    const existing = await supportRepository.getActiveSession(organizationId, userId);
    if (existing) return { session: existing, created: false };

    const session = await supportRepository.createChatSession(organizationId, userId);

    eventBus.publish(DomainEvents.SUPPORT_CHAT_SESSION_CREATED, {
      organizationId,
      userId,
      sessionId: session.id,
    });

    emitToOrg(organizationId, 'support:chat-session-created', {
      sessionId: session.id,
      userId,
    });

    return { session, created: true };
  },

  async getChatSessionWithMessages(id: string, organizationId: string) {
    return supportRepository.getChatSessionWithMessages(id, organizationId);
  },

  async sendChatMessage(
    sessionId: string,
    organizationId: string,
    userId: string,
    message: string
  ) {
    const session = await supportRepository.getChatSession(sessionId, organizationId);
    if (!session) return null;

    const chatMessage = await supportRepository.addChatMessage(sessionId, userId, message);

    emitToSupportChat(sessionId, 'support:chat-message', {
      sessionId,
      message: chatMessage,
    });

    emitToOrg(organizationId, 'support:chat-activity', {
      sessionId,
      type: 'new-message',
    });

    return chatMessage;
  },

  async endChatSession(id: string, organizationId: string) {
    const session = await supportRepository.getChatSession(id, organizationId);
    if (!session) return null;

    const ended = await supportRepository.endChatSession(id);

    emitToSupportChat(id, 'support:chat-ended', { sessionId: id });
    emitToOrg(organizationId, 'support:chat-ended', { sessionId: id });

    return ended;
  },
};
