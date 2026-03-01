/**
 * Communications Routes Integration Tests
 */

import { describe, it, expect, vi, beforeAll, beforeEach, afterAll } from 'vitest';
import { FastifyInstance } from 'fastify';
import { createTestToken, createExpiredToken } from '../helpers/auth.helper.js';
import {
  NotFoundError,
  BadRequestError,
} from '../../src/infrastructure/errors/index.js';

vi.mock('../../src/modules/communications/service.js', () => ({
  communicationService: {
    listCampaigns: vi.fn(),
    getCampaign: vi.fn(),
    createCampaign: vi.fn(),
    updateCampaign: vi.fn(),
    deleteCampaign: vi.fn(),
    sendCampaign: vi.fn(),
    getCampaignStats: vi.fn(),
    getContactCommunications: vi.fn(),
  },
}));

vi.mock('../../src/modules/communications/webhook.js', () => ({
  handleSendGridWebhook: async () => ({ status: 'ok' }),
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

import { communicationService } from '../../src/modules/communications/service.js';
import { buildTestApp } from '../helpers/server.helper.js';

const mockService = communicationService as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'test-org-id';
const CAMPAIGN_ID = 'campaign-uuid-123';
const CONTACT_ID = 'contact-uuid-456';

const mockCampaign = {
  id: CAMPAIGN_ID,
  organizationId: ORG_ID,
  name: 'Year-End Appeal',
  subject: 'Your impact this year',
  status: 'draft',
  recipientCount: 0,
};

const mockStats = {
  recipientCount: 500,
  sentCount: 495,
  openCount: 200,
  clickCount: 50,
  bounceCount: 5,
  unsubscribeCount: 2,
  openRate: 40.4,
  clickRate: 10.1,
  bounceRate: 1.01,
};

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildTestApp();
});

afterAll(async () => {
  await app.close();
});

beforeEach(() => {
  vi.clearAllMocks();
});

const ownerToken = () => createTestToken({ sub: 'user-1', organizationId: ORG_ID, role: 'owner' });
const viewerToken = () =>
  createTestToken({ sub: 'user-2', organizationId: ORG_ID, role: 'viewer' });

// ---------------------------------------------------------------------------
// GET /api/communications/campaigns
// ---------------------------------------------------------------------------
describe('GET /api/communications/campaigns', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/communications/campaigns' });
    expect(res.statusCode).toBe(401);
  });

  it('401 with expired token', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/communications/campaigns',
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
      url: '/api/communications/campaigns',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data[0].id).toBe(CAMPAIGN_ID);
    expect(res.json().meta.total).toBe(1);
  });

  it('200 with status filter', async () => {
    const page = {
      data: [],
      pagination: { total: 0, page: 1, limit: 20, totalPages: 0 },
    };
    mockService.listCampaigns.mockResolvedValueOnce(page);

    const res = await app.inject({
      method: 'GET',
      url: '/api/communications/campaigns?status=sent',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });
});

