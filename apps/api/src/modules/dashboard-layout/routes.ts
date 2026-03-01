import { FastifyInstance } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { sendSuccess } from '../../infrastructure/http/response.js';
import { saveLayoutSchema } from './validation.js';
import * as service from './service.js';

export async function dashboardLayoutRoutes(app: FastifyInstance) {
  app.get(
    '/api/dashboard/layout',
    {
      preHandler: [requireAuth, requireTenantContext()],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const userId = request.user!.id;
      const layout = await service.getLayout(userId, organizationId);
      return sendSuccess(reply, layout);
    }
  );

  app.put(
    '/api/dashboard/layout',
    {
      preHandler: [requireAuth, requireTenantContext()],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const userId = request.user!.id;
      const input = saveLayoutSchema.parse(request.body);
      const layout = await service.saveLayout(
        userId,
        organizationId,
        input.widgets,
        input.globalFilters
      );
      return sendSuccess(reply, layout);
    }
  );

  app.post(
    '/api/dashboard/layout/reset',
    {
      preHandler: [requireAuth, requireTenantContext()],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const userId = request.user!.id;
      const layout = await service.resetToDefault(userId, organizationId);
      return sendSuccess(reply, layout);
    }
  );
}
