/**
 * Donation Event Handlers
 *
 * Subscribe to domain events and trigger side effects.
 *
 * Examples:
 * - Generate embeddings when donation is created/updated
 * - Send notifications
 * - Update analytics
 * - Trigger webhooks
 */

import { eventBus } from '../bus.js';
import { queues } from '../../jobs/queues.js';
import { logger } from '../../observability/logger.js';

// =============================================================================
// Event: donation.created
// =============================================================================

eventBus.subscribe('donation.created', async (event) => {
  const { donationId, organizationId, data } = event;

  logger.info({ donationId, organizationId }, 'Donation created');

  // TODO: Add side effects here
  // Example: Generate embeddings for semantic search
  // await queues.ai.add('generate-embedding', {
  //   entityType: 'donation',
  //   entityId: donationId,
  //   organizationId,
  //   text: data.name + ' ' + (data.description || ''),
  // });

  // Example: Send webhook
  // await queues.webhooks.add('send-webhook', {
  //   organizationId,
  //   event: 'donation.created',
  //   payload: data,
  // });
});

// =============================================================================
// Event: donation.updated
// =============================================================================

eventBus.subscribe('donation.updated', async (event) => {
  const { donationId, organizationId, changes } = event;

  logger.info({ donationId, organizationId, changes }, 'Donation updated');

  // TODO: Add side effects here
  // Example: Re-generate embeddings if content changed
  // if (changes.name || changes.description) {
  //   await queues.ai.add('generate-embedding', {
  //     entityType: 'donation',
  //     entityId: donationId,
  //     organizationId,
  //   });
  // }
});

// =============================================================================
// Event: donation.deleted
// =============================================================================

eventBus.subscribe('donation.deleted', async (event) => {
  const { donationId, organizationId } = event;

  logger.info({ donationId, organizationId }, 'Donation deleted');

  // TODO: Add cleanup logic here
  // Example: Delete related embeddings
  // await pool.query(
  //   'DELETE FROM donation_embeddings WHERE donation_id = $1',
  //   [donationId]
  // );
});
