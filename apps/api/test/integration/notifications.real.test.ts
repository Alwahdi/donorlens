/**
 * Notifications Real Integration Tests
 *
 * Tests notification CRUD, settings, preferences, and channels against a real PostgreSQL database.
 * No mocks — real services, real tenant context, real DB queries.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildRealTestApp } from '../helpers/server.helper.js';
import { createTestToken } from '../helpers/auth.helper.js';
import { seedFullOrg, truncateAllTables, seedNotification } from '../helpers/database.helper.js';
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

// =============================================================================
// Notification List & Count
// =============================================================================

describe('GET /api/notifications', () => {
  it('returns empty list when no notifications exist', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/notifications',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toEqual([]);
  });

  it('returns seeded notifications for user', async () => {
    await seedNotification(orgId, { userId, title: 'Donation received', category: 'donations' });
    await seedNotification(orgId, { userId, title: 'New contact', category: 'contacts' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/notifications',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.length).toBeGreaterThanOrEqual(2);
  });

  it('filters by category', async () => {
    await seedNotification(orgId, { userId, title: 'Donation 1', category: 'donations' });
    await seedNotification(orgId, { userId, title: 'Task 1', category: 'tasks' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/notifications?category=donations',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.every((n: any) => n.category === 'donations')).toBe(true);
  });
});

describe('GET /api/notifications/unread-count', () => {
  it('returns accurate unread count', async () => {
    await seedNotification(orgId, { userId, title: 'Unread 1', read: false });
    await seedNotification(orgId, { userId, title: 'Unread 2', read: false });
    await seedNotification(orgId, { userId, title: 'Read 1', read: true });

    const res = await app.inject({
      method: 'GET',
      url: '/api/notifications/unread-count',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.count).toBe(2);
  });
});

// =============================================================================
// Mark Read & Delete
// =============================================================================

describe('PATCH /api/notifications/:id/read', () => {
  it('marks a notification as read', async () => {
    const notif = await seedNotification(orgId, { userId, read: false });

    const res = await app.inject({
      method: 'PATCH',
      url: `/api/notifications/${notif.id}/read`,
      headers: authHeaders(),
      payload: {},
    });

    expect(res.statusCode).toBe(200);

    const dbCheck = await pool.query('SELECT read FROM notifications WHERE id = $1', [notif.id]);
    expect(dbCheck.rows[0].read).toBe(true);
  });
});

describe('PATCH /api/notifications/read-all', () => {
  it('marks all notifications as read for user', async () => {
    await seedNotification(orgId, { userId, read: false });
    await seedNotification(orgId, { userId, read: false });

    const res = await app.inject({
      method: 'PATCH',
      url: '/api/notifications/read-all',
      headers: authHeaders(),
      payload: {},
    });

    expect(res.statusCode).toBe(200);

    const countRes = await app.inject({
      method: 'GET',
      url: '/api/notifications/unread-count',
      headers: authHeaders(),
    });
    expect(countRes.json().data.count).toBe(0);
  });
});

describe('DELETE /api/notifications/:id', () => {
  it('deletes a notification', async () => {
    const notif = await seedNotification(orgId, { userId });

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/notifications/${notif.id}`,
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(204);

    const dbCheck = await pool.query('SELECT id FROM notifications WHERE id = $1', [notif.id]);
    expect(dbCheck.rows).toHaveLength(0);
  });
});

// =============================================================================
// Settings
// =============================================================================

describe('Notification settings CRUD', () => {
  it('gets default settings and updates them', async () => {
    const getRes = await app.inject({
      method: 'GET',
      url: '/api/notifications/settings',
      headers: authHeaders(),
    });
    expect(getRes.statusCode).toBe(200);

    const putRes = await app.inject({
      method: 'PUT',
      url: '/api/notifications/settings',
      headers: authHeaders(),
      payload: {
        soundEnabled: false,
        quietHoursEnabled: true,
        quietStart: '22:00',
        quietEnd: '08:00',
        digestFrequency: 'daily',
      },
    });
    expect(putRes.statusCode).toBe(200);
    const settings = putRes.json().data;
    expect(settings.soundEnabled).toBe(false);
    expect(settings.quietHoursEnabled).toBe(true);
    expect(settings.digestFrequency).toBe('daily');
  });
});

// =============================================================================
// Preferences
// =============================================================================

describe('Notification preferences CRUD', () => {
  it('gets and updates per-category preferences', async () => {
    const getRes = await app.inject({
      method: 'GET',
      url: '/api/notifications/preferences',
      headers: authHeaders(),
    });
    expect(getRes.statusCode).toBe(200);

    const putRes = await app.inject({
      method: 'PUT',
      url: '/api/notifications/preferences',
      headers: authHeaders(),
      payload: [
        { category: 'donations', inApp: true, email: false },
        { category: 'tasks', inApp: true, email: true },
      ],
    });
    expect(putRes.statusCode).toBe(200);
  });
});

// =============================================================================
// Channels
// =============================================================================

describe('Notification channels CRUD', () => {
  it('lists empty channels initially', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/notifications/channels',
      headers: authHeaders(),
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().data).toEqual([]);
  });

  it('creates, updates, and deletes a channel', async () => {
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/notifications/channels',
      headers: authHeaders(),
      payload: {
        type: 'slack',
        name: 'Donations Slack',
        config: { webhookUrl: 'https://hooks.slack.com/test' },
        categories: ['donations'],
      },
    });
    expect(createRes.statusCode).toBe(201);
    const channel = createRes.json().data;
    expect(channel.name).toBe('Donations Slack');

    const updateRes = await app.inject({
      method: 'PUT',
      url: `/api/notifications/channels/${channel.id}`,
      headers: authHeaders(),
      payload: { name: 'All Slack', categories: ['donations', 'events'] },
    });
    expect(updateRes.statusCode).toBe(200);
    expect(updateRes.json().data.name).toBe('All Slack');

    const deleteRes = await app.inject({
      method: 'DELETE',
      url: `/api/notifications/channels/${channel.id}`,
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(deleteRes.statusCode).toBe(204);
  });
});

// =============================================================================
// Tenant Isolation
// =============================================================================

describe('Tenant isolation', () => {
  it('user cannot see notifications from another org', async () => {
    const { org: org2, owner: owner2 } = await seedFullOrg({ orgName: 'Other Org' });
    await seedNotification(org2.id, { userId: owner2.id, title: 'Other org notif' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/notifications',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.every((n: any) => n.title !== 'Other org notif')).toBe(true);
  });
});
