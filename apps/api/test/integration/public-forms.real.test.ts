/**
 * Public Forms Real Integration Tests
 *
 * Tests public form endpoints against real PostgreSQL.
 * These routes require no authentication.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildRealTestApp } from '../helpers/server.helper.js';
import { seedFullOrg, truncateAllTables, seedForm } from '../helpers/database.helper.js';
import { pool } from '../../src/infrastructure/database/client.js';

let app: FastifyInstance;
let orgId: string;
let orgSlug: string;

beforeAll(async () => {
  app = await buildRealTestApp();
});

afterAll(async () => {
  await app.close();
});

beforeEach(async () => {
  await truncateAllTables();
  const { org } = await seedFullOrg();
  orgId = org.id;
  orgSlug = org.slug;
});

describe('GET /public/forms/:orgSlug/:slug', () => {
  it('returns active form with fields and settings', async () => {
    const fields = [{ name: 'email', type: 'email', required: true }];
    const settings = { thankYouMessage: 'Thanks!' };
    await seedForm(orgId, {
      slug: 'donate-form',
      status: 'active',
      fields,
      settings,
    });

    const res = await app.inject({
      method: 'GET',
      url: `/public/forms/${orgSlug}/donate-form`,
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toBeDefined();
    expect(body.data.slug ?? body.data.name).toBeTruthy();
  });

  it('404 for nonexistent form slug', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/public/forms/${orgSlug}/nonexistent-form`,
    });

    expect(res.statusCode).toBe(404);
  });

  it('404 for wrong orgSlug', async () => {
    await seedForm(orgId, { slug: 'my-form', status: 'active' });

    const res = await app.inject({
      method: 'GET',
      url: '/public/forms/wrong-org-slug/my-form',
    });

    expect(res.statusCode).toBe(404);
  });

  it('404 for draft forms (not publicly visible)', async () => {
    await seedForm(orgId, { slug: 'draft-form', status: 'draft' });

    const res = await app.inject({
      method: 'GET',
      url: `/public/forms/${orgSlug}/draft-form`,
    });

    expect(res.statusCode).toBe(404);
  });
});

describe('POST /public/forms/:orgSlug/:slug/view', () => {
  it('tracks a view and increments view_count', async () => {
    await seedForm(orgId, { slug: 'view-form', status: 'active' });

    const res = await app.inject({
      method: 'POST',
      url: `/public/forms/${orgSlug}/view-form/view`,
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.tracked).toBe(true);

    // Verify view_count incremented in DB
    const dbResult = await pool.query(
      `SELECT view_count FROM forms WHERE organization_id = $1 AND slug = $2`,
      [orgId, 'view-form']
    );
    expect(Number(dbResult.rows[0].view_count)).toBeGreaterThanOrEqual(1);
  });

  it('increments view_count on multiple views', async () => {
    await seedForm(orgId, { slug: 'multi-view', status: 'active' });

    await app.inject({ method: 'POST', url: `/public/forms/${orgSlug}/multi-view/view` });
    await app.inject({ method: 'POST', url: `/public/forms/${orgSlug}/multi-view/view` });
    await app.inject({ method: 'POST', url: `/public/forms/${orgSlug}/multi-view/view` });

    const dbResult = await pool.query(
      `SELECT view_count FROM forms WHERE organization_id = $1 AND slug = $2`,
      [orgId, 'multi-view']
    );
    expect(Number(dbResult.rows[0].view_count)).toBeGreaterThanOrEqual(3);
  });
});

describe('POST /public/forms/:orgSlug/:slug/submit', () => {
  it('submits form data and creates submission row', async () => {
    const form = await seedForm(orgId, { slug: 'submit-form', status: 'active' });

    const res = await app.inject({
      method: 'POST',
      url: `/public/forms/${orgSlug}/submit-form/submit`,
      headers: { 'Content-Type': 'application/json' },
      payload: {
        fields: { name: 'John Doe', email: 'john@example.com' },
        donorName: 'John Doe',
        donorEmail: 'john@example.com',
      },
    });

    expect(res.statusCode).toBe(201);

    const dbResult = await pool.query(`SELECT * FROM form_submissions WHERE form_id = $1`, [
      form.id,
    ]);
    expect(dbResult.rows.length).toBeGreaterThanOrEqual(1);
  });

  it('submit with minimal payload', async () => {
    await seedForm(orgId, { slug: 'min-submit', status: 'active' });

    const res = await app.inject({
      method: 'POST',
      url: `/public/forms/${orgSlug}/min-submit/submit`,
      headers: { 'Content-Type': 'application/json' },
      payload: {
        fields: {},
      },
    });

    expect(res.statusCode).toBe(201);
  });
});
