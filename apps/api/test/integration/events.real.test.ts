/**
 * Events Real Integration Tests
 *
 * Tests event CRUD, tickets, attendees, check-in, and stats against real DB.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildRealTestApp } from '../helpers/server.helper.js';
import { createTestToken } from '../helpers/auth.helper.js';
import {
  seedFullOrg,
  truncateAllTables,
  seedEvent,
  seedEventTicket,
  seedEventAttendee,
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

describe('GET /api/events', () => {
  it('returns empty list when no events exist', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/events',
      headers: authHeaders(),
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().data).toEqual([]);
  });

  it('returns seeded events', async () => {
    await seedEvent(orgId, { name: 'Spring Gala' });
    await seedEvent(orgId, { name: 'Golf Tournament' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/events',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(2);
  });
});

describe('POST /api/events', () => {
  it('creates an event and persists to DB', async () => {
    const futureDate = new Date(Date.now() + 30 * 86400000).toISOString();

    const res = await app.inject({
      method: 'POST',
      url: '/api/events',
      headers: { ...authHeaders(), 'Idempotency-Key': `idem-${Date.now()}` },
      body: JSON.stringify({
        name: 'Charity Auction',
        start_date: futureDate,
        status: 'draft',
      }),
    });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.data.id).toBeDefined();

    const dbResult = await pool.query('SELECT * FROM events WHERE id = $1', [body.data.id]);
    expect(dbResult.rows).toHaveLength(1);
    expect(dbResult.rows[0].name).toBe('Charity Auction');
    expect(dbResult.rows[0].organization_id).toBe(orgId);
  });
});

describe('GET /api/events/:id', () => {
  it('returns event with stats', async () => {
    const event = await seedEvent(orgId, { name: 'Test Event' });

    const res = await app.inject({
      method: 'GET',
      url: `/api/events/${event.id}`,
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.id).toBe(event.id);
  });

  it('404 for nonexistent event', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/events/00000000-0000-0000-0000-000000000000',
      headers: authHeaders(),
    });
    expect(res.statusCode).toBe(404);
  });
});

describe('PUT /api/events/:id', () => {
  it('updates an event', async () => {
    const event = await seedEvent(orgId, { name: 'Old Name' });

    const res = await app.inject({
      method: 'PUT',
      url: `/api/events/${event.id}`,
      headers: authHeaders(),
      body: JSON.stringify({ name: 'Updated Event' }),
    });

    expect(res.statusCode).toBe(200);

    const dbResult = await pool.query('SELECT name FROM events WHERE id = $1', [event.id]);
    expect(dbResult.rows[0].name).toBe('Updated Event');
  });
});

describe('DELETE /api/events/:id', () => {
  it('soft-deletes an event', async () => {
    const event = await seedEvent(orgId);

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/events/${event.id}`,
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(204);

    const dbResult = await pool.query('SELECT deleted_at FROM events WHERE id = $1', [event.id]);
    expect(dbResult.rows[0].deleted_at).not.toBeNull();
  });
});

describe('Tickets', () => {
  it('creates and lists tickets for an event', async () => {
    const event = await seedEvent(orgId);

    // Create ticket via API
    const createRes = await app.inject({
      method: 'POST',
      url: `/api/events/${event.id}/tickets`,
      headers: authHeaders(),
      body: JSON.stringify({ name: 'VIP', price: 100, capacity: 50 }),
    });

    expect(createRes.statusCode).toBe(201);
    const ticketId = createRes.json().data.id;

    // List tickets
    const listRes = await app.inject({
      method: 'GET',
      url: `/api/events/${event.id}/tickets`,
      headers: authHeaders(),
    });

    expect(listRes.statusCode).toBe(200);
    const tickets = listRes.json().data;
    expect(tickets.length).toBeGreaterThanOrEqual(1);
    expect(tickets.find((t: any) => t.id === ticketId)).toBeDefined();
  });
});

describe('Attendees', () => {
  it('registers an attendee and lists them', async () => {
    const event = await seedEvent(orgId);
    const ticket = await seedEventTicket(event.id, { name: 'General' });

    const createRes = await app.inject({
      method: 'POST',
      url: `/api/events/${event.id}/attendees`,
      headers: { ...authHeaders(), 'Idempotency-Key': `idem-${Date.now()}` },
      body: JSON.stringify({
        first_name: 'Alice',
        last_name: 'Johnson',
        email: 'alice@example.com',
        ticket_id: ticket.id,
      }),
    });

    expect(createRes.statusCode).toBe(201);
    const attendeeId = createRes.json().data.id;

    // List attendees
    const listRes = await app.inject({
      method: 'GET',
      url: `/api/events/${event.id}/attendees`,
      headers: authHeaders(),
    });

    expect(listRes.statusCode).toBe(200);
    expect(listRes.json().data.length).toBeGreaterThanOrEqual(1);
  });

  it('checks in an attendee', async () => {
    const event = await seedEvent(orgId);
    const ticket = await seedEventTicket(event.id);
    const attendee = await seedEventAttendee(event.id, ticket.id, {
      firstName: 'Bob',
      lastName: 'Smith',
      email: 'bob@example.com',
    });

    const res = await app.inject({
      method: 'PATCH',
      url: `/api/events/${event.id}/attendees/${attendee.id}/check-in`,
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(200);

    const dbResult = await pool.query('SELECT status FROM event_attendees WHERE id = $1', [
      attendee.id,
    ]);
    expect(dbResult.rows[0].status).toBe('checked_in');
  });

  it('cancels an attendee', async () => {
    const event = await seedEvent(orgId);
    const ticket = await seedEventTicket(event.id);
    const attendee = await seedEventAttendee(event.id, ticket.id);

    const res = await app.inject({
      method: 'PATCH',
      url: `/api/events/${event.id}/attendees/${attendee.id}/cancel`,
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(200);

    const dbResult = await pool.query('SELECT status FROM event_attendees WHERE id = $1', [
      attendee.id,
    ]);
    expect(dbResult.rows[0].status).toBe('cancelled');
  });
});

describe('Event Stats', () => {
  it('returns stats for an event', async () => {
    const event = await seedEvent(orgId);
    const ticket = await seedEventTicket(event.id, { quantity: 100 });
    await seedEventAttendee(event.id, ticket.id, { status: 'registered' });
    await seedEventAttendee(event.id, ticket.id, { status: 'checked_in' });

    const res = await app.inject({
      method: 'GET',
      url: `/api/events/${event.id}/stats`,
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const stats = res.json().data;
    expect(stats).toBeDefined();
  });
});

describe('Tenant isolation', () => {
  it('cannot see events from another org', async () => {
    await seedEvent(orgId, { name: 'Our Event' });

    const { org: org2, owner: owner2 } = await seedFullOrg({ orgName: 'Other Org' });
    const otherToken = createTestToken({ sub: owner2.id, organizationId: org2.id, role: 'owner' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/events',
      headers: { Authorization: `Bearer ${otherToken}`, 'Content-Type': 'application/json' },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(0);
  });
});
