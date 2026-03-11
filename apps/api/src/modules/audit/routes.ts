import { FastifyInstance } from 'fastify';
import { requireAuth, requirePermission } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { Permission } from '../../infrastructure/auth/permissions.js';
import {
  sendSuccess,
  sendPaginated,
  calculatePaginationMeta,
} from '../../infrastructure/http/response.js';
import { auditLog } from '../../infrastructure/audit/service.js';
import { db } from '../../infrastructure/database/kysely.js';
import type { AuditAction } from '../../infrastructure/audit/service.js';

export async function auditLogRoutes(app: FastifyInstance) {
  const BASE = '/api/audit-logs';

  app.get(
    BASE,
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.AUDIT_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const {
        userId,
        resourceType,
        action,
        startDate,
        endDate,
        page = '1',
        limit = '50',
      } = request.query as Record<string, string>;

      const pageNum = Math.max(1, parseInt(page, 10) || 1);
      const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));
      const offset = (pageNum - 1) * limitNum;

      const filters = {
        organizationId,
        userId: userId || undefined,
        resourceType: resourceType || undefined,
        action: (action as AuditAction) || undefined,
        startDate: startDate ? new Date(startDate) : undefined,
        endDate: endDate ? new Date(endDate) : undefined,
        limit: limitNum,
        offset,
      };

      const [logs, countResult] = await Promise.all([
        auditLog.query(filters),
        db
          .selectFrom('audit_logs')
          .where('organization_id', '=', organizationId)
          .$if(!!filters.userId, (qb) => qb.where('user_id', '=', filters.userId!))
          .$if(!!filters.resourceType, (qb) =>
            qb.where('resource_type', '=', filters.resourceType!)
          )
          .$if(!!filters.action, (qb) => qb.where('action', '=', filters.action!))
          .$if(!!filters.startDate, (qb) => qb.where('created_at', '>=', filters.startDate!))
          .$if(!!filters.endDate, (qb) => qb.where('created_at', '<=', filters.endDate!))
          .select((eb) => eb.fn.countAll().as('count'))
          .executeTakeFirst(),
      ]);

      const total = Number(countResult?.count || 0);
      const meta = calculatePaginationMeta(pageNum, limitNum, total);
      return sendPaginated(reply, logs, meta);
    }
  );

  app.get(
    `${BASE}/summary`,
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.AUDIT_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { startDate, endDate } = request.query as Record<string, string>;

      const start = startDate ? new Date(startDate) : new Date(Date.now() - 30 * 86400000);
      const end = endDate ? new Date(endDate) : new Date();

      const summary = await auditLog.getActivitySummary(organizationId, start, end);
      return sendSuccess(reply, summary);
    }
  );

  app.get(
    `${BASE}/export`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.AUDIT_READ),
        requirePermission(Permission.ANALYTICS_EXPORT),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { userId, resourceType, action, startDate, endDate } = request.query as Record<
        string,
        string
      >;

      const logs = await auditLog.query({
        organizationId,
        userId: userId || undefined,
        resourceType: resourceType || undefined,
        action: (action as AuditAction) || undefined,
        startDate: startDate ? new Date(startDate) : undefined,
        endDate: endDate ? new Date(endDate) : undefined,
        limit: 10000,
      });

      const header = 'Date,User,Action,Resource Type,Resource ID,IP Address';
      const rows = logs.map((log: any) => {
        const date = new Date(log.createdAt ?? log.created_at).toISOString();
        const user = log.userId ?? log.user_id ?? '';
        const act = log.action ?? '';
        const resType = log.resourceType ?? log.resource_type ?? '';
        const resId = log.resourceId ?? log.resource_id ?? '';
        const ip = log.ipAddress ?? log.ip_address ?? '';
        return `${date},"${user}","${act}","${resType}","${resId}","${ip}"`;
      });

      const csv = [header, ...rows].join('\n');

      reply.header('Content-Type', 'text/csv');
      reply.header('Content-Disposition', 'attachment; filename="audit-logs.csv"');
      return reply.send(csv);
    }
  );
}
