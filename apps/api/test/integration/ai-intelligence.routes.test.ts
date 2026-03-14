/**
 * AI Intelligence Routes Integration Tests
 */

import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest';
import Fastify, { FastifyInstance } from 'fastify';
import { createTestToken, createExpiredToken } from '../helpers/auth.helper.js';

vi.mock('../../src/infrastructure/database/kysely.js', () => ({
  db: {},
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

vi.mock('../../src/modules/ai-intelligence/briefing-generator.js', () => ({
  generateBriefing: vi.fn(),
}));

vi.mock('../../src/modules/ai-intelligence/contextual-insights.js', () => ({
  getDonorInsights: vi.fn(),
  getCampaignInsights: vi.fn(),
}));

vi.mock('../../src/modules/ai-intelligence/smart-suggestions.js', () => ({
  getSegmentSuggestions: vi.fn(),
  getEmailSuggestions: vi.fn(),
  getCampaignGoalSuggestion: vi.fn(),
}));

vi.mock('../../src/modules/ai-intelligence/prompt-personalizer.js', () => ({
  getPromptPersonalization: vi.fn(),
}));

vi.mock('../../src/modules/ai-intelligence/preference-learner.js', () => ({
  learnPreferences: vi.fn(),
}));

vi.mock('../../src/modules/ai-intelligence/repositories/preference.repository.js', () => ({
  getPreferences: vi.fn(),
  upsertPreference: vi.fn(),
  deletePreference: vi.fn(),
}));

import { generateBriefing } from '../../src/modules/ai-intelligence/briefing-generator.js';
import {
  getDonorInsights,
  getCampaignInsights,
} from '../../src/modules/ai-intelligence/contextual-insights.js';
import {
  getSegmentSuggestions,
  getEmailSuggestions,
  getCampaignGoalSuggestion,
} from '../../src/modules/ai-intelligence/smart-suggestions.js';
import { getPromptPersonalization } from '../../src/modules/ai-intelligence/prompt-personalizer.js';
import { learnPreferences } from '../../src/modules/ai-intelligence/preference-learner.js';
import * as prefRepo from '../../src/modules/ai-intelligence/repositories/preference.repository.js';
import { createAuthMiddleware } from '../../src/infrastructure/auth/middleware.js';
import { DomainError } from '../../src/infrastructure/errors/index.js';
import { TEST_JWT_SECRET, TEST_JWT_ISSUER } from '../helpers/auth.helper.js';

const mockGenerateBriefing = generateBriefing as ReturnType<typeof vi.fn>;
const mockGetDonorInsights = getDonorInsights as ReturnType<typeof vi.fn>;
const mockGetCampaignInsights = getCampaignInsights as ReturnType<typeof vi.fn>;
const mockGetSegmentSuggestions = getSegmentSuggestions as ReturnType<typeof vi.fn>;
const mockGetEmailSuggestions = getEmailSuggestions as ReturnType<typeof vi.fn>;
const mockGetCampaignGoalSuggestion = getCampaignGoalSuggestion as ReturnType<typeof vi.fn>;
const mockGetPromptPersonalization = getPromptPersonalization as ReturnType<typeof vi.fn>;
const mockLearnPreferences = learnPreferences as ReturnType<typeof vi.fn>;
const mockGetPreferences = prefRepo.getPreferences as ReturnType<typeof vi.fn>;
const mockUpsertPreference = prefRepo.upsertPreference as ReturnType<typeof vi.fn>;
const mockDeletePreference = prefRepo.deletePreference as ReturnType<typeof vi.fn>;

const ORG_ID = 'test-org-id';
const USER_ID = 'user-1';

async function buildLocalTestApp(): Promise<FastifyInstance> {
  const app = Fastify({ logger: false });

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

  const { aiIntelligenceRoutes } = await import('../../src/modules/ai-intelligence/routes.js');
  await app.register(aiIntelligenceRoutes);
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

// =============================================================================
// GET /api/ai/briefing
// =============================================================================

describe('GET /api/ai/briefing', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/ai/briefing' });
    expect(res.statusCode).toBe(401);
  });

  it('401 with expired token', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/ai/briefing',
      headers: { Authorization: `Bearer ${createExpiredToken()}` },
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns daily briefing', async () => {
    const mockBriefing = {
      summary: 'Today you have 5 new donations totaling $2,500.',
      highlights: [{ type: 'donation', message: 'Major gift received' }],
      generatedAt: new Date().toISOString(),
    };
    mockGenerateBriefing.mockResolvedValueOnce(mockBriefing);

    const res = await app.inject({
      method: 'GET',
      url: '/api/ai/briefing',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.summary).toBe(mockBriefing.summary);
    expect(mockGenerateBriefing).toHaveBeenCalledWith(ORG_ID, USER_ID);
  });
});

// =============================================================================
// GET /api/ai/insights/donor/:donorId
// =============================================================================

describe('GET /api/ai/insights/donor/:donorId', () => {
  const donorId = 'donor-123';

  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: `/api/ai/insights/donor/${donorId}` });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns donor insights', async () => {
    const mockInsights = {
      donorId,
      riskScore: 0.2,
      recommendations: ['Send thank-you note', 'Invite to gala'],
    };
    mockGetDonorInsights.mockResolvedValueOnce(mockInsights);

    const res = await app.inject({
      method: 'GET',
      url: `/api/ai/insights/donor/${donorId}`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.donorId).toBe(donorId);
    expect(mockGetDonorInsights).toHaveBeenCalledWith(ORG_ID, donorId);
  });
});