// ---------------------------------------------------------------------------
// GET /api/communications/campaigns/:id
// ---------------------------------------------------------------------------
describe('GET /api/communications/campaigns/:id', () => {
  it('401 without token', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/api/communications/campaigns/${CAMPAIGN_ID}`,
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns campaign', async () => {
    mockService.getCampaign.mockResolvedValueOnce(mockCampaign);

    const res = await app.inject({
      method: 'GET',
      url: `/api/communications/campaigns/${CAMPAIGN_ID}`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.id).toBe(CAMPAIGN_ID);
  });

  it('404 for unknown campaign', async () => {
    mockService.getCampaign.mockRejectedValueOnce(
      new NotFoundError('Campaign not found', 'CAMPAIGN_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'GET',
      url: '/api/communications/campaigns/nonexistent',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// POST /api/communications/campaigns
// ---------------------------------------------------------------------------
describe('POST /api/communications/campaigns', () => {
  it('403 with viewer role', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/communications/campaigns',
      headers: { Authorization: `Bearer ${viewerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test', subject: 'Test', html_content: '<p>Hi</p>' }),
    });
    expect(res.statusCode).toBe(403);
  });

  it('201 with owner token and valid body', async () => {
    mockService.createCampaign.mockResolvedValueOnce(mockCampaign);

    const res = await app.inject({
      method: 'POST',
      url: '/api/communications/campaigns',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Year-End Appeal',
        subject: 'Your impact this year',
        html_content: '<h1>Thank you</h1><p>Your donations made a difference.</p>',
      }),
    });

    expect(res.statusCode).toBe(201);
  });

  it('422 with missing name', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/communications/campaigns',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ subject: 'Test', html_content: '<p>Hi</p>' }),
    });

    expect(res.statusCode).toBe(422);
  });

  it('422 with missing subject', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/communications/campaigns',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test', html_content: '<p>Hi</p>' }),
    });

    expect(res.statusCode).toBe(422);
  });

  it('422 with missing html_content', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/communications/campaigns',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test', subject: 'Test' }),
    });

    expect(res.statusCode).toBe(422);
  });
});

