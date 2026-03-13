/**
 * Workflows Real Integration Tests
 *
 * Tests workflow CRUD, lifecycle (activate/pause), trigger, runs,
 * templates, pagination, and tenant isolation against real PostgreSQL.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildRealTestApp } from '../helpers/server.helper.js';
import { createTestToken } from '../helpers/auth.helper.js';
import {
  seedFullOrg,
  truncateAllTables,
  seedWorkflow,
  seedWorkflowRun,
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

describe('GET /api/workflows/templates', () => {
  it('returns workflow templates', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/workflows/templates',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toBeDefined();
    expect(Array.isArray(body.data)).toBe(true);
  });
});

describe('GET /api/workflows', () => {
  it('returns empty list when no workflows exist', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/workflows',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toEqual([]);
    expect(body.meta.total).toBe(0);
  });

  it('returns seeded workflows', async () => {
    await seedWorkflow(orgId, userId, { name: 'Welcome Series' });
    await seedWorkflow(orgId, userId, { name: 'Re-engagement' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/workflows',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(2);
    expect(body.meta.total).toBe(2);
  });

  it('filters by status', async () => {
    await seedWorkflow(orgId, userId, { name: 'Draft', status: 'draft' });
    await seedWorkflow(orgId, userId, { name: 'Active', status: 'active' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/workflows?status=active',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(1);
    expect(res.json().data[0].name).toBe('Active');
  });

  it('filters by trigger_type', async () => {
    await seedWorkflow(orgId, userId, { name: 'Manual', triggerType: 'manual' });
    await seedWorkflow(orgId, userId, { name: 'Event', triggerType: 'event' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/workflows?trigger_type=manual',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(1);
    expect(res.json().data[0].name).toBe('Manual');
  });

  it('paginates results', async () => {
    for (let i = 0; i < 5; i++) {
      await seedWorkflow(orgId, userId, { name: `Workflow ${i}` });
    }

    const res = await app.inject({
      method: 'GET',
      url: '/api/workflows?page=1&limit=2',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(2);
    expect(body.meta.total).toBe(5);
    expect(body.meta.totalPages).toBe(3);
  });

  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/workflows' });
    expect(res.statusCode).toBe(401);
  });
});

describe('POST /api/workflows', () => {
  it('creates a workflow and persists to DB', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/workflows',
      headers: { ...authHeaders(), 'Idempotency-Key': `idem-${Date.now()}` },
      body: JSON.stringify({
        name: 'Welcome Email Series',
        description: 'Send welcome emails to new donors',
        trigger_type: 'event',
        trigger_config: { event: 'donation.created' },
        steps: [
          {
            id: 'step-1',
            type: 'send_email',
            label: 'Send Welcome',
            config: { templateId: 'welcome' },
          },
        ],
      }),
    });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.data.id).toBeDefined();
    expect(body.data.name).toBe('Welcome Email Series');

    const dbResult = await pool.query('SELECT * FROM workflows WHERE id = $1', [body.data.id]);
    expect(dbResult.rows).toHaveLength(1);
    expect(dbResult.rows[0].name).toBe('Welcome Email Series');
    expect(dbResult.rows[0].organization_id).toBe(orgId);
    expect(dbResult.rows[0].created_by).toBe(userId);
    expect(dbResult.rows[0].status).toBe('draft');
    expect(dbResult.rows[0].trigger_type).toBe('event');
  });

  it('422 for missing name', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/workflows',
      headers: { ...authHeaders(), 'Idempotency-Key': `idem-${Date.now()}` },
      body: JSON.stringify({
        trigger_type: 'manual',
      }),
    });

    expect(res.statusCode).toBe(422);
  });

  it('422 for invalid trigger_type', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/workflows',
      headers: { ...authHeaders(), 'Idempotency-Key': `idem-${Date.now()}` },
      body: JSON.stringify({
        name: 'Test',
        trigger_type: 'invalid',
      }),
    });

    expect(res.statusCode).toBe(422);
  });

  it('422 for invalid step type', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/workflows',
      headers: { ...authHeaders(), 'Idempotency-Key': `idem-${Date.now()}` },
      body: JSON.stringify({
        name: 'Bad Steps',
        trigger_type: 'manual',
        steps: [{ id: 's1', type: 'invalid_type', label: 'Bad' }],
      }),
    });

    expect(res.statusCode).toBe(422);
  });
});

describe('GET /api/workflows/:id', () => {
  it('returns a specific workflow', async () => {
    const workflow = await seedWorkflow(orgId, userId, { name: 'My Workflow' });

    const res = await app.inject({
      method: 'GET',
      url: `/api/workflows/${workflow.id}`,
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.id).toBe(workflow.id);
    expect(res.json().data.name).toBe('My Workflow');
  });

  it('404 for nonexistent workflow', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/workflows/00000000-0000-0000-0000-000000000000',
      headers: authHeaders(),
    });
    expect(res.statusCode).toBe(404);
  });
});

describe('PUT /api/workflows/:id', () => {
  it('updates a workflow', async () => {
    const workflow = await seedWorkflow(orgId, userId, { name: 'Old Name' });

    const res = await app.inject({
      method: 'PUT',
      url: `/api/workflows/${workflow.id}`,
      headers: authHeaders(),
      body: JSON.stringify({
        name: 'Updated Workflow',
        description: 'New description',
      }),
    });

    expect(res.statusCode).toBe(200);

    const dbResult = await pool.query('SELECT name, description FROM workflows WHERE id = $1', [
      workflow.id,
    ]);
    expect(dbResult.rows[0].name).toBe('Updated Workflow');
    expect(dbResult.rows[0].description).toBe('New description');
  });

  it('updates workflow steps', async () => {
    const workflow = await seedWorkflow(orgId, userId);

    const res = await app.inject({
      method: 'PUT',
      url: `/api/workflows/${workflow.id}`,
      headers: authHeaders(),
      body: JSON.stringify({
        steps: [
          {
            id: 'new-step',
            type: 'create_task',
            label: 'Create Follow-up',
            config: { title: 'Follow up' },
          },
        ],
      }),
    });

    expect(res.statusCode).toBe(200);
  });
});

describe('DELETE /api/workflows/:id', () => {
  it('soft-deletes a workflow', async () => {
    const workflow = await seedWorkflow(orgId, userId);

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/workflows/${workflow.id}`,
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(204);

    const dbResult = await pool.query('SELECT deleted_at FROM workflows WHERE id = $1', [
      workflow.id,
    ]);
    expect(dbResult.rows[0].deleted_at).not.toBeNull();
  });
});

describe('POST /api/workflows/:id/activate', () => {
  it('activates a draft workflow', async () => {
    const workflow = await seedWorkflow(orgId, userId, { status: 'draft' });

    const res = await app.inject({
      method: 'POST',
      url: `/api/workflows/${workflow.id}/activate`,
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(200);

    const dbResult = await pool.query('SELECT status FROM workflows WHERE id = $1', [workflow.id]);
    expect(dbResult.rows[0].status).toBe('active');
  });

  it('returns success for already active workflow', async () => {
    const workflow = await seedWorkflow(orgId, userId, { status: 'active' });

    const res = await app.inject({
      method: 'POST',
      url: `/api/workflows/${workflow.id}/activate`,
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(200);
  });

  it('400 for archived workflow', async () => {
    const workflow = await seedWorkflow(orgId, userId, { status: 'archived' });

    const res = await app.inject({
      method: 'POST',
      url: `/api/workflows/${workflow.id}/activate`,
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(400);
  });
});

describe('POST /api/workflows/:id/pause', () => {
  it('pauses an active workflow', async () => {
    const workflow = await seedWorkflow(orgId, userId, { status: 'active' });

    const res = await app.inject({
      method: 'POST',
      url: `/api/workflows/${workflow.id}/pause`,
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(200);

    const dbResult = await pool.query('SELECT status FROM workflows WHERE id = $1', [workflow.id]);
    expect(dbResult.rows[0].status).toBe('paused');
  });

  it('400 for non-active workflow', async () => {
    const workflow = await seedWorkflow(orgId, userId, { status: 'draft' });

    const res = await app.inject({
      method: 'POST',
      url: `/api/workflows/${workflow.id}/pause`,
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(400);
  });
});

describe('POST /api/workflows/:id/trigger', () => {
  it('triggers an active workflow and creates a run', async () => {
    const workflow = await seedWorkflow(orgId, userId, { status: 'active' });
    const contact = await seedContact(orgId, { firstName: 'Alice', lastName: 'D' });

    const res = await app.inject({
      method: 'POST',
      url: `/api/workflows/${workflow.id}/trigger`,
      headers: { ...authHeaders(), 'Idempotency-Key': `idem-${Date.now()}` },
      body: JSON.stringify({ contactId: contact.id }),
    });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.data.id).toBeDefined();

    const runResult = await pool.query('SELECT * FROM workflow_runs WHERE id = $1', [body.data.id]);
    expect(runResult.rows).toHaveLength(1);
    expect(runResult.rows[0].workflow_id).toBe(workflow.id);
    expect(runResult.rows[0].contact_id).toBe(contact.id);
    expect(runResult.rows[0].status).toBe('running');

    // Verify run_count was incremented
    const wfResult = await pool.query('SELECT run_count FROM workflows WHERE id = $1', [
      workflow.id,
    ]);
    expect(Number(wfResult.rows[0].run_count)).toBe(1);
  });

  it('400 for non-active workflow', async () => {
    const workflow = await seedWorkflow(orgId, userId, { status: 'draft' });
    const contact = await seedContact(orgId);

    const res = await app.inject({
      method: 'POST',
      url: `/api/workflows/${workflow.id}/trigger`,
      headers: { ...authHeaders(), 'Idempotency-Key': `idem-${Date.now()}` },
      body: JSON.stringify({ contactId: contact.id }),
    });

    expect(res.statusCode).toBe(400);
  });
});

describe('GET /api/workflows/:id/runs', () => {
  it('returns runs for a workflow', async () => {
    const workflow = await seedWorkflow(orgId, userId);
    await seedWorkflowRun(workflow.id, { status: 'completed' });
    await seedWorkflowRun(workflow.id, { status: 'running' });

    const res = await app.inject({
      method: 'GET',
      url: `/api/workflows/${workflow.id}/runs`,
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(2);
  });

  it('returns empty list when no runs exist', async () => {
    const workflow = await seedWorkflow(orgId, userId);

    const res = await app.inject({
      method: 'GET',
      url: `/api/workflows/${workflow.id}/runs`,
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(0);
  });

  it('404 for nonexistent workflow', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/workflows/00000000-0000-0000-0000-000000000000/runs',
      headers: authHeaders(),
    });
    expect(res.statusCode).toBe(404);
  });
});

describe('Tenant isolation', () => {
  it('cannot see workflows from another org', async () => {
    await seedWorkflow(orgId, userId, { name: 'Our Workflow' });

    const { org: org2, owner: owner2 } = await seedFullOrg({ orgName: 'Other Org' });
    const otherToken = createTestToken({ sub: owner2.id, organizationId: org2.id, role: 'owner' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/workflows',
      headers: { Authorization: `Bearer ${otherToken}`, 'Content-Type': 'application/json' },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(0);
  });

  it('cannot access another org workflow by ID', async () => {
    const workflow = await seedWorkflow(orgId, userId, { name: 'Private Workflow' });

    const { org: org2, owner: owner2 } = await seedFullOrg({ orgName: 'Other Org' });
    const otherToken = createTestToken({ sub: owner2.id, organizationId: org2.id, role: 'owner' });

    const res = await app.inject({
      method: 'GET',
      url: `/api/workflows/${workflow.id}`,
      headers: { Authorization: `Bearer ${otherToken}`, 'Content-Type': 'application/json' },
    });

    expect(res.statusCode).toBe(404);
  });
});
