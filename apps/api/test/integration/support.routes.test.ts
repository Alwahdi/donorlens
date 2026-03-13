/**
 * Support Routes Integration Tests (mocked DB)
 */

import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { createTestToken, createExpiredToken } from '../helpers/auth.helper.js';

// ── Mocks (before imports) ────────────────────────────────────────────────────

vi.mock('../../src/infrastructure/database/index.js', () => {
  const chain = {
    selectAll: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    offset: vi.fn().mockReturnThis(),
    leftJoin: vi.fn().mockReturnThis(),
    executeTakeFirst: vi.fn().mockResolvedValue(undefined),
    execute: vi.fn().mockResolvedValue([]),
  };
  return {
    db: {
      selectFrom: vi.fn().mockReturnValue(chain),
      insertInto: vi.fn().mockReturnValue({
        values: vi.fn().mockReturnThis(),
        returningAll: vi.fn().mockReturnThis(),
        execute: vi.fn().mockResolvedValue([{ id: 'new-id' }]),
      }),
      updateTable: vi.fn().mockReturnValue({
        set: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        returningAll: vi.fn().mockReturnThis(),
        execute: vi.fn().mockResolvedValue([{ id: 'updated-id' }]),
      }),
      deleteFrom: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnThis(),
        execute: vi.fn().mockResolvedValue({ numDeletedRows: 1n }),
        executeTakeFirst: vi.fn().mockResolvedValue({ numDeletedRows: 1n }),
      }),
    },
  };
});

vi.mock('../../src/infrastructure/database/kysely.js', () => ({
  db: {},
}));

vi.mock('../../src/modules/support/service.js', () => ({
  supportService: {
    listTickets: vi.fn(),
    getTicketWithMessages: vi.fn(),
    createTicket: vi.fn(),
    updateTicket: vi.fn(),
    addTicketMessage: vi.fn(),
    listChatSessions: vi.fn(),
    getOrCreateChatSession: vi.fn(),
    getChatSessionWithMessages: vi.fn(),
    sendChatMessage: vi.fn(),
    endChatSession: vi.fn(),
  },
}));

vi.mock('../../src/modules/support/csat-service.js', () => {
  class ConflictError extends Error {
    constructor(message: string) {
      super(message);
      this.name = 'ConflictError';
    }
  }
  return {
    csatService: {
      submitSurvey: vi.fn(),
      getSurveyForTicket: vi.fn(),
      getAggregateStats: vi.fn(),
    },
    ConflictError,
  };
});

vi.mock('../../src/modules/support/ai-chatbot.js', () => ({
  generateAIResponse: vi.fn().mockResolvedValue('AI response text'),
  suggestArticles: vi.fn().mockResolvedValue([]),
  classifyTicket: vi.fn().mockResolvedValue({ category: 'billing', priority: 'medium' }),
}));

vi.mock('../../src/infrastructure/storage/index.js', () => ({
  storageProvider: {
    put: vi.fn().mockResolvedValue(undefined),
    getPublicUrl: vi.fn().mockReturnValue('https://example.com/file.pdf'),
  },
  storage: {
    put: vi.fn().mockResolvedValue(undefined),
    getPublicUrl: vi.fn().mockReturnValue('https://example.com/file.pdf'),
  },
}));

vi.mock('../../src/infrastructure/tenant/context.js', () => ({
  requireTenantContext: () => async (req: any) => {
    if (!req.user) throw Object.assign(new Error('Auth'), { statusCode: 401 });
    req.tenant = {
      organizationId: req.user.organizationId || 'test-org-id',
      userId: req.user.id || req.user.sub,
      role: req.user.role || 'owner',
    };
  },
  invalidateOrganizationMembershipCache: vi.fn(),
}));

vi.mock('../../src/infrastructure/audit/middleware.js', () => ({
  auditLog: () => async () => {},
}));

vi.mock('../../src/infrastructure/http/idempotency.js', () => ({
  requireIdempotencyKey: () => async () => {},
}));

vi.mock('../../src/infrastructure/events/bus.js', () => ({
  eventBus: { publish: vi.fn() },
}));

vi.mock('../../src/infrastructure/events/domain-events.js', () => ({
  DomainEvents: {
    SUPPORT_TICKET_CREATED: 'SUPPORT_TICKET_CREATED',
    SUPPORT_TICKET_STATUS_CHANGED: 'SUPPORT_TICKET_STATUS_CHANGED',
    SUPPORT_TICKET_REPLY: 'SUPPORT_TICKET_REPLY',
    SUPPORT_CHAT_SESSION_CREATED: 'SUPPORT_CHAT_SESSION_CREATED',
  },
}));

