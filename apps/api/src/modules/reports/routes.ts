import { FastifyInstance } from 'fastify';
import { requireAuth, requirePermission } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { Permission } from '../../infrastructure/auth/permissions.js';
import { sendSuccess, sendPaginated, sendCreated } from '../../infrastructure/http/response.js';
import { auditLog } from '../../infrastructure/audit/middleware.js';
import { requireIdempotencyKey } from '../../infrastructure/http/idempotency.js';
import { reportService } from './service.js';
import {
  runReportSchema,
  createReportDefinitionSchema,
  createScheduleSchema,
  reportListFiltersSchema,
} from './validation.js';

export async function reportRoutes(app: FastifyInstance) {
  const BASE = '/api/reports';

  // ── Run a report ─────────────────────────────────────────────────────────────
  app.post(
    `${BASE}/run`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ANALYTICS_READ),
        requireIdempotencyKey(),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const dto = runReportSchema.parse(request.body);
      const run = await reportService.enqueueReport(organizationId, dto, userId, 'manual');
      reply.header('Location', `${BASE}/runs/${(run as any).id}`);
      return sendCreated(reply, {
        runId: (run as any).id,
        status: (run as any).status,
        message: 'Report run started',
      });
    }
  );

  // ── Poll run status ───────────────────────────────────────────────────────────
  app.get(
    `${BASE}/runs/:runId`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ANALYTICS_READ),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { runId } = request.params as { runId: string };
      const run = await reportService.getRunWithResult(organizationId, runId);
      return sendSuccess(reply, run);
    }
  );

  // ── List recent runs ──────────────────────────────────────────────────────────
  app.get(
    `${BASE}/runs`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ANALYTICS_READ),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const filters = reportListFiltersSchema.parse(request.query);
      const result = await reportService.listRuns(organizationId, filters);
      return {
        runs: result.data,
        total: result.pagination.total,
        page: result.pagination.page,
        limit: result.pagination.limit,
        totalPages: result.pagination.totalPages,
      };
    }
  );

  // ── Download export ───────────────────────────────────────────────────────────
  app.get(
    `${BASE}/runs/:runId/download`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ANALYTICS_EXPORT),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { runId } = request.params as { runId: string };
      const { format = 'csv' } = request.query as { format?: string };
      const { buffer, contentType, filename } = await reportService.getExport(
        organizationId,
        runId,
        format as any
      );
      reply
        .header('Content-Type', contentType)
        .header('Content-Disposition', `attachment; filename="${filename}"`)
        .header('Content-Length', buffer.length);
      return reply.send(buffer);
    }
  );

  // ── Saved report definitions ──────────────────────────────────────────────────
  app.get(
    BASE,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ANALYTICS_READ),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { page = '1', limit = '20' } = request.query as any;
      const result = await reportService.listDefinitions(organizationId, {
        page: Number(page),
        limit: Number(limit),
      });
      return sendPaginated(reply, result.data, result.pagination);
    }
  );

  app.post(
    BASE,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ANALYTICS_READ),
        requireIdempotencyKey(),
        auditLog('report_definition', 'create'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const dto = createReportDefinitionSchema.parse(request.body);
      const def = await reportService.createDefinition(organizationId, dto, userId);
      reply.header('Location', `${BASE}/${(def as any).id}`);
      return sendCreated(reply, def);
    }
  );

  app.delete(
    `${BASE}/:id`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ANALYTICS_EXPORT),
        auditLog('report_definition', 'delete'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };
      await reportService.deleteDefinition(organizationId, id, userId);
      return reply.code(204).send();
    }
  );

  // ── Schedules ─────────────────────────────────────────────────────────────────
  app.get(
    `${BASE}/schedules`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ANALYTICS_READ),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const schedules = await reportService.listSchedules(organizationId);
      return sendSuccess(reply, schedules);
    }
  );

  app.post(
    `${BASE}/schedules`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ANALYTICS_EXPORT),
        requireIdempotencyKey(),
        auditLog('report_schedule', 'create'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const dto = createScheduleSchema.parse(request.body);
      const schedule = await reportService.createSchedule(organizationId, dto, userId);
      reply.header('Location', `${BASE}/schedules/${(schedule as any).id}`);
      return sendCreated(reply, schedule);
    }
  );

  app.delete(
    `${BASE}/schedules/:id`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ANALYTICS_EXPORT),
        auditLog('report_schedule', 'delete'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      await reportService.deleteSchedule(organizationId, id);
      return reply.code(204).send();
    }
  );
}
