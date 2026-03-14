import { FastifyInstance } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { sendSuccess, sendCreated } from '../../infrastructure/http/response.js';
import { auditLog } from '../../infrastructure/audit/middleware.js';
import { saveLayoutSchema, saveTemplateSchema } from './validation.js';
import * as service from './service.js';

export async function dashboardLayoutRoutes(app: FastifyInstance) {
  // ─── Layout CRUD ────────────────────────────────────────────────────────────

  app.get(
    '/api/dashboard/layout',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const userId = request.user!.id;
      const layout = await service.getLayout(userId, organizationId);
      return sendSuccess(reply, layout);
    }
  );

  app.put(
    '/api/dashboard/layout',
    { preHandler: [requireAuth, requireTenantContext()] },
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
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const userId = request.user!.id;
      const layout = await service.resetToDefault(userId, organizationId);
      return sendSuccess(reply, layout);
    }
  );

  // ─── Templates ──────────────────────────────────────────────────────────────

  app.get(
    '/api/dashboard/templates',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const userId = request.user!.id;
      const templates = await service.listTemplates(userId, organizationId);
      return sendSuccess(reply, templates);
    }
  );

  app.post(
    '/api/dashboard/templates',
    { preHandler: [requireAuth, requireTenantContext(), auditLog('dashboard_template', 'create')] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const userId = request.user!.id;
      const { name, description } = saveTemplateSchema.parse(request.body);
      const template = await service.saveAsTemplate(userId, organizationId, name, description);
      return sendCreated(reply, template);
    }
  );

  app.post(
    '/api/dashboard/templates/:templateId/apply',
    { preHandler: [requireAuth, requireTenantContext(), auditLog('dashboard_template', 'update')] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const userId = request.user!.id;
      const { templateId } = request.params as { templateId: string };
      const layout = await service.applyTemplate(userId, organizationId, templateId);
      return sendSuccess(reply, layout);
    }
  );

  app.delete(
    '/api/dashboard/templates/:name',
    { preHandler: [requireAuth, requireTenantContext(), auditLog('dashboard_template', 'delete')] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const userId = request.user!.id;
      const { name } = request.params as { name: string };
      await service.deleteTemplate(userId, organizationId, name);
      return sendSuccess(reply, { deleted: true });
    }
  );
}
