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
import { logger } from '../../observability/logger.js';

// =============================================================================
// Event: donation.created
// =============================================================================

eventBus.subscribe('donation.created', async (event) => {
  const { donationId, organizationId, data } = event;

  logger.info({ donationId, organizationId }, 'Donation created');
});

// =============================================================================
// Event: donation.updated
// =============================================================================

eventBus.subscribe('donation.updated', async (event) => {
  const { donationId, organizationId, changes } = event;

  logger.info({ donationId, organizationId, changes }, 'Donation updated');
});

// =============================================================================
// Event: donation.deleted
// =============================================================================

eventBus.subscribe('donation.deleted', async (event) => {
  const { donationId, organizationId } = event;

  logger.info({ donationId, organizationId }, 'Donation deleted');
});
