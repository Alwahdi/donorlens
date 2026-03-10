import { FastifyInstance } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { sendSuccess, sendCreated } from '../../infrastructure/http/response.js';
import { createViewSchema, updateViewSchema, reorderViewsSchema } from './validation.js';
import { VALID_MODULES } from './types.js';
import * as service from './service.js';

export async function savedViewRoutes(app: FastifyInstance) {
  app.get(
    '/api/views',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const userId = request.user!.id;
      const { module } = request.query as { module: string };
      if (!VALID_MODULES.includes(module as any)) {
        return reply.status(422).send({ error: 'Invalid module' });
      }
      const views = await service.listViews(userId, organizationId, module);
      return sendSuccess(reply, views);
    }
  );

  app.post(
    '/api/views',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const userId = request.user!.id;
      const input = createViewSchema.parse(request.body);
      const view = await service.createView(userId, organizationId, input);
      return sendCreated(reply, view);
    }
  );

  app.put(
    '/api/views/:viewId',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const userId = request.user!.id;
      const { viewId } = request.params as { viewId: string };
      const input = updateViewSchema.parse(request.body);
      const view = await service.updateView(userId, organizationId, viewId, input);
      return sendSuccess(reply, view);
    }
  );

  app.delete(
    '/api/views/:viewId',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const userId = request.user!.id;
      const { viewId } = request.params as { viewId: string };
      await service.deleteView(userId, organizationId, viewId);
      return sendSuccess(reply, { deleted: true });
    }
  );

  app.post(
    '/api/views/reorder',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const userId = request.user!.id;
      const { module, viewIds } = reorderViewsSchema.parse(request.body);
      const views = await service.reorderViews(userId, organizationId, module, viewIds);
      return sendSuccess(reply, views);
    }
  );
}
