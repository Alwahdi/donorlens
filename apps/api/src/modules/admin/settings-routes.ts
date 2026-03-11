import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requirePlatformAdmin } from '../../infrastructure/auth/platform-admin.js';
import { pool } from '../../infrastructure/database/client.js';
import { sendSuccess } from '../../infrastructure/http/response.js';
import { logAdminAction } from '../../infrastructure/audit/admin-audit.js';

const updateSettingsSchema = z.record(z.string(), z.unknown());

export async function settingsRoutes(app: FastifyInstance) {
  const adminPreHandler = [requireAuth, requirePlatformAdmin];

  app.get('/api/admin/settings', { preHandler: adminPreHandler }, async (_request, reply) => {
    const result = await pool.query(
      'SELECT key, value, description, updated_at FROM platform_settings ORDER BY key'
    );
    const settings: Record<string, any> = {};
    for (const row of result.rows as any[]) {
      settings[row.key] = {
        value: row.value,
        description: row.description,
        updatedAt: row.updated_at,
      };
    }
    return sendSuccess(reply, settings);
  });

  app.put('/api/admin/settings', { preHandler: adminPreHandler }, async (request, reply) => {
    const updates = updateSettingsSchema.parse(request.body);
    const adminId = (request.user as any).id;

    for (const [key, value] of Object.entries(updates)) {
      await pool.query(
        `UPDATE platform_settings SET value = $1, updated_by = $2, updated_at = NOW() WHERE key = $3`,
        [JSON.stringify(value), adminId, key]
      );
    }

    await logAdminAction({
      adminUserId: adminId,
      action: 'update_settings',
      targetType: 'system',
      targetId: undefined,
      details: { keys: Object.keys(updates) },
      request,
    });

    return sendSuccess(reply, { message: 'Settings updated' });
  });
}
