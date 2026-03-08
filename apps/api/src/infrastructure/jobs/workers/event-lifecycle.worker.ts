import { queues } from '../queues.js';
import { db } from '../../database/kysely.js';
import { eventBus } from '../../events/bus.js';
import { logger } from '../../observability/logger.js';

queues.analytics.process('check-event-lifecycle', async () => {
  const now = new Date();
  const yesterday = new Date(now.getTime() - 86_400_000);

  // ── Auto-publish: drafts past start_date ────────────────────────────────
  let activated = 0;
  try {
    const drafts = await (db.selectFrom('events') as any)
      .where('status', '=', 'draft')
      .where('deleted_at', 'is', null)
      .where('start_date', '<=', now)
      .select(['id', 'organization_id', 'name'])
      .execute();

    for (const event of drafts) {
      const orgId = event.organization_id ?? event.organizationId;
      await (db.updateTable('events') as any)
        .set({ status: 'published', updated_at: now })
        .where('id', '=', event.id)
        .where('status', '=', 'draft')
        .execute();

      await eventBus.publish('event.updated', {
        eventId: event.id,
        organizationId: orgId,
        automated: true,
        changes: { status: 'published' },
      });
      activated++;
    }
  } catch (err) {
    logger.error({ err }, 'Event auto-publish failed');
  }

  // ── Auto-complete: published events past end_date ───────────────────────
  let completed = 0;
  try {
    const past = await (db.selectFrom('events') as any)
      .where('status', '=', 'published')
      .where('deleted_at', 'is', null)
      .where('end_date', 'is not', null)
      .where('end_date', '<=', now)
      .select(['id', 'organization_id', 'name'])
      .execute();

    for (const event of past) {
      const orgId = event.organization_id ?? event.organizationId;
      await (db.updateTable('events') as any)
        .set({ status: 'completed', updated_at: now })
        .where('id', '=', event.id)
        .where('status', '=', 'published')
        .execute();

      await eventBus.publish('event.completed', {
        eventId: event.id,
        organizationId: orgId,
        automated: true,
      });
      completed++;
    }
  } catch (err) {
    logger.error({ err }, 'Event auto-complete failed');
  }

  // ── Mark no-shows: completed events 24h+ past end_date ─────────────────
  let noShows = 0;
  try {
    const completedEvents = await (db.selectFrom('events') as any)
      .where('status', '=', 'completed')
      .where('deleted_at', 'is', null)
      .where('end_date', 'is not', null)
      .where('end_date', '<=', yesterday)
      .select(['id'])
      .execute();

    for (const event of completedEvents) {
      try {
        await (db.updateTable('event_attendees') as any)
          .set({ status: 'no_show', updated_at: now })
          .where('event_id', '=', event.id)
          .where('status', '=', 'registered')
          .execute();
        noShows++;
      } catch {
        // Acceptable — may have no attendees
      }
    }
  } catch (err) {
    logger.error({ err }, 'Event no-show marking failed');
  }

  // ── Expire invitations past registration_deadline ───────────────────────
  let expired = 0;
  try {
    const expiredEvents = await (db.selectFrom('events') as any)
      .where('deleted_at', 'is', null)
      .where('registration_deadline', 'is not', null)
      .where('registration_deadline', '<=', now)
      .select(['id'])
      .execute();

    for (const event of expiredEvents) {
      try {
        await (db.updateTable('event_invitations') as any)
          .set({ status: 'expired', updated_at: now })
          .where('event_id', '=', event.id)
          .where('status', 'in', ['pending', 'sent', 'delivered'])
          .execute();
        expired++;
      } catch {
        // Acceptable — may have no invitations
      }
    }
  } catch (err) {
    logger.error({ err }, 'Event invitation expiry failed');
  }

  if (activated || completed || noShows || expired) {
    logger.info(
      { activated, completed, noShows, expired },
      'Event lifecycle check completed'
    );
  }
});
