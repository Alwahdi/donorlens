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
import { logger } from '../../observability/logger.js';

// =============================================================================
// Event: organization.created
// =============================================================================

eventBus.subscribe('organization.created', async (event) => {
  const { organizationId, data } = event;

  logger.info({ organizationId }, 'Organization created');
});

// =============================================================================
// Event: organization.updated
// =============================================================================

eventBus.subscribe('organization.updated', async (event) => {
  const { organizationId, changes } = event;

  logger.info({ organizationId, changes }, 'Organization updated');
});

// =============================================================================
// Event: organization.deleted
// =============================================================================

eventBus.subscribe('organization.deleted', async (event) => {
  const { organizationId } = event;

  logger.info({ organizationId }, 'Organization deleted');
});
