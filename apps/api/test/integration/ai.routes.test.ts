/**
 * AI Routes Integration Tests
 *
 * Tests the full HTTP pipeline for /api/ai/* using Fastify inject().
 * AI providers, conversation service, and feature flags are mocked.
 * Builds a local test app since aiRoutes are not in the shared buildTestApp.
 */

import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest';
import Fastify, { FastifyInstance } from 'fastify';
import {
  createTestToken,
  createExpiredToken,
  TEST_JWT_SECRET,
  TEST_JWT_ISSUER,
} from '../helpers/auth.helper.js';

// ---------------------------------------------------------------------------
// Hoisted mocks (available to vi.mock factories)
// ---------------------------------------------------------------------------
const { mockConversationService, mockAnthropic } = vi.hoisted(() => {
  const mockConversationService = {
    createConversation: vi.fn(),
    getConversation: vi.fn(),
    addMessage: vi.fn(),
    getMessages: vi.fn(),
    listConversations: vi.fn(),
  };
  const mockAnthropic = {
    completeWithTools: vi.fn(),
  };
  return { mockConversationService, mockAnthropic };
});

vi.mock('../../src/infrastructure/ai/conversations.js', () => ({
  conversationService: mockConversationService,
}));

vi.mock('../../src/infrastructure/ai/providers/anthropic.js', () => ({
  anthropic: mockAnthropic,
}));

vi.mock('../../src/infrastructure/ai/tools/index.js', () => ({
  executeToolCall: vi.fn().mockResolvedValue({ result: 'tool-result' }),
  CRM_TOOLS: [
    {
      name: 'search_contacts',
      description: 'Search contacts',
      input_schema: { type: 'object', properties: { query: { type: 'string' } } },
    },
  ],
}));

// Mock stream handler (not tested in route integration tests)
vi.mock('../../src/modules/ai/stream-handler.js', () => ({
  streamHandler: vi.fn(),
}));

// ---------------------------------------------------------------------------
// Mock tenant context
// ---------------------------------------------------------------------------
vi.mock('../../src/infrastructure/tenant/context.js', () => ({
  requireTenantContext: () => async (req: any) => {
    if (!req.user) {
      throw Object.assign(new Error('Auth required'), { statusCode: 401 });
    }
    req.tenant = {
      organizationId: req.user.organizationId || 'test-org-id',
      userId: req.user.id || req.user.sub,
      role: req.user.role || 'owner',
    };
  },
  invalidateOrganizationMembershipCache: vi.fn(),
}));

// ---------------------------------------------------------------------------
// Mock feature flags — always enabled for tests
// ---------------------------------------------------------------------------
vi.mock('../../src/infrastructure/feature-flags/index.js', () => ({
  requireFeatureFlag: () => async () => {},
  checkFeatureFlag: () => async () => {},
  featureFlags: { isEnabled: vi.fn().mockResolvedValue(true) },
  FeatureFlagService: vi.fn(),
}));

// ---------------------------------------------------------------------------
// Mock audit log + idempotency
// ---------------------------------------------------------------------------
vi.mock('../../src/infrastructure/audit/middleware.js', () => ({
  auditLog: () => async () => {},
}));

vi.mock('../../src/infrastructure/http/idempotency.js', () => ({
  requireIdempotencyKey: () => async () => {},
}));

import { createAuthMiddleware } from '../../src/infrastructure/auth/middleware.js';
import { DomainError } from '../../src/infrastructure/errors/index.js';
import { aiRoutes } from '../../src/modules/ai/routes.js';

// ---------------------------------------------------------------------------
// Local test app builder
// ---------------------------------------------------------------------------
const PUBLIC_PATHS = ['/health/live', '/health/ready'];

