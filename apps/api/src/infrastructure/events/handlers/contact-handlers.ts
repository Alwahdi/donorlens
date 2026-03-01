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
import { queues } from '../../jobs/queues.js';
import { logger } from '../../observability/logger.js';

// =============================================================================
// Event: contact.created
// =============================================================================

eventBus.subscribe('contact.created', async (event) => {
  const { contactId, organizationId, data } = event;

  logger.info({ contactId, organizationId }, 'Contact created');

  // TODO: Add side effects here
  // Example: Generate embeddings for semantic search
  // await queues.ai.add('generate-embedding', {
  //   entityType: 'contact',
  //   entityId: contactId,
  //   organizationId,
  //   text: data.name + ' ' + (data.description || ''),
  // });

  // Example: Send webhook
  // await queues.webhooks.add('send-webhook', {
  //   organizationId,
  //   event: 'contact.created',
  //   payload: data,
  // });
});

// =============================================================================
// Event: contact.updated
// =============================================================================

eventBus.subscribe('contact.updated', async (event) => {
  const { contactId, organizationId, changes } = event;

  logger.info({ contactId, organizationId, changes }, 'Contact updated');

  // TODO: Add side effects here
  // Example: Re-generate embeddings if content changed
  // if (changes.name || changes.description) {
  //   await queues.ai.add('generate-embedding', {
  //     entityType: 'contact',
  //     entityId: contactId,
  //     organizationId,
  //   });
  // }
});

// =============================================================================
// Event: contact.deleted
// =============================================================================

eventBus.subscribe('contact.deleted', async (event) => {
  const { contactId, organizationId } = event;

  logger.info({ contactId, organizationId }, 'Contact deleted');

  // TODO: Add cleanup logic here
  // Example: Delete related embeddings
  // await pool.query(
  //   'DELETE FROM contact_embeddings WHERE contact_id = $1',
  //   [contactId]
  // );
});
