import { eventBus } from '../../bus.js';
import { queues } from '../../../jobs/queues.js';
import { logger } from '../../../observability/logger.js';
import { DomainEvents } from '../../domain-events.js';
import { pool } from '../../../database/client.js';
import { env } from '../../../env.js';

async function getOrgEmailAndName(organizationId: string): Promise<{ email: string; name: string } | null> {
  const result = await pool.query(
    `SELECT o.email, o.name FROM organizations o WHERE o.id = $1`,
    [organizationId]
  );
  return result.rows[0] ?? null;
}

async function getAdminEmail(): Promise<string> {
  const result = await pool.query(
    `SELECT u.email FROM platform_admins pa JOIN users u ON u.id = pa.user_id LIMIT 1`
  );
  return result.rows[0]?.email ?? env.SENDGRID_FROM_EMAIL ?? 'admin@donorlens.com';
}

const frontendUrl = () => env.FRONTEND_URL ?? 'http://localhost:3000';

eventBus.subscribe(DomainEvents.ONBOARDING_SUBMITTED, async (event) => {
  const { organizationId } = event;
  logger.info({ organizationId }, 'Queueing verification-submitted-admin email');

  const org = await getOrgEmailAndName(organizationId);
  if (!org) return;

  const adminEmail = await getAdminEmail();

  await queues.emails.add('send-email', {
    type: 'verification-submitted-admin',
    payload: {
      to: adminEmail,
      organizationName: org.name,
      organizationId,
      reviewUrl: `${frontendUrl()}/admin/onboarding/${organizationId}`,
    },
  });
});

eventBus.subscribe(DomainEvents.ONBOARDING_APPROVED, async (event) => {
  const { organizationId } = event;
  logger.info({ organizationId }, 'Queueing verification-approved email');

  const org = await getOrgEmailAndName(organizationId);
  if (!org) return;

  await queues.emails.add('send-email', {
    type: 'verification-approved',
    payload: {
      to: org.email,
      organizationName: org.name,
      dashboardUrl: `${frontendUrl()}/dashboard`,
    },
  });
});

eventBus.subscribe(DomainEvents.ONBOARDING_REJECTED, async (event) => {
  const { organizationId, rejectionReason } = event;
  logger.info({ organizationId }, 'Queueing verification-rejected email');

  const org = await getOrgEmailAndName(organizationId);
  if (!org) return;

  await queues.emails.add('send-email', {
    type: 'verification-rejected',
    payload: {
      to: org.email,
      organizationName: org.name,
      reason: rejectionReason ?? 'Your verification was not approved.',
      resubmitUrl: `${frontendUrl()}/onboarding`,
    },
  });
});

eventBus.subscribe(DomainEvents.ONBOARDING_INFO_REQUESTED, async (event) => {
  const { organizationId, notes } = event;
  logger.info({ organizationId }, 'Queueing verification-info-requested email');

  const org = await getOrgEmailAndName(organizationId);
  if (!org) return;

  await queues.emails.add('send-email', {
    type: 'verification-info-requested',
    payload: {
      to: org.email,
      organizationName: org.name,
      notes: notes ?? 'Additional information is required.',
      onboardingUrl: `${frontendUrl()}/onboarding`,
    },
  });
});
