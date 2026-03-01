import { eventBus } from '../../events/bus.js';
import { scheduleSignalComputation } from './signal-computer.js';
import { db } from '../../database/kysely.js';
import { logger } from '../../observability/logger.js';

// donation.created / donation.completed / donation.refunded
// → giving_score (person), campaign_velocity (campaign)
for (const event of ['donation.created', 'donation.completed', 'donation.refunded']) {
  eventBus.subscribe(event, async (payload) => {
    const { donationId, organizationId, data } = payload;

    try {
      const donation = data ?? await db
        .selectFrom('donations')
        .where('id', '=', donationId)
        .selectAll()
        .executeTakeFirst();

      if (!donation) return;

      const contactId = (donation as any).contactId ?? (donation as any).contact_id;
      const campaignId = (donation as any).campaignId ?? (donation as any).campaign_id;

      if (contactId) {
        scheduleSignalComputation(organizationId, 'person', contactId, 'giving_score');
      }

      if (campaignId) {
        scheduleSignalComputation(organizationId, 'campaign', campaignId, 'campaign_velocity');
      }
    } catch (err) {
      logger.error({ err, event, donationId }, 'Signal trigger failed for donation event');
    }
  });
}

// event.attendee_registered / event.attendee_checked_in → engagement_score (person)
for (const event of ['event.attendee_registered', 'event.attendee_checked_in']) {
  eventBus.subscribe(event, async (payload) => {
    const { organizationId, attendeeId, data } = payload;

    try {
      const attendee = data ?? await db
        .selectFrom('event_attendees')
        .where('id', '=', attendeeId)
        .selectAll()
        .executeTakeFirst();

      if (!attendee) return;

      const contactId = (attendee as any).contactId ?? (attendee as any).contact_id;
      if (contactId) {
        scheduleSignalComputation(organizationId, 'person', contactId, 'engagement_score');
      }
    } catch (err) {
      logger.error({ err, event, attendeeId }, 'Signal trigger failed for attendee event');
    }
  });
}
