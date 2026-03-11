import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requirePlatformAdmin } from '../../infrastructure/auth/platform-admin.js';
import { pool } from '../../infrastructure/database/client.js';
import { sendSuccess } from '../../infrastructure/http/response.js';
import { logAdminAction } from '../../infrastructure/audit/admin-audit.js';

export async function featureFlagRoutes(app: FastifyInstance) {
  const adminPreHandler = [requireAuth, requirePlatformAdmin];

  app.get('/api/admin/feature-flags', { preHandler: adminPreHandler }, async (_request, reply) => {
    const result = await pool.query(`
      SELECT ff.*,
        (SELECT COUNT(*) FROM org_feature_flags ofl WHERE ofl.flag_key = ff.key) AS override_count
      FROM feature_flags ff
      ORDER BY ff.name
    `);
    return sendSuccess(reply, result.rows);
  });

  app.put(
    '/api/admin/feature-flags/:key',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { key } = request.params as { key: string };
      const { enabled } = z.object({ enabled: z.boolean() }).parse(request.body);
      const adminId = (request.user as any).id;

      await pool.query(
        'UPDATE feature_flags SET enabled_globally = $1, updated_at = NOW() WHERE key = $2',
        [enabled, key]
      );

      await logAdminAction({
        adminUserId: adminId,
        action: enabled ? 'enable_feature_flag' : 'disable_feature_flag',
        targetType: 'system',
        targetId: key,
        request,
      });

      return sendSuccess(reply, { message: `Feature flag ${enabled ? 'enabled' : 'disabled'}` });
    }
  );

  app.get(
    '/api/admin/feature-flags/:key/orgs',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { key } = request.params as { key: string };
      const result = await pool.query(
        `
      SELECT ofl.*, o.name AS org_name
      FROM org_feature_flags ofl
      JOIN organizations o ON o.id = ofl.organization_id
      WHERE ofl.flag_key = $1
      ORDER BY o.name
    `,
        [key]
      );
      return sendSuccess(reply, result.rows);
    }
  );

  app.put(
    '/api/admin/feature-flags/:key/orgs/:orgId',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { key, orgId } = request.params as { key: string; orgId: string };
      const { enabled } = z.object({ enabled: z.boolean() }).parse(request.body);
      const adminId = (request.user as any).id;

      await pool.query(
        `
      INSERT INTO org_feature_flags (organization_id, flag_key, enabled, overridden_by, overridden_at)
      VALUES ($1, $2, $3, $4, NOW())
      ON CONFLICT (organization_id, flag_key)
      DO UPDATE SET enabled = $3, overridden_by = $4, overridden_at = NOW()
    `,
        [orgId, key, enabled, adminId]
      );

      await logAdminAction({
        adminUserId: adminId,
        action: 'set_org_feature_override',
        targetType: 'organization',
        targetId: orgId,
        details: { flagKey: key, enabled },
        request,
      });

      return sendSuccess(reply, { message: 'Override set' });
    }
  );

  app.delete(
    '/api/admin/feature-flags/:key/orgs/:orgId',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { key, orgId } = request.params as { key: string; orgId: string };
      const adminId = (request.user as any).id;

      await pool.query(
        'DELETE FROM org_feature_flags WHERE organization_id = $1 AND flag_key = $2',
        [orgId, key]
      );

      await logAdminAction({
        adminUserId: adminId,
        action: 'remove_org_feature_override',
        targetType: 'organization',
        targetId: orgId,
        details: { flagKey: key },
        request,
      });

      return sendSuccess(reply, { message: 'Override removed' });
    }
  );
}
