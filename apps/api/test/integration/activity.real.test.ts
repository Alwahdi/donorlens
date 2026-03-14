/**
 * Activity Real Integration Tests
 *
 * Tests activity feed endpoint (backed by audit_logs) against real PostgreSQL.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { randomUUID } from 'crypto';
import { FastifyInstance } from 'fastify';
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

async function insertAuditLog(
  overrides?: Partial<{
    action: string;
    entityType: string;
    entityId: string;
  }>
) {
  const id = randomUUID();
  await pool.query(
    `INSERT INTO audit_logs (id, organization_id, user_id, action, entity_type, entity_id, changes, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())`,
    [
      id,
      orgId,
      userId,
      overrides?.action ?? 'create',
      overrides?.entityType ?? 'contact',
      overrides?.entityId ?? randomUUID(),
      '{}',
    ]
  );
  return id;
}

describe('GET /api/activity', () => {
  it('returns audit log entries', async () => {
    await insertAuditLog({ action: 'create', entityType: 'contact' });
    await insertAuditLog({ action: 'update', entityType: 'contact' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/activity',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.length).toBeGreaterThanOrEqual(2);
  });

  it('filters by resourceType', async () => {
    await insertAuditLog({ action: 'create', entityType: 'contact' });
    await insertAuditLog({ action: 'create', entityType: 'donation' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/activity?resourceType=donation',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.every((e: any) => e.resourceType === 'donation')).toBe(true);
  });

  it('respects limit parameter', async () => {
    for (let i = 0; i < 5; i++) {
      await insertAuditLog();
    }

    const res = await app.inject({
      method: 'GET',
      url: '/api/activity?limit=2',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.length).toBeLessThanOrEqual(2);
  });

  it('returns empty when no activity exists', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/activity',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(0);
  });

  it('401 without token', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/activity',
    });

    expect(res.statusCode).toBe(401);
  });
});
