import { emitToOrg } from '../../infrastructure/socket.js';
import { logger } from '../../infrastructure/observability/index.js';
import { notificationRepository, type CreateNotificationRow } from './repository.js';
import type { NotificationCategory } from './validation.js';

function mapRow(n: any) {
  return {
    id: n.id,
    organizationId: n.organizationId ?? n.organization_id,
    userId: n.userId ?? n.user_id ?? null,
    actorId: n.actorId ?? n.actor_id ?? null,
    type: n.type,
    category: n.category ?? 'system',
    title: n.title,
    message: n.message,
    data: n.data,
    actionUrl: n.actionUrl ?? n.action_url ?? null,
    read: n.read,
    createdAt: (n.createdAt ?? n.created_at)?.toISOString?.() ?? n.createdAt ?? n.created_at,
  };
}

export const notificationService = {
  async list(
    organizationId: string,
    userId: string,
    filters: { page: number; limit: number; category?: string; unreadOnly?: boolean }
  ) {
    const { data, total } = await notificationRepository.list(organizationId, userId, filters);
    return { data: data.map(mapRow), total };
  },

  async unreadCount(organizationId: string, userId: string) {
    return notificationRepository.unreadCount(organizationId, userId);
  },

  async markRead(id: string, organizationId: string) {
    await notificationRepository.markRead(id, organizationId);
  },

  async markAllRead(organizationId: string, userId: string) {
    await notificationRepository.markAllRead(organizationId, userId);
  },

  async deleteNotification(id: string, organizationId: string) {
    await notificationRepository.deleteOne(id, organizationId);
  },

  async getPreferences(userId: string, organizationId: string) {
    const rows = await notificationRepository.getPreferences(userId, organizationId);
    return (rows as any[]).map((r: any) => ({
      category: r.category,
      inApp: r.inApp ?? r.in_app,
      email: r.email,
    }));
  },

  async updatePreferences(
    userId: string,
    organizationId: string,
    updates: Array<{ category: string; inApp?: boolean; email?: boolean }>
  ) {
    const results = await Promise.all(
      updates.map((u) =>
        notificationRepository.upsertPreference(
          userId,
          organizationId,
          u.category,
          u.inApp,
          u.email
        )
      )
    );
    return results.map((r: any) => ({
      category: r.category,
      inApp: r.inApp ?? r.in_app,
      email: r.email,
    }));
  },

  async cleanup() {
    await notificationRepository.deleteExpired();
    await notificationRepository.deleteOlderThan(90);
  },
};

export interface CreateNotificationInput {
  organizationId: string;
  userId?: string | null;
  actorId?: string | null;
  type: string;
  category: NotificationCategory;
  title: string;
  message: string;
  data?: Record<string, unknown>;
  actionUrl?: string;
  expiresAt?: Date;
}

export async function createNotification(input: CreateNotificationInput) {
  try {
    const row: CreateNotificationRow = {
      organizationId: input.organizationId,
      userId: input.userId,
      actorId: input.actorId,
      type: input.type,
      category: input.category,
      title: input.title,
      message: input.message,
      data: input.data,
      actionUrl: input.actionUrl,
      expiresAt: input.expiresAt,
    };

    const notification = await notificationRepository.create(row);

    if (notification) {
      const mapped = mapRow(notification);
      emitToOrg(input.organizationId, 'notification', mapped);
    }

    return notification;
  } catch (error) {
    logger.error({ error, input: { type: input.type, orgId: input.organizationId } }, 'Failed to create notification');
  }
}
