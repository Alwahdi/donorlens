/**
 * Campaign Routes Integration Tests
 */

import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { FastifyInstance } from 'fastify';
import { createTestToken, createExpiredToken } from '../helpers/auth.helper.js';
import { NotFoundError } from '../../src/infrastructure/errors/index.js';

vi.mock('../../src/modules/campaigns/service.js', () => ({
  campaignService: {
    listCampaigns: vi.fn(),
    getCampaign: vi.fn(),
    createCampaign: vi.fn(),
    updateCampaign: vi.fn(),
    deleteCampaign: vi.fn(),
    getPublicCampaign: vi.fn(),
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

import { campaignService } from '../../src/modules/campaigns/service.js';
import { buildTestApp } from '../helpers/server.helper.js';

const mockService = campaignService as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'test-org-id';
const CAMPAIGN_ID = '00000000-0000-4000-8000-000000000003';
const mockCampaign = {
  id: CAMPAIGN_ID,
  organizationId: ORG_ID,
  name: 'Spring Appeal',
  slug: 'spring-appeal',
  status: 'active',
  goalAmount: 100000,
};

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildTestApp();
});

afterAll(async () => {
  await app.close();
});

const ownerToken = () => createTestToken({ sub: 'user-1', organizationId: ORG_ID, role: 'owner' });
const viewerToken = () =>
  createTestToken({ sub: 'user-2', organizationId: ORG_ID, role: 'viewer' });

describe('GET /api/campaigns', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/campaigns' });
    expect(res.statusCode).toBe(401);
  });

  it('401 with expired token', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/campaigns',
      headers: { Authorization: `Bearer ${createExpiredToken()}` },
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns campaign list', async () => {
    const page = {
      data: [mockCampaign],
      pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
    };
    mockService.listCampaigns.mockResolvedValueOnce(page);

    const res = await app.inject({
      method: 'GET',
      url: '/api/campaigns',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data[0].id).toBe(CAMPAIGN_ID);
  });
});

describe('GET /api/campaigns/:id', () => {
  it('200 returns campaign', async () => {
    mockService.getCampaign.mockResolvedValueOnce(mockCampaign);

    const res = await app.inject({
      method: 'GET',
      url: `/api/campaigns/${CAMPAIGN_ID}`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.slug).toBe('spring-appeal');
  });

  it('404 for unknown campaign', async () => {
    mockService.getCampaign.mockRejectedValueOnce(
      new NotFoundError('Campaign not found', 'CAMPAIGN_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'GET',
      url: '/api/campaigns/00000000-0000-4000-8000-000000000099',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });
});

describe('POST /api/campaigns', () => {
  it('403 with viewer role', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/campaigns',
      headers: { Authorization: `Bearer ${viewerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test', slug: 'test' }),
    });
    expect(res.statusCode).toBe(403);
  });

  it('201 with owner token', async () => {
    mockService.createCampaign.mockResolvedValueOnce(mockCampaign);

    const res = await app.inject({
      method: 'POST',
      url: '/api/campaigns',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Spring Appeal', slug: 'spring-appeal', status: 'draft' }),
    });

    expect(res.statusCode).toBe(201);
  });
});

describe('DELETE /api/campaigns/:id', () => {
  it('403 with viewer role', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: `/api/campaigns/${CAMPAIGN_ID}`,
      headers: { Authorization: `Bearer ${viewerToken()}` },
    });
    expect(res.statusCode).toBe(403);
  });

  it('204 with owner token', async () => {
    mockService.deleteCampaign.mockResolvedValueOnce(undefined);

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/campaigns/${CAMPAIGN_ID}`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(204);
  });
});
