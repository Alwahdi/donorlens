import { Job } from 'bull';
import { queues } from '../queues.js';
import { db } from '../../database/kysely.js';
import { pool } from '../../database/client.js';
import { logger } from '../../observability/logger.js';

// Process event reminders — finds events starting in ~24h that haven't had reminders sent
queues.emails.process('check-event-reminders', async (_job: Job) => {
  const now = new Date();
  const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const in25h = new Date(now.getTime() + 25 * 60 * 60 * 1000);

  const events = await db
    .selectFrom('events')
    .where('start_date', '>=', in24h.toISOString() as any)
    .where('start_date', '<', in25h.toISOString() as any)
    .where('reminder_sent_at' as any, 'is', null)
    .select(['id', 'name', 'start_date', 'venue_name', 'is_virtual', 'virtual_url'])
    .execute();

  if (events.length === 0) return;

  logger.info({ eventCount: events.length }, 'Found events needing reminders');

  for (const event of events) {
    const attendees = await db
      .selectFrom('event_attendees')
      .where('event_id', '=', event.id)
      .where('status', '=', 'registered')
      .select(['email', 'first_name'])
      .execute();

    const startDate = event.start_date
      ? new Date(event.start_date).toLocaleDateString('en-US', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        })
      : 'TBD';
    const startTime = event.start_date
      ? new Date(event.start_date).toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';
    const venue = ((event as any).isVirtual ? 'Virtual Event' : (event as any).venueName) ?? 'TBD';

    for (const att of attendees) {
      await queues.emails.add('send-email', {
        type: 'event-reminder',
        payload: {
          to: (att as any).email,
          attendeeName: (att as any).firstName ?? (att as any).first_name ?? 'Attendee',
          eventName: (event as any).name,
          startDate,
          startTime: startTime || undefined,
          venue,
          isVirtual: (event as any).isVirtual ?? false,
          virtualUrl: (event as any).virtualUrl ?? undefined,
        },
      });
    }

    // Mark reminder as sent
    await db
      .updateTable('events')
      .set({ reminder_sent_at: new Date() } as any)
      .where('id', '=', event.id)
      .execute();

    logger.info(
      { eventId: event.id, attendeeCount: attendees.length },
      'Event reminder emails queued'
    );
  }
});

// Process post-event followups — finds events that ended ~24h ago
queues.emails.process('check-post-event-followups', async (_job: Job) => {
  const now = new Date();
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const dayBefore = new Date(now.getTime() - 25 * 60 * 60 * 1000);

  const events = await db
    .selectFrom('events as e')
    .leftJoin('organizations as o', 'o.id', 'e.organization_id')
    .where('e.end_date' as any, '>=', dayBefore.toISOString())
    .where('e.end_date' as any, '<', yesterday.toISOString())
    .select(['e.id', 'e.name', 'e.organization_id', 'o.name as org_name'] as any)
    .execute();

  for (const event of events) {
    const e = event as any;
    const attendees = await db
      .selectFrom('event_attendees')
      .where('event_id', '=', e.id)
      .where('status', 'in', ['registered', 'checked_in'])
      .select(['email', 'first_name'])
      .execute();

    for (const att of attendees) {
      await queues.emails.add('send-email', {
        type: 'post-event-followup',
        payload: {
          to: (att as any).email,
          attendeeName: (att as any).firstName ?? (att as any).first_name ?? 'Attendee',
          eventName: e.name,
          organizationName: e.orgName ?? e.org_name ?? 'Your Organization',
        },
      });
    }

    logger.info(
      { eventId: e.id, attendeeCount: attendees.length },
      'Post-event followup emails queued'
    );
  }
});
