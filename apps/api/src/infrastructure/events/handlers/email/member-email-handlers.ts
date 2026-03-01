import { eventBus } from '../../bus.js';
import { queues } from '../../../jobs/queues.js';
import { logger } from '../../../observability/logger.js';
import { DomainEvents } from '../../domain-events.js';
import { pool } from '../../../database/client.js';
import { env } from '../../../env.js';

async function getOrgName(organizationId: string): Promise<string> {
  const result = await pool.query(`SELECT name FROM organizations WHERE id = $1`, [organizationId]);
  return result.rows[0]?.name ?? 'Your Organization';
}

async function getUserInfo(userId: string): Promise<{ email: string; name: string } | null> {
  const result = await pool.query(`SELECT email, first_name, last_name FROM users WHERE id = $1`, [userId]);
  if (result.rows.length === 0) return null;
  const row = result.rows[0];
  return { email: row.email, name: [row.first_name, row.last_name].filter(Boolean).join(' ') || row.email.split('@')[0] };
}

const frontendUrl = () => env.FRONTEND_URL ?? 'http://localhost:3000';

eventBus.subscribe(DomainEvents.MEMBER_INVITED, async (event) => {
  const { organizationId, email, role, invitedByName } = event;

  const orgName = await getOrgName(organizationId);

  logger.info({ organizationId, email }, 'Queueing member-invited email');

  await queues.emails.add('send-email', {
    type: 'member-invited',
    payload: {
      to: email,
      inviterName: invitedByName ?? 'A team member',
      organizationName: orgName,
      role,
      inviteUrl: `${frontendUrl()}/login`,
    },
  });
});

eventBus.subscribe(DomainEvents.MEMBER_ROLE_CHANGED, async (event) => {
  const { organizationId, userId, oldRole, newRole } = event;

  const [orgName, user] = await Promise.all([
    getOrgName(organizationId),
    getUserInfo(userId),
  ]);
  if (!user) return;

  logger.info({ organizationId, userId }, 'Queueing member-role-changed email');

  await queues.emails.add('send-email', {
    type: 'member-role-changed',
    payload: {
      to: user.email,
      memberName: user.name,
      organizationName: orgName,
      oldRole,
      newRole,
    },
  });
});

eventBus.subscribe(DomainEvents.MEMBER_REMOVED, async (event) => {
  const { organizationId, userId } = event;

  const [orgName, user] = await Promise.all([
    getOrgName(organizationId),
    getUserInfo(userId),
  ]);
  if (!user) return;

  logger.info({ organizationId, userId }, 'Queueing member-removed email');

  await queues.emails.add('send-email', {
    type: 'member-removed',
    payload: {
      to: user.email,
      memberName: user.name,
      organizationName: orgName,
    },
  });
});
