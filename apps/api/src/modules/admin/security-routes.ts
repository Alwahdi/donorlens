import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requirePlatformAdmin } from '../../infrastructure/auth/platform-admin.js';
import { pool } from '../../infrastructure/database/client.js';
import { sendSuccess, sendNotFound } from '../../infrastructure/http/response.js';
import { logAdminAction } from '../../infrastructure/audit/admin-audit.js';

export async function securityRoutes(app: FastifyInstance) {
  const adminPreHandler = [requireAuth, requirePlatformAdmin];

  // -------------------------------------------------------------------------
  // Sessions — recent login activity
  // -------------------------------------------------------------------------
  app.get(
    '/api/admin/security/sessions',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { limit = '100', offset = '0' } = request.query as Record<string, string>;
      const result = await pool.query(
        `SELECT u.id, u.email, u.last_login_at, u.created_at,
              u.disabled_at
       FROM users u
       ORDER BY u.last_login_at DESC NULLS LAST
       LIMIT $1 OFFSET $2`,
        [Number(limit), Number(offset)]
      );
      return sendSuccess(reply, result.rows);
    }
  );

  // -------------------------------------------------------------------------
  // API Keys
  // -------------------------------------------------------------------------
  app.get('/api/admin/api-keys', { preHandler: adminPreHandler }, async (request, reply) => {
    const { limit = '100', offset = '0' } = request.query as Record<string, string>;
    const result = await pool.query(
      `SELECT ak.id, ak.name, ak.key_prefix, ak.last_used_at, ak.revoked_at, ak.created_at,
              o.name AS org_name, o.id AS organization_id
       FROM api_keys ak
       JOIN organizations o ON o.id = ak.organization_id
       ORDER BY ak.created_at DESC
       LIMIT $1 OFFSET $2`,
      [Number(limit), Number(offset)]
    );
    return sendSuccess(reply, result.rows);
  });

  app.post(
    '/api/admin/api-keys/:id/revoke',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      z.string().uuid().parse(id);

      const result = await pool.query(
        `UPDATE api_keys SET revoked_at = NOW() WHERE id = $1 AND revoked_at IS NULL RETURNING id`,
        [id]
      );

      if (result.rowCount === 0) {
        return sendNotFound(reply, 'API key not found or already revoked');
      }

      const adminId = (request.user as any).id;
      await logAdminAction({
        adminUserId: adminId,
        action: 'revoke_api_key',
        targetType: 'system',
        targetId: id,
        details: {},
        request,
      });

      return sendSuccess(reply, { message: 'API key revoked' });
    }
  );

  // -------------------------------------------------------------------------
  // Compliance Requests
  // -------------------------------------------------------------------------
  app.get(
    '/api/admin/compliance/requests',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { status, limit = '100', offset = '0' } = request.query as Record<string, string>;
      const params: any[] = [Number(limit), Number(offset)];
      let where = '';
      if (status) {
        where = 'WHERE cr.status = $3';
        params.push(status);
      }
      const result = await pool.query(
        `SELECT cr.*, o.name AS org_name
       FROM compliance_requests cr
       JOIN organizations o ON o.id = cr.organization_id
       ${where}
       ORDER BY cr.created_at DESC
       LIMIT $1 OFFSET $2`,
        params
      );
      return sendSuccess(reply, result.rows);
    }
  );

  app.post(
    '/api/admin/compliance/requests/:id/approve',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      z.string().uuid().parse(id);
      const adminId = (request.user as any).id;

      const result = await pool.query(
        `UPDATE compliance_requests
       SET status = 'approved', reviewed_by = $2, reviewed_at = NOW()
       WHERE id = $1 AND status = 'pending'
       RETURNING id`,
        [id, adminId]
      );

      if (result.rowCount === 0) {
        return sendNotFound(reply, 'Request not found or not in pending state');
      }

      await logAdminAction({
        adminUserId: adminId,
        action: 'approve',
        targetType: 'system',
        targetId: id,
        details: { entity: 'compliance_request' },
        request,
      });

      return sendSuccess(reply, { message: 'Compliance request approved' });
    }
  );

  app.post(
    '/api/admin/compliance/requests/:id/complete',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      z.string().uuid().parse(id);
      const adminId = (request.user as any).id;

      const result = await pool.query(
        `UPDATE compliance_requests
       SET status = 'completed', completed_at = NOW()
       WHERE id = $1 AND status IN ('approved', 'processing')
       RETURNING id`,
        [id, adminId]
      );

      if (result.rowCount === 0) {
        return sendNotFound(reply, 'Request not found or not in an approvable state');
      }

      await logAdminAction({
        adminUserId: adminId,
        action: 'update',
        targetType: 'system',
        targetId: id,
        details: { entity: 'compliance_request', newStatus: 'completed' },
        request,
      });

      return sendSuccess(reply, { message: 'Compliance request marked as completed' });
    }
  );

  app.post(
    '/api/admin/compliance/requests/:id/reject',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      z.string().uuid().parse(id);
      const adminId = (request.user as any).id;

      const result = await pool.query(
        `UPDATE compliance_requests
       SET status = 'rejected', reviewed_by = $2, reviewed_at = NOW()
       WHERE id = $1 AND status = 'pending'
       RETURNING id`,
        [id, adminId]
      );

      if (result.rowCount === 0) {
        return sendNotFound(reply, 'Request not found or not in pending state');
      }

      await logAdminAction({
        adminUserId: adminId,
        action: 'reject',
        targetType: 'system',
        targetId: id,
        details: { entity: 'compliance_request' },
        request,
      });

      return sendSuccess(reply, { message: 'Compliance request rejected' });
    }
  );

  app.get(
    '/api/admin/compliance/stats',
    { preHandler: adminPreHandler },
    async (_request, reply) => {
      const result = await pool.query(
        `SELECT status, COUNT(*)::int AS count FROM compliance_requests GROUP BY status`
      );
      const stats: Record<string, number> = {
        pending: 0,
        approved: 0,
        processing: 0,
        completed: 0,
        rejected: 0,
      };
      for (const row of result.rows as any[]) {
        stats[row.status] = row.count;
      }
      return sendSuccess(reply, stats);
    }
  );
}
