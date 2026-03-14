/**
 * AI Analytics Routes Integration Tests
 */

import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest';
import Fastify, { FastifyInstance } from 'fastify';
import {
  createTestToken,
  createExpiredToken,
  TEST_JWT_SECRET,
  TEST_JWT_ISSUER,
} from '../helpers/auth.helper.js';
import { createAuthMiddleware } from '../../src/infrastructure/auth/middleware.js';
import { DomainError } from '../../src/infrastructure/errors/index.js';

vi.mock('../../src/infrastructure/database/kysely.js', () => ({
  db: {},
}));

vi.mock('../../src/infrastructure/database/client.js', () => ({
  pool: {
    query: vi.fn(),
  },
}));

vi.mock('../../src/infrastructure/cache/redis.js', () => ({
  cache: {
    getOrSet: vi.fn((_key: string, factory: () => Promise<any>) => factory()),
    get: vi.fn(),
    set: vi.fn(),
    delete: vi.fn(),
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

vi.mock('../../src/modules/ai-analytics/repositories/feedback.repository.js', () => ({
  insertFeedback: vi.fn(),
  getFeedbackByMessage: vi.fn(),
  deleteFeedback: vi.fn(),
  getFeedbackMetrics: vi.fn(),
}));

vi.mock('../../src/modules/ai-analytics/repositories/experiment.repository.js', () => ({
  createExperiment: vi.fn(),
  getExperimentById: vi.fn(),
  listExperiments: vi.fn(),
  getRunningExperiments: vi.fn(),
  updateExperiment: vi.fn(),
  deleteExperiment: vi.fn(),
  getAssignment: vi.fn(),
  createAssignment: vi.fn(),
  getVariantCounts: vi.fn(),
}));

vi.mock('../../src/modules/ai-analytics/repositories/attribution.repository.js', () => ({
  insertAttribution: vi.fn(),
  getAttributionMetrics: vi.fn(),
  getOverviewRevenue: vi.fn(),
}));

vi.mock('../../src/modules/ai-analytics/repositories/telemetry.repository.js', () => ({
  insertTelemetry: vi.fn(),
  getToolMetrics: vi.fn(),
  getRecentByUser: vi.fn(),
  getTotalCalls: vi.fn(),
  getUsageAnalytics: vi.fn(),
  getDailyUsage: vi.fn(),
}));

import * as feedbackRepo from '../../src/modules/ai-analytics/repositories/feedback.repository.js';
import * as experimentRepo from '../../src/modules/ai-analytics/repositories/experiment.repository.js';
import * as attributionRepo from '../../src/modules/ai-analytics/repositories/attribution.repository.js';
import * as telemetryRepo from '../../src/modules/ai-analytics/repositories/telemetry.repository.js';
import { pool } from '../../src/infrastructure/database/client.js';
import { aiAnalyticsRoutes } from '../../src/modules/ai-analytics/routes.js';

const mockFeedbackRepo = feedbackRepo as {
  [K in keyof typeof feedbackRepo]: ReturnType<typeof vi.fn>;
};
const mockExperimentRepo = experimentRepo as {
  [K in keyof typeof experimentRepo]: ReturnType<typeof vi.fn>;
};
const mockAttributionRepo = attributionRepo as {
  [K in keyof typeof attributionRepo]: ReturnType<typeof vi.fn>;
};
const mockTelemetryRepo = telemetryRepo as {
  [K in keyof typeof telemetryRepo]: ReturnType<typeof vi.fn>;
};
const mockPool = pool as { query: ReturnType<typeof vi.fn> };

const ORG_ID = 'test-org-id';
const USER_ID = 'user-1';

const PUBLIC_PATHS = ['/api/auth/login', '/api/auth/register', '/api/auth/refresh'];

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

  await app.register(aiAnalyticsRoutes);
  await app.ready();
  return app;
}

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

const ownerToken = () => createTestToken({ sub: USER_ID, organizationId: ORG_ID, role: 'owner' });

const validFeedbackBody = {
  messageId: '00000000-0000-0000-0000-000000000001',
  conversationId: '00000000-0000-0000-0000-000000000002',
  rating: 1,
  comment: 'Great response',
};

const validExperimentBody = {
  name: 'Test Experiment',
  description: 'A/B test for prompts',
  experimentType: 'prompt',
  variants: [
    { id: 'control', name: 'Control', weight: 50, config: {} },
    {
      id: 'treatment',
      name: 'Treatment',
      weight: 50,
      config: { systemPromptSuffix: 'Be concise.' },
    },
  ],
  minSampleSize: 100,
  confidenceLevel: 0.95,
};

// ─── Feedback ─────────────────────────────────────────────────────────────────

describe('POST /api/ai/feedback', () => {
  it('returns 401 without auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/api/ai/feedback' });
    expect(res.statusCode).toBe(401);
  });

  it('returns 201 with valid body', async () => {
    const mockResult = {
      id: 'fb-1',
      ...validFeedbackBody,
      userId: USER_ID,
      organizationId: ORG_ID,
    };
    mockFeedbackRepo.insertFeedback.mockResolvedValueOnce(mockResult);

    const res = await app.inject({
      method: 'POST',
      url: '/api/ai/feedback',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(validFeedbackBody),
    });

    expect(res.statusCode).toBe(201);
    expect(res.json().data).toMatchObject({ id: 'fb-1' });
  });

  it('returns 422 with invalid body', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/ai/feedback',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messageId: 'not-uuid', rating: 5 }),
    });

    expect(res.statusCode).toBe(422);
  });
});