vi.mock('../../src/infrastructure/socket.js', () => ({
  emitToOrg: vi.fn(),
  emitToSupportChat: vi.fn(),
}));

vi.mock('../../src/infrastructure/ai/providers/anthropic.js', () => ({
  anthropicProvider: {
    generateText: vi.fn().mockResolvedValue('AI text'),
  },
}));

vi.mock('../../src/infrastructure/observability/index.js', () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn() },
}));

// ── Imports (after mocks) ─────────────────────────────────────────────────────

import Fastify from 'fastify';
import { createAuthMiddleware } from '../../src/infrastructure/auth/middleware.js';
import { supportRoutes } from '../../src/modules/support/routes.js';
import { supportService } from '../../src/modules/support/service.js';
import { csatService, ConflictError } from '../../src/modules/support/csat-service.js';
import {
  generateAIResponse,
  suggestArticles,
  classifyTicket,
} from '../../src/modules/support/ai-chatbot.js';
import { db } from '../../src/infrastructure/database/index.js';
import { TEST_JWT_SECRET, TEST_JWT_ISSUER } from '../helpers/auth.helper.js';
import { DomainError } from '../../src/infrastructure/errors/index.js';

const mockService = supportService as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockCsat = csatService as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockDb = db as any;

const ORG_ID = 'test-org-id';
const USER_ID = 'user-1';

const ownerToken = () => createTestToken({ sub: USER_ID, organizationId: ORG_ID, role: 'owner' });

// ── App Setup ─────────────────────────────────────────────────────────────────

let app: FastifyInstance;

beforeAll(async () => {
  app = Fastify({ logger: false });

  app.addHook(
    'onRequest',
    createAuthMiddleware({
      secret: TEST_JWT_SECRET,
      issuer: TEST_JWT_ISSUER,
      publicPaths: [],
    })
  );

  app.setErrorHandler((error, _request, reply) => {
    if (DomainError.isDomainError(error)) {
      const de = error as DomainError;
      return reply.status(de.statusCode).send(de.toResponse());
    }
    if (error.name === 'ZodError' || (error as any).issues) {
      return reply.status(422).send({
        error: {
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
          issues: (error as any).issues,
        },
      });
    }
    const statusCode = (error as any).statusCode;
    if (statusCode && statusCode >= 400 && statusCode < 500) {
      return reply
        .status(statusCode)
        .send({ error: { message: error.message, code: 'HTTP_ERROR' } });
    }
    return reply.status(500).send({ error: { message: error.message, code: 'INTERNAL_ERROR' } });
  });

  await app.register(supportRoutes);
  await app.ready();
});

afterAll(async () => {
  await app.close();
});

beforeEach(() => {
  vi.clearAllMocks();
});

// ── Helper to set db.selectFrom chain results ─────────────────────────────────

function mockDbSelect(result?: unknown, countResult?: unknown) {
  const chain = {
    selectAll: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    offset: vi.fn().mockReturnThis(),
    leftJoin: vi.fn().mockReturnThis(),
    executeTakeFirst: vi.fn().mockResolvedValue(countResult ?? { count: 5 }),
    execute: vi.fn().mockResolvedValue(Array.isArray(result) ? result : []),
  };
  mockDb.selectFrom.mockReturnValue(chain);
  return chain;
}

// ═══════════════════════════════════════════════════════════════════════════════
// TICKETS
// ═══════════════════════════════════════════════════════════════════════════════

describe('GET /api/support/tickets', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/support/tickets' });
    expect(res.statusCode).toBe(401);
  });

  it('401 with expired token', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/support/tickets',
      headers: { Authorization: `Bearer ${createExpiredToken()}` },
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns paginated tickets', async () => {
    const tickets = [
      { id: 't1', title: 'Issue 1', status: 'open' },
      { id: 't2', title: 'Issue 2', status: 'closed' },
    ];
    mockDbSelect(tickets, { count: 2 });

    const res = await app.inject({
      method: 'GET',
      url: '/api/support/tickets',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.data).toHaveLength(2);
    expect(body.data.meta).toBeDefined();
    expect(body.data.meta.total).toBe(2);
  });
});

