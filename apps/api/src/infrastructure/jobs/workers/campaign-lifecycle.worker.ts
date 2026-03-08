import { queues } from '../queues.js';
import { campaignRepository } from '../../../modules/campaigns/repositories/campaign.repository.js';
import { db } from '../../database/kysely.js';
import { eventBus } from '../../events/bus.js';
import { logger } from '../../observability/logger.js';

queues.analytics.process('check-campaign-lifecycle', async () => {
  let activated = 0;
  let completed = 0;

  // Auto-activate: draft campaigns whose start_date has passed
  const toActivate = await campaignRepository.findDraftsPastStartDate();

  for (const row of toActivate) {
    const id = row.id;
    const orgId = row.organizationId ?? row.organization_id;
    try {
      await (db.updateTable('campaigns') as any)
        .set({ status: 'active', updated_at: new Date() })
        .where('id', '=', id)
        .where('status', '=', 'draft')
        .execute();

      await eventBus.publish('campaign.updated', {
        campaignId: id,
        organizationId: orgId,
        changes: { status: 'active' },
        automated: true,
      });
      activated++;
    } catch (err) {
      logger.error({ campaignId: id, error: err }, 'Failed to auto-activate campaign');
    }
  }

  // Auto-complete: active campaigns whose end_date has passed
  const toComplete = await campaignRepository.findActivePastEndDate();

  for (const row of toComplete) {
    const id = row.id;
    const orgId = row.organizationId ?? row.organization_id;
    try {
      await (db.updateTable('campaigns') as any)
        .set({ status: 'completed', updated_at: new Date() })
        .where('id', '=', id)
        .where('status', '=', 'active')
        .execute();

      await eventBus.publish('campaign.completed', {
        campaignId: id,
        organizationId: orgId,
        automated: true,
      });
      completed++;
    } catch (err) {
      logger.error({ campaignId: id, error: err }, 'Failed to auto-complete campaign');
    }
  }

  if (activated || completed) {
    logger.info({ activated, completed }, 'Campaign lifecycle check completed');
  }
});
