/**
 * Event Event Handlers
 *
 * Subscribe to domain events and trigger side effects.
 *
 * Examples:
 * - Generate embeddings when event is created/updated
 * - Send notifications
 * - Update analytics
 * - Trigger webhooks
 */

import { eventBus } from '../bus.js';
import { logger } from '../../observability/logger.js';

// =============================================================================
// Event: event.created
// =============================================================================

eventBus.subscribe('event.created', async (event) => {
  const { eventId, organizationId, data } = event;

  logger.info({ eventId, organizationId }, 'Event created');

  // TODO: Add side effects here
  // Example: Generate embeddings for semantic search
  // await queues.ai.add('generate-embedding', {
  //   entityType: 'event',
  //   entityId: eventId,
  //   organizationId,
  //   text: data.name + ' ' + (data.description || ''),
  // });

  // Example: Send webhook
  // await queues.webhooks.add('send-webhook', {
  //   organizationId,
  //   event: 'event.created',
  //   payload: data,
  // });
});

// =============================================================================
// Event: event.updated
// =============================================================================

eventBus.subscribe('event.updated', async (event) => {
  const { eventId, organizationId, changes } = event;

  logger.info({ eventId, organizationId, changes }, 'Event updated');

  // TODO: Add side effects here
  // Example: Re-generate embeddings if content changed
  // if (changes.name || changes.description) {
  //   await queues.ai.add('generate-embedding', {
  //     entityType: 'event',
  //     entityId: eventId,
  //     organizationId,
  //   });
  // }
});

// =============================================================================
// Event: event.deleted
// =============================================================================

eventBus.subscribe('event.deleted', async (event) => {
  const { eventId, organizationId } = event;

  logger.info({ eventId, organizationId }, 'Event deleted');

  // TODO: Add cleanup logic here
  // Example: Delete related embeddings
  // await pool.query(
  //   'DELETE FROM event_embeddings WHERE event_id = $1',
  //   [eventId]
  // );
});
