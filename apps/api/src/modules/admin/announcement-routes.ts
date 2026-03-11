import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requirePlatformAdmin } from '../../infrastructure/auth/platform-admin.js';
import { pool } from '../../infrastructure/database/client.js';
import { sendSuccess, sendPaginated, sendCreated } from '../../infrastructure/http/response.js';
import { logAdminAction } from '../../infrastructure/audit/admin-audit.js';

const createAnnouncementSchema = z.object({
  title: z.string().min(1).max(255),
  content: z.string().min(1),
  type: z.enum(['info', 'warning', 'critical']).default('info'),
  target: z.enum(['all', 'admins', 'org_owners']).default('all'),
  status: z.enum(['draft', 'published', 'archived']).default('draft'),
});

const updateAnnouncementSchema = createAnnouncementSchema.partial();

const paginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['draft', 'published', 'archived']).optional(),
});

export async function announcementRoutes(app: FastifyInstance) {
  const adminPreHandler = [requireAuth, requirePlatformAdmin];

  app.get('/api/admin/announcements', { preHandler: adminPreHandler }, async (request, reply) => {
    const { page, limit, status } = paginationSchema.parse(request.query);
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const params: unknown[] = [];
    let paramIdx = 1;

    if (status) {
      conditions.push(`status = $${paramIdx++}`);
      params.push(status);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countResult = await pool.query(
      `SELECT COUNT(*) as total FROM platform_announcements ${whereClause}`,
      params
    );
    const total = parseInt(countResult.rows[0].total, 10);

    const result = await pool.query(
      `SELECT id, title, content, type, target, status, published_at, created_by, created_at, updated_at
       FROM platform_announcements ${whereClause}
       ORDER BY created_at DESC
       LIMIT $${paramIdx++} OFFSET $${paramIdx++}`,
      [...params, limit, offset]
    );

    return sendPaginated(reply, result.rows, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    });
  });

  app.post('/api/admin/announcements', { preHandler: adminPreHandler }, async (request, reply) => {
    const body = createAnnouncementSchema.parse(request.body);
    const adminId = (request.user as any).id;

    const publishedAt = body.status === 'published' ? 'NOW()' : 'NULL';
    const result = await pool.query(
      `INSERT INTO platform_announcements (title, content, type, target, status, published_at, created_by)
       VALUES ($1, $2, $3, $4, $5, ${publishedAt}, $6)
       RETURNING *`,
      [body.title, body.content, body.type, body.target, body.status, adminId]
    );

    await logAdminAction({
      adminUserId: adminId,
      action: 'create_announcement',
      targetType: 'system',
      targetId: result.rows[0].id,
      details: { title: body.title, type: body.type, target: body.target },
      request,
    });

    return sendCreated(reply, result.rows[0]);
  });

  app.put(
    '/api/admin/announcements/:id',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const body = updateAnnouncementSchema.parse(request.body);
      const adminId = (request.user as any).id;

      const setClauses: string[] = ['updated_at = NOW()'];
      const params: unknown[] = [];
      let paramIdx = 1;

      if (body.title !== undefined) {
        setClauses.push(`title = $${paramIdx++}`);
        params.push(body.title);
      }
      if (body.content !== undefined) {
        setClauses.push(`content = $${paramIdx++}`);
        params.push(body.content);
      }
      if (body.type !== undefined) {
        setClauses.push(`type = $${paramIdx++}`);
        params.push(body.type);
      }
      if (body.target !== undefined) {
        setClauses.push(`target = $${paramIdx++}`);
        params.push(body.target);
      }
      if (body.status !== undefined) {
        setClauses.push(`status = $${paramIdx++}`);
        params.push(body.status);
        if (body.status === 'published') {
          setClauses.push(`published_at = COALESCE(published_at, NOW())`);
        }
      }

      const result = await pool.query(
        `UPDATE platform_announcements SET ${setClauses.join(', ')} WHERE id = $${paramIdx++} RETURNING *`,
        [...params, id]
      );

      if (result.rows.length === 0) {
        return reply
          .status(404)
          .send({
            success: false,
            error: { message: 'Announcement not found', code: 'NOT_FOUND' },
          });
      }

      await logAdminAction({
        adminUserId: adminId,
        action: 'update_announcement',
        targetType: 'system',
        targetId: id,
        details: body,
        request,
      });

      return sendSuccess(reply, result.rows[0]);
    }
  );

  app.delete(
    '/api/admin/announcements/:id',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const adminId = (request.user as any).id;

      const result = await pool.query(
        'DELETE FROM platform_announcements WHERE id = $1 RETURNING id',
        [id]
      );

      if (result.rows.length === 0) {
        return reply
          .status(404)
          .send({
            success: false,
            error: { message: 'Announcement not found', code: 'NOT_FOUND' },
          });
      }

      await logAdminAction({
        adminUserId: adminId,
        action: 'delete_announcement',
        targetType: 'system',
        targetId: id,
        details: {},
        request,
      });

      return sendSuccess(reply, { message: 'Announcement deleted' });
    }
  );

  app.post(
    '/api/admin/announcements/:id/publish',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const adminId = (request.user as any).id;

      const result = await pool.query(
        `UPDATE platform_announcements SET status = 'published', published_at = NOW(), updated_at = NOW() WHERE id = $1 RETURNING *`,
        [id]
      );

      if (result.rows.length === 0) {
        return reply
          .status(404)
          .send({
            success: false,
            error: { message: 'Announcement not found', code: 'NOT_FOUND' },
          });
      }

      await logAdminAction({
        adminUserId: adminId,
        action: 'publish_announcement',
        targetType: 'system',
        targetId: id,
        details: { title: result.rows[0].title },
        request,
      });

      return sendSuccess(reply, result.rows[0]);
    }
  );

  // Public (auth-required) endpoint for active announcements
  app.get('/api/announcements/active', { preHandler: [requireAuth] }, async (_request, reply) => {
    const result = await pool.query(
      `SELECT id, title, content, type, target, published_at
       FROM platform_announcements
       WHERE status = 'published'
       ORDER BY published_at DESC
       LIMIT 10`
    );
    return sendSuccess(reply, result.rows);
  });
}