describe('POST /api/support/tickets', () => {
  it('401 without token', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/support/tickets',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Test', description: 'Desc', category: 'billing' }),
    });
    expect(res.statusCode).toBe(401);
  });

  it('201 creates a ticket', async () => {
    const ticket = { id: 'new-ticket', title: 'Help', status: 'open' };
    mockService.createTicket.mockResolvedValueOnce(ticket);

    const res = await app.inject({
      method: 'POST',
      url: '/api/support/tickets',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: 'Help',
        description: 'Need assistance with billing',
        category: 'billing',
        priority: 'high',
      }),
    });

    expect(res.statusCode).toBe(201);
    expect(mockService.createTicket).toHaveBeenCalledWith(
      ORG_ID,
      USER_ID,
      expect.objectContaining({ title: 'Help', category: 'billing', priority: 'high' })
    );
  });

  it('422 with invalid category', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/support/tickets',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: 'Help', description: 'Desc', category: 'invalid-cat' }),
    });

    expect(res.statusCode).toBe(422);
  });

  it('422 with missing required fields', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/support/tickets',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: '' }),
    });

    expect(res.statusCode).toBe(422);
  });
});

describe('GET /api/support/tickets/:id', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/support/tickets/t1' });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns ticket with messages', async () => {
    const ticket = { id: 't1', title: 'Issue', messages: [{ id: 'm1', message: 'Hello' }] };
    mockService.getTicketWithMessages.mockResolvedValueOnce(ticket);
    mockDbSelect([]); // for attachments query

    const res = await app.inject({
      method: 'GET',
      url: '/api/support/tickets/t1',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(mockService.getTicketWithMessages).toHaveBeenCalledWith('t1', ORG_ID);
  });

  it('404 when ticket not found', async () => {
    mockService.getTicketWithMessages.mockResolvedValueOnce(null);

    const res = await app.inject({
      method: 'GET',
      url: '/api/support/tickets/nonexistent',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });
});

describe('PATCH /api/support/tickets/:id', () => {
  it('401 without token', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/api/support/tickets/t1',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'closed' }),
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 updates ticket', async () => {
    const updated = { id: 't1', status: 'closed' };
    mockService.updateTicket.mockResolvedValueOnce(updated);

    const res = await app.inject({
      method: 'PATCH',
      url: '/api/support/tickets/t1',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ status: 'closed' }),
    });

    expect(res.statusCode).toBe(200);
    expect(mockService.updateTicket).toHaveBeenCalledWith(
      't1',
      ORG_ID,
      expect.objectContaining({ status: 'closed' })
    );
  });

  it('404 when ticket not found', async () => {
    mockService.updateTicket.mockResolvedValueOnce(null);

    const res = await app.inject({
      method: 'PATCH',
      url: '/api/support/tickets/nonexistent',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ status: 'resolved' }),
    });

    expect(res.statusCode).toBe(404);
  });
});

describe('POST /api/support/tickets/:ticketId/messages', () => {
  it('401 without token', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/support/tickets/t1/messages',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Hello' }),
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 adds message to ticket', async () => {
    const msg = { id: 'msg-1', message: 'Hello' };
    mockService.addTicketMessage.mockResolvedValueOnce(msg);

    const res = await app.inject({
      method: 'POST',
      url: '/api/support/tickets/t1/messages',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message: 'Hello' }),
    });

    expect(res.statusCode).toBe(200);
    expect(mockService.addTicketMessage).toHaveBeenCalledWith(
      't1',
      ORG_ID,
      USER_ID,
      expect.objectContaining({ message: 'Hello' })
    );
  });

  it('404 when ticket not found', async () => {
    mockService.addTicketMessage.mockResolvedValueOnce(null);

    const res = await app.inject({
      method: 'POST',
      url: '/api/support/tickets/t1/messages',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message: 'Hello' }),
    });

    expect(res.statusCode).toBe(404);
  });

  it('422 with empty message', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/support/tickets/t1/messages',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message: '' }),
    });

    expect(res.statusCode).toBe(422);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// CHAT SESSIONS
// ═══════════════════════════════════════════════════════════════════════════════

describe('GET /api/support/chat/sessions', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/support/chat/sessions' });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns chat sessions list', async () => {
    const sessions = [{ id: 's1', status: 'active' }];
    mockService.listChatSessions.mockResolvedValueOnce(sessions);

    const res = await app.inject({
      method: 'GET',
      url: '/api/support/chat/sessions',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(mockService.listChatSessions).toHaveBeenCalledWith(ORG_ID, USER_ID);
  });
});

