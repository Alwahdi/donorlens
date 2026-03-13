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
import { logger } from '../../observability/logger.js';

// =============================================================================
// Event: campaign.created
// =============================================================================

eventBus.subscribe('campaign.created', async (event) => {
  const { campaignId, organizationId, data } = event;

  logger.info({ campaignId, organizationId }, 'Campaign created');
});

// =============================================================================
// Event: campaign.updated
// =============================================================================

eventBus.subscribe('campaign.updated', async (event) => {
  const { campaignId, organizationId, changes } = event;

  logger.info({ campaignId, organizationId, changes }, 'Campaign updated');
});

// =============================================================================
// Event: campaign.deleted
// =============================================================================

eventBus.subscribe('campaign.deleted', async (event) => {
  const { campaignId, organizationId } = event;

  logger.info({ campaignId, organizationId }, 'Campaign deleted');
});