// =============================================================================
// GET /api/ai/insights/campaign/:campaignId
// =============================================================================

describe('GET /api/ai/insights/campaign/:campaignId', () => {
  const campaignId = 'campaign-456';

  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: `/api/ai/insights/campaign/${campaignId}` });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns campaign insights', async () => {
    const mockInsights = {
      campaignId,
      performanceScore: 0.85,
      suggestions: ['Increase social media outreach'],
    };
    mockGetCampaignInsights.mockResolvedValueOnce(mockInsights);

    const res = await app.inject({
      method: 'GET',
      url: `/api/ai/insights/campaign/${campaignId}`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.campaignId).toBe(campaignId);
    expect(mockGetCampaignInsights).toHaveBeenCalledWith(ORG_ID, campaignId);
  });
});

// =============================================================================
// GET /api/ai/suggest/segments
// =============================================================================

describe('GET /api/ai/suggest/segments', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/ai/suggest/segments' });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns segment suggestions', async () => {
    const mockSuggestions = [
      { name: 'High-value recurring', criteria: { minAmount: 500 } },
      { name: 'Lapsed donors', criteria: { daysSinceLastGift: 365 } },
    ];
    mockGetSegmentSuggestions.mockResolvedValueOnce(mockSuggestions);

    const res = await app.inject({
      method: 'GET',
      url: '/api/ai/suggest/segments',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(2);
    expect(mockGetSegmentSuggestions).toHaveBeenCalledWith(ORG_ID);
  });
});

// =============================================================================
// GET /api/ai/suggest/email
// =============================================================================

describe('GET /api/ai/suggest/email', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/ai/suggest/email' });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns email suggestions', async () => {
    const mockSuggestions = {
      subject: 'Thank you for your generous support',
      body: 'Dear donor, ...',
    };
    mockGetEmailSuggestions.mockResolvedValueOnce(mockSuggestions);

    const res = await app.inject({
      method: 'GET',
      url: '/api/ai/suggest/email?campaignId=c1&segmentId=s1',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.subject).toBeDefined();
    expect(mockGetEmailSuggestions).toHaveBeenCalledWith(ORG_ID, {
      campaignId: 'c1',
      segmentId: 's1',
    });
  });

  it('200 returns email suggestions without query params', async () => {
    const mockSuggestions = { subject: 'General appeal', body: '...' };
    mockGetEmailSuggestions.mockResolvedValueOnce(mockSuggestions);

    const res = await app.inject({
      method: 'GET',
      url: '/api/ai/suggest/email',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(mockGetEmailSuggestions).toHaveBeenCalledWith(ORG_ID, {
      campaignId: undefined,
      segmentId: undefined,
    });
  });
});

// =============================================================================
// GET /api/ai/suggest/campaign-goal
// =============================================================================

describe('GET /api/ai/suggest/campaign-goal', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/ai/suggest/campaign-goal' });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns campaign goal suggestion', async () => {
    const mockSuggestion = {
      suggestedGoal: 50000,
      reasoning: 'Based on historical performance...',
    };
    mockGetCampaignGoalSuggestion.mockResolvedValueOnce(mockSuggestion);

    const res = await app.inject({
      method: 'GET',
      url: '/api/ai/suggest/campaign-goal',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.suggestedGoal).toBe(50000);
    expect(mockGetCampaignGoalSuggestion).toHaveBeenCalledWith(ORG_ID);
  });
});