describe('POST /api/support/chat/sessions', () => {
  it('401 without token', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/support/chat/sessions',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    expect(res.statusCode).toBe(401);
  });

  it('201 when new session created', async () => {
    const session = { id: 'new-session', status: 'waiting' };
    mockService.getOrCreateChatSession.mockResolvedValueOnce({ session, created: true });

    const res = await app.inject({
      method: 'POST',
      url: '/api/support/chat/sessions',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    });

    expect(res.statusCode).toBe(201);
  });

  it('200 when existing session returned', async () => {
    const session = { id: 'existing-session', status: 'active' };
    mockService.getOrCreateChatSession.mockResolvedValueOnce({ session, created: false });

    const res = await app.inject({
      method: 'POST',
      url: '/api/support/chat/sessions',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    });

    expect(res.statusCode).toBe(200);
  });
});

describe('GET /api/support/chat/sessions/:id', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/support/chat/sessions/s1' });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns session with messages', async () => {
    const session = { id: 's1', messages: [{ id: 'm1', message: 'Hi' }] };
    mockService.getChatSessionWithMessages.mockResolvedValueOnce(session);

    const res = await app.inject({
      method: 'GET',
      url: '/api/support/chat/sessions/s1',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });

  it('404 when session not found', async () => {
    mockService.getChatSessionWithMessages.mockResolvedValueOnce(null);

    const res = await app.inject({
      method: 'GET',
      url: '/api/support/chat/sessions/nonexistent',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });
});

describe('POST /api/support/chat/sessions/:id/messages', () => {
  it('401 without token', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/support/chat/sessions/s1/messages',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Hello' }),
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 sends chat message', async () => {
    const chatMsg = { id: 'cm-1', message: 'Hello' };
    mockService.sendChatMessage.mockResolvedValueOnce(chatMsg);

    const res = await app.inject({
      method: 'POST',
      url: '/api/support/chat/sessions/s1/messages',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message: 'Hello' }),
    });

    expect(res.statusCode).toBe(200);
    expect(mockService.sendChatMessage).toHaveBeenCalledWith('s1', ORG_ID, USER_ID, 'Hello');
  });

  it('404 when session not found', async () => {
    mockService.sendChatMessage.mockResolvedValueOnce(null);

    const res = await app.inject({
      method: 'POST',
      url: '/api/support/chat/sessions/s1/messages',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message: 'Hello' }),
    });

    expect(res.statusCode).toBe(404);
  });
});

describe('POST /api/support/chat/sessions/:id/end', () => {
  it('401 without token', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/support/chat/sessions/s1/end',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 ends session', async () => {
    const session = { id: 's1', status: 'ended', endedAt: new Date().toISOString() };
    mockService.endChatSession.mockResolvedValueOnce(session);

    const res = await app.inject({
      method: 'POST',
      url: '/api/support/chat/sessions/s1/end',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    });

    expect(res.statusCode).toBe(200);
  });

  it('404 when session not found', async () => {
    mockService.endChatSession.mockResolvedValueOnce(null);

    const res = await app.inject({
      method: 'POST',
      url: '/api/support/chat/sessions/s1/end',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    });

    expect(res.statusCode).toBe(404);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// CSAT SURVEYS
// ═══════════════════════════════════════════════════════════════════════════════

describe('POST /api/support/tickets/:ticketId/survey', () => {
  it('401 without token', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/support/tickets/t1/survey',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rating: 5 }),
    });
    expect(res.statusCode).toBe(401);
  });

  it('201 submits survey successfully', async () => {
    const chain = mockDbSelect({ id: 't1' }, { id: 't1' });
    chain.executeTakeFirst.mockResolvedValueOnce({ id: 't1' }); // ticket exists
    const survey = { id: 'survey-1', rating: 5, comment: 'Great!' };
    mockCsat.submitSurvey.mockResolvedValueOnce(survey);

    const res = await app.inject({
      method: 'POST',
      url: '/api/support/tickets/t1/survey',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ rating: 5, comment: 'Great!' }),
    });

    expect(res.statusCode).toBe(201);
  });

  it('422 with invalid rating (0)', async () => {
    mockDbSelect({ id: 't1' });

    const res = await app.inject({
      method: 'POST',
      url: '/api/support/tickets/t1/survey',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ rating: 0 }),
    });

    expect(res.statusCode).toBe(422);
  });

  it('422 with rating > 5', async () => {
    mockDbSelect({ id: 't1' });

    const res = await app.inject({
      method: 'POST',
      url: '/api/support/tickets/t1/survey',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ rating: 6 }),
    });

    expect(res.statusCode).toBe(422);
  });

  it('422 with non-integer rating', async () => {
    mockDbSelect({ id: 't1' });

    const res = await app.inject({
      method: 'POST',
      url: '/api/support/tickets/t1/survey',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ rating: 3.5 }),
    });

    expect(res.statusCode).toBe(422);
  });

  it('409 on duplicate survey submission', async () => {
    const chain = mockDbSelect({ id: 't1' });
    chain.executeTakeFirst.mockResolvedValueOnce({ id: 't1' });
    mockCsat.submitSurvey.mockRejectedValueOnce(new ConflictError('Survey already submitted'));

    const res = await app.inject({
      method: 'POST',
      url: '/api/support/tickets/t1/survey',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ rating: 4 }),
    });

    expect(res.statusCode).toBe(409);
  });

  it('404 when ticket does not exist', async () => {
    const chain = mockDbSelect(undefined);
    chain.executeTakeFirst.mockResolvedValueOnce(undefined);

    const res = await app.inject({
      method: 'POST',
      url: '/api/support/tickets/nonexistent/survey',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ rating: 4 }),
    });

    expect(res.statusCode).toBe(404);
  });
});

