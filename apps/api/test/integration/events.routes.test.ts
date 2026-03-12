/**
 * Events Routes Integration Tests
 * Covers: event CRUD, ticket CRUD, attendee registration/check-in/cancel
 */

import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { FastifyInstance } from 'fastify';
import { createTestToken, createExpiredToken } from '../helpers/auth.helper.js';
import {
  NotFoundError,
  ConflictError,
  BadRequestError,
} from '../../src/infrastructure/errors/index.js';

vi.mock('../../src/modules/events/service.js', () => ({
  eventService: {
    listEvents: vi.fn(),
    getEvent: vi.fn(),
    getEventWithStats: vi.fn(),
    createEvent: vi.fn(),
    updateEvent: vi.fn(),
    deleteEvent: vi.fn(),
    listTickets: vi.fn(),
    createTicket: vi.fn(),
    updateTicket: vi.fn(),
    listAttendees: vi.fn(),
    registerAttendee: vi.fn(),
    checkInAttendee: vi.fn(),
    cancelAttendee: vi.fn(),
    getStats: vi.fn(),
  },
}));

vi.mock('../../src/infrastructure/tenant/context.js', () => ({
  requireTenantContext: () => async (req: any) => {
    if (!req.user) throw Object.assign(new Error('Auth'), { statusCode: 401 });
    req.tenant = {
      organizationId: req.user.organizationId || 'test-org-id',
      userId: req.user.id || req.user.sub,
      role: req.user.role || 'owner',
    };
  },
  invalidateOrganizationMembershipCache: vi.fn(),
}));

vi.mock('../../src/infrastructure/audit/middleware.js', () => ({
  auditLog: () => async () => {},
}));

vi.mock('../../src/infrastructure/http/idempotency.js', () => ({
  requireIdempotencyKey: () => async () => {},
}));

import { eventService } from '../../src/modules/events/service.js';
import { buildTestApp } from '../helpers/server.helper.js';

const mockService = eventService as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'test-org-id';
const EVENT_ID = '00000000-0000-4000-8000-000000000004';
const TICKET_ID = '00000000-0000-4000-8000-000000000005';
const ATTENDEE_ID = '00000000-0000-4000-8000-000000000006';

const mockEvent = {
  id: EVENT_ID,
  organizationId: ORG_ID,
  name: 'Annual Gala',
  status: 'published',
};

const mockTicket = {
  id: TICKET_ID,
  event_id: EVENT_ID,
  name: 'General Admission',
  price: 5000,
};

const mockAttendee = {
  id: ATTENDEE_ID,
  event_id: EVENT_ID,
  email: 'attendee@example.com',
  status: 'registered',
};

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildTestApp();
});

afterAll(async () => {
  await app.close();
});

const ownerToken = () => createTestToken({ sub: 'user-1', organizationId: ORG_ID, role: 'owner' });
const viewerToken = () =>
  createTestToken({ sub: 'user-2', organizationId: ORG_ID, role: 'viewer' });

// ---------------------------------------------------------------------------
// Events CRUD
// ---------------------------------------------------------------------------
describe('GET /api/events', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/events' });
    expect(res.statusCode).toBe(401);
  });

  it('401 with expired token', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/events',
      headers: { Authorization: `Bearer ${createExpiredToken()}` },
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns event list', async () => {
    const page = { data: [mockEvent], pagination: { total: 1, page: 1, limit: 20, totalPages: 1 } };
    mockService.listEvents.mockResolvedValueOnce(page);

    const res = await app.inject({
      method: 'GET',
      url: '/api/events',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data[0].id).toBe(EVENT_ID);
  });
});

