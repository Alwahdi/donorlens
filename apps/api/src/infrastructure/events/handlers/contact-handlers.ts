/**
 * Contact Event Handlers
 *
 * Subscribe to domain events and trigger side effects.
 *
 * Examples:
 * - Generate embeddings when contact is created/updated
 * - Send notifications
 * - Update analytics
 * - Trigger webhooks
 */

import { eventBus } from '../bus.js';
import { logger } from '../../observability/logger.js';

// =============================================================================
// Event: contact.created
// =============================================================================

eventBus.subscribe('contact.created', async (event) => {
  const { contactId, organizationId, data } = event;

  logger.info({ contactId, organizationId }, 'Contact created');
});

// =============================================================================
// Event: contact.updated
// =============================================================================

eventBus.subscribe('contact.updated', async (event) => {
  const { contactId, organizationId, changes } = event;

  logger.info({ contactId, organizationId, changes }, 'Contact updated');
});

// =============================================================================
// Event: contact.deleted
// =============================================================================

eventBus.subscribe('contact.deleted', async (event) => {
  const { contactId, organizationId } = event;

  logger.info({ contactId, organizationId }, 'Contact deleted');
});
