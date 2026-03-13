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
});

// =============================================================================
// Event: event.updated
// =============================================================================

eventBus.subscribe('event.updated', async (event) => {
  const { eventId, organizationId, changes } = event;

  logger.info({ eventId, organizationId, changes }, 'Event updated');
});

// =============================================================================
// Event: event.deleted
// =============================================================================

eventBus.subscribe('event.deleted', async (event) => {
  const { eventId, organizationId } = event;

  logger.info({ eventId, organizationId }, 'Event deleted');
});
