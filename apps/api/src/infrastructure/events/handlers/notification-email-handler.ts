import { queues } from '../../jobs/queues.js';
import { notificationRepository } from '../../../modules/notifications/repository.js';
import { db } from '../../database/index.js';
import { logger } from '../../observability/logger.js';
import { env } from '../../env.js';

export async function enqueueNotificationEmail(notification: {
  organizationId: string;
  userId?: string | null;
  type: string;
  category: string;
  title: string;
  message: string;
  actionUrl?: string | null;
}) {
  try {
    if (!notification.userId) return;

    const prefs = await notificationRepository.getPreferences(
      notification.userId,
      notification.organizationId
    );

    const categoryPref = (prefs as any[]).find((p: any) => p.category === notification.category);
    const emailEnabled = categoryPref?.email ?? categoryPref?.in_app ?? false;
    if (!emailEnabled) return;

    const user = (await db
      .selectFrom('users')
      .select(['email', 'first_name', 'last_name'] as any)
      .where('id', '=', notification.userId)
      .executeTakeFirst()) as
      | {
          email: string;
          firstName?: string;
          lastName?: string;
          first_name?: string;
          last_name?: string;
        }
      | undefined;

    if (!user) return;

    const org = await db
      .selectFrom('organizations')
      .select(['name'])
      .where('id', '=', notification.organizationId)
      .executeTakeFirst();

    const frontendUrl = env.FRONTEND_URL ?? 'http://localhost:3000';
    const actionUrl = notification.actionUrl
      ? `${frontendUrl}${notification.actionUrl}`
      : undefined;
    const unsubscribeUrl = `${frontendUrl}/dashboard/settings/notifications`;

    await queues.emails.add('send-email', {
      type: 'notification' as const,
      payload: {
        to: user.email,
        userName:
          [user.firstName ?? user.first_name, user.lastName ?? user.last_name]
            .filter(Boolean)
            .join(' ') || 'there',
        title: notification.title,
        message: notification.message,
        category: notification.category,
        actionUrl,
        organizationName: (org as any)?.name ?? undefined,
        unsubscribeUrl,
      },
    });

    logger.debug(
      { type: notification.type, userId: notification.userId },
      'Notification email enqueued'
    );
  } catch (error) {
    logger.error({ error, type: notification.type }, 'Failed to enqueue notification email');
  }
}
