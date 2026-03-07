import { FastifyInstance } from 'fastify';
import { requireAuth, requirePermission } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { Permission } from '../../infrastructure/auth/permissions.js';
import { sendSuccess, sendPaginated, sendCreated } from '../../infrastructure/http/response.js';
import { auditLog } from '../../infrastructure/audit/middleware.js';
import { requireIdempotencyKey } from '../../infrastructure/http/idempotency.js';
import { formService } from './service.js';
import { createFormSchema, updateFormSchema, formFiltersSchema } from './validation.js';

export async function formRoutes(app: FastifyInstance) {
  const basePath = '/api/forms';

  app.get(basePath, {
    preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.CAMPAIGN_READ)],
  }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const filters = formFiltersSchema.parse(request.query);
    const result = await formService.listForms(organizationId, filters);
    return sendPaginated(reply, result.data, result.pagination);
  });

  app.get(`${basePath}/:id`, {
    preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.CAMPAIGN_READ)],
  }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { id } = request.params as { id: string };
    const form = await formService.getForm(organizationId, id);
    return sendSuccess(reply, form);
  });

  app.post(basePath, {
    preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.CAMPAIGN_CREATE), requireIdempotencyKey(), auditLog('form', 'create')],
  }, async (request, reply) => {
    const { organizationId, userId } = request.tenant!;
    const data = createFormSchema.parse(request.body);
    const form = await formService.createForm(organizationId, data, userId);
    reply.header('Location', `${basePath}/${(form as any).id}`);
    return sendCreated(reply, form);
  });

  app.put(`${basePath}/:id`, {
    preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.CAMPAIGN_UPDATE), auditLog('form', 'update')],
  }, async (request, reply) => {
    const { organizationId, userId } = request.tenant!;
    const { id } = request.params as { id: string };
    const data = updateFormSchema.parse(request.body);
    const form = await formService.updateForm(organizationId, id, data, userId);
    return sendSuccess(reply, form);
  });

  app.delete(`${basePath}/:id`, {
    preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.CAMPAIGN_DELETE), auditLog('form', 'delete')],
  }, async (request, reply) => {
    const { organizationId, userId } = request.tenant!;
    const { id } = request.params as { id: string };
    await formService.deleteForm(organizationId, id, userId);
    return reply.code(204).send();
  });

  app.post(`${basePath}/:id/clone`, {
    preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.CAMPAIGN_CREATE), requireIdempotencyKey()],
  }, async (request, reply) => {
    const { organizationId, userId } = request.tenant!;
    const { id } = request.params as { id: string };
    const form = await formService.cloneForm(organizationId, id, userId);
    return sendCreated(reply, form);
  });

  app.get(`${basePath}/:id/analytics`, {
    preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.ANALYTICS_READ)],
  }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { id } = request.params as { id: string };
    const analytics = await formService.getFormAnalytics(organizationId, id);
    return sendSuccess(reply, analytics);
  });

  app.get(`${basePath}/:id/submissions`, {
    preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.CAMPAIGN_READ)],
  }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { id } = request.params as { id: string };
    const { page = 1, limit = 20 } = request.query as any;
    const result = await formService.getFormSubmissions(organizationId, id, Number(page), Number(limit));
    return sendPaginated(reply, result.data, result.pagination);
  });

  app.get(`${basePath}/:id/embed`, {
    preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.CAMPAIGN_READ)],
  }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { id } = request.params as { id: string };
    const embed = await formService.getEmbedCode(organizationId, id);
    return sendSuccess(reply, embed);
  });
}
