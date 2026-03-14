import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { sendSuccess } from '../../infrastructure/http/response.js';
import { auditLog } from '../../infrastructure/audit/index.js';
import { pool } from '../../infrastructure/database/client.js';

const activityQuerySchema = z.object({
  resourceType: z.string().max(50).optional(),
  resourceId: z.string().uuid().optional(),
  action: z.enum(['create', 'update', 'delete', 'read']).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
  offset: z.coerce.number().int().min(0).default(0),
});

export async function activityRoutes(app: FastifyInstance) {
  const preHandler = [requireAuth, requireTenantContext()];

  app.get('/api/activity', { preHandler }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const query = activityQuerySchema.parse(request.query);

    const logs = await auditLog.query({
      organizationId,
      resourceType: query.resourceType,
      resourceId: query.resourceId,
      action: query.action,
      limit: query.limit,
      offset: query.offset,
    });

    // Resolve user names for the actor display
    const userIds = [...new Set(logs.map((l: any) => l.userId ?? l.user_id).filter(Boolean))];
    let userMap: Record<string, string> = {};

    if (userIds.length > 0) {
      try {
        const result = await pool.query(
          `SELECT id, COALESCE(first_name, email) AS name FROM users WHERE id = ANY($1)`,
          [userIds]
        );
        userMap = Object.fromEntries(result.rows.map((r: any) => [r.id, r.name]));
      } catch {
        // User lookup is best-effort — fall back to 'Unknown'
      }
    }

    const entries = logs.map((l: any) => {
      const userId = l.userId ?? l.user_id;
      return {
        id: l.id,
        action: l.action,
        resourceType: l.entityType ?? l.entity_type ?? l.resourceType ?? l.resource_type,
        resourceId: l.entityId ?? l.entity_id ?? l.resourceId ?? l.resource_id,
        userId,
        userName: userMap[userId] ?? 'System',
        changes: l.changes,
        metadata: l.metadata,
        createdAt: l.createdAt ?? l.created_at,
      };
    });

    return sendSuccess(reply, entries);
  });
}
