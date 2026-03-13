import { eventBus } from '../../bus.js';
import { queues } from '../../../jobs/queues.js';
import { logger } from '../../../observability/logger.js';
import { DomainEvents } from '../../domain-events.js';
import { pool } from '../../../database/client.js';
import { env } from '../../../env.js';
import { createNotification } from '../../../../modules/notifications/service.js';

async function getOrgName(organizationId: string): Promise<string> {
  const result = await pool.query(`SELECT name FROM organizations WHERE id = $1`, [organizationId]);
  return result.rows[0]?.name ?? 'Your Organization';
}

async function getUserInfo(userId: string): Promise<{ email: string; name: string } | null> {
  const result = await pool.query(`SELECT email, first_name, last_name FROM users WHERE id = $1`, [
    userId,
  ]);
  if (result.rows.length === 0) return null;
  const row = result.rows[0];
  return {
    email: row.email,
    name: [row.first_name, row.last_name].filter(Boolean).join(' ') || row.email.split('@')[0],
  };
}

const frontendUrl = () => env.FRONTEND_URL ?? 'http://localhost:3000';

eventBus.subscribe(DomainEvents.SUPPORT_TICKET_CREATED, async (event) => {
  const { organizationId, userId, ticketId, ticketTitle, ticketCategory, ticketPriority } = event;

  const [orgName, user] = await Promise.all([getOrgName(organizationId), getUserInfo(userId)]);
  if (!user) return;

  logger.info({ organizationId, ticketId }, 'Queueing support-ticket-created email');

  await queues.emails.add('send-email', {
    type: 'support-ticket-created',
    payload: {
      to: user.email,
      userName: user.name,
      ticketId,
      ticketTitle,
      ticketCategory,
      ticketPriority,
      organizationName: orgName,
      ticketUrl: `${frontendUrl()}/dashboard/help?tab=tickets`,
    },
  });

  await createNotification({
    organizationId,
    userId,
    type: 'support.ticket_created',
    category: 'support',
    title: 'Ticket Created',
    message: `Your support ticket "${ticketTitle}" has been submitted.`,
    actionUrl: '/dashboard/help?tab=tickets',
  });
});

eventBus.subscribe(DomainEvents.SUPPORT_TICKET_REPLY, async (event) => {
  const {
    organizationId,
    ticketId,
    ticketTitle,
    recipientUserId,
    replierUserId,
    message,
    isAdminReply,
  } = event;

  const [orgName, recipient, replier] = await Promise.all([
    getOrgName(organizationId),
    getUserInfo(recipientUserId),
    getUserInfo(replierUserId),
  ]);
  if (!recipient) return;

  logger.info({ organizationId, ticketId }, 'Queueing support-ticket-reply email');

  await queues.emails.add('send-email', {
    type: 'support-ticket-reply',
    payload: {
      to: recipient.email,
      userName: recipient.name,
      ticketTitle,
      replyPreview: message,
      replierName: replier?.name ?? 'Support Team',
      isAdminReply,
      organizationName: orgName,
      ticketUrl: `${frontendUrl()}/dashboard/help?tab=tickets`,
    },
  });

  await createNotification({
    organizationId,
    userId: recipientUserId,
    actorId: replierUserId,
    type: 'support.ticket_reply',
    category: 'support',
    title: isAdminReply ? 'Support Team Replied' : 'New Reply on Ticket',
    message: `${isAdminReply ? 'Support team' : (replier?.name ?? 'Someone')} replied to "${ticketTitle}"`,
    actionUrl: '/dashboard/help?tab=tickets',
  });
});

eventBus.subscribe(DomainEvents.SUPPORT_TICKET_STATUS_CHANGED, async (event) => {
  const { organizationId, userId, ticketTitle, oldStatus, newStatus } = event;

  const [orgName, user] = await Promise.all([getOrgName(organizationId), getUserInfo(userId)]);
  if (!user) return;

  logger.info({ organizationId, oldStatus, newStatus }, 'Queueing support-ticket-status email');

  await queues.emails.add('send-email', {
    type: 'support-ticket-status',
    payload: {
      to: user.email,
      userName: user.name,
      ticketTitle,
      oldStatus,
      newStatus,
      organizationName: orgName,
      ticketUrl: `${frontendUrl()}/dashboard/help?tab=tickets`,
    },
  });

  const statusLabels: Record<string, string> = {
    open: 'Open',
    in_progress: 'In Progress',
    pending: 'Pending',
    resolved: 'Resolved',
    closed: 'Closed',
  };

  await createNotification({
    organizationId,
    userId,
    type: 'support.ticket_status',
    category: 'support',
    title: 'Ticket Status Updated',
    message: `"${ticketTitle}" is now ${statusLabels[newStatus] ?? newStatus}`,
    actionUrl: '/dashboard/help?tab=tickets',
  });
});