describe('GET /api/support/tickets/:ticketId/survey', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/support/tickets/t1/survey' });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns survey when exists', async () => {
    const chain = mockDbSelect({ id: 't1' });
    chain.executeTakeFirst.mockResolvedValueOnce({ id: 't1' }); // ticket exists
    const survey = { id: 'survey-1', rating: 4 };
    mockCsat.getSurveyForTicket.mockResolvedValueOnce(survey);

    const res = await app.inject({
      method: 'GET',
      url: '/api/support/tickets/t1/survey',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });

  it('200 returns null when no survey', async () => {
    const chain = mockDbSelect({ id: 't1' });
    chain.executeTakeFirst.mockResolvedValueOnce({ id: 't1' });
    mockCsat.getSurveyForTicket.mockResolvedValueOnce(null);

    const res = await app.inject({
      method: 'GET',
      url: '/api/support/tickets/t1/survey',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toBeNull();
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// AI ENDPOINTS
// ═══════════════════════════════════════════════════════════════════════════════

describe('POST /api/support/chat/sessions/:id/ai-response', () => {
  it('401 without token', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/support/chat/sessions/s1/ai-response',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Help' }),
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns AI response', async () => {
    const session = { id: 's1', messages: [{ message: 'previous msg', isAdminMessage: false }] };
    mockService.getChatSessionWithMessages.mockResolvedValueOnce(session);

    const res = await app.inject({
      method: 'POST',
      url: '/api/support/chat/sessions/s1/ai-response',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message: 'How do I import donors?' }),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.response).toBeDefined();
  });

  it('404 when session not found', async () => {
    mockService.getChatSessionWithMessages.mockResolvedValueOnce(null);

    const res = await app.inject({
      method: 'POST',
      url: '/api/support/chat/sessions/nonexistent/ai-response',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message: 'Help' }),
    });

    expect(res.statusCode).toBe(404);
  });
});

describe('POST /api/support/ai/suggest-articles', () => {
  it('401 without token', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/support/ai/suggest-articles',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'billing' }),
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns articles', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/support/ai/suggest-articles',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query: 'how to set up billing' }),
    });

    expect(res.statusCode).toBe(200);
  });

  it('200 returns empty array for short query', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/support/ai/suggest-articles',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query: 'ab' }),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toEqual([]);
  });
});

describe('POST /api/support/ai/classify-ticket', () => {
  it('401 without token', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/support/ai/classify-ticket',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Problem', description: 'Cannot login' }),
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns classification', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/support/ai/classify-ticket',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: 'Billing issue', description: 'Cannot see my invoices' }),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.category).toBeDefined();
    expect(body.data.priority).toBeDefined();
  });

  it('200 returns defaults when title/description missing', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/support/ai/classify-ticket',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.category).toBe('other');
    expect(body.data.priority).toBe('medium');
  });
});
