import { eventBus } from '../../bus.js';
import { queues } from '../../../jobs/queues.js';
import { logger } from '../../../observability/logger.js';
import { DomainEvents } from '../../domain-events.js';
import { pool } from '../../../database/client.js';
import { env } from '../../../env.js';

async function getOrgAdminEmail(organizationId: string): Promise<{ email: string; name: string } | null> {
  const result = await pool.query(
    `SELECT u.email, o.name as org_name
     FROM organization_members om
     JOIN users u ON u.id = om.user_id
     JOIN organizations o ON o.id = om.organization_id
     WHERE om.organization_id = $1 AND om.role = 'owner'
     LIMIT 1`,
    [organizationId]
  );
  return result.rows[0] ? { email: result.rows[0].email, name: result.rows[0].org_name } : null;
}

const frontendUrl = () => env.FRONTEND_URL ?? 'http://localhost:3000';

eventBus.subscribe(DomainEvents.SUBSCRIPTION_PAYMENT_FAILED, async (event) => {
  const { organizationId, plan } = event;

  const admin = await getOrgAdminEmail(organizationId);
  if (!admin) return;

  logger.info({ organizationId }, 'Queueing subscription-payment-failed email');

  await queues.emails.add('send-email', {
    type: 'subscription-payment-failed',
    payload: {
      to: admin.email,
      organizationName: admin.name,
      plan: plan ?? 'your',
      updatePaymentUrl: `${frontendUrl()}/dashboard/billing`,
    },
  });
});

eventBus.subscribe(DomainEvents.SUBSCRIPTION_CREATED, async (event) => {
  const { organizationId, plan } = event;

  const admin = await getOrgAdminEmail(organizationId);
  if (!admin) return;

  logger.info({ organizationId }, 'Queueing subscription-created email');

  await queues.emails.add('send-email', {
    type: 'subscription-created',
    payload: {
      to: admin.email,
      organizationName: admin.name,
      plan: plan ?? 'starter',
    },
  });
});

eventBus.subscribe(DomainEvents.SUBSCRIPTION_CANCELED, async (event) => {
  const { organizationId, plan, activeUntil } = event;

  const admin = await getOrgAdminEmail(organizationId);
  if (!admin) return;

  logger.info({ organizationId }, 'Queueing subscription-canceled email');

  await queues.emails.add('send-email', {
    type: 'subscription-canceled',
    payload: {
      to: admin.email,
      organizationName: admin.name,
      plan: plan ?? 'your',
      activeUntil: activeUntil ?? 'the end of your current billing period',
    },
  });
});

eventBus.subscribe(DomainEvents.STRIPE_CONNECT_ACTIVATED, async (event) => {
  const { organizationId } = event;

  const admin = await getOrgAdminEmail(organizationId);
  if (!admin) return;

  logger.info({ organizationId }, 'Queueing stripe-connect-activated email');

  await queues.emails.add('send-email', {
    type: 'stripe-connect-activated',
    payload: {
      to: admin.email,
      organizationName: admin.name,
    },
  });
});