// =============================================================================
// GET /api/ai/preferences
// =============================================================================

describe('GET /api/ai/preferences', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/ai/preferences' });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns preferences', async () => {
    const mockPrefs = [
      { preferenceKey: 'tone', value: { style: 'formal' }, source: 'manual', confidence: 1.0 },
      { preferenceKey: 'language', value: { code: 'en' }, source: 'learned', confidence: 0.9 },
    ];
    mockGetPreferences.mockResolvedValueOnce(mockPrefs);

    const res = await app.inject({
      method: 'GET',
      url: '/api/ai/preferences',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(2);
    expect(mockGetPreferences).toHaveBeenCalledWith(ORG_ID);
  });

  it('200 returns empty array when no preferences', async () => {
    mockGetPreferences.mockResolvedValueOnce([]);

    const res = await app.inject({
      method: 'GET',
      url: '/api/ai/preferences',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(0);
  });
});

// =============================================================================
// PUT /api/ai/preferences/:key
// =============================================================================

describe('PUT /api/ai/preferences/:key', () => {
  it('401 without token', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: '/api/ai/preferences/tone',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: { style: 'casual' } }),
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 upserts preference', async () => {
    const mockPref = {
      preferenceKey: 'tone',
      value: { style: 'casual' },
      source: 'manual',
      confidence: 1.0,
    };
    mockUpsertPreference.mockResolvedValueOnce(mockPref);

    const res = await app.inject({
      method: 'PUT',
      url: '/api/ai/preferences/tone',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ value: { style: 'casual' } }),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.preferenceKey).toBe('tone');
    expect(mockUpsertPreference).toHaveBeenCalledWith(
      ORG_ID,
      'tone',
      { style: 'casual' },
      'manual',
      1.0
    );
  });

  it('422 rejects invalid body (missing value)', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: '/api/ai/preferences/tone',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ invalid: 'data' }),
    });

    expect(res.statusCode).toBe(422);
  });
});

// =============================================================================
// DELETE /api/ai/preferences/:key
// =============================================================================

describe('DELETE /api/ai/preferences/:key', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'DELETE', url: '/api/ai/preferences/tone' });
    expect(res.statusCode).toBe(401);
  });

  it('204 deletes preference', async () => {
    mockDeletePreference.mockResolvedValueOnce(undefined);

    const res = await app.inject({
      method: 'DELETE',
      url: '/api/ai/preferences/tone',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(204);
    expect(mockDeletePreference).toHaveBeenCalledWith(ORG_ID, 'tone');
  });
});

// =============================================================================
// POST /api/ai/preferences/learn
// =============================================================================

describe('POST /api/ai/preferences/learn', () => {
  it('401 without token', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/ai/preferences/learn',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 triggers preference learning', async () => {
    const mockResult = { learned: 3, updated: 1, skipped: 0 };
    mockLearnPreferences.mockResolvedValueOnce(mockResult);

    const res = await app.inject({
      method: 'POST',
      url: '/api/ai/preferences/learn',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.learned).toBe(3);
    expect(mockLearnPreferences).toHaveBeenCalledWith(ORG_ID);
  });
});

// =============================================================================
// GET /api/ai/personalization
// =============================================================================

describe('GET /api/ai/personalization', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/ai/personalization' });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns personalization data', async () => {
    const mockPersonalization = {
      tone: 'formal',
      language: 'en',
      donorSegmentPreferences: { focus: 'major-gifts' },
    };
    mockGetPromptPersonalization.mockResolvedValueOnce(mockPersonalization);

    const res = await app.inject({
      method: 'GET',
      url: '/api/ai/personalization',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.personalization).toBeDefined();
    expect(body.data.personalization.tone).toBe('formal');
    expect(mockGetPromptPersonalization).toHaveBeenCalledWith(ORG_ID);
  });
});
