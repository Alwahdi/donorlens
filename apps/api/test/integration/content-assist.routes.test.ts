/**
 * Content Assist Routes Integration Tests
 *
 * Tests the full HTTP pipeline for /api/ai/content-assist/* using Fastify inject().
 * AI providers, cache, and tenant context are mocked.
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
// Hoisted mocks
// ---------------------------------------------------------------------------
const { mockAnthropic, mockCache } = vi.hoisted(() => {
  const mockAnthropic = {
    complete: vi.fn(),
    completeWithTools: vi.fn(),
  };
  const mockCache = {
    get: vi.fn().mockResolvedValue(null),
    set: vi.fn().mockResolvedValue(undefined),
    delete: vi.fn().mockResolvedValue(undefined),
  };
  return { mockAnthropic, mockCache };
});

vi.mock('../../src/infrastructure/ai/providers/anthropic.js', () => ({
  anthropic: mockAnthropic,
}));

vi.mock('../../src/infrastructure/cache/index.js', () => ({
  cache: mockCache,
}));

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

vi.mock('../../src/infrastructure/ai/pii-scrubber.js', () => ({
  scrub: (text: string) => ({ scrubbed: text, map: new Map() }),
  rehydrate: (text: string) => text,
}));

vi.mock('../../src/infrastructure/observability/logger.js', () => ({
  logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: vi.fn() },
  createServiceLogger: () => ({ warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: vi.fn() }),
}));

vi.mock('../../src/infrastructure/feature-flags/index.js', () => ({
  requireFeatureFlag: () => async () => {},
  checkFeatureFlag: () => async () => {},
  featureFlags: { isEnabled: vi.fn().mockResolvedValue(true) },
  FeatureFlagService: vi.fn(),
}));

vi.mock('../../src/infrastructure/audit/middleware.js', () => ({
  auditLog: () => async () => {},
}));

vi.mock('../../src/infrastructure/http/idempotency.js', () => ({
  requireIdempotencyKey: () => async () => {},
}));

vi.mock('../../src/infrastructure/http/rate-limit-enhanced.js', () => ({
  aiUserRateLimit: {},
}));

vi.mock('../../src/modules/ai/content-assist/stream-handler.js', () => ({
  streamContentAssist: vi.fn(),
}));

import { createAuthMiddleware } from '../../src/infrastructure/auth/middleware.js';
import { DomainError } from '../../src/infrastructure/errors/index.js';
import { contentAssistRoutes } from '../../src/modules/ai/content-assist/routes.js';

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

  await app.register(contentAssistRoutes);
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
// POST /api/ai/content-assist — T1 recipe
// ---------------------------------------------------------------------------
describe('POST /api/ai/content-assist (T1)', () => {
  it('200 returns variants with tier 1 and zero tokens', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/ai/content-assist',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        recipeId: 'branding-thank-you',
        context: { orgName: 'Test Org' },
      }),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.tier).toBe(1);
    expect(body.data.tokensUsed).toBe(0);
    expect(body.data.variants).toBeInstanceOf(Array);
    expect(body.data.variants.length).toBeGreaterThan(0);
    expect(body.data.variants[0]).toContain('Test Org');
  });
});

// ---------------------------------------------------------------------------
// POST /api/ai/content-assist — T2 recipe
// ---------------------------------------------------------------------------
describe('POST /api/ai/content-assist (T2)', () => {
  it('200 returns polished variants via anthropic.complete', async () => {
    mockAnthropic.complete.mockResolvedValue('A compelling campaign to save the whales.');

    const res = await app.inject({
      method: 'POST',
      url: '/api/ai/content-assist',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        recipeId: 'campaign-description',
        context: { name: 'Save the Whales' },
        tone: 'warm',
        variants: 1,
      }),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.tier).toBe(2);
    expect(body.data.variants).toHaveLength(1);
    expect(body.data.variants[0]).toBe('A compelling campaign to save the whales.');
    expect(mockAnthropic.complete).toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// POST /api/ai/content-assist — unknown recipe
// ---------------------------------------------------------------------------
describe('POST /api/ai/content-assist (errors)', () => {
  it('404 for unknown recipe', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/ai/content-assist',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        recipeId: 'non-existent-recipe',
        context: {},
      }),
    });

    expect(res.statusCode).toBe(404);
    const body = res.json();
    expect(body.error.message).toContain('non-existent-recipe');
  });

  it('422 when required context is missing', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/ai/content-assist',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        recipeId: 'branding-receipt',
        context: { orgName: 'Test' },
      }),
    });

    expect(res.statusCode).toBe(422);
  });

  it('401 with no auth', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/ai/content-assist',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        recipeId: 'branding-thank-you',
        context: { orgName: 'Test' },
      }),
    });

    expect(res.statusCode).toBe(401);
  });

  it('422 with missing recipeId', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/ai/content-assist',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        context: { orgName: 'Test' },
      }),
    });

    expect(res.statusCode).toBe(422);
  });

  it('422 with empty recipeId', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/ai/content-assist',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        recipeId: '',
        context: {},
      }),
    });

    expect(res.statusCode).toBe(422);
  });
});

// ---------------------------------------------------------------------------
// GET /api/ai/content-assist/recipes
// ---------------------------------------------------------------------------
describe('GET /api/ai/content-assist/recipes', () => {
  it('200 returns recipe list with expected fields', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/ai/content-assist/recipes',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toBeInstanceOf(Array);
    expect(body.data.length).toBeGreaterThan(0);

    const recipe = body.data[0];
    expect(recipe).toHaveProperty('id');
    expect(recipe).toHaveProperty('tier');
    expect(recipe).toHaveProperty('label');
    expect(recipe).toHaveProperty('description');
    expect(recipe).toHaveProperty('requiredContext');
    expect(recipe).toHaveProperty('tones');
    expect(recipe).toHaveProperty('cacheable');
    // Should NOT expose template or polishPrompt
    expect(recipe).not.toHaveProperty('template');
    expect(recipe).not.toHaveProperty('polishPrompt');
  });

  it('401 with no auth', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/ai/content-assist/recipes',
    });

    expect(res.statusCode).toBe(401);
  });
});
