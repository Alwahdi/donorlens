import { eventBus } from '../../events/bus.js';
import { db } from '../../database/kysely.js';
import { relationshipRepository } from '../repositories/relationship.repository.js';
import { logger } from '../../observability/logger.js';
import type { CreateRelationshipDto } from '../types.js';

// donation.created → GAVE (person→gift) + SUPPORTS (gift→campaign)
eventBus.subscribe('donation.created', async (event) => {
  const { donationId, organizationId, data } = event;

  try {
    const donation = data ?? await db
      .selectFrom('donations')
      .where('id', '=', donationId)
      .selectAll()
      .executeTakeFirst();

    if (!donation) return;

    const contactId = donation.contactId ?? donation.contact_id;
    const campaignId = donation.campaignId ?? donation.campaign_id;

    if (contactId) {
      await relationshipRepository.upsertRelationship({
        organizationId,
        sourceType: 'person',
        sourceId: contactId,
        targetType: 'gift',
        targetId: donationId,
        relationshipType: 'GAVE',
      });
    }

    if (campaignId) {
      await relationshipRepository.upsertRelationship({
        organizationId,
        sourceType: 'gift',
        sourceId: donationId,
        targetType: 'campaign',
        targetId: campaignId,
        relationshipType: 'SUPPORTS',
      });
    }
  } catch (err) {
    logger.error({ err, donationId, organizationId }, 'Failed to sync donation relationships');
  }
});

// event.attendee_registered → ATTENDED (person→event)
eventBus.subscribe('event.attendee_registered', async (event) => {
  const { eventId, organizationId, attendeeId, data } = event;

  try {
    const attendee = data ?? await db
      .selectFrom('event_attendees')
      .where('id', '=', attendeeId)
      .selectAll()
      .executeTakeFirst();

    if (!attendee) return;

    const contactId = attendee.contactId ?? attendee.contact_id;
    if (contactId) {
      await relationshipRepository.upsertRelationship({
        organizationId,
        sourceType: 'person',
        sourceId: contactId,
        targetType: 'event',
        targetId: eventId,
        relationshipType: 'ATTENDED',
      });
    }
  } catch (err) {
    logger.error({ err, eventId, organizationId }, 'Failed to sync attendee relationship');
  }
});

// event.attendee_canceled → end ATTENDED relationship
eventBus.subscribe('event.attendee_canceled', async (event) => {
  const { eventId, organizationId, attendeeId, data } = event;

  try {
    const attendee = data ?? await db
      .selectFrom('event_attendees')
      .where('id', '=', attendeeId)
      .selectAll()
      .executeTakeFirst();

    if (!attendee) return;

    const contactId = attendee.contactId ?? attendee.contact_id;
    if (contactId) {
      await relationshipRepository.endRelationship(
        organizationId,
        'person',
        contactId,
        'event',
        eventId,
        'ATTENDED'
      );
    }
  } catch (err) {
    logger.error({ err, eventId, organizationId }, 'Failed to end attendee relationship');
  }
});

// event.created → LINKED_TO (campaign→event) if campaign_id set
eventBus.subscribe('event.created', async (event) => {
  const { eventId, organizationId, data } = event;

  try {
    const evt = data ?? await db
      .selectFrom('events')
      .where('id', '=', eventId)
      .selectAll()
      .executeTakeFirst();

    if (!evt) return;

    const campaignId = evt.campaignId ?? evt.campaign_id;
    if (campaignId) {
      await relationshipRepository.upsertRelationship({
        organizationId,
        sourceType: 'campaign',
        sourceId: campaignId,
        targetType: 'event',
        targetId: eventId,
        relationshipType: 'LINKED_TO',
      });
    }
  } catch (err) {
    logger.error({ err, eventId, organizationId }, 'Failed to sync event→campaign relationship');
  }
});

// task.created → ASSIGNED_TO (person→task) if contact_id set
eventBus.subscribe('task.created', async (event) => {
  const { taskId, organizationId, data } = event;

  try {
    const task = data ?? await db
      .selectFrom('tasks')
      .where('id', '=', taskId)
      .selectAll()
      .executeTakeFirst();

    if (!task) return;

    const contactId = task.contactId ?? task.contact_id;
    if (contactId) {
      await relationshipRepository.upsertRelationship({
        organizationId,
        sourceType: 'person',
        sourceId: contactId,
        targetType: 'task',
        targetId: taskId,
        relationshipType: 'ASSIGNED_TO',
      });
    }
  } catch (err) {
    logger.error({ err, taskId, organizationId }, 'Failed to sync task relationship');
  }
});

// segment.updated → rebuild MEMBER_OF for that segment
eventBus.subscribe('segment.updated', async (event) => {
  const { segmentId, organizationId } = event as any;
  if (!segmentId || !organizationId) return;

  try {
    const members = await db
      .selectFrom('segment_members')
      .where('segment_id', '=', segmentId)
      .select(['contact_id', 'segment_id'])
      .execute();

    const dtos: CreateRelationshipDto[] = members.map((m) => ({
      organizationId,
      sourceType: 'person' as const,
      sourceId: (m as any).contactId ?? (m as any).contact_id,
      targetType: 'segment' as const,
      targetId: segmentId,
      relationshipType: 'MEMBER_OF' as const,
    }));

    if (dtos.length > 0) {
      await relationshipRepository.bulkUpsert(dtos);
    }
  } catch (err) {
    logger.error({ err, segmentId, organizationId }, 'Failed to sync segment memberships');
  }
});
