import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../repository.js', () => ({
  supportRepository: {
    listTickets: vi.fn(),
    getTicket: vi.fn(),
    getTicketWithMessages: vi.fn(),
    createTicket: vi.fn(),
    updateTicket: vi.fn(),
    addTicketMessage: vi.fn(),
    listChatSessions: vi.fn(),
    getActiveSession: vi.fn(),
    createChatSession: vi.fn(),
    getChatSession: vi.fn(),
    getChatSessionWithMessages: vi.fn(),
    addChatMessage: vi.fn(),
    endChatSession: vi.fn(),
  },
}));

import { supportService } from '../service.js';
import { supportRepository } from '../repository.js';

const mockRepo = supportRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'org-1';
const USER_ID = 'user-1';
const TICKET_ID = 'ticket-1';
const SESSION_ID = 'session-1';

describe('supportService', () => {
  beforeEach(() => vi.clearAllMocks());

  describe('tickets', () => {
    it('listTickets delegates', async () => {
      mockRepo.listTickets.mockResolvedValue([]);
      await supportService.listTickets(ORG_ID, USER_ID);
      expect(mockRepo.listTickets).toHaveBeenCalledWith(ORG_ID, USER_ID);
    });

    it('getTicketWithMessages delegates', async () => {
      mockRepo.getTicketWithMessages.mockResolvedValue({ id: TICKET_ID });
      const result = await supportService.getTicketWithMessages(TICKET_ID, ORG_ID);
      expect(result).toEqual({ id: TICKET_ID });
    });

    it('createTicket delegates', async () => {
      const dto = { subject: 'Help', message: 'Need help' };
      mockRepo.createTicket.mockResolvedValue({ id: TICKET_ID });
      const result = await supportService.createTicket(ORG_ID, USER_ID, dto as any);
      expect(mockRepo.createTicket).toHaveBeenCalledWith(ORG_ID, USER_ID, dto);
      expect(result.id).toBe(TICKET_ID);
    });

    it('updateTicket returns null when ticket not found', async () => {
      mockRepo.getTicket.mockResolvedValue(null);
      const result = await supportService.updateTicket(TICKET_ID, ORG_ID, {
        status: 'closed',
      } as any);
      expect(result).toBeNull();
      expect(mockRepo.updateTicket).not.toHaveBeenCalled();
    });

    it('updateTicket updates when ticket exists', async () => {
      mockRepo.getTicket.mockResolvedValue({ id: TICKET_ID });
      mockRepo.updateTicket.mockResolvedValue({ id: TICKET_ID, status: 'closed' });
      const result = await supportService.updateTicket(TICKET_ID, ORG_ID, {
        status: 'closed',
      } as any);
      expect(mockRepo.updateTicket).toHaveBeenCalledWith(TICKET_ID, { status: 'closed' });
      expect(result?.status).toBe('closed');
    });

    it('addTicketMessage returns null when ticket not found', async () => {
      mockRepo.getTicket.mockResolvedValue(null);
      const result = await supportService.addTicketMessage(TICKET_ID, ORG_ID, USER_ID, {
        message: 'hi',
      } as any);
      expect(result).toBeNull();
    });

    it('addTicketMessage adds message when ticket exists', async () => {
      mockRepo.getTicket.mockResolvedValue({ id: TICKET_ID });
      mockRepo.addTicketMessage.mockResolvedValue({ id: 'msg-1' });
      const result = await supportService.addTicketMessage(TICKET_ID, ORG_ID, USER_ID, {
        message: 'hi',
      } as any);
      expect(mockRepo.addTicketMessage).toHaveBeenCalledWith(TICKET_ID, USER_ID, { message: 'hi' });
      expect(result?.id).toBe('msg-1');
    });
  });

  describe('chat sessions', () => {
    it('listChatSessions delegates', async () => {
      mockRepo.listChatSessions.mockResolvedValue([]);
      await supportService.listChatSessions(ORG_ID, USER_ID);
      expect(mockRepo.listChatSessions).toHaveBeenCalledWith(ORG_ID, USER_ID);
    });

    it('getOrCreateChatSession returns existing session', async () => {
      const session = { id: SESSION_ID };
      mockRepo.getActiveSession.mockResolvedValue(session);
      const result = await supportService.getOrCreateChatSession(ORG_ID, USER_ID);
      expect(result).toEqual({ session, created: false });
      expect(mockRepo.createChatSession).not.toHaveBeenCalled();
    });

    it('getOrCreateChatSession creates new session', async () => {
      mockRepo.getActiveSession.mockResolvedValue(null);
      mockRepo.createChatSession.mockResolvedValue({ id: 'new-session' });
      const result = await supportService.getOrCreateChatSession(ORG_ID, USER_ID);
      expect(result).toEqual({ session: { id: 'new-session' }, created: true });
    });

    it('getChatSessionWithMessages delegates', async () => {
      mockRepo.getChatSessionWithMessages.mockResolvedValue({ id: SESSION_ID, messages: [] });
      await supportService.getChatSessionWithMessages(SESSION_ID, ORG_ID);
      expect(mockRepo.getChatSessionWithMessages).toHaveBeenCalledWith(SESSION_ID, ORG_ID);
    });

    it('sendChatMessage returns null when session not found', async () => {
      mockRepo.getChatSession.mockResolvedValue(null);
      const result = await supportService.sendChatMessage(SESSION_ID, ORG_ID, USER_ID, 'hello');
      expect(result).toBeNull();
    });

    it('sendChatMessage adds message when session exists', async () => {
      mockRepo.getChatSession.mockResolvedValue({ id: SESSION_ID });
      mockRepo.addChatMessage.mockResolvedValue({ id: 'msg-1' });
      const result = await supportService.sendChatMessage(SESSION_ID, ORG_ID, USER_ID, 'hello');
      expect(mockRepo.addChatMessage).toHaveBeenCalledWith(SESSION_ID, USER_ID, 'hello');
      expect(result?.id).toBe('msg-1');
    });

    it('endChatSession returns null when session not found', async () => {
      mockRepo.getChatSession.mockResolvedValue(null);
      const result = await supportService.endChatSession(SESSION_ID, ORG_ID);
      expect(result).toBeNull();
    });

    it('endChatSession ends when session exists', async () => {
      mockRepo.getChatSession.mockResolvedValue({ id: SESSION_ID });
      mockRepo.endChatSession.mockResolvedValue({ id: SESSION_ID, endedAt: '2026-01-01' });
      const result = await supportService.endChatSession(SESSION_ID, ORG_ID);
      expect(mockRepo.endChatSession).toHaveBeenCalledWith(SESSION_ID);
    });
  });
});
