import { FastifyInstance } from 'fastify';
import { requireAuth, requirePermission } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { Permission } from '../../infrastructure/auth/permissions.js';
import { sendSuccess, sendPaginated } from '../../infrastructure/http/response.js';
import { auditLog } from '../../infrastructure/audit/middleware.js';
import { insightService } from './service.js';
import type { InsightFilters } from './types.js';

export async function insightRoutes(app: FastifyInstance) {
  const BASE = '/api/insights';

  app.get(
    BASE,
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.INSIGHT_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { page, limit, type, severity, isRead, isDismissed } = request.query as any;

      const filters: InsightFilters = {
        page: page ? Number(page) : undefined,
        limit: limit ? Number(limit) : undefined,
        type,
        severity,
        isRead: isRead !== undefined ? isRead === 'true' : undefined,
        isDismissed: isDismissed !== undefined ? isDismissed === 'true' : undefined,
      };

      const result = await insightService.listInsights(organizationId, filters);
      return sendPaginated(reply, result.data, result.pagination);
    }
  );

  app.patch(
    `${BASE}/:id/read`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.INSIGHT_READ),
        auditLog('insight', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const insight = await insightService.markRead(organizationId, id);
      return sendSuccess(reply, insight);
    }
  );

  app.patch(
    `${BASE}/:id/dismiss`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.INSIGHT_READ),
        auditLog('insight', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const insight = await insightService.dismissInsight(organizationId, id);
      return sendSuccess(reply, insight);
    }
  );

  app.post(
    `${BASE}/generate`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.INSIGHT_READ),
        auditLog('insight', 'create'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const result = await insightService.generateInsights(organizationId);
      return sendSuccess(reply, result);
    }
  );
}
