/**
 * Reports Routes Integration Tests
 * Tests the full HTTP pipeline for /api/reports using Fastify inject().
 */

import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import {
  createTestToken,
  createExpiredToken,
  TEST_JWT_SECRET,
  TEST_JWT_ISSUER,
} from '../helpers/auth.helper.js';
import { createAuthMiddleware } from '../../src/infrastructure/auth/middleware.js';
import { DomainError } from '../../src/infrastructure/errors/index.js';

vi.mock('../../src/modules/reports/service.js', () => ({
  reportService: {
    enqueueReport: vi.fn(),
    getRunWithResult: vi.fn(),
    listRuns: vi.fn(),
    getExport: vi.fn(),
    listDefinitions: vi.fn(),
    createDefinition: vi.fn(),
    deleteDefinition: vi.fn(),
    listSchedules: vi.fn(),
    createSchedule: vi.fn(),
    deleteSchedule: vi.fn(),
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

import { reportService } from '../../src/modules/reports/service.js';
import { reportRoutes } from '../../src/modules/reports/index.js';

const mockService = reportService as Record<string, ReturnType<typeof vi.fn>>;
const ORG_ID = 'test-org-id';

let app: FastifyInstance;

async function buildReportsTestApp() {
  const a = Fastify({ logger: false });
  a.addHook(
    'onRequest',
    createAuthMiddleware({
      secret: TEST_JWT_SECRET,
      issuer: TEST_JWT_ISSUER,
      publicPaths: [],
    })
  );
  a.setErrorHandler((error, _request, reply) => {
    if (DomainError.isDomainError(error)) {
      return reply
        .status((error as DomainError).statusCode)
        .send((error as DomainError).toResponse());
    }
    if (error.name === 'ZodError' || (error as any).issues) {
      return reply
        .status(422)
        .send({ error: { message: 'Validation failed', issues: (error as any).issues } });
    }
    const statusCode = (error as any).statusCode;
    if (statusCode && statusCode >= 400 && statusCode < 500) {
      return reply.status(statusCode).send({ error: { message: error.message } });
    }
    return reply.status(500).send({ error: { message: error.message } });
  });
  await a.register(reportRoutes);
  await a.ready();
  return a;
}

describe('Reports Routes', () => {
  const token = createTestToken();
  const headers = { Authorization: `Bearer ${token}` };

  beforeAll(async () => {
    app = await buildReportsTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  // ── POST /api/reports/run ──────────────────────────────────────────────────

  describe('POST /api/reports/run', () => {
    it('201 enqueues a report run', async () => {
      mockService.enqueueReport.mockResolvedValue({
        id: 'run-1',
        status: 'pending',
        reportType: 'top_donors',
      });
      const res = await app.inject({
        method: 'POST',
        url: '/api/reports/run',
        headers,
        payload: { reportType: 'top_donors', parameters: {} },
      });
      expect(res.statusCode).toBe(201);
      const body = JSON.parse(res.body);
      expect(body.data.runId).toBe('run-1');
      expect(body.data.status).toBe('pending');
    });

    it('401 without auth', async () => {
      const res = await app.inject({ method: 'POST', url: '/api/reports/run', payload: {} });
      expect(res.statusCode).toBe(401);
    });
  });

  // ── GET /api/reports/runs/:runId ───────────────────────────────────────────

  describe('GET /api/reports/runs/:runId', () => {
    it('200 returns run details', async () => {
      mockService.getRunWithResult.mockResolvedValue({ id: 'run-1', status: 'completed' });
      const res = await app.inject({
        method: 'GET',
        url: '/api/reports/runs/run-1',
        headers,
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.data.id).toBe('run-1');
    });
  });

  // ── GET /api/reports/runs ──────────────────────────────────────────────────

  describe('GET /api/reports/runs', () => {
    it('200 returns paginated runs', async () => {
      mockService.listRuns.mockResolvedValue({
        data: [{ id: 'run-1' }],
        pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
      });
      const res = await app.inject({ method: 'GET', url: '/api/reports/runs', headers });
      expect(res.statusCode).toBe(200);
    });
  });

  // ── GET /api/reports/runs/:runId/download ──────────────────────────────────

  describe('GET /api/reports/runs/:runId/download', () => {
    it('200 returns CSV buffer', async () => {
      mockService.getExport.mockResolvedValue({
        buffer: Buffer.from('col1,col2\n1,2'),
        contentType: 'text/csv',
        filename: 'donorLens-report-abc.csv',
      });
      const res = await app.inject({
        method: 'GET',
        url: '/api/reports/runs/run-1/download?format=csv',
        headers,
      });
      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toBe('text/csv');
    });
  });

  // ── GET /api/reports ───────────────────────────────────────────────────────

  describe('GET /api/reports', () => {
    it('200 returns paginated definitions', async () => {
      mockService.listDefinitions.mockResolvedValue({
        data: [],
        pagination: { total: 0, page: 1, limit: 20, totalPages: 0 },
      });
      const res = await app.inject({ method: 'GET', url: '/api/reports', headers });
      expect(res.statusCode).toBe(200);
    });
  });

  // ── POST /api/reports ──────────────────────────────────────────────────────

  describe('POST /api/reports', () => {
    it('201 creates a report definition', async () => {
      mockService.createDefinition.mockResolvedValue({ id: 'def-1', name: 'My Report' });
      const res = await app.inject({
        method: 'POST',
        url: '/api/reports',
        headers,
        payload: { name: 'My Report', reportType: 'top_donors' },
      });
      expect(res.statusCode).toBe(201);
    });
  });

  // ── DELETE /api/reports/:id ────────────────────────────────────────────────

  describe('DELETE /api/reports/:id', () => {
    it('204 soft-deletes a definition', async () => {
      mockService.deleteDefinition.mockResolvedValue(undefined);
      const res = await app.inject({
        method: 'DELETE',
        url: '/api/reports/def-1',
        headers,
      });
      expect(res.statusCode).toBe(204);
    });
  });

  // ── Schedules ──────────────────────────────────────────────────────────────

  describe('GET /api/reports/schedules', () => {
    it('200 returns schedules', async () => {
      mockService.listSchedules.mockResolvedValue([]);
      const res = await app.inject({ method: 'GET', url: '/api/reports/schedules', headers });
      expect(res.statusCode).toBe(200);
    });
  });

  describe('POST /api/reports/schedules', () => {
    it('201 creates a schedule', async () => {
      mockService.createSchedule.mockResolvedValue({ id: 'sched-1' });
      const res = await app.inject({
        method: 'POST',
        url: '/api/reports/schedules',
        headers,
        payload: {
          definitionId: '00000000-0000-0000-0000-000000000001',
          name: 'Weekly',
          cronExpression: '0 9 * * 1',
          timezone: 'America/New_York',
          formats: ['csv'],
          recipientEmails: ['test@example.com'],
        },
      });
      expect(res.statusCode).toBe(201);
    });
  });

  describe('DELETE /api/reports/schedules/:id', () => {
    it('204 deactivates a schedule', async () => {
      mockService.deleteSchedule.mockResolvedValue(undefined);
      const res = await app.inject({
        method: 'DELETE',
        url: '/api/reports/schedules/sched-1',
        headers,
      });
      expect(res.statusCode).toBe(204);
    });
  });

  // ── Auth tests ─────────────────────────────────────────────────────────────

  describe('Auth', () => {
    it('401 for all endpoints without token', async () => {
      const endpoints = [
        { method: 'GET' as const, url: '/api/reports' },
        { method: 'POST' as const, url: '/api/reports/run' },
        { method: 'GET' as const, url: '/api/reports/runs' },
        { method: 'GET' as const, url: '/api/reports/schedules' },
      ];
      for (const ep of endpoints) {
        const res = await app.inject(ep);
        expect(res.statusCode).toBe(401);
      }
    });

    it('401 for expired token', async () => {
      const expiredToken = createExpiredToken();
      const res = await app.inject({
        method: 'GET',
        url: '/api/reports',
        headers: { Authorization: `Bearer ${expiredToken}` },
      });
      expect(res.statusCode).toBe(401);
    });
  });
});
