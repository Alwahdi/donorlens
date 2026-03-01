/**
 * Ontology Routes Integration Tests (mocked service)
 */

import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest';
import Fastify, { FastifyInstance } from 'fastify';
import { createTestToken, createExpiredToken, TEST_JWT_SECRET, TEST_JWT_ISSUER } from '../helpers/auth.helper.js';

vi.mock('../../src/infrastructure/ontology/ontology-service.js', () => ({
  ontologyService: {
    getEntityRelationships: vi.fn(),
    getEntitySignals: vi.fn(),
    getEntityProfile: vi.fn(),
    getSignalLeaderboard: vi.fn(),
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
}));

vi.mock('../../src/infrastructure/audit/middleware.js', () => ({
  auditLog: () => async () => {},
}));

vi.mock('../../src/infrastructure/http/idempotency.js', () => ({
  requireIdempotencyKey: () => async () => {},
}));

import { ontologyService } from '../../src/infrastructure/ontology/ontology-service.js';
import { createAuthMiddleware } from '../../src/infrastructure/auth/middleware.js';
import { DomainError } from '../../src/infrastructure/errors/index.js';
import { ontologyRoutes } from '../../src/infrastructure/ontology/routes.js';

const mockGetRelationships = ontologyService.getEntityRelationships as ReturnType<typeof vi.fn>;
const mockGetSignals = ontologyService.getEntitySignals as ReturnType<typeof vi.fn>;
const mockGetProfile = ontologyService.getEntityProfile as ReturnType<typeof vi.fn>;
const mockGetLeaderboard = ontologyService.getSignalLeaderboard as ReturnType<typeof vi.fn>;

const TEST_UUID = '00000000-0000-4000-8000-000000000001';
const ORG_ID = 'test-org-id';

const ownerToken = () => createTestToken({ sub: 'user-1', organizationId: ORG_ID, role: 'owner' });
const viewerToken = () => createTestToken({ sub: 'user-2', organizationId: ORG_ID, role: 'viewer' });

const mockRelationships = [
  {
    id: 'rel-1',
    organizationId: ORG_ID,
    sourceType: 'person',
    sourceId: 'c-1',
    targetType: 'gift',
    targetId: 'd-1',
    relationshipType: 'GAVE',
    strength: 1.0,
    properties: {},
    startedAt: '2024-01-01',
    endedAt: null,
    lastActivityAt: '2024-06-01',
    createdAt: '2024-01-01',
  },
];

const mockSignals = [
  {
    id: 'sig-1',
    organizationId: ORG_ID,
    entityType: 'person',
    entityId: 'c-1',
    signalName: 'giving_score',
    signalValue: 7.5,
    signalMetadata: { recencyDays: 30, frequency: 5, monetary: 1000 },
    computedAt: '2024-06-01',
    expiresAt: null,
  },
];

const mockProfile = {
  entityType: 'person',
  entityId: 'c-1',
  relationships: mockRelationships,
  signals: mockSignals,
};

const mockLeaderboard = {
  data: mockSignals,
  meta: { total: 1, page: 1, limit: 50, totalPages: 1 },
};

async function buildOntologyTestApp(): Promise<FastifyInstance> {
  const app = Fastify({ logger: false });
  app.addHook(
    'onRequest',
    createAuthMiddleware({
      secret: TEST_JWT_SECRET,
      issuer: TEST_JWT_ISSUER,
      publicPaths: [],
    })
  );
  app.setErrorHandler((error, _req, reply) => {
    if (DomainError.isDomainError(error)) {
      const de = error as DomainError;
      return reply.status(de.statusCode).send(de.toResponse());
    }
    if (error.name === 'ZodError' || (error as any).issues) {
      return reply
        .status(422)
        .send({ error: { message: 'Validation', code: 'VALIDATION_ERROR', issues: (error as any).issues } });
    }
    const sc = (error as any).statusCode;
    if (sc && sc >= 400 && sc < 500) {
      return reply.status(sc).send({ error: { message: error.message } });
    }
    return reply.status(500).send({ error: { message: error.message } });
  });
  await app.register(ontologyRoutes);
  await app.ready();
  return app;
}

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildOntologyTestApp();
});

afterAll(async () => {
  await app.close();
});

beforeEach(() => {
  vi.clearAllMocks();
});

// =============================================================================
// GET /api/ontology/entities/:entityType/:entityId/relationships
// =============================================================================