describe('GET /api/ai/feedback/:messageId', () => {
  it('returns 200 with feedback', async () => {
    const mockFb = { id: 'fb-1', messageId: validFeedbackBody.messageId, rating: 1 };
    mockFeedbackRepo.getFeedbackByMessage.mockResolvedValueOnce(mockFb);

    const res = await app.inject({
      method: 'GET',
      url: `/api/ai/feedback/${validFeedbackBody.messageId}`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toMatchObject({ id: 'fb-1' });
  });
});

describe('DELETE /api/ai/feedback/:feedbackId', () => {
  it('returns 200 on delete', async () => {
    mockFeedbackRepo.deleteFeedback.mockResolvedValueOnce(undefined);

    const res = await app.inject({
      method: 'DELETE',
      url: '/api/ai/feedback/fb-1',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toMatchObject({ deleted: true });
  });
});

// ─── Experiments ──────────────────────────────────────────────────────────────

describe('GET /api/ai/experiments', () => {
  it('returns 200 with experiment list', async () => {
    const mockList = [{ id: 'exp-1', name: 'Test', status: 'draft' }];
    mockExperimentRepo.listExperiments.mockResolvedValueOnce(mockList);

    const res = await app.inject({
      method: 'GET',
      url: '/api/ai/experiments',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(1);
  });
});

describe('POST /api/ai/experiments', () => {
  it('returns 201 with valid body', async () => {
    const mockExp = {
      id: 'exp-1',
      ...validExperimentBody,
      status: 'draft',
      organizationId: ORG_ID,
    };
    mockExperimentRepo.createExperiment.mockResolvedValueOnce(mockExp);

    const res = await app.inject({
      method: 'POST',
      url: '/api/ai/experiments',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(validExperimentBody),
    });

    expect(res.statusCode).toBe(201);
    expect(res.json().data).toMatchObject({ id: 'exp-1', name: 'Test Experiment' });
  });
});

describe('PATCH /api/ai/experiments/:id', () => {
  it('returns 200 on update', async () => {
    const mockExp = { id: 'exp-1', name: 'Updated', status: 'running' };
    mockExperimentRepo.updateExperiment.mockResolvedValueOnce(mockExp);

    const res = await app.inject({
      method: 'PATCH',
      url: '/api/ai/experiments/exp-1',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'running' }),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toMatchObject({ status: 'running' });
  });
});

describe('GET /api/ai/experiments/:id/results', () => {
  it('returns 200 with results', async () => {
    const mockExp = {
      id: 'exp-1',
      variants: [
        { id: 'control', name: 'Control', weight: 50, config: {} },
        { id: 'treatment', name: 'Treatment', weight: 50, config: {} },
      ],
      minSampleSize: 100,
    };
    mockExperimentRepo.getExperimentById.mockResolvedValueOnce(mockExp);
    mockExperimentRepo.getVariantCounts.mockResolvedValueOnce({ control: 60, treatment: 55 });

    // Mock the db queries for variant feedback/tool/revenue
    const { db } = await import('../../src/infrastructure/database/kysely.js');
    const mockChain = {
      selectFrom: vi.fn().mockReturnThis(),
      innerJoin: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      executeTakeFirst: vi
        .fn()
        .mockResolvedValue({
          score: 4.2,
          successCount: 10,
          total: 12,
          avgDuration: 150,
          revenue: 500,
        }),
    };
    (db as any).selectFrom = vi.fn().mockReturnValue(mockChain);

    const res = await app.inject({
      method: 'GET',
      url: '/api/ai/experiments/exp-1/results',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveProperty('experimentId', 'exp-1');
    expect(res.json().data).toHaveProperty('variants');
  });
});

describe('DELETE /api/ai/experiments/:id', () => {
  it('returns 200 on delete', async () => {
    mockExperimentRepo.deleteExperiment.mockResolvedValueOnce(undefined);

    const res = await app.inject({
      method: 'DELETE',
      url: '/api/ai/experiments/exp-1',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toMatchObject({ deleted: true });
  });
});

// ─── Analytics ────────────────────────────────────────────────────────────────

describe('GET /api/ai/analytics/overview', () => {
  it('returns 200 with overview data', async () => {
    mockTelemetryRepo.getTotalCalls.mockResolvedValueOnce(150);
    mockFeedbackRepo.getFeedbackMetrics.mockResolvedValueOnce({
      avgRating: 0.8,
      totalFeedback: 50,
      positiveCount: 40,
    });
    mockAttributionRepo.getOverviewRevenue.mockResolvedValueOnce({
      direct: 1000,
      assisted: 500,
      influenced: 200,
    });
    mockTelemetryRepo.getToolMetrics.mockResolvedValueOnce([
      { toolName: 'search', totalCalls: 100, successRate: 0.95 },
    ]);

    // Mock conversation count query via db
    const { db } = await import('../../src/infrastructure/database/kysely.js');
    const mockChain = {
      selectFrom: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      executeTakeFirstOrThrow: vi.fn().mockResolvedValue({ count: 25 }),
    };
    (db as any).selectFrom = vi.fn().mockReturnValue(mockChain);

    const res = await app.inject({
      method: 'GET',
      url: '/api/ai/analytics/overview',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveProperty('totalConversations');
    expect(res.json().data).toHaveProperty('attributedRevenue');
  });
});

describe('GET /api/ai/analytics/tools', () => {
  it('returns 200 with tool metrics', async () => {
    mockTelemetryRepo.getToolMetrics.mockResolvedValueOnce([
      { toolName: 'search', totalCalls: 100, successRate: 0.95, avgDurationMs: 200 },
    ]);

    const res = await app.inject({
      method: 'GET',
      url: '/api/ai/analytics/tools',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.json().data)).toBe(true);
  });
});

describe('GET /api/ai/analytics/attribution', () => {
  it('returns 200 with attribution metrics', async () => {
    mockAttributionRepo.getAttributionMetrics.mockResolvedValueOnce([
      { outcomeType: 'donation', count: 10, totalValue: 5000 },
    ]);

    const res = await app.inject({
      method: 'GET',
      url: '/api/ai/analytics/attribution',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.json().data)).toBe(true);
  });
});

describe('GET /api/ai/analytics/feedback', () => {
  it('returns 200 with feedback metrics', async () => {
    mockFeedbackRepo.getFeedbackMetrics.mockResolvedValueOnce({
      avgRating: 0.75,
      totalFeedback: 100,
      positiveCount: 75,
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/ai/analytics/feedback',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveProperty('totalFeedback');
  });
});

// ─── Usage Analytics ──────────────────────────────────────────────────────────

describe('GET /api/ai/analytics/usage', () => {
  it('returns 200 with usage data', async () => {
    mockPool.query
      .mockResolvedValueOnce({
        rows: [
          { tokens_used: '10000', cost_usd: '0.50', token_limit: '500000', requests_count: '100' },
        ],
      })
      .mockResolvedValueOnce({
        rows: [
          {
            model_name: 'claude-3',
            model_tier: 'standard',
            total_input: '5000',
            total_output: '5000',
            total_cost: '0.50',
            request_count: '100',
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [{ user_id: USER_ID, tokens_used: '8000', requests_count: '80' }],
      })
      .mockResolvedValueOnce({ rows: [{ count: '100' }] });

    const res = await app.inject({
      method: 'GET',
      url: '/api/ai/analytics/usage',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const data = res.json().data;
    expect(data).toHaveProperty('tokensUsed', 10000);
    expect(data).toHaveProperty('tokenLimit', 500000);
    expect(data).toHaveProperty('modelBreakdown');
    expect(data).toHaveProperty('topUsers');
  });
});

describe('GET /api/ai/analytics/usage/daily', () => {
  it('returns 200 with daily usage data', async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          day: '2026-03-13',
          total_input: '3000',
          total_output: '2000',
          total_cost: '0.25',
          request_count: '50',
          unique_users: '5',
        },
        {
          day: '2026-03-14',
          total_input: '4000',
          total_output: '3000',
          total_cost: '0.35',
          request_count: '60',
          unique_users: '6',
        },
      ],
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/ai/analytics/usage/daily?days=7',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const data = res.json().data;
    expect(data).toHaveProperty('days', 7);
    expect(data).toHaveProperty('daily');
    expect(data.daily).toHaveLength(2);
  });
});
