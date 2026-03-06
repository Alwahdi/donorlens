import { randomUUID } from 'crypto';
import { db } from '../../infrastructure/database/index.js';
import type { NotificationCategory } from './validation.js';

export interface CreateNotificationRow {
  organizationId: string;
  userId?: string | null;
  actorId?: string | null;
  type: string;
  category: NotificationCategory;
  title: string;
  message: string;
  data?: Record<string, unknown> | null;
  actionUrl?: string | null;
  expiresAt?: Date | null;
}

export const notificationRepository = {
  async create(input: CreateNotificationRow) {
    return db
      .insertInto('notifications')
      .values({
        id: randomUUID(),
        organization_id: input.organizationId,
        user_id: input.userId ?? null,
        actor_id: input.actorId ?? null,
        type: input.type,
        category: input.category,
        title: input.title,
        message: input.message,
        data: input.data ? JSON.stringify(input.data) : null,
        action_url: input.actionUrl ?? null,
        expires_at: input.expiresAt ?? null,
        read: false,
        created_at: new Date(),
      } as any)
      .returningAll()
      .executeTakeFirst();
  },

  async list(
    organizationId: string,
    userId: string,
    filters: { page: number; limit: number; category?: string; unreadOnly?: boolean }
  ) {
    let query = db
      .selectFrom('notifications')
      .selectAll()
      .where('organization_id', '=', organizationId)
      .where((eb: any) =>
        eb.or([
          eb('user_id', '=', userId),
          eb('user_id', 'is', null),
        ])
      );

    if (filters.category) {
      query = query.where('category' as any, '=', filters.category);
    }
    if (filters.unreadOnly) {
      query = query.where('read', '=', false);
    }

    const offset = (filters.page - 1) * filters.limit;
    const [rows, countResult] = await Promise.all([
      query
        .orderBy('created_at', 'desc')
        .limit(filters.limit)
        .offset(offset)
        .execute(),
      db
        .selectFrom('notifications')
        .select(db.fn.count('id').as('count'))
        .where('organization_id', '=', organizationId)
        .where((eb: any) =>
          eb.or([
            eb('user_id', '=', userId),
            eb('user_id', 'is', null),
          ])
        )
        .$if(!!filters.category, (qb: any) => qb.where('category', '=', filters.category))
        .$if(!!filters.unreadOnly, (qb: any) => qb.where('read', '=', false))
        .executeTakeFirst(),
    ]);

    return { data: rows, total: Number((countResult as any)?.count ?? 0) };
  },

  async unreadCount(organizationId: string, userId: string) {
    const result = await db
      .selectFrom('notifications')
      .select(db.fn.count('id').as('count'))
      .where('organization_id', '=', organizationId)
      .where('read', '=', false)
      .where((eb: any) =>
        eb.or([
          eb('user_id', '=', userId),
          eb('user_id', 'is', null),
        ])
      )
      .executeTakeFirst();
    return Number((result as any)?.count ?? 0);
  },

  async markRead(id: string, organizationId: string) {
    return db
      .updateTable('notifications')
      .set({ read: true })
      .where('id', '=', id)
      .where('organization_id', '=', organizationId)
      .executeTakeFirst();
  },

  async markAllRead(organizationId: string, userId: string) {
    return db
      .updateTable('notifications')
      .set({ read: true })
      .where('organization_id', '=', organizationId)
      .where('read', '=', false)
      .where((eb: any) =>
        eb.or([
          eb('user_id', '=', userId),
          eb('user_id', 'is', null),
        ])
      )
      .executeTakeFirst();
  },

  async deleteOne(id: string, organizationId: string) {
    return db
      .deleteFrom('notifications')
      .where('id', '=', id)
      .where('organization_id', '=', organizationId)
      .executeTakeFirst();
  },

  async deleteExpired() {
    return db
      .deleteFrom('notifications')
      .where('expires_at' as any, '<', new Date())
      .executeTakeFirst();
  },

  async deleteOlderThan(days: number) {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    return db
      .deleteFrom('notifications')
      .where('created_at', '<', cutoff)
      .executeTakeFirst();
  },

  // ── Preferences ────────────────────────────────────────────────────

  async getPreferences(userId: string, organizationId: string) {
    return db
      .selectFrom('notification_preferences' as any)
      .selectAll()
      .where('user_id', '=', userId)
      .where('organization_id', '=', organizationId)
      .execute();
  },

  async upsertPreference(
    userId: string,
    organizationId: string,
    category: string,
    inApp?: boolean,
    email?: boolean
  ) {
    const existing = await (db as any)
      .selectFrom('notification_preferences')
      .selectAll()
      .where('user_id', '=', userId)
      .where('organization_id', '=', organizationId)
      .where('category', '=', category)
      .executeTakeFirst();

    if (existing) {
      const updates: Record<string, any> = { updated_at: new Date() };
      if (inApp !== undefined) updates.in_app = inApp;
      if (email !== undefined) updates.email = email;

      return (db as any)
        .updateTable('notification_preferences')
        .set(updates)
        .where('id', '=', existing.id)
        .returningAll()
        .executeTakeFirst();
    }

    return (db as any)
      .insertInto('notification_preferences')
      .values({
        id: randomUUID(),
        user_id: userId,
        organization_id: organizationId,
        category,
        in_app: inApp ?? true,
        email: email ?? false,
        created_at: new Date(),
        updated_at: new Date(),
      })
      .returningAll()
      .executeTakeFirst();
  },
};
