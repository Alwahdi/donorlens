import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EventService } from '../service.js';
import {
  NotFoundError,
  ConflictError,
  BadRequestError,
} from '../../../infrastructure/errors/index.js';

vi.mock('../repositories/event.repository.js', () => ({
  eventRepository: {
    findPaginated: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    softDelete: vi.fn(),
    getStats: vi.fn(),
  },
  EventRepository: class {},
}));

vi.mock('../repositories/event-ticket.repository.js', () => ({
  eventTicketRepository: {
    findByEvent: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    getRemainingCapacity: vi.fn(),
    incrementSoldCount: vi.fn(),
    tryIncrementSoldCount: vi.fn(),
  },
  EventTicketRepository: class {},
}));

vi.mock('../repositories/event-attendee.repository.js', () => ({
  eventAttendeeRepository: {
    findByEvent: vi.fn(),
    findById: vi.fn(),
    findByEmail: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    checkIn: vi.fn(),
  },
  EventAttendeeRepository: class {},
}));

vi.mock('../../../infrastructure/cache/redis.js', () => ({
  cache: {
    getOrSet: vi.fn(),
    clear: vi.fn(),
    get: vi.fn(),
    set: vi.fn(),
    del: vi.fn(),
    deletePattern: vi.fn(),
  },
}));

vi.mock('../../../infrastructure/events/bus.js', () => ({
  eventBus: { publish: vi.fn() },
}));

vi.mock('../../../infrastructure/database/kysely.js', () => ({
  db: {},
  withTransaction: vi.fn(async (callback: any) => callback({})),
}));

import { eventRepository } from '../repositories/event.repository.js';
import { eventTicketRepository } from '../repositories/event-ticket.repository.js';
import { eventAttendeeRepository } from '../repositories/event-attendee.repository.js';
import { cache } from '../../../infrastructure/cache/redis.js';
import { eventBus } from '../../../infrastructure/events/bus.js';

const mockEventRepo = eventRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockTicketRepo = eventTicketRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockAttendeeRepo = eventAttendeeRepository as unknown as Record<
  string,
  ReturnType<typeof vi.fn>
>;
const mockCache = cache as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockBus = eventBus as unknown as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'org-test-123';
const USER_ID = 'user-test-456';
const EVENT_ID = 'event-test-789';
const TICKET_ID = 'ticket-test-111';
const ATTENDEE_ID = 'attendee-test-222';

const mockEvent = {
  id: EVENT_ID,
  organizationId: ORG_ID,
  name: 'Annual Gala',
  status: 'published',
  startDate: new Date('2026-06-01'),
};

const mockTicket = {
  id: TICKET_ID,
  eventId: EVENT_ID,
  name: 'General Admission',
  price: 5000,
  capacity: 100,
};

const mockAttendee = {
  id: ATTENDEE_ID,
  eventId: EVENT_ID,
  ticketId: TICKET_ID,
  email: 'attendee@example.com',
  status: 'registered',
};

