/**
 * Tasks Real Integration Tests
 *
 * Tests task CRUD, completion, contact-linked tasks, pagination, and tenant isolation
 * against real PostgreSQL.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildRealTestApp } from '../helpers/server.helper.js';
import { createTestToken } from '../helpers/auth.helper.js';
import {
  seedFullOrg,
  truncateAllTables,
  seedTask,
  seedContact,
} from '../helpers/database.helper.js';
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

describe('GET /api/tasks', () => {
  it('returns empty list when no tasks exist', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/tasks',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toEqual([]);
    expect(body.meta.total).toBe(0);
  });

  it('returns seeded tasks', async () => {
    await seedTask(orgId, userId, { title: 'Follow up with donor' });
    await seedTask(orgId, userId, { title: 'Send thank you letter' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/tasks',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(2);
    expect(body.meta.total).toBe(2);
  });

  it('filters by status', async () => {
    await seedTask(orgId, userId, { title: 'Open task', status: 'open' });
    await seedTask(orgId, userId, { title: 'Done task', status: 'completed' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/tasks?status=open',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0].title).toBe('Open task');
  });

  it('filters by priority', async () => {
    await seedTask(orgId, userId, { title: 'Urgent', priority: 'urgent' });
    await seedTask(orgId, userId, { title: 'Low', priority: 'low' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/tasks?priority=urgent',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(1);
    expect(res.json().data[0].title).toBe('Urgent');
  });

  it('paginates results', async () => {
    for (let i = 0; i < 5; i++) {
      await seedTask(orgId, userId, { title: `Task ${i}` });
    }

    const res = await app.inject({
      method: 'GET',
      url: '/api/tasks?page=1&limit=2',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(2);
    expect(body.meta.total).toBe(5);
    expect(body.meta.totalPages).toBe(3);
  });

  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/tasks' });
    expect(res.statusCode).toBe(401);
  });
});

describe('POST /api/tasks', () => {
  it('creates a task and persists to DB', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/tasks',
      headers: { ...authHeaders(), 'Idempotency-Key': `idem-${Date.now()}` },
      body: JSON.stringify({
        title: 'Call major donor',
        description: 'Discuss annual gift',
        priority: 'high',
      }),
    });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.data.id).toBeDefined();
    expect(body.data.title).toBe('Call major donor');

    const dbResult = await pool.query('SELECT * FROM tasks WHERE id = $1', [body.data.id]);
    expect(dbResult.rows).toHaveLength(1);
    expect(dbResult.rows[0].title).toBe('Call major donor');
    expect(dbResult.rows[0].organization_id).toBe(orgId);
    expect(dbResult.rows[0].created_by).toBe(userId);
  });

  it('creates a task linked to a contact', async () => {
    const contact = await seedContact(orgId, { firstName: 'Alice', lastName: 'Donor' });

    const res = await app.inject({
      method: 'POST',
      url: '/api/tasks',
      headers: { ...authHeaders(), 'Idempotency-Key': `idem-${Date.now()}` },
      body: JSON.stringify({
        title: 'Follow up with Alice',
        contactId: contact.id,
      }),
    });

    expect(res.statusCode).toBe(201);

    const dbResult = await pool.query('SELECT contact_id FROM tasks WHERE id = $1', [
      res.json().data.id,
    ]);
    expect(dbResult.rows[0].contact_id).toBe(contact.id);
  });

  it('422 for missing title', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/tasks',
      headers: { ...authHeaders(), 'Idempotency-Key': `idem-${Date.now()}` },
      body: JSON.stringify({ description: 'no title' }),
    });

    expect(res.statusCode).toBe(422);
  });

  it('422 for invalid priority', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/tasks',
      headers: { ...authHeaders(), 'Idempotency-Key': `idem-${Date.now()}` },
      body: JSON.stringify({ title: 'Test', priority: 'mega' }),
    });

    expect(res.statusCode).toBe(422);
  });
});

describe('GET /api/tasks/:id', () => {
  it('returns a specific task', async () => {
    const task = await seedTask(orgId, userId, { title: 'My Task' });

    const res = await app.inject({
      method: 'GET',
      url: `/api/tasks/${task.id}`,
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.id).toBe(task.id);
    expect(res.json().data.title).toBe('My Task');
  });

  it('404 for nonexistent task', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/tasks/00000000-0000-0000-0000-000000000000',
      headers: authHeaders(),
    });
    expect(res.statusCode).toBe(404);
  });
});

describe('PUT /api/tasks/:id', () => {
  it('updates a task', async () => {
    const task = await seedTask(orgId, userId, { title: 'Old Title' });

    const res = await app.inject({
      method: 'PUT',
      url: `/api/tasks/${task.id}`,
      headers: authHeaders(),
      body: JSON.stringify({ title: 'Updated Title', priority: 'urgent' }),
    });

    expect(res.statusCode).toBe(200);

    const dbResult = await pool.query('SELECT title, priority FROM tasks WHERE id = $1', [
      task.id,
    ]);
    expect(dbResult.rows[0].title).toBe('Updated Title');
    expect(dbResult.rows[0].priority).toBe('urgent');
  });

  it('updates task status', async () => {
    const task = await seedTask(orgId, userId);

    const res = await app.inject({
      method: 'PUT',
      url: `/api/tasks/${task.id}`,
      headers: authHeaders(),
      body: JSON.stringify({ status: 'in_progress' }),
    });

    expect(res.statusCode).toBe(200);

    const dbResult = await pool.query('SELECT status FROM tasks WHERE id = $1', [task.id]);
    expect(dbResult.rows[0].status).toBe('in_progress');
  });
});

describe('PATCH /api/tasks/:id/complete', () => {
  it('marks a task as completed', async () => {
    const task = await seedTask(orgId, userId);

    const res = await app.inject({
      method: 'PATCH',
      url: `/api/tasks/${task.id}/complete`,
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(200);

    const dbResult = await pool.query('SELECT status, completed_at FROM tasks WHERE id = $1', [
      task.id,
    ]);
    expect(dbResult.rows[0].status).toBe('completed');
    expect(dbResult.rows[0].completed_at).not.toBeNull();
  });

  it('404 for nonexistent task', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/api/tasks/00000000-0000-0000-0000-000000000000/complete',
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(404);
  });
});

describe('DELETE /api/tasks/:id', () => {
  it('hard-deletes a task', async () => {
    const task = await seedTask(orgId, userId);

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/tasks/${task.id}`,
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(204);

    const dbResult = await pool.query('SELECT * FROM tasks WHERE id = $1', [task.id]);
    expect(dbResult.rows).toHaveLength(0);
  });
});

describe('GET /api/contacts/:contactId/tasks', () => {
  it('returns tasks linked to a specific contact', async () => {
    const contact = await seedContact(orgId, { firstName: 'Bob', lastName: 'Smith' });
    await seedTask(orgId, userId, { title: 'Contact task', contactId: contact.id });
    await seedTask(orgId, userId, { title: 'Unrelated task' });

    const res = await app.inject({
      method: 'GET',
      url: `/api/contacts/${contact.id}/tasks`,
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0].title).toBe('Contact task');
  });
});

describe('Tenant isolation', () => {
  it('cannot see tasks from another org', async () => {
    await seedTask(orgId, userId, { title: 'Our Task' });

    const { org: org2, owner: owner2 } = await seedFullOrg({ orgName: 'Other Org' });
    const otherToken = createTestToken({ sub: owner2.id, organizationId: org2.id, role: 'owner' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/tasks',
      headers: { Authorization: `Bearer ${otherToken}`, 'Content-Type': 'application/json' },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(0);
  });

  it('cannot access another org task by ID', async () => {
    const task = await seedTask(orgId, userId, { title: 'Private Task' });

    const { org: org2, owner: owner2 } = await seedFullOrg({ orgName: 'Other Org' });
    const otherToken = createTestToken({ sub: owner2.id, organizationId: org2.id, role: 'owner' });

    const res = await app.inject({
      method: 'GET',
      url: `/api/tasks/${task.id}`,
      headers: { Authorization: `Bearer ${otherToken}`, 'Content-Type': 'application/json' },
    });

    expect(res.statusCode).toBe(404);
  });
});
