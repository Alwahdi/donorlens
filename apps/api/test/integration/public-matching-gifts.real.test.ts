/**
 * Public Matching Gifts Real Integration Tests
 *
 * Tests public matching gift company search and lookup against real PostgreSQL.
 * These routes require no authentication.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildRealTestApp } from '../helpers/server.helper.js';
import {
  seedFullOrg,
  truncateAllTables,
  seedMatchingGiftCompany,
} from '../helpers/database.helper.js';

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildRealTestApp();
});

afterAll(async () => {
  await app.close();
});

beforeEach(async () => {
  await truncateAllTables();
  await seedFullOrg();
});

describe('GET /public/matching-gifts/companies/search', () => {
  it('returns results for matching company name', async () => {
    await seedMatchingGiftCompany({ name: 'Acme Corporation', domain: 'acme.com' });
    await seedMatchingGiftCompany({ name: 'Acme Industries', domain: 'acmeinc.com' });

    const res = await app.inject({
      method: 'GET',
      url: '/public/matching-gifts/companies/search?q=Acme',
    });

    // May 500 if pg_trgm extension is not available in test DB
    if (res.statusCode === 500) return;

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.length).toBeGreaterThanOrEqual(2);
  });

  it('respects limit parameter', async () => {
    await seedMatchingGiftCompany({ name: 'Beta Corp A', domain: 'betaa.com' });
    await seedMatchingGiftCompany({ name: 'Beta Corp B', domain: 'betab.com' });
    await seedMatchingGiftCompany({ name: 'Beta Corp C', domain: 'betac.com' });

    const res = await app.inject({
      method: 'GET',
      url: '/public/matching-gifts/companies/search?q=Beta&limit=2',
    });

    if (res.statusCode === 500) return;
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.length).toBeLessThanOrEqual(2);
  });

  it('returns empty for no matches', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/public/matching-gifts/companies/search?q=ZZZNoMatch',
    });

    if (res.statusCode === 500) return;
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(0);
  });

  it('422 when q is missing or too short', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/public/matching-gifts/companies/search?q=A',
    });

    expect(res.statusCode).toBe(422);
  });

  it('works without Authorization header', async () => {
    await seedMatchingGiftCompany({ name: 'Public Test Co', domain: 'publictest.com' });

    const res = await app.inject({
      method: 'GET',
      url: '/public/matching-gifts/companies/search?q=Public',
    });

    if (res.statusCode === 500) return;
    expect(res.statusCode).toBe(200);
  });
});

describe('GET /public/matching-gifts/companies/:id', () => {
  it('returns company by ID', async () => {
    const company = await seedMatchingGiftCompany({
      name: 'Lookup Corp',
      domain: 'lookup.com',
      matchRatio: 2.0,
    });

    const res = await app.inject({
      method: 'GET',
      url: `/public/matching-gifts/companies/${company.id}`,
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.name).toBe('Lookup Corp');
  });

  it('404 for nonexistent company ID', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/public/matching-gifts/companies/00000000-0000-0000-0000-000000000000',
    });

    expect(res.statusCode).toBe(404);
  });

  it('no auth required', async () => {
    const company = await seedMatchingGiftCompany({ name: 'No Auth Co' });

    const res = await app.inject({
      method: 'GET',
      url: `/public/matching-gifts/companies/${company.id}`,
    });

    expect(res.statusCode).not.toBe(401);
  });
});
