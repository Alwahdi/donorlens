/**
 * Tour Real Integration Tests
 *
 * Tests tour progress, events, checklist, and analytics against real PostgreSQL.
 * All routes require authentication.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildRealTestApp } from '../helpers/server.helper.js';
import { createTestToken } from '../helpers/auth.helper.js';
import { seedFullOrg, truncateAllTables, seedTourProgress } from '../helpers/database.helper.js';

let app: FastifyInstance;
let orgId: string;
let userId: string;
let token: string;

beforeAll(async () => {
  app = await buildRealTestApp();
});

afterAll(async () => {
  await app.close();
});

beforeEach(async () => {
  await truncateAllTables();
  const { org, owner } = await seedFullOrg();
  orgId = org.id;
  userId = owner.id;
  token = createTestToken({ sub: userId, organizationId: orgId, role: 'owner' });
});

const authHeaders = () => ({
  Authorization: `Bearer ${token}`,
  'Content-Type': 'application/json',
});

describe('GET /api/tour/progress', () => {
  it('returns empty/default progress when none exists', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/tour/progress?track=getting-started',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
  });

  it('returns seeded progress', async () => {
    await seedTourProgress(userId, orgId, {
      track: 'getting-started',
      currentStep: 2,
      completedSteps: [0, 1],
      status: 'in_progress',
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/tour/progress?track=getting-started',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toBeDefined();
  });

  it('401 without token', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/tour/progress?track=getting-started',
    });

    expect(res.statusCode).toBe(401);
  });
});

describe('GET /api/tour/progress/all', () => {
  it('returns all progress for the user', async () => {
    await seedTourProgress(userId, orgId, { track: 'getting-started', status: 'in_progress' });
    await seedTourProgress(userId, orgId, { track: 'advanced', status: 'not_started' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/tour/progress/all',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(Array.isArray(body.data)).toBe(true);
    expect(body.data.length).toBeGreaterThanOrEqual(2);
  });
});

describe('PUT /api/tour/progress', () => {
  it('creates or updates progress', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: '/api/tour/progress',
      headers: authHeaders(),
      payload: {
        track: 'getting-started',
        currentStep: 1,
        completedSteps: [0],
        status: 'in_progress',
      },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toBeDefined();

    // Verify via GET
    const getRes = await app.inject({
      method: 'GET',
      url: '/api/tour/progress?track=getting-started',
      headers: authHeaders(),
    });

    expect(getRes.statusCode).toBe(200);
  });
});

describe('POST /api/tour/events', () => {
  it('tracks a tour event', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/tour/events',
      headers: authHeaders(),
      payload: {
        track: 'getting-started',
        eventType: 'step_viewed',
        stepIndex: 0,
        metadata: { source: 'test' },
      },
    });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.data).toBeDefined();
  });
});

describe('GET /api/tour/checklist', () => {
  it('returns setup checklist', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/tour/checklist',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toBeDefined();
  });
});

describe('POST /api/tour/checklist', () => {
  it('completes a checklist item', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/tour/checklist',
      headers: authHeaders(),
      payload: {
        itemKey: 'add_first_contact',
      },
    });

    expect(res.statusCode).toBe(201);
  });
});

describe('GET /api/tour/analytics', () => {
  it('returns analytics for a track', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/tour/analytics?track=getting-started',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toBeDefined();
  });
});
