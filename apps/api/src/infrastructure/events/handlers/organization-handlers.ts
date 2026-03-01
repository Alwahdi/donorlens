/**
 * Organization Event Handlers
 *
 * Subscribe to domain events and trigger side effects.
 *
 * Examples:
 * - Generate embeddings when organization is created/updated
 * - Send notifications
 * - Update analytics
 * - Trigger webhooks
 */

import { eventBus } from '../bus.js';
import { queues } from '../../jobs/queues.js';
import { logger } from '../../observability/logger.js';

// =============================================================================
// Event: organization.created
// =============================================================================

eventBus.subscribe('organization.created', async (event) => {
  const { organizationId, data } = event;

  logger.info({ organizationId }, 'Organization created');

  // TODO: Add side effects here
  // Example: Generate embeddings for semantic search
  // await queues.ai.add('generate-embedding', {
  //   entityType: 'organization',
  //   entityId: organizationId,
  //   organizationId,
  //   text: data.name + ' ' + (data.description || ''),
  // });

  // Example: Send webhook
  // await queues.webhooks.add('send-webhook', {
  //   organizationId,
  //   event: 'organization.created',
  //   payload: data,
  // });
});

// =============================================================================
// Event: organization.updated
// =============================================================================

eventBus.subscribe('organization.updated', async (event) => {
  const { organizationId, changes } = event;

  logger.info({ organizationId, changes }, 'Organization updated');

  // TODO: Add side effects here
  // Example: Re-generate embeddings if content changed
  // if (changes.name || changes.description) {
  //   await queues.ai.add('generate-embedding', {
  //     entityType: 'organization',
  //     entityId: organizationId,
  //     organizationId,
  //   });
  // }
});

// =============================================================================
// Event: organization.deleted
// =============================================================================

eventBus.subscribe('organization.deleted', async (event) => {
  const { organizationId } = event;

  logger.info({ organizationId }, 'Organization deleted');

  // TODO: Add cleanup logic here
  // Example: Delete related embeddings
  // await pool.query(
  //   'DELETE FROM organization_embeddings WHERE organization_id = $1',
  //   [organizationId]
  // );
});