describe('POST /api/events', () => {
  it('403 with viewer role', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/events',
      headers: { Authorization: `Bearer ${viewerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test Event', start_date: '2026-06-01T18:00:00Z' }),
    });
    expect(res.statusCode).toBe(403);
  });

  it('201 with owner token', async () => {
    mockService.createEvent.mockResolvedValueOnce(mockEvent);

    const res = await app.inject({
      method: 'POST',
      url: '/api/events',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Annual Gala',
        status: 'draft',
        start_date: '2026-06-01T18:00:00Z',
      }),
    });

    expect(res.statusCode).toBe(201);
  });
});

describe('GET /api/events/:id', () => {
  it('200 returns event', async () => {
    mockService.getEventWithStats.mockResolvedValueOnce(mockEvent);

    const res = await app.inject({
      method: 'GET',
      url: `/api/events/${EVENT_ID}`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });

  it('404 for unknown event', async () => {
    mockService.getEventWithStats.mockRejectedValueOnce(
      new NotFoundError('Event not found', 'EVENT_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'GET',
      url: '/api/events/00000000-0000-4000-8000-000000000099',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });
});

describe('DELETE /api/events/:id', () => {
  it('204 with owner token', async () => {
    mockService.deleteEvent.mockResolvedValueOnce(undefined);

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/events/${EVENT_ID}`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(204);
  });
});

// ---------------------------------------------------------------------------
// Tickets
// ---------------------------------------------------------------------------
describe('GET /api/events/:id/tickets', () => {
  it('200 returns tickets', async () => {
    mockService.listTickets.mockResolvedValueOnce([mockTicket]);

    const res = await app.inject({
      method: 'GET',
      url: `/api/events/${EVENT_ID}/tickets`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });
});

describe('POST /api/events/:id/tickets', () => {
  it('201 creates ticket', async () => {
    mockService.createTicket.mockResolvedValueOnce(mockTicket);

    const res = await app.inject({
      method: 'POST',
      url: `/api/events/${EVENT_ID}/tickets`,
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'GA', price: 5000, capacity: 100 }),
    });

    expect(res.statusCode).toBe(201);
  });
});

// ---------------------------------------------------------------------------
// Attendees
// ---------------------------------------------------------------------------
describe('GET /api/events/:id/attendees', () => {
  it('200 returns attendees', async () => {
    const page = {
      data: [mockAttendee],
      pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
    };
    mockService.listAttendees.mockResolvedValueOnce(page);

    const res = await app.inject({
      method: 'GET',
      url: `/api/events/${EVENT_ID}/attendees`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });
});

describe('POST /api/events/:id/attendees', () => {
  it('201 registers attendee', async () => {
    mockService.registerAttendee.mockResolvedValueOnce(mockAttendee);

    const res = await app.inject({
      method: 'POST',
      url: `/api/events/${EVENT_ID}/attendees`,
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'new@example.com', first_name: 'New', last_name: 'Attendee' }),
    });

    expect(res.statusCode).toBe(201);
  });

  it('409 for duplicate attendee email', async () => {
    mockService.registerAttendee.mockRejectedValueOnce(
      new ConflictError('Attendee already registered', 'ATTENDEE_DUPLICATE')
    );

    const res = await app.inject({
      method: 'POST',
      url: `/api/events/${EVENT_ID}/attendees`,
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'attendee@example.com',
        first_name: 'Test',
        last_name: 'User',
      }),
    });

    expect(res.statusCode).toBe(409);
  });

  it('400 when ticket is sold out', async () => {
    mockService.registerAttendee.mockRejectedValueOnce(
      new BadRequestError('Ticket sold out', 'TICKET_SOLD_OUT')
    );

    const res = await app.inject({
      method: 'POST',
      url: `/api/events/${EVENT_ID}/attendees`,
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'new2@example.com', first_name: 'Sold', last_name: 'Out' }),
    });

    expect(res.statusCode).toBe(400);
  });
});

describe('POST /api/events/:id/attendees/:aid/check-in', () => {
  it('200 checks in attendee', async () => {
    mockService.checkInAttendee.mockResolvedValueOnce({ ...mockAttendee, status: 'checked_in' });

    const res = await app.inject({
      method: 'PATCH',
      url: `/api/events/${EVENT_ID}/attendees/${ATTENDEE_ID}/check-in`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });
});

describe('POST /api/events/:id/attendees/:aid/cancel', () => {
  it('200 cancels attendee', async () => {
    mockService.cancelAttendee.mockResolvedValueOnce({ ...mockAttendee, status: 'cancelled' });

    const res = await app.inject({
      method: 'PATCH',
      url: `/api/events/${EVENT_ID}/attendees/${ATTENDEE_ID}/cancel`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });
});
