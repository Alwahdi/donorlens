/**
 * Public Events Real Integration Tests
 *
 * Tests public event endpoints against real PostgreSQL.
 * These routes require no authentication.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildRealTestApp } from '../helpers/server.helper.js';
import {
  seedFullOrg,
  truncateAllTables,
  seedEvent,
  seedEventTicket,
} from '../helpers/database.helper.js';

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

describe('GET /public/events/:orgSlug/:eventSlug', () => {
  it('returns event data by slug', async () => {
    const eventSlug = 'spring-gala';
    await seedEvent(orgId, { name: 'Spring Gala', slug: eventSlug, status: 'published' });

    const res = await app.inject({
      method: 'GET',
      url: `/public/events/${orgSlug}/${eventSlug}`,
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.name).toBe('Spring Gala');
  });

  it('404 for nonexistent event slug', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/public/events/${orgSlug}/nonexistent-event`,
    });

    expect(res.statusCode).toBe(404);
  });

  it('404 for wrong orgSlug', async () => {
    await seedEvent(orgId, { slug: 'my-event', status: 'published' });

    const res = await app.inject({
      method: 'GET',
      url: '/public/events/wrong-org-slug/my-event',
    });

    expect(res.statusCode).toBe(404);
  });

  it('works without Authorization header', async () => {
    await seedEvent(orgId, { slug: 'open-event', status: 'published' });

    const res = await app.inject({
      method: 'GET',
      url: `/public/events/${orgSlug}/open-event`,
    });

    expect(res.statusCode).toBe(200);
  });
});

describe('GET /public/events/:orgSlug/:eventSlug/tickets', () => {
  it('returns tickets for a published event', async () => {
    const eventSlug = 'ticketed-event';
    const event = await seedEvent(orgId, { slug: eventSlug, status: 'published' });
    await seedEventTicket(event.id, { name: 'General Admission', price: 50 });
    await seedEventTicket(event.id, { name: 'VIP', price: 150 });

    const res = await app.inject({
      method: 'GET',
      url: `/public/events/${orgSlug}/${eventSlug}/tickets`,
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.length).toBeGreaterThanOrEqual(2);
  });

  it('returns empty list when no tickets exist', async () => {
    const eventSlug = 'no-tickets-event';
    await seedEvent(orgId, { slug: eventSlug, status: 'published' });

    const res = await app.inject({
      method: 'GET',
      url: `/public/events/${orgSlug}/${eventSlug}/tickets`,
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(0);
  });
});