// ---------------------------------------------------------------------------
// PUT /api/communications/campaigns/:id
// ---------------------------------------------------------------------------
describe('PUT /api/communications/campaigns/:id', () => {
  it('403 with viewer role', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: `/api/communications/campaigns/${CAMPAIGN_ID}`,
      headers: { Authorization: `Bearer ${viewerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Updated' }),
    });
    expect(res.statusCode).toBe(403);
  });

  it('200 with owner token', async () => {
    mockService.updateCampaign.mockResolvedValueOnce({ ...mockCampaign, name: 'Updated' });

    const res = await app.inject({
      method: 'PUT',
      url: `/api/communications/campaigns/${CAMPAIGN_ID}`,
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Updated' }),
    });

    expect(res.statusCode).toBe(200);
  });

  it('404 for unknown campaign', async () => {
    mockService.updateCampaign.mockRejectedValueOnce(
      new NotFoundError('Campaign not found', 'CAMPAIGN_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'PUT',
      url: '/api/communications/campaigns/nonexistent',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Updated' }),
    });

    expect(res.statusCode).toBe(404);
  });

  it('400 for non-editable campaign', async () => {
    mockService.updateCampaign.mockRejectedValueOnce(
      new BadRequestError(
        'Only draft or scheduled campaigns can be updated',
        'CAMPAIGN_NOT_EDITABLE'
      )
    );

    const res = await app.inject({
      method: 'PUT',
      url: `/api/communications/campaigns/${CAMPAIGN_ID}`,
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Updated' }),
    });

    expect(res.statusCode).toBe(400);
  });
});

// ---------------------------------------------------------------------------
// DELETE /api/communications/campaigns/:id
// ---------------------------------------------------------------------------
describe('DELETE /api/communications/campaigns/:id', () => {
  it('403 with viewer role', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: `/api/communications/campaigns/${CAMPAIGN_ID}`,
      headers: { Authorization: `Bearer ${viewerToken()}` },
    });
    expect(res.statusCode).toBe(403);
  });

  it('204 with owner token', async () => {
    mockService.deleteCampaign.mockResolvedValueOnce(undefined);

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/communications/campaigns/${CAMPAIGN_ID}`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(204);
  });

  it('404 for unknown campaign', async () => {
    mockService.deleteCampaign.mockRejectedValueOnce(
      new NotFoundError('Campaign not found', 'CAMPAIGN_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'DELETE',
      url: '/api/communications/campaigns/nonexistent',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });

  it('400 for campaign currently sending', async () => {
    mockService.deleteCampaign.mockRejectedValueOnce(
      new BadRequestError(
        'Cannot delete a campaign that is currently sending',
        'CAMPAIGN_SENDING'
      )
    );

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/communications/campaigns/${CAMPAIGN_ID}`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(400);
  });
});

// ---------------------------------------------------------------------------
// POST /api/communications/campaigns/:id/send
// ---------------------------------------------------------------------------
describe('POST /api/communications/campaigns/:id/send', () => {
  it('403 with viewer role', async () => {
    const res = await app.inject({
      method: 'POST',
      url: `/api/communications/campaigns/${CAMPAIGN_ID}/send`,
      headers: { Authorization: `Bearer ${viewerToken()}` },
    });
    expect(res.statusCode).toBe(403);
  });

  it('201 sends campaign', async () => {
    mockService.sendCampaign.mockResolvedValueOnce({
      campaignId: CAMPAIGN_ID,
      recipientCount: 100,
      status: 'sending',
    });

    const res = await app.inject({
      method: 'POST',
      url: `/api/communications/campaigns/${CAMPAIGN_ID}/send`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(201);
  });

  it('400 for non-sendable campaign', async () => {
    mockService.sendCampaign.mockRejectedValueOnce(
      new BadRequestError(
        'Campaign must be in draft or scheduled status to send',
        'CAMPAIGN_NOT_SENDABLE'
      )
    );

    const res = await app.inject({
      method: 'POST',
      url: `/api/communications/campaigns/${CAMPAIGN_ID}/send`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(400);
  });

  it('400 when no segment assigned', async () => {
    mockService.sendCampaign.mockRejectedValueOnce(
      new BadRequestError('Campaign must have a segment assigned', 'NO_SEGMENT')
    );

    const res = await app.inject({
      method: 'POST',
      url: `/api/communications/campaigns/${CAMPAIGN_ID}/send`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(400);
  });
});

// ---------------------------------------------------------------------------
// GET /api/communications/campaigns/:id/stats
// ---------------------------------------------------------------------------
describe('GET /api/communications/campaigns/:id/stats', () => {
  it('401 without token', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/api/communications/campaigns/${CAMPAIGN_ID}/stats`,
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns campaign stats', async () => {
    mockService.getCampaignStats.mockResolvedValueOnce(mockStats);

    const res = await app.inject({
      method: 'GET',
      url: `/api/communications/campaigns/${CAMPAIGN_ID}/stats`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.recipientCount).toBe(500);
  });

  it('404 for unknown campaign stats', async () => {
    mockService.getCampaignStats.mockRejectedValueOnce(
      new NotFoundError('Campaign not found', 'CAMPAIGN_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'GET',
      url: '/api/communications/campaigns/nonexistent/stats',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// GET /api/contacts/:id/communications
// ---------------------------------------------------------------------------
describe('GET /api/contacts/:id/communications', () => {
  it('401 without token', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/api/contacts/${CONTACT_ID}/communications`,
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns contact communications', async () => {
    mockService.getContactCommunications.mockResolvedValueOnce([
      { id: 'send-1', campaignId: CAMPAIGN_ID, status: 'delivered' },
    ]);

    const res = await app.inject({
      method: 'GET',
      url: `/api/contacts/${CONTACT_ID}/communications`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });

  it('200 returns empty array for contact with no history', async () => {
    mockService.getContactCommunications.mockResolvedValueOnce([]);

    const res = await app.inject({
      method: 'GET',
      url: `/api/contacts/${CONTACT_ID}/communications`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// Cross-org isolation
// ---------------------------------------------------------------------------
describe('Communications cross-org isolation', () => {
  it('404 for campaign from different org', async () => {
    mockService.getCampaign.mockRejectedValueOnce(
      new NotFoundError('Campaign not found', 'CAMPAIGN_NOT_FOUND')
    );

    const crossOrgToken = createTestToken({
      sub: 'user-3',
      organizationId: 'other-org',
      role: 'owner',
    });

    const res = await app.inject({
      method: 'GET',
      url: `/api/communications/campaigns/${CAMPAIGN_ID}`,
      headers: { Authorization: `Bearer ${crossOrgToken}` },
    });

    expect(res.statusCode).toBe(404);
  });
});