describe('GET /api/ontology/entities/:entityType/:entityId/relationships', () => {
  const url = `/api/ontology/entities/person/${TEST_UUID}/relationships`;

  it('returns 401 without auth token', async () => {
    const res = await app.inject({ method: 'GET', url });
    expect(res.statusCode).toBe(401);
  });

  it('returns 401 with expired token', async () => {
    const res = await app.inject({
      method: 'GET',
      url,
      headers: { Authorization: `Bearer ${createExpiredToken()}` },
    });
    expect(res.statusCode).toBe(401);
  });

  it('returns 200 with relationships data', async () => {
    mockGetRelationships.mockResolvedValueOnce(mockRelationships);

    const res = await app.inject({
      method: 'GET',
      url,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data).toEqual(mockRelationships);
    expect(mockGetRelationships).toHaveBeenCalledWith(ORG_ID, 'person', TEST_UUID, {
      activeOnly: true,
      direction: 'both',
      page: 1,
      limit: 50,
    });
  });

  it('returns 200 for viewer role', async () => {
    mockGetRelationships.mockResolvedValueOnce(mockRelationships);

    const res = await app.inject({
      method: 'GET',
      url,
      headers: { Authorization: `Bearer ${viewerToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });

  it('parses query params correctly', async () => {
    mockGetRelationships.mockResolvedValueOnce([]);

    const res = await app.inject({
      method: 'GET',
      url: `${url}?activeOnly=false&direction=source&page=2&limit=10&relationshipType=GAVE`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(mockGetRelationships).toHaveBeenCalledWith(ORG_ID, 'person', TEST_UUID, {
      relationshipType: 'GAVE',
      activeOnly: false,
      direction: 'source',
      page: 2,
      limit: 10,
    });
  });

  it('returns 422 for invalid entityId (not UUID)', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/ontology/entities/person/not-a-uuid/relationships',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(422);
  });
});

// =============================================================================
// GET /api/ontology/entities/:entityType/:entityId/signals
// =============================================================================

describe('GET /api/ontology/entities/:entityType/:entityId/signals', () => {
  const url = `/api/ontology/entities/person/${TEST_UUID}/signals`;

  it('returns 401 without auth token', async () => {
    const res = await app.inject({ method: 'GET', url });
    expect(res.statusCode).toBe(401);
  });

  it('returns 401 with expired token', async () => {
    const res = await app.inject({
      method: 'GET',
      url,
      headers: { Authorization: `Bearer ${createExpiredToken()}` },
    });
    expect(res.statusCode).toBe(401);
  });

  it('returns 200 with signals data', async () => {
    mockGetSignals.mockResolvedValueOnce(mockSignals);

    const res = await app.inject({
      method: 'GET',
      url,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data).toEqual(mockSignals);
    expect(mockGetSignals).toHaveBeenCalledWith(ORG_ID, 'person', TEST_UUID);
  });

  it('returns 200 for viewer role', async () => {
    mockGetSignals.mockResolvedValueOnce(mockSignals);

    const res = await app.inject({
      method: 'GET',
      url,
      headers: { Authorization: `Bearer ${viewerToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });

  it('returns 422 for invalid entityId (not UUID)', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/ontology/entities/person/bad-id/signals',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(422);
  });
});

// =============================================================================
// GET /api/ontology/entities/:entityType/:entityId/profile
// =============================================================================

describe('GET /api/ontology/entities/:entityType/:entityId/profile', () => {
  const url = `/api/ontology/entities/person/${TEST_UUID}/profile`;

  it('returns 401 without auth token', async () => {
    const res = await app.inject({ method: 'GET', url });
    expect(res.statusCode).toBe(401);
  });

  it('returns 401 with expired token', async () => {
    const res = await app.inject({
      method: 'GET',
      url,
      headers: { Authorization: `Bearer ${createExpiredToken()}` },
    });
    expect(res.statusCode).toBe(401);
  });

  it('returns 200 with profile data', async () => {
    mockGetProfile.mockResolvedValueOnce(mockProfile);

    const res = await app.inject({
      method: 'GET',
      url,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data).toEqual(mockProfile);
    expect(mockGetProfile).toHaveBeenCalledWith(ORG_ID, 'person', TEST_UUID);
  });

  it('returns 200 for viewer role', async () => {
    mockGetProfile.mockResolvedValueOnce(mockProfile);

    const res = await app.inject({
      method: 'GET',
      url,
      headers: { Authorization: `Bearer ${viewerToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });

  it('returns 422 for invalid entityId (not UUID)', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/ontology/entities/person/xyz/profile',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(422);
  });
});

// =============================================================================
// GET /api/ontology/signals/:signalName/leaderboard
// =============================================================================

describe('GET /api/ontology/signals/:signalName/leaderboard', () => {
  const url = '/api/ontology/signals/giving_score/leaderboard';

  it('returns 401 without auth token', async () => {
    const res = await app.inject({ method: 'GET', url });
    expect(res.statusCode).toBe(401);
  });

  it('returns 401 with expired token', async () => {
    const res = await app.inject({
      method: 'GET',
      url,
      headers: { Authorization: `Bearer ${createExpiredToken()}` },
    });
    expect(res.statusCode).toBe(401);
  });

  it('returns 200 with paginated leaderboard data', async () => {
    mockGetLeaderboard.mockResolvedValueOnce(mockLeaderboard);

    const res = await app.inject({
      method: 'GET',
      url,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data).toEqual(mockLeaderboard.data);
    expect(body.meta).toEqual(mockLeaderboard.meta);
    expect(mockGetLeaderboard).toHaveBeenCalledWith(ORG_ID, 'giving_score', {
      page: 1,
      limit: 50,
    });
  });

  it('returns 200 for viewer role', async () => {
    mockGetLeaderboard.mockResolvedValueOnce(mockLeaderboard);

    const res = await app.inject({
      method: 'GET',
      url,
      headers: { Authorization: `Bearer ${viewerToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });

  it('parses query params correctly', async () => {
    mockGetLeaderboard.mockResolvedValueOnce({ data: [], meta: { total: 0, page: 3, limit: 25, totalPages: 0 } });

    const res = await app.inject({
      method: 'GET',
      url: `${url}?entityType=person&page=3&limit=25`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(mockGetLeaderboard).toHaveBeenCalledWith(ORG_ID, 'giving_score', {
      entityType: 'person',
      page: 3,
      limit: 25,
    });
  });

  it('returns empty leaderboard when no data exists', async () => {
    mockGetLeaderboard.mockResolvedValueOnce({ data: [], meta: { total: 0, page: 1, limit: 50, totalPages: 0 } });

    const res = await app.inject({
      method: 'GET',
      url,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toEqual([]);
    expect(body.meta.total).toBe(0);
  });
});
