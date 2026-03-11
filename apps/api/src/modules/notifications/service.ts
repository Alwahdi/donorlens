import { emitToOrg } from '../../infrastructure/socket.js';
import { logger } from '../../infrastructure/observability/index.js';
import { notificationRepository, type CreateNotificationRow } from './repository.js';
import { enqueueNotificationEmail } from '../../infrastructure/events/handlers/notification-email-handler.js';
import { fanOutToChannels } from './channels.js';
import type { NotificationCategory, UpdateSettingsDto } from './validation.js';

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
    readAt: n.readAt ?? n.read_at ?? null,
    groupKey: n.groupKey ?? n.group_key ?? null,
    groupCount: n.groupCount ?? n.group_count ?? 1,
    createdAt: (n.createdAt ?? n.created_at)?.toISOString?.() ?? n.createdAt ?? n.created_at,
  };
}

function mapSettings(s: any) {
  if (!s) {
    return {
      soundEnabled: true,
      desktopEnabled: false,
      quietHoursEnabled: false,
      quietStart: '21:00',
      quietEnd: '08:00',
      digestFrequency: 'off' as const,
      frequencyCapPerHour: 50,
    };
  }
  return {
    soundEnabled: s.soundEnabled ?? s.sound_enabled ?? true,
    desktopEnabled: s.desktopEnabled ?? s.desktop_enabled ?? false,
    quietHoursEnabled: s.quietHoursEnabled ?? s.quiet_hours_enabled ?? false,
    quietStart: s.quietStart ?? s.quiet_start ?? '21:00',
    quietEnd: s.quietEnd ?? s.quiet_end ?? '08:00',
    digestFrequency: s.digestFrequency ?? s.digest_frequency ?? 'off',
    frequencyCapPerHour: s.frequencyCapPerHour ?? s.frequency_cap_per_hour ?? 50,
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

  // ─── Settings ────────────────────────────────────────────────────────

  async getSettings(userId: string, organizationId: string) {
    const row = await notificationRepository.getSettings(userId, organizationId);
    return mapSettings(row);
  },

  async updateSettings(userId: string, organizationId: string, updates: UpdateSettingsDto) {
    const row = await notificationRepository.upsertSettings(userId, organizationId, updates);
    return mapSettings(row);
  },

  // ─── Quiet Hours ─────────────────────────────────────────────────────

  isInQuietHours(settings: { quietHoursEnabled: boolean; quietStart: string; quietEnd: string }) {
    if (!settings.quietHoursEnabled) return false;

    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    const [startH, startM] = settings.quietStart.split(':').map(Number);
    const [endH, endM] = settings.quietEnd.split(':').map(Number);
    const startMinutes = startH * 60 + startM;
    const endMinutes = endH * 60 + endM;

    if (startMinutes <= endMinutes) {
      return currentMinutes >= startMinutes && currentMinutes < endMinutes;
    }
    // Wraps midnight (e.g. 21:00 - 08:00)
    return currentMinutes >= startMinutes || currentMinutes < endMinutes;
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
  groupKey?: string;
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
      groupKey: input.groupKey,
    };

    const notification = await notificationRepository.create(row);

    if (notification) {
      const mapped = mapRow(notification);
      emitToOrg(input.organizationId, 'notification', mapped);

      // Fan out to external channels (Slack, Teams, webhooks)
      fanOutToChannels({
        id: mapped.id,
        organizationId: input.organizationId,
        title: input.title,
        message: input.message,
        category: input.category,
        actionUrl: input.actionUrl,
      }).catch(() => {});

      // Enqueue email if user has email enabled for this category
      enqueueNotificationEmail({
        organizationId: input.organizationId,
        userId: input.userId ?? undefined,
        type: input.type,
        category: input.category,
        title: input.title,
        message: input.message,
        actionUrl: input.actionUrl,
      }).catch(() => {});
    }

    return notification;
  } catch (error) {
    logger.error(
      { error, input: { type: input.type, orgId: input.organizationId } },
      'Failed to create notification'
    );
  }
}
