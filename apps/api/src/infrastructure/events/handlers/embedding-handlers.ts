import { eventBus } from '../bus.js';
import { DomainEvents } from '../domain-events.js';
import { queues } from '../../jobs/queues.js';
import { logger } from '../../observability/logger.js';

// Contact created → generate embedding
eventBus.subscribe(DomainEvents.CONTACT_CREATED, async (event: any) => {
  await queues.ai.add('generate-embedding', {
    entityType: 'contact',
    entityId: event.contactId,
    organizationId: event.organizationId,
  });
  logger.debug({ contactId: event.contactId }, 'Queued embedding generation for contact');
});

// Contact updated → regenerate embedding
eventBus.subscribe(DomainEvents.CONTACT_UPDATED, async (event: any) => {
  const nameOrEmailChanged =
    event.before?.first_name !== event.after?.first_name ||
    event.before?.last_name !== event.after?.last_name ||
    event.before?.email !== event.after?.email;

  if (nameOrEmailChanged) {
    await queues.ai.add('generate-embedding', {
      entityType: 'contact',
      entityId: event.contactId,
      organizationId: event.organizationId,
    });
    logger.debug({ contactId: event.contactId }, 'Queued embedding regeneration for contact');
  }
});

// Campaign created → generate embedding
eventBus.subscribe(DomainEvents.CAMPAIGN_CREATED, async (event: any) => {
  await queues.ai.add('generate-embedding', {
    entityType: 'campaign',
    entityId: event.campaignId,
    organizationId: event.organizationId,
  });
  logger.debug({ campaignId: event.campaignId }, 'Queued embedding generation for campaign');
});

// Campaign updated → regenerate embedding
eventBus.subscribe(DomainEvents.CAMPAIGN_UPDATED, async (event: any) => {
  const nameOrDescChanged =
    event.before?.name !== event.after?.name ||
    event.before?.description !== event.after?.description;

  if (nameOrDescChanged) {
    await queues.ai.add('generate-embedding', {
      entityType: 'campaign',
      entityId: event.campaignId,
      organizationId: event.organizationId,
    });
    logger.debug({ campaignId: event.campaignId }, 'Queued embedding regeneration for campaign');
  }
});
