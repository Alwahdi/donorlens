import { FastifyInstance } from 'fastify';
import { requireAuth, requirePermission } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { Permission } from '../../infrastructure/auth/permissions.js';
import { sendSuccess, sendPaginated, sendCreated } from '../../infrastructure/http/response.js';
import { auditLog } from '../../infrastructure/audit/middleware.js';
import { requireIdempotencyKey } from '../../infrastructure/http/idempotency.js';
import { pledgeService } from './service.js';
import {
  createPledgeSchema,
  updatePledgeSchema,
  recordPledgePaymentSchema,
  pledgeFiltersSchema,
} from './validation.js';

export async function pledgeRoutes(app: FastifyInstance) {
  const basePath = '/api/pledges';

  app.get(
    basePath,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.DONATION_READ),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const filters = pledgeFiltersSchema.parse(request.query);
      const result = await pledgeService.listPledges(organizationId, filters);
      return sendPaginated(reply, result.data, result.pagination);
    }
  );

  app.get(
    `${basePath}/stats`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.DONATION_READ),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const stats = await pledgeService.getStats(organizationId);
      return sendSuccess(reply, stats);
    }
  );

  app.get(
    `${basePath}/reports`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.DONATION_READ),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const reports = await pledgeService.getReports(organizationId);
      return sendSuccess(reply, reports);
    }
  );

  app.get(
    `${basePath}/:id`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.DONATION_READ),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const pledge = await pledgeService.getPledge(organizationId, id);
      return sendSuccess(reply, pledge);
    }
  );

  app.post(
    basePath,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.DONATION_CREATE),
        requireIdempotencyKey(),
        auditLog('pledge', 'create'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const data = createPledgeSchema.parse(request.body);
      const pledge = await pledgeService.createPledge(organizationId, data, userId);
      reply.header('Location', `${basePath}/${(pledge as any).id}`);
      return sendCreated(reply, pledge);
    }
  );

  app.put(
    `${basePath}/:id`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.DONATION_UPDATE),
        auditLog('pledge', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };
      const data = updatePledgeSchema.parse(request.body);
      const pledge = await pledgeService.updatePledge(organizationId, id, data, userId);
      return sendSuccess(reply, pledge);
    }
  );

  app.delete(
    `${basePath}/:id`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.DONATION_DELETE),
        auditLog('pledge', 'delete'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };
      await pledgeService.deletePledge(organizationId, id, userId);
      return reply.code(204).send();
    }
  );

  app.post(
    `${basePath}/:id/payments`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.DONATION_CREATE),
        requireIdempotencyKey(),
        auditLog('pledge', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };
      const data = recordPledgePaymentSchema.parse(request.body);
      const pledge = await pledgeService.recordPayment(organizationId, id, data, userId);
      return sendSuccess(reply, pledge);
    }
  );

  app.post(
    `${basePath}/:id/portal-link`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.DONATION_READ),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const result = await pledgeService.generatePortalLink(organizationId, id);
      return sendSuccess(reply, result);
    }
  );
}
