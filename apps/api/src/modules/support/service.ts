import { supportRepository } from './repository.js';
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
    return supportRepository.createTicket(organizationId, userId, dto);
  },

  async updateTicket(id: string, organizationId: string, dto: UpdateTicketDto) {
    const existing = await supportRepository.getTicket(id, organizationId);
    if (!existing) return null;
    return supportRepository.updateTicket(id, dto);
  },

  async addTicketMessage(ticketId: string, organizationId: string, userId: string, dto: CreateMessageDto) {
    const ticket = await supportRepository.getTicket(ticketId, organizationId);
    if (!ticket) return null;
    return supportRepository.addTicketMessage(ticketId, userId, dto);
  },

  // ── Chat Sessions ────────────────────────────────────────────────────────

  async listChatSessions(organizationId: string, userId: string) {
    return supportRepository.listChatSessions(organizationId, userId);
  },

  async getOrCreateChatSession(organizationId: string, userId: string) {
    const existing = await supportRepository.getActiveSession(organizationId, userId);
    if (existing) return { session: existing, created: false };

    const session = await supportRepository.createChatSession(organizationId, userId);
    return { session, created: true };
  },

  async getChatSessionWithMessages(id: string, organizationId: string) {
    return supportRepository.getChatSessionWithMessages(id, organizationId);
  },

  async sendChatMessage(sessionId: string, organizationId: string, userId: string, message: string) {
    const session = await supportRepository.getChatSession(sessionId, organizationId);
    if (!session) return null;
    return supportRepository.addChatMessage(sessionId, userId, message);
  },

  async endChatSession(id: string, organizationId: string) {
    const session = await supportRepository.getChatSession(id, organizationId);
    if (!session) return null;
    return supportRepository.endChatSession(id);
  },
};
