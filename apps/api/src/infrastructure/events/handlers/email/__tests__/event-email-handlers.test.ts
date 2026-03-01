import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import { eventBus } from '../../../bus.js';
import { DomainEvents } from '../../../domain-events.js';

const mockExecuteTakeFirst = vi.fn();
const mockExecute = vi.fn();

vi.mock('../../../../jobs/queues.js', () => ({
  queues: { emails: { add: vi.fn() } },
}));

vi.mock('../../../../database/kysely.js', () => {
  const chainable = () => {
    const obj: any = {};
    obj.where = vi.fn().mockReturnValue(obj);
    obj.select = vi.fn().mockReturnValue(obj);
    obj.executeTakeFirst = mockExecuteTakeFirst;
    obj.execute = mockExecute;
    return obj;
  };

  return {
    db: {
      selectFrom: vi.fn().mockImplementation(() => chainable()),
    },
  };
});

import { queues } from '../../../../jobs/queues.js';

describe('event-email-handlers', () => {
  beforeAll(async () => {
    await import('../event-email-handlers.js');
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('queues event-registration email on attendee registered', async () => {
    mockExecuteTakeFirst.mockResolvedValue({
      name: 'Test Event',
      start_date: '2026-03-01T10:00:00Z',
      venue_name: 'Test Venue',
      is_virtual: false,
      virtual_url: null,
      organization_id: 'org1',
    });

    await eventBus.publish(DomainEvents.EVENT_ATTENDEE_REGISTERED, {
      eventId: 'evt1',
      organizationId: 'org1',
      attendeeId: 'att1',
      data: { id: 'att1', email: 'attendee@test.com', first_name: 'Jane' },
    });

    expect(queues.emails.add).toHaveBeenCalledWith('send-email', {
      type: 'event-registration',
      payload: expect.objectContaining({
        to: 'attendee@test.com',
        attendeeName: 'Jane',
        eventName: 'Test Event',
      }),
    });
  });

  it('queues event-attendee-canceled email on attendee canceled', async () => {
    mockExecuteTakeFirst.mockResolvedValue({
      name: 'Test Event',
      start_date: '2026-03-01T10:00:00Z',
      venue_name: 'Test Venue',
      is_virtual: false,
    });

    await eventBus.publish(DomainEvents.EVENT_ATTENDEE_CANCELED, {
      eventId: 'evt1',
      organizationId: 'org1',
      attendeeId: 'att1',
      data: { id: 'att1', email: 'attendee@test.com', first_name: 'Jane' },
    });

    expect(queues.emails.add).toHaveBeenCalledWith('send-email', {
      type: 'event-attendee-canceled',
      payload: expect.objectContaining({
        to: 'attendee@test.com',
        eventName: 'Test Event',
      }),
    });
  });

  it('does not queue registration email when attendee has no email', async () => {
    await eventBus.publish(DomainEvents.EVENT_ATTENDEE_REGISTERED, {
      eventId: 'evt1',
      organizationId: 'org1',
      attendeeId: 'att1',
      data: { id: 'att1' },
    });

    expect(queues.emails.add).not.toHaveBeenCalled();
  });
});
