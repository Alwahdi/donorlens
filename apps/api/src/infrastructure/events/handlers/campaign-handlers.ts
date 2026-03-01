/**
 * Campaign Event Handlers
 *
 * Subscribe to domain events and trigger side effects.
 *
 * Examples:
 * - Generate embeddings when campaign is created/updated
 * - Send notifications
 * - Update analytics
 * - Trigger webhooks
 */

import { eventBus } from '../bus.js';
import { queues } from '../../jobs/queues.js';
import { logger } from '../../observability/logger.js';

// =============================================================================
// Event: campaign.created
// =============================================================================

eventBus.subscribe('campaign.created', async (event) => {
  const { campaignId, organizationId, data } = event;

  logger.info({ campaignId, organizationId }, 'Campaign created');

  // TODO: Add side effects here
  // Example: Generate embeddings for semantic search
  // await queues.ai.add('generate-embedding', {
  //   entityType: 'campaign',
  //   entityId: campaignId,
  //   organizationId,
  //   text: data.name + ' ' + (data.description || ''),
  // });

  // Example: Send webhook
  // await queues.webhooks.add('send-webhook', {
  //   organizationId,
  //   event: 'campaign.created',
  //   payload: data,
  // });
});

// =============================================================================
// Event: campaign.updated
// =============================================================================

eventBus.subscribe('campaign.updated', async (event) => {
  const { campaignId, organizationId, changes } = event;

  logger.info({ campaignId, organizationId, changes }, 'Campaign updated');

  // TODO: Add side effects here
  // Example: Re-generate embeddings if content changed
  // if (changes.name || changes.description) {
  //   await queues.ai.add('generate-embedding', {
  //     entityType: 'campaign',
  //     entityId: campaignId,
  //     organizationId,
  //   });
  // }
});

// =============================================================================
// Event: campaign.deleted
// =============================================================================

eventBus.subscribe('campaign.deleted', async (event) => {
  const { campaignId, organizationId } = event;

  logger.info({ campaignId, organizationId }, 'Campaign deleted');

  // TODO: Add cleanup logic here
  // Example: Delete related embeddings
  // await pool.query(
  //   'DELETE FROM campaign_embeddings WHERE campaign_id = $1',
  //   [campaignId]
  // );
});