describe('EventService', () => {
  let service: EventService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new EventService(
      eventRepository as any,
      eventTicketRepository as any,
      eventAttendeeRepository as any
    );
  });

  // ---------------------------------------------------------------------------
  // Events CRUD
  // ---------------------------------------------------------------------------
  describe('listEvents', () => {
    it('caches results with 2-minute TTL', async () => {
      const page = { data: [mockEvent], pagination: { total: 1, page: 1, limit: 20 } };
      mockCache.getOrSet.mockResolvedValueOnce(page);

      await service.listEvents(ORG_ID, { page: 1, limit: 20 } as any);

      expect(mockCache.getOrSet).toHaveBeenCalledWith(
        expect.stringContaining(`events:list:${ORG_ID}`),
        expect.any(Function),
        120
      );
    });
  });

  describe('getEvent', () => {
    it('returns event for correct org', async () => {
      mockEventRepo.findById.mockResolvedValueOnce(mockEvent);

      const result = await service.getEvent(ORG_ID, EVENT_ID);

      expect(result).toEqual(mockEvent);
    });

    it('throws NotFoundError when not found', async () => {
      mockEventRepo.findById.mockResolvedValueOnce(null);

      await expect(service.getEvent(ORG_ID, EVENT_ID)).rejects.toThrow(NotFoundError);
    });

    it('throws NotFoundError for wrong org', async () => {
      mockEventRepo.findById.mockResolvedValueOnce({ ...mockEvent, organizationId: 'other-org' });

      await expect(service.getEvent(ORG_ID, EVENT_ID)).rejects.toMatchObject({
        code: 'EVENT_NOT_FOUND',
      });
    });
  });

  describe('createEvent', () => {
    it('creates event and publishes event.created', async () => {
      mockEventRepo.create.mockResolvedValueOnce(mockEvent);
      mockBus.publish.mockResolvedValueOnce(undefined);

      const result = await service.createEvent(ORG_ID, { name: 'Annual Gala' } as any, USER_ID);

      expect(result).toEqual(mockEvent);
      expect(mockBus.publish).toHaveBeenCalledWith(
        'event.created',
        expect.objectContaining({
          eventId: EVENT_ID,
          organizationId: ORG_ID,
        })
      );
    });
  });

  describe('updateEvent', () => {
    it('updates and publishes event.updated', async () => {
      const updated = { ...mockEvent, name: 'New Name' };
      mockEventRepo.findById.mockResolvedValueOnce(mockEvent);
      mockEventRepo.update.mockResolvedValueOnce(updated);
      mockBus.publish.mockResolvedValueOnce(undefined);

      await service.updateEvent(ORG_ID, EVENT_ID, { name: 'New Name' } as any, USER_ID);

      expect(mockBus.publish).toHaveBeenCalledWith(
        'event.updated',
        expect.objectContaining({
          before: mockEvent,
          after: updated,
        })
      );
    });

    it('throws NotFoundError when update returns null', async () => {
      mockEventRepo.findById.mockResolvedValueOnce(mockEvent);
      mockEventRepo.update.mockResolvedValueOnce(null);

      await expect(service.updateEvent(ORG_ID, EVENT_ID, {} as any, USER_ID)).rejects.toThrow(
        NotFoundError
      );
    });
  });

  describe('deleteEvent', () => {
    it('soft-deletes and publishes event.deleted', async () => {
      mockEventRepo.findById.mockResolvedValueOnce(mockEvent);
      mockEventRepo.softDelete.mockResolvedValueOnce(true);
      mockBus.publish.mockResolvedValueOnce(undefined);

      await service.deleteEvent(ORG_ID, EVENT_ID, USER_ID);

      expect(mockBus.publish).toHaveBeenCalledWith(
        'event.deleted',
        expect.objectContaining({
          eventId: EVENT_ID,
        })
      );
    });
  });

  // ---------------------------------------------------------------------------
  // Tickets
  // ---------------------------------------------------------------------------
  describe('createTicket', () => {
    it('verifies event ownership before creating ticket', async () => {
      mockEventRepo.findById.mockResolvedValueOnce(mockEvent);
      mockTicketRepo.create.mockResolvedValueOnce(mockTicket);

      await service.createTicket(ORG_ID, EVENT_ID, { name: 'GA', price: 5000 } as any, USER_ID);

      expect(mockEventRepo.findById).toHaveBeenCalledWith(EVENT_ID);
      expect(mockTicketRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ event_id: EVENT_ID }),
        USER_ID
      );
    });

    it('throws NotFoundError when event not in org', async () => {
      mockEventRepo.findById.mockResolvedValueOnce({ ...mockEvent, organizationId: 'other-org' });

      await expect(service.createTicket(ORG_ID, EVENT_ID, {} as any, USER_ID)).rejects.toThrow(
        NotFoundError
      );
    });
  });

  describe('updateTicket', () => {
    it('throws NotFoundError when ticket not for this event', async () => {
      mockEventRepo.findById.mockResolvedValueOnce(mockEvent);
      mockTicketRepo.findById.mockResolvedValueOnce({ ...mockTicket, event_id: 'other-event' });

      await expect(
        service.updateTicket(ORG_ID, EVENT_ID, TICKET_ID, {} as any, USER_ID)
      ).rejects.toMatchObject({ code: 'TICKET_NOT_FOUND' });
    });
  });

  // ---------------------------------------------------------------------------
  // Attendees
  // ---------------------------------------------------------------------------
  describe('registerAttendee', () => {
    it('registers attendee and publishes event', async () => {
      mockEventRepo.findById.mockResolvedValueOnce(mockEvent);
      mockAttendeeRepo.findByEmail.mockResolvedValueOnce(null);
      mockTicketRepo.tryIncrementSoldCount.mockResolvedValueOnce(true);
      mockAttendeeRepo.create.mockResolvedValueOnce(mockAttendee);
      mockBus.publish.mockResolvedValueOnce(undefined);

      const result = await service.registerAttendee(
        ORG_ID,
        EVENT_ID,
        { email: 'attendee@example.com', ticket_id: TICKET_ID } as any,
        USER_ID
      );

      expect(result).toEqual(mockAttendee);
      expect(mockTicketRepo.tryIncrementSoldCount).toHaveBeenCalledWith(TICKET_ID, 1);
      expect(mockBus.publish).toHaveBeenCalledWith('event.attendee_registered', expect.any(Object));
    });

    it('throws ConflictError on duplicate email', async () => {
      mockEventRepo.findById.mockResolvedValueOnce(mockEvent);
      mockAttendeeRepo.findByEmail.mockResolvedValueOnce(mockAttendee);

      await expect(
        service.registerAttendee(
          ORG_ID,
          EVENT_ID,
          { email: 'attendee@example.com' } as any,
          USER_ID
        )
      ).rejects.toThrow(ConflictError);
    });

    it('throws BadRequestError when ticket is sold out', async () => {
      mockEventRepo.findById.mockResolvedValueOnce(mockEvent);
      mockAttendeeRepo.findByEmail.mockResolvedValueOnce(null);
      mockTicketRepo.tryIncrementSoldCount.mockResolvedValueOnce(false);

      await expect(
        service.registerAttendee(
          ORG_ID,
          EVENT_ID,
          { email: 'new@example.com', ticket_id: TICKET_ID } as any,
          USER_ID
        )
      ).rejects.toThrow(BadRequestError);
    });
  });

  describe('checkInAttendee', () => {
    it('checks in attendee and publishes event', async () => {
      mockEventRepo.findById.mockResolvedValueOnce(mockEvent);
      mockAttendeeRepo.findById.mockResolvedValueOnce(mockAttendee);
      mockAttendeeRepo.checkIn.mockResolvedValueOnce({ ...mockAttendee, status: 'checked_in' });
      mockBus.publish.mockResolvedValueOnce(undefined);

      await service.checkInAttendee(ORG_ID, EVENT_ID, ATTENDEE_ID, USER_ID);

      expect(mockAttendeeRepo.checkIn).toHaveBeenCalledWith(ATTENDEE_ID, USER_ID);
      expect(mockBus.publish).toHaveBeenCalledWith('event.attendee_checked_in', expect.any(Object));
    });

    it('throws NotFoundError when attendee belongs to different event', async () => {
      mockEventRepo.findById.mockResolvedValueOnce(mockEvent);
      mockAttendeeRepo.findById.mockResolvedValueOnce({ ...mockAttendee, eventId: 'other-event' });

      await expect(
        service.checkInAttendee(ORG_ID, EVENT_ID, ATTENDEE_ID, USER_ID)
      ).rejects.toMatchObject({ code: 'ATTENDEE_NOT_FOUND' });
    });
  });

  describe('cancelAttendee', () => {
    it('cancels attendee and decrements ticket sold count', async () => {
      mockEventRepo.findById.mockResolvedValueOnce(mockEvent);
      mockAttendeeRepo.findById.mockResolvedValueOnce(mockAttendee);
      mockAttendeeRepo.update.mockResolvedValueOnce({ ...mockAttendee, status: 'cancelled' });
      mockTicketRepo.incrementSoldCount.mockResolvedValueOnce(undefined);

      await service.cancelAttendee(ORG_ID, EVENT_ID, ATTENDEE_ID, USER_ID);

      expect(mockTicketRepo.incrementSoldCount).toHaveBeenCalledWith(TICKET_ID, -1);
    });
  });
});
