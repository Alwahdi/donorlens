/**
 * Public Campaigns Real Integration Tests
 *
 * Tests public campaign endpoints against real PostgreSQL.
 * These routes require no authentication.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildRealTestApp } from '../helpers/server.helper.js';
import { createTestToken } from '../helpers/auth.helper.js';
import {
  seedFullOrg,
  truncateAllTables,
  seedCampaign,
  seedContact,
  seedDonation,
} from '../helpers/database.helper.js';

let app: FastifyInstance;
let orgId: string;
let orgSlug: string;
let userId: string;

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
  orgSlug = org.slug;
  userId = owner.id;
});

describe('GET /public/campaigns/:orgSlug/:slug', () => {
  it('returns campaign data by slug', async () => {
    const campaign = await seedCampaign(orgId, {
      name: 'Annual Fund',
      slug: 'annual-fund',
      status: 'active',
    });

    const res = await app.inject({
      method: 'GET',
      url: `/public/campaigns/${orgSlug}/annual-fund`,
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.name).toBe('Annual Fund');
  });

  it('404 for nonexistent campaign slug', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/public/campaigns/${orgSlug}/nonexistent-slug`,
    });

    expect(res.statusCode).toBe(404);
  });

  it('404 for wrong orgSlug', async () => {
    await seedCampaign(orgId, { slug: 'my-campaign', status: 'active' });

    const res = await app.inject({
      method: 'GET',
      url: '/public/campaigns/wrong-org-slug/my-campaign',
    });

    expect(res.statusCode).toBe(404);
  });

  it('works without Authorization header', async () => {
    await seedCampaign(orgId, { slug: 'open-campaign', status: 'active' });

    const res = await app.inject({
      method: 'GET',
      url: `/public/campaigns/${orgSlug}/open-campaign`,
    });

    expect(res.statusCode).toBe(200);
  });
});

describe('GET /public/campaigns/:orgSlug/:slug/recent-donors', () => {
  it('returns recent donors list', async () => {
    const campaign = await seedCampaign(orgId, { slug: 'donor-campaign', status: 'active' });
    const contact = await seedContact(orgId, { firstName: 'Alice', lastName: 'Smith' });
    await seedDonation(orgId, contact.id, { amountCents: 5000, status: 'completed' });

    // Link donation to campaign
    const { pool } = await import('../../src/infrastructure/database/client.js');
    await pool.query(`UPDATE donations SET campaign_id = $1 WHERE organization_id = $2`, [
      campaign.id,
      orgId,
    ]);

    const res = await app.inject({
      method: 'GET',
      url: `/public/campaigns/${orgSlug}/donor-campaign/recent-donors`,
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toBeDefined();
    expect(body.data.donors).toBeInstanceOf(Array);
  });

  it('returns empty donors when none exist', async () => {
    await seedCampaign(orgId, { slug: 'empty-campaign', status: 'active' });

    const res = await app.inject({
      method: 'GET',
      url: `/public/campaigns/${orgSlug}/empty-campaign/recent-donors`,
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.donors).toHaveLength(0);
  });
});
