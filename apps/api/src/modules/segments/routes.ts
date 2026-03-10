import { FastifyInstance } from 'fastify';
import { requireAuth, requirePermission } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { Permission } from '../../infrastructure/auth/permissions.js';
import { sendSuccess, sendPaginated, sendCreated } from '../../infrastructure/http/response.js';
import { auditLog } from '../../infrastructure/audit/middleware.js';
import { requireIdempotencyKey } from '../../infrastructure/http/idempotency.js';
import { segmentService } from './service.js';
import {
  createSegmentSchema,
  updateSegmentSchema,
  segmentFiltersSchema,
  ruleGroupSchema,
} from './validation.js';
import { segmentTemplateRoutes } from './segment-template.routes.js';

export async function segmentRoutes(app: FastifyInstance) {
  // Register template routes first so /templates doesn't collide with /:id
  await segmentTemplateRoutes(app);

  const BASE = '/api/segments';

  app.get(
    BASE,
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.SEGMENT_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const filters = segmentFiltersSchema.parse(request.query);
      const result = await segmentService.listSegments(organizationId, filters);
      return sendPaginated(reply, result.data, result.pagination);
    }
  );

  app.get(
    `${BASE}/:id`,
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.SEGMENT_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const segment = await segmentService.getSegment(organizationId, id);
      return sendSuccess(reply, segment);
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
        auditLog('segment', 'create'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const data = createSegmentSchema.parse(request.body);
      const segment = await segmentService.createSegment(organizationId, data, userId);
      reply.header('Location', `${BASE}/${segment.id}`);
      return sendCreated(reply, segment);
    }
  );

  app.put(
    `${BASE}/:id`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.SEGMENT_UPDATE),
        auditLog('segment', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };
      const data = updateSegmentSchema.parse(request.body);
      const segment = await segmentService.updateSegment(organizationId, id, data, userId);
      return sendSuccess(reply, segment);
    }
  );

  app.delete(
    `${BASE}/:id`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.SEGMENT_DELETE),
        auditLog('segment', 'delete'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };
      await segmentService.deleteSegment(organizationId, id, userId);
      return reply.code(204).send();
    }
  );

  app.post(
    `${BASE}/preview`,
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.SEGMENT_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { rules } = request.body as { rules: any };
      const parsed = ruleGroupSchema.parse(rules);
      const result = await segmentService.previewSegment(organizationId, parsed);
      return sendSuccess(reply, result);
    }
  );

  app.get(
    `${BASE}/:id/contacts`,
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.SEGMENT_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const { page = 1, limit = 20 } = request.query as any;
      const result = await segmentService.getSegmentContacts(
        id,
        organizationId,
        Number(page),
        Number(limit)
      );
      return sendPaginated(reply, result.data, result.pagination);
    }
  );

  app.post(
    `${BASE}/:id/refresh`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.SEGMENT_UPDATE),
        auditLog('segment', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const segment = await segmentService.refreshSegment(organizationId, id);
      return sendSuccess(reply, segment);
    }
  );
}
