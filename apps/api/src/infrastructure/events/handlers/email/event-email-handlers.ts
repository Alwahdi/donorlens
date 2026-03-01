import { eventBus } from '../../bus.js';
import { queues } from '../../../jobs/queues.js';
import { logger } from '../../../observability/logger.js';
import { DomainEvents } from '../../domain-events.js';
import { db } from '../../../database/kysely.js';

function formatDate(d: Date | string | null): { date: string; time: string } {
  if (!d) return { date: 'TBD', time: '' };
  const dt = new Date(d);
  return {
    date: dt.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
    time: dt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
  };
}

async function getEventDetails(eventId: string) {
  return db
    .selectFrom('events as e')
    .where('e.id', '=', eventId)
    .select(['e.name', 'e.start_date', 'e.venue_name', 'e.is_virtual', 'e.virtual_url', 'e.organization_id'])
    .executeTakeFirst();
}

eventBus.subscribe(DomainEvents.EVENT_ATTENDEE_REGISTERED, async (event) => {
  const { eventId, data: attendee } = event;
  if (!attendee?.email) return;

  const eventRow = await getEventDetails(eventId);
  if (!eventRow) return;

  const { date, time } = formatDate(eventRow.start_date);
  const venue = (eventRow.is_virtual ? 'Virtual Event' : eventRow.venue_name) ?? 'TBD';

  logger.info({ eventId, attendeeId: attendee.id }, 'Queueing event-registration email');

  await queues.emails.add('send-email', {
    type: 'event-registration',
    payload: {
      to: attendee.email,
      attendeeName: attendee.first_name ?? attendee.firstName ?? 'Attendee',
      eventName: eventRow.name,
      startDate: date,
      startTime: time,
      venue,
      isVirtual: eventRow.is_virtual ?? false,
      virtualUrl: eventRow.virtual_url ?? undefined,
    },
  });
});

eventBus.subscribe(DomainEvents.EVENT_ATTENDEE_CANCELED, async (event) => {
  const { eventId, data: attendee } = event;
  if (!attendee?.email) return;

  const eventRow = await getEventDetails(eventId);
  if (!eventRow) return;

  logger.info({ eventId, attendeeId: attendee.id }, 'Queueing event-attendee-canceled email');

  await queues.emails.add('send-email', {
    type: 'event-attendee-canceled',
    payload: {
      to: attendee.email,
      attendeeName: attendee.first_name ?? attendee.firstName ?? 'Attendee',
      eventName: eventRow.name,
    },
  });
});

eventBus.subscribe(DomainEvents.EVENT_UPDATED, async (event) => {
  const { eventId, organizationId, before, after, changes } = event;

  const dateChanged = changes?.start_date || changes?.startDate;
  const venueChanged = changes?.venue_name || changes?.venueName;
  if (!dateChanged && !venueChanged) return;

  const changeDescriptions: string[] = [];
  if (dateChanged) changeDescriptions.push('date/time');
  if (venueChanged) changeDescriptions.push('venue');

  const attendees = await db
    .selectFrom('event_attendees')
    .where('event_id', '=', eventId)
    .where('status', '=', 'registered')
    .select(['email', 'first_name'])
    .execute();

  if (attendees.length === 0) return;

  const { date } = formatDate(after?.startDate ?? after?.start_date);
  const venue = (after?.isVirtual ? 'Virtual Event' : after?.venueName ?? after?.venue_name) ?? 'TBD';

  logger.info({ eventId, attendeeCount: attendees.length }, 'Queueing event-updated emails');

  for (const att of attendees) {
    await queues.emails.add('send-email', {
      type: 'event-updated',
      payload: {
        to: (att as any).email,
        attendeeName: (att as any).firstName ?? (att as any).first_name ?? 'Attendee',
        eventName: after?.name ?? 'Event',
        changes: changeDescriptions.join(' and '),
        startDate: date,
        venue,
      },
    });
  }
});

eventBus.subscribe(DomainEvents.EVENT_DELETED, async (event) => {
  const { eventId, organizationId, data: eventData } = event;

  const attendees = await db
    .selectFrom('event_attendees')
    .where('event_id', '=', eventId)
    .where('status', '=', 'registered')
    .select(['email', 'first_name'])
    .execute();

  if (attendees.length === 0) return;

  const org = await db
    .selectFrom('organizations')
    .where('id', '=', organizationId)
    .select(['name'])
    .executeTakeFirst();

  logger.info({ eventId, attendeeCount: attendees.length }, 'Queueing event-canceled emails');

  for (const att of attendees) {
    await queues.emails.add('send-email', {
      type: 'event-canceled',
      payload: {
        to: (att as any).email,
        attendeeName: (att as any).firstName ?? (att as any).first_name ?? 'Attendee',
        eventName: eventData?.name ?? 'Event',
        organizationName: (org as any)?.name ?? 'Your Organization',
      },
    });
  }
});