async function buildLocalTestApp(): Promise<FastifyInstance> {
  const app = Fastify({ logger: false });

  app.addHook(
    'onRequest',
    createAuthMiddleware({
      secret: TEST_JWT_SECRET,
      issuer: TEST_JWT_ISSUER,
      publicPaths: PUBLIC_PATHS,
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

  await app.register(aiRoutes);
  await app.ready();
  return app;
}

// ---------------------------------------------------------------------------
// Test setup
// ---------------------------------------------------------------------------
const ORG_ID = 'test-org-id';
const CONVERSATION_ID = '00000000-0000-4000-8000-000000000001';

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildLocalTestApp();
});

afterAll(async () => {
  await app.close();
});

beforeEach(() => {
  vi.clearAllMocks();
});

function ownerToken() {
  return createTestToken({ sub: 'user-1', organizationId: ORG_ID, role: 'owner' });
}

// ---------------------------------------------------------------------------
// POST /api/ai/chat
// ---------------------------------------------------------------------------
describe('POST /api/ai/chat', () => {
  it('401 with no auth', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/ai/chat',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Hello' }),
    });

    expect(res.statusCode).toBe(401);
  });

  it('200 simple response (no tool calls)', async () => {
    const mockConvo = { id: CONVERSATION_ID, organizationId: ORG_ID, userId: 'user-1' };
    mockConversationService.createConversation.mockResolvedValueOnce(mockConvo);
    mockConversationService.addMessage.mockResolvedValue(undefined);
    mockConversationService.getMessages.mockResolvedValueOnce([{ role: 'user', content: 'Hello' }]);
    mockAnthropic.completeWithTools.mockResolvedValueOnce({
      text: 'Hi there! How can I help?',
      toolCalls: [],
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/ai/chat',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message: 'Hello' }),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.message).toBe('Hi there! How can I help?');
    expect(body.data.conversationId).toBe(CONVERSATION_ID);
  });

  it('200 with tool calls', async () => {
    const mockConvo = { id: CONVERSATION_ID, organizationId: ORG_ID, userId: 'user-1' };
    mockConversationService.createConversation.mockResolvedValueOnce(mockConvo);
    mockConversationService.addMessage.mockResolvedValue(undefined);
    mockConversationService.getMessages.mockResolvedValueOnce([
      { role: 'user', content: 'Find donors named Smith' },
    ]);

    // First round: tool call
    mockAnthropic.completeWithTools
      .mockResolvedValueOnce({
        text: '',
        toolCalls: [{ id: 'tc_1', name: 'search_contacts', parameters: { query: 'Smith' } }],
      })
      // Second round: final answer
      .mockResolvedValueOnce({
        text: 'I found 3 donors named Smith.',
        toolCalls: [],
      });

    const res = await app.inject({
      method: 'POST',
      url: '/api/ai/chat',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message: 'Find donors named Smith' }),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.message).toBe('I found 3 donors named Smith.');
    expect(body.data.toolCalls).toHaveLength(1);
  });

  it('404 when existing conversation not found', async () => {
    mockConversationService.getConversation.mockResolvedValueOnce(null);

    const res = await app.inject({
      method: 'POST',
      url: '/api/ai/chat',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: 'Continue',
        conversationId: '00000000-0000-0000-0000-000000000000',
      }),
    });

    expect(res.statusCode).toBe(404);
  });

  it('422 with empty message', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/ai/chat',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message: '' }),
    });

    expect(res.statusCode).toBe(422);
  });

  it('401 with expired token', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/ai/chat',
      headers: {
        Authorization: `Bearer ${createExpiredToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message: 'Hello' }),
    });

    expect(res.statusCode).toBe(401);
  });

  it('200 continues existing conversation', async () => {
    const mockConvo = { id: CONVERSATION_ID, organizationId: ORG_ID, userId: 'user-1' };
    mockConversationService.getConversation.mockResolvedValueOnce(mockConvo);
    mockConversationService.addMessage.mockResolvedValue(undefined);
    mockConversationService.getMessages.mockResolvedValueOnce([
      { role: 'user', content: 'Previous message' },
      { role: 'assistant', content: 'Previous response' },
      { role: 'user', content: 'Follow up' },
    ]);
    mockAnthropic.completeWithTools.mockResolvedValueOnce({
      text: 'Continued response.',
      toolCalls: [],
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/ai/chat',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: 'Follow up',
        conversationId: CONVERSATION_ID,
      }),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.conversationId).toBe(CONVERSATION_ID);
    expect(mockConversationService.getConversation).toHaveBeenCalledWith(CONVERSATION_ID);
  });
});

// ---------------------------------------------------------------------------
// GET /api/ai/conversations
// ---------------------------------------------------------------------------
describe('GET /api/ai/conversations', () => {
  it('401 with no auth', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/ai/conversations',
    });

    expect(res.statusCode).toBe(401);
  });

  it('200 returns conversation list', async () => {
    mockConversationService.listConversations.mockResolvedValueOnce([
      { id: CONVERSATION_ID, title: 'Test Chat', createdAt: new Date().toISOString() },
      { id: 'conv-2', title: 'Another Chat', createdAt: new Date().toISOString() },
    ]);

    const res = await app.inject({
      method: 'GET',
      url: '/api/ai/conversations',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(2);
  });

  it('200 with custom limit query param', async () => {
    mockConversationService.listConversations.mockResolvedValueOnce([]);

    const res = await app.inject({
      method: 'GET',
      url: '/api/ai/conversations?limit=5',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(mockConversationService.listConversations).toHaveBeenCalledWith(ORG_ID, 'user-1', 5);
  });
});

// ---------------------------------------------------------------------------
// GET /api/ai/conversations/:id/messages
// ---------------------------------------------------------------------------
describe('GET /api/ai/conversations/:id/messages', () => {
  it('401 with no auth', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/api/ai/conversations/${CONVERSATION_ID}/messages`,
    });

    expect(res.statusCode).toBe(401);
  });

  it('200 returns messages for own conversation', async () => {
    mockConversationService.getConversation.mockResolvedValueOnce({
      id: CONVERSATION_ID,
      organizationId: ORG_ID,
      userId: 'user-1',
    });
    mockConversationService.getMessages.mockResolvedValueOnce([
      { id: 'msg-1', role: 'user', content: 'Hello' },
      { id: 'msg-2', role: 'assistant', content: 'Hi there!' },
    ]);

    const res = await app.inject({
      method: 'GET',
      url: `/api/ai/conversations/${CONVERSATION_ID}/messages`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(2);
  });

  it('403 for cross-org conversation', async () => {
    mockConversationService.getConversation.mockResolvedValueOnce({
      id: CONVERSATION_ID,
      organizationId: 'other-org-id',
      userId: 'other-user',
    });

    const res = await app.inject({
      method: 'GET',
      url: `/api/ai/conversations/${CONVERSATION_ID}/messages`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(403);
  });

  it('403 when conversation not found (null)', async () => {
    mockConversationService.getConversation.mockResolvedValueOnce(null);

    const res = await app.inject({
      method: 'GET',
      url: `/api/ai/conversations/${CONVERSATION_ID}/messages`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(403);
  });

  it('401 with expired token', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/api/ai/conversations/${CONVERSATION_ID}/messages`,
      headers: { Authorization: `Bearer ${createExpiredToken()}` },
    });

    expect(res.statusCode).toBe(401);
  });
});
