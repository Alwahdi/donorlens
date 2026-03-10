import { FastifyInstance } from 'fastify';
import { requireAuth, requirePermission } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { Permission } from '../../infrastructure/auth/permissions.js';
import { sendSuccess, sendPaginated, sendCreated } from '../../infrastructure/http/response.js';
import { auditLog } from '../../infrastructure/audit/middleware.js';
import { requireIdempotencyKey } from '../../infrastructure/http/idempotency.js';
import { segmentTemplateService } from './segment-template.service.js';
import {
  createSegmentTemplateSchema,
  updateSegmentTemplateSchema,
  segmentTemplateFiltersSchema,
} from './segment-template.validation.js';

export async function segmentTemplateRoutes(app: FastifyInstance) {
  const BASE = '/api/segments/templates';

  app.get(
    BASE,
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.SEGMENT_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const filters = segmentTemplateFiltersSchema.parse(request.query);
      const result = await segmentTemplateService.listTemplates(organizationId, filters);
      return sendPaginated(reply, result.data, result.pagination);
    }
  );

  app.get(
    `${BASE}/:id`,
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.SEGMENT_READ)],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const template = await segmentTemplateService.getTemplate(id);
      return sendSuccess(reply, template);
    }
  );

  app.post(
    BASE,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.SEGMENT_CREATE),
        requireIdempotencyKey(),
        auditLog('segment_template', 'create'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const data = createSegmentTemplateSchema.parse(request.body);
      const template = await segmentTemplateService.createTemplate(organizationId, data, userId);
      reply.header('Location', `${BASE}/${template.id}`);
      return sendCreated(reply, template);
    }
  );

  app.put(
    `${BASE}/:id`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.SEGMENT_UPDATE),
        auditLog('segment_template', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const data = updateSegmentTemplateSchema.parse(request.body);
      const template = await segmentTemplateService.updateTemplate(id, organizationId, data);
      return sendSuccess(reply, template);
    }
  );

  app.delete(
    `${BASE}/:id`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.SEGMENT_DELETE),
        auditLog('segment_template', 'delete'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      await segmentTemplateService.deleteTemplate(id, organizationId);
      return reply.code(204).send();
    }
  );

  app.post(
    `${BASE}/:id/use`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.SEGMENT_CREATE),
      ],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const template = await segmentTemplateService.useTemplate(id);
      return sendSuccess(reply, template);
    }
  );
}
