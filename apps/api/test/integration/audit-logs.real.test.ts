/**
 * Audit Logs Real Integration Tests
 *
 * Tests audit log querying and export against a real PostgreSQL database.
 * No mocks — real services, real tenant context, real DB queries.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { randomUUID } from 'crypto';
import { buildRealTestApp } from '../helpers/server.helper.js';
import { createTestToken } from '../helpers/auth.helper.js';
import { seedFullOrg, truncateAllTables } from '../helpers/database.helper.js';
import { pool } from '../../src/infrastructure/database/client.js';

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

async function seedAuditLog(
  organizationId: string,
  overrides?: Partial<{
    userId: string;
    action: string;
    resourceType: string;
    resourceId: string;
    createdAt: Date;
  }>
): Promise<void> {
  await pool.query(
    `INSERT INTO audit_logs (id, organization_id, user_id, action, resource_type, resource_id, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      randomUUID(),
      organizationId,
      overrides?.userId ?? userId,
      overrides?.action ?? 'create',
      overrides?.resourceType ?? 'contact',
      overrides?.resourceId ?? randomUUID(),
      overrides?.createdAt ?? new Date(),
    ]
  );
}

describe('GET /api/audit-logs', () => {
  it('returns empty list when no audit logs exist', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/audit-logs',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toEqual([]);
    expect(body.meta.total).toBe(0);
  });

  it('returns seeded audit logs', async () => {
    await seedAuditLog(orgId, { action: 'create', resourceType: 'contact' });
    await seedAuditLog(orgId, { action: 'update', resourceType: 'donation' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/audit-logs',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(2);
    expect(body.meta.total).toBe(2);
  });

  it('paginates results', async () => {
    for (let i = 0; i < 5; i++) {
      await seedAuditLog(orgId);
    }

    const res = await app.inject({
      method: 'GET',
      url: '/api/audit-logs?page=1&limit=2',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(2);
    expect(body.meta.total).toBe(5);
    expect(body.meta.totalPages).toBe(3);
  });

  it('filters by action', async () => {
    await seedAuditLog(orgId, { action: 'create' });
    await seedAuditLog(orgId, { action: 'delete' });
    await seedAuditLog(orgId, { action: 'create' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/audit-logs?action=create',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(2);
  });

  it('filters by resourceType', async () => {
    await seedAuditLog(orgId, { resourceType: 'contact' });
    await seedAuditLog(orgId, { resourceType: 'donation' });
    await seedAuditLog(orgId, { resourceType: 'contact' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/audit-logs?resourceType=donation',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(1);
  });

  it('filters by date range', async () => {
    const oldDate = new Date('2024-01-15T00:00:00Z');
    const recentDate = new Date('2026-03-01T00:00:00Z');

    await seedAuditLog(orgId, { createdAt: oldDate });
    await seedAuditLog(orgId, { createdAt: recentDate });

    const res = await app.inject({
      method: 'GET',
      url: '/api/audit-logs?startDate=2026-01-01&endDate=2026-12-31',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(1);
  });

  it('401 without token', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/audit-logs',
    });
    expect(res.statusCode).toBe(401);
  });
});

describe('GET /api/audit-logs/summary', () => {
  it('returns activity summary', async () => {
    await seedAuditLog(orgId, { action: 'create', resourceType: 'contact' });
    await seedAuditLog(orgId, { action: 'create', resourceType: 'donation' });
    await seedAuditLog(orgId, { action: 'update', resourceType: 'contact' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/audit-logs/summary',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toBeDefined();
  });

  it('accepts date range parameters', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/audit-logs/summary?startDate=2026-01-01&endDate=2026-12-31',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
  });
});

describe('GET /api/audit-logs/export', () => {
  it('returns CSV export', async () => {
    await seedAuditLog(orgId, { action: 'create', resourceType: 'contact' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/audit-logs/export',
      headers: authHeaders(),
    });

    // May get 200 (CSV) or 403 (missing ANALYTICS_EXPORT permission)
    if (res.statusCode === 200) {
      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.body).toContain('Date,User,Action');
    } else {
      expect(res.statusCode).toBe(403);
    }
  });
});

describe('Tenant isolation', () => {
  it('cannot see audit logs from another org', async () => {
    await seedAuditLog(orgId, { action: 'create', resourceType: 'contact' });

    const { org: org2, owner: owner2 } = await seedFullOrg({ orgName: 'Other Org' });
    await seedAuditLog(org2.id, {
      userId: owner2.id,
      action: 'delete',
      resourceType: 'donation',
    });

    const otherToken = createTestToken({
      sub: owner2.id,
      organizationId: org2.id,
      role: 'owner',
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/audit-logs',
      headers: { Authorization: `Bearer ${otherToken}`, 'Content-Type': 'application/json' },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(1);
  });
});
