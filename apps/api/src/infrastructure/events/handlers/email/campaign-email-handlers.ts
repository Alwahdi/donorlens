import { eventBus } from '../../bus.js';
import { queues } from '../../../jobs/queues.js';
import { logger } from '../../../observability/logger.js';
import { DomainEvents } from '../../domain-events.js';
import { pool } from '../../../database/client.js';

async function getOrgAdminEmail(organizationId: string): Promise<{ email: string; orgName: string } | null> {
  const result = await pool.query(
    `SELECT u.email, o.name as org_name
     FROM organization_members om
     JOIN users u ON u.id = om.user_id
     JOIN organizations o ON o.id = om.organization_id
     WHERE om.organization_id = $1 AND om.role = 'owner'
     LIMIT 1`,
    [organizationId]
  );
  return result.rows[0] ? { email: result.rows[0].email, orgName: result.rows[0].org_name } : null;
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
}

eventBus.subscribe(DomainEvents.CAMPAIGN_GOAL_REACHED, async (event) => {
  const { campaignId, organizationId, data } = event;

  const admin = await getOrgAdminEmail(organizationId);
  if (!admin) return;

  logger.info({ campaignId }, 'Queueing campaign-goal-reached email');

  await queues.emails.add('send-email', {
    type: 'campaign-goal-reached',
    payload: {
      to: admin.email,
      organizationName: admin.orgName,
      campaignName: data?.name ?? 'Your Campaign',
      goalAmount: formatCurrency(data?.goalAmount ?? 0),
      raisedAmount: formatCurrency(data?.raisedAmount ?? data?.raised ?? 0),
    },
  });
});

eventBus.subscribe(DomainEvents.CAMPAIGN_COMPLETED, async (event) => {
  const { campaignId, organizationId, data } = event;

  const admin = await getOrgAdminEmail(organizationId);
  if (!admin) return;

  logger.info({ campaignId }, 'Queueing campaign-completed email');

  await queues.emails.add('send-email', {
    type: 'campaign-completed',
    payload: {
      to: admin.email,
      organizationName: admin.orgName,
      campaignName: data?.name ?? 'Your Campaign',
      totalRaised: formatCurrency(data?.raisedAmount ?? data?.raised ?? 0),
      donorCount: data?.donorCount ?? 0,
    },
  });
});
