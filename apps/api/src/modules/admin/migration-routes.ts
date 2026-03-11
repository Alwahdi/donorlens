import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requirePlatformAdmin } from '../../infrastructure/auth/platform-admin.js';
import { pool } from '../../infrastructure/database/client.js';
import { sendSuccess } from '../../infrastructure/http/response.js';
import { logAdminAction } from '../../infrastructure/audit/admin-audit.js';

const mergeOrgsSchema = z.object({
  sourceOrgId: z.string().uuid(),
  targetOrgId: z.string().uuid(),
  deleteSource: z.boolean().default(false),
});

const transferDonorsSchema = z.object({
  sourceOrgId: z.string().uuid(),
  targetOrgId: z.string().uuid(),
  donorIds: z.array(z.string().uuid()).min(1).max(500),
});

export async function migrationRoutes(app: FastifyInstance) {
  const adminPreHandler = [requireAuth, requirePlatformAdmin];

  app.post(
    '/api/admin/migrations/merge-orgs',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { sourceOrgId, targetOrgId, deleteSource } = mergeOrgsSchema.parse(request.body);
      const adminId = (request.user as any).id;

      if (sourceOrgId === targetOrgId) {
        return reply
          .status(400)
          .send({ error: { message: 'Source and target organizations must be different' } });
      }

      const [source, target] = await Promise.all([
        pool.query('SELECT id, name FROM organizations WHERE id = $1', [sourceOrgId]),
        pool.query('SELECT id, name FROM organizations WHERE id = $1', [targetOrgId]),
      ]);

      if (source.rows.length === 0 || target.rows.length === 0) {
        return reply
          .status(404)
          .send({ error: { message: 'Source or target organization not found' } });
      }

      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        const tables = ['contacts', 'donations', 'campaigns', 'events', 'forms', 'workflows'];
        const counts: Record<string, number> = {};

        for (const table of tables) {
          const result = await client
            .query(`UPDATE ${table} SET organization_id = $1 WHERE organization_id = $2`, [
              targetOrgId,
              sourceOrgId,
            ])
            .catch(() => ({ rowCount: 0 }));
          counts[table] = result.rowCount ?? 0;
        }

        await client
          .query(
            `UPDATE organization_members SET organization_id = $1
         WHERE organization_id = $2
         AND user_id NOT IN (SELECT user_id FROM organization_members WHERE organization_id = $1)`,
            [targetOrgId, sourceOrgId]
          )
          .catch(() => {});

        if (deleteSource) {
          await client
            .query('DELETE FROM organization_members WHERE organization_id = $1', [sourceOrgId])
            .catch(() => {});
          await client
            .query('DELETE FROM organizations WHERE id = $1', [sourceOrgId])
            .catch(() => {});
        }

        await client.query('COMMIT');

        await logAdminAction({
          adminUserId: adminId,
          action: 'merge_organizations',
          targetType: 'organization',
          targetId: targetOrgId,
          details: {
            sourceOrgId,
            sourceOrgName: (source.rows[0] as any).name,
            targetOrgName: (target.rows[0] as any).name,
            recordsMoved: counts,
            sourceDeleted: deleteSource,
          },
          request,
        });

        return sendSuccess(reply, {
          message: `Merged "${(source.rows[0] as any).name}" into "${(target.rows[0] as any).name}"`,
          recordsMoved: counts,
        });
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    }
  );

  app.post(
    '/api/admin/migrations/transfer-donors',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { sourceOrgId, targetOrgId, donorIds } = transferDonorsSchema.parse(request.body);
      const adminId = (request.user as any).id;

      if (sourceOrgId === targetOrgId) {
        return reply
          .status(400)
          .send({ error: { message: 'Source and target organizations must be different' } });
      }

      const [source, target] = await Promise.all([
        pool.query('SELECT id, name FROM organizations WHERE id = $1', [sourceOrgId]),
        pool.query('SELECT id, name FROM organizations WHERE id = $1', [targetOrgId]),
      ]);

      if (source.rows.length === 0 || target.rows.length === 0) {
        return reply
          .status(404)
          .send({ error: { message: 'Source or target organization not found' } });
      }

      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        const placeholders = donorIds.map((_, i) => `$${i + 3}`).join(', ');
        const result = await client.query(
          `UPDATE contacts SET organization_id = $1 WHERE organization_id = $2 AND id IN (${placeholders})`,
          [targetOrgId, sourceOrgId, ...donorIds]
        );

        await client
          .query(
            `UPDATE donations SET organization_id = $1
         WHERE organization_id = $2
         AND contact_id IN (${placeholders})`,
            [targetOrgId, sourceOrgId, ...donorIds]
          )
          .catch(() => {});

        await client.query('COMMIT');

        await logAdminAction({
          adminUserId: adminId,
          action: 'transfer_donors',
          targetType: 'organization',
          targetId: targetOrgId,
          details: {
            sourceOrgId,
            sourceOrgName: (source.rows[0] as any).name,
            targetOrgName: (target.rows[0] as any).name,
            donorCount: result.rowCount ?? 0,
            donorIds,
          },
          request,
        });

        return sendSuccess(reply, {
          message: `Transferred ${result.rowCount ?? 0} donors from "${(source.rows[0] as any).name}" to "${(target.rows[0] as any).name}"`,
          transferredCount: result.rowCount ?? 0,
        });
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    }
  );
}
