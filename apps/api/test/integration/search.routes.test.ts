/**
 * Semantic Search Routes Integration Tests
 *
 * Tests the full HTTP pipeline for /api/search/semantic using Fastify inject().
 * Embeddings service is mocked — no real vector DB or OpenAI calls.
 * Builds a local test app since semanticSearchRoutes are not in the shared buildTestApp.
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
const { mockEmbeddingsService } = vi.hoisted(() => {
  const mockEmbeddingsService = {
    embed: vi.fn(),
    findSimilar: vi.fn(),
  };
  return { mockEmbeddingsService };
});

vi.mock('../../src/infrastructure/ai/embeddings.js', () => ({
  embeddingsService: mockEmbeddingsService,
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
import { semanticSearchRoutes } from '../../src/modules/search/semantic.js';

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

  await app.register(semanticSearchRoutes);
  await app.ready();
  return app;
}

// ---------------------------------------------------------------------------
// Test setup
// ---------------------------------------------------------------------------
const ORG_ID = 'test-org-id';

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
// POST /api/search/semantic
// ---------------------------------------------------------------------------
describe('POST /api/search/semantic', () => {
  it('401 with no auth', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/search/semantic',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'major donors', type: 'contact' }),
    });

    expect(res.statusCode).toBe(401);
  });

  it('200 with valid contact search', async () => {
    const mockEmbedding = { embedding: [0.1, 0.2, 0.3], tokens: 5 };
    const mockResults = [
      { id: 'contact-1', similarity: 0.95, data: { firstName: 'Jane', lastName: 'Doe' } },
      { id: 'contact-2', similarity: 0.82, data: { firstName: 'John', lastName: 'Smith' } },
    ];

    mockEmbeddingsService.embed.mockResolvedValueOnce(mockEmbedding);
    mockEmbeddingsService.findSimilar.mockResolvedValueOnce(mockResults);

    const res = await app.inject({
      method: 'POST',
      url: '/api/search/semantic',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query: 'major donors', type: 'contact' }),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(2);
    expect(body.data[0].similarity).toBe(0.95);
    expect(mockEmbeddingsService.findSimilar).toHaveBeenCalledWith(
      'contact_embeddings',
      mockEmbedding.embedding,
      10, // default limit
      0.7 // default threshold
    );
  });

  it('422 with missing query', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/search/semantic',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ type: 'contact' }),
    });

    expect(res.statusCode).toBe(422);
  });

  it('422 with invalid type', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/search/semantic',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query: 'donors', type: 'invalid' }),
    });

    expect(res.statusCode).toBe(422);
  });

  it('200 with campaign search', async () => {
    const mockEmbedding = { embedding: [0.4, 0.5, 0.6], tokens: 3 };
    const mockResults = [{ id: 'campaign-1', similarity: 0.88, data: { name: 'Year-End Appeal' } }];

    mockEmbeddingsService.embed.mockResolvedValueOnce(mockEmbedding);
    mockEmbeddingsService.findSimilar.mockResolvedValueOnce(mockResults);

    const res = await app.inject({
      method: 'POST',
      url: '/api/search/semantic',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query: 'fundraising appeals', type: 'campaign' }),
    });

    expect(res.statusCode).toBe(200);
    expect(mockEmbeddingsService.findSimilar).toHaveBeenCalledWith(
      'campaign_embeddings',
      mockEmbedding.embedding,
      10,
      0.7
    );
  });

  it('200 with custom limit and threshold', async () => {
    const mockEmbedding = { embedding: [0.1, 0.2], tokens: 2 };
    mockEmbeddingsService.embed.mockResolvedValueOnce(mockEmbedding);
    mockEmbeddingsService.findSimilar.mockResolvedValueOnce([]);

    const res = await app.inject({
      method: 'POST',
      url: '/api/search/semantic',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query: 'test', type: 'contact', limit: 5, threshold: 0.9 }),
    });

    expect(res.statusCode).toBe(200);
    expect(mockEmbeddingsService.findSimilar).toHaveBeenCalledWith(
      'contact_embeddings',
      mockEmbedding.embedding,
      5,
      0.9
    );
  });

  it('401 with expired token', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/search/semantic',
      headers: {
        Authorization: `Bearer ${createExpiredToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query: 'donors', type: 'contact' }),
    });

    expect(res.statusCode).toBe(401);
  });

  it('422 with empty query string', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/search/semantic',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query: '', type: 'contact' }),
    });

    expect(res.statusCode).toBe(422);
  });
});
