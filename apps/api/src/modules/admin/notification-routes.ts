import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requirePlatformAdmin } from '../../infrastructure/auth/platform-admin.js';
import {
  sendSuccess,
  sendCreated,
  sendPaginated,
  calculatePaginationMeta,
} from '../../infrastructure/http/response.js';
import { createNotification } from '../notifications/service.js';
import { db } from '../../infrastructure/database/index.js';
import type { NotificationCategory } from '../notifications/validation.js';

const broadcastSchema = z.object({
  title: z.string().min(1).max(200),
  message: z.string().min(1).max(2000),
  category: z
    .enum([
      'donations',
      'contacts',
      'campaigns',
      'events',
      'tasks',
      'payments',
      'members',
      'onboarding',
      'imports',
      'workflows',
      'communications',
      'ai',
      'system',
    ])
    .default('system'),
  actionUrl: z.string().optional(),
  targetOrgId: z.string().uuid().optional(),
});

const analyticsQuerySchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
  orgId: z.string().uuid().optional(),
});

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  orgId: z.string().uuid().optional(),
  category: z.string().optional(),
  userId: z.string().uuid().optional(),
});

export async function adminNotificationRoutes(app: FastifyInstance) {
  const preHandler = [requireAuth, requirePlatformAdmin];

  // ─── Broadcast ──────────────────────────────────────────────────────

  app.post('/api/admin/notifications/broadcast', { preHandler }, async (request, reply) => {
    const { title, message, category, actionUrl, targetOrgId } = broadcastSchema.parse(
      request.body
    );
    const actorId = request.user!.id;

    if (targetOrgId) {
      // Single org broadcast
      await createNotification({
        organizationId: targetOrgId,
        actorId,
        type: 'system',
        category: category as NotificationCategory,
        title,
        message,
        actionUrl,
      });
    } else {
      // All orgs broadcast
      const orgs = await db.selectFrom('organizations').select(['id']).execute();

      await Promise.all(
        orgs.map((org) =>
          createNotification({
            organizationId: org.id,
            actorId,
            type: 'system',
            category: category as NotificationCategory,
            title,
            message,
            actionUrl,
          })
        )
      );
    }

    return sendCreated(reply, { success: true, targetCount: targetOrgId ? 1 : 'all' });
  });

  // ─── Analytics ──────────────────────────────────────────────────────

  app.get('/api/admin/notifications/analytics', { preHandler }, async (request, reply) => {
    const { from, to, orgId } = analyticsQuerySchema.parse(request.query);

    const fromDate = from ? new Date(from) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const toDate = to ? new Date(to) : new Date();

    let totalQuery = db
      .selectFrom('notifications')
      .select(db.fn.count('id').as('total'))
      .where('created_at', '>=', fromDate)
      .where('created_at', '<=', toDate);

    let readQuery = db
      .selectFrom('notifications')
      .select(db.fn.count('id').as('total'))
      .where('created_at', '>=', fromDate)
      .where('created_at', '<=', toDate)
      .where('read', '=', true);

    let categoryQuery = (db as any)
      .selectFrom('notifications')
      .select(['category', db.fn.count('id').as('count')])
      .where('created_at', '>=', fromDate)
      .where('created_at', '<=', toDate)
      .groupBy('category')
      .orderBy(db.fn.count('id'), 'desc');

    if (orgId) {
      totalQuery = totalQuery.where('organization_id', '=', orgId) as any;
      readQuery = readQuery.where('organization_id', '=', orgId) as any;
      categoryQuery = categoryQuery.where('organization_id', '=', orgId);
    }

    const [totalResult, readResult, categoryBreakdown] = await Promise.all([
      totalQuery.executeTakeFirst(),
      readQuery.executeTakeFirst(),
      categoryQuery.execute(),
    ]);

    const total = Number((totalResult as any)?.total ?? 0);
    const totalRead = Number((readResult as any)?.total ?? 0);
    const readRate = total > 0 ? Math.round((totalRead / total) * 100) : 0;

    return sendSuccess(reply, {
      period: { from: fromDate.toISOString(), to: toDate.toISOString() },
      total,
      totalRead,
      totalUnread: total - totalRead,
      readRate,
      byCategory: (categoryBreakdown as any[]).map((r: any) => ({
        category: r.category,
        count: Number(r.count),
      })),
    });
  });

  // ─── Browse all notifications ───────────────────────────────────────

  app.get('/api/admin/notifications', { preHandler }, async (request, reply) => {
    const { page, limit, orgId, category, userId } = listQuerySchema.parse(request.query);

    let query = db.selectFrom('notifications').selectAll().orderBy('created_at', 'desc');

    let countQuery = db.selectFrom('notifications').select(db.fn.count('id').as('count'));

    if (orgId) {
      query = query.where('organization_id', '=', orgId);
      countQuery = countQuery.where('organization_id', '=', orgId);
    }
    if (category) {
      query = query.where('category' as any, '=', category);
      countQuery = countQuery.where('category' as any, '=', category);
    }
    if (userId) {
      query = query.where((eb: any) =>
        eb.or([eb('user_id', '=', userId), eb('user_id', 'is', null)])
      );
      countQuery = countQuery.where((eb: any) =>
        eb.or([eb('user_id', '=', userId), eb('user_id', 'is', null)])
      );
    }

    const offset = (page - 1) * limit;
    const [rows, countResult] = await Promise.all([
      query.limit(limit).offset(offset).execute(),
      countQuery.executeTakeFirst(),
    ]);

    const total = Number((countResult as any)?.count ?? 0);
    const meta = calculatePaginationMeta(page, limit, total);

    return sendPaginated(reply, rows, meta);
  });
}
