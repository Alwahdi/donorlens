import { FastifyInstance } from 'fastify';
import { requireAuth, requirePermission } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { Permission } from '../../infrastructure/auth/permissions.js';
import { sendSuccess, sendPaginated, sendCreated } from '../../infrastructure/http/response.js';
import { auditLog } from '../../infrastructure/audit/middleware.js';
import { requireIdempotencyKey } from '../../infrastructure/http/idempotency.js';
import { workflowTriggerRateLimit } from '../../infrastructure/http/rate-limit-enhanced.js';
import { workflowService } from './service.js';
import {
  createWorkflowSchema,
  updateWorkflowSchema,
  workflowFiltersSchema,
  triggerWorkflowSchema,
} from './validation.js';

export async function workflowRoutes(app: FastifyInstance) {
  const BASE = '/api/workflows';

  // ── Templates ───────────────────────────────────────────────────────────────
  app.get(
    `${BASE}/templates`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.WORKFLOW_READ),
      ],
    },
    async (request, reply) => {
      const templates = workflowService.getTemplates();
      return sendSuccess(reply, templates);
    }
  );

  // ── List Workflows ──────────────────────────────────────────────────────────
  app.get(
    BASE,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.WORKFLOW_READ),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const filters = workflowFiltersSchema.parse(request.query);
      const result = await workflowService.listWorkflows(organizationId, filters);
      return sendPaginated(reply, result.data, result.pagination);
    }
  );

  // ── Get Single Workflow ─────────────────────────────────────────────────────
  app.get(
    `${BASE}/:id`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.WORKFLOW_READ),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const workflow = await workflowService.getWorkflow(organizationId, id);
      return sendSuccess(reply, workflow);
    }
  );

  // ── Create Workflow ─────────────────────────────────────────────────────────
  app.post(
    BASE,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.WORKFLOW_CREATE),
        requireIdempotencyKey(),
        auditLog('workflow', 'create'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const data = createWorkflowSchema.parse(request.body);
      const workflow = await workflowService.createWorkflow(organizationId, data, userId);
      reply.header('Location', `${BASE}/${workflow.id}`);
      return sendCreated(reply, workflow);
    }
  );

  // ── Update Workflow ─────────────────────────────────────────────────────────
  app.put(
    `${BASE}/:id`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.WORKFLOW_UPDATE),
        auditLog('workflow', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };
      const data = updateWorkflowSchema.parse(request.body);
      const workflow = await workflowService.updateWorkflow(organizationId, id, data, userId);
      return sendSuccess(reply, workflow);
    }
  );

  // ── Delete Workflow ─────────────────────────────────────────────────────────
  app.delete(
    `${BASE}/:id`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.WORKFLOW_DELETE),
        auditLog('workflow', 'delete'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };
      await workflowService.deleteWorkflow(organizationId, id, userId);
      return reply.code(204).send();
    }
  );

  // ── Activate Workflow ───────────────────────────────────────────────────────
  app.post(
    `${BASE}/:id/activate`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.WORKFLOW_UPDATE),
        auditLog('workflow', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };
      const workflow = await workflowService.activateWorkflow(organizationId, id, userId);
      return sendSuccess(reply, workflow);
    }
  );

  // ── Pause Workflow ──────────────────────────────────────────────────────────
  app.post(
    `${BASE}/:id/pause`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.WORKFLOW_UPDATE),
        auditLog('workflow', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };
      const workflow = await workflowService.pauseWorkflow(organizationId, id, userId);
      return sendSuccess(reply, workflow);
    }
  );

  // ── Duplicate Workflow ──────────────────────────────────────────────────────
  app.post(
    `${BASE}/:id/duplicate`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.WORKFLOW_CREATE),
        requireIdempotencyKey(),
        auditLog('workflow', 'create'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };
      const workflow = await workflowService.duplicateWorkflow(organizationId, id, userId);
      reply.header('Location', `${BASE}/${workflow.id}`);
      return sendCreated(reply, workflow);
    }
  );

  // ── Trigger Workflow (manual) ───────────────────────────────────────────────
  app.post(
    `${BASE}/:id/trigger`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.WORKFLOW_CREATE),
        requireIdempotencyKey(),
        auditLog('workflow', 'create'),
      ],
      config: { rateLimit: workflowTriggerRateLimit },
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };
      const { contactId, contactIds } = triggerWorkflowSchema.parse(request.body);
      const run = await workflowService.triggerWorkflow(organizationId, id, contactId, userId, {
        contactIds,
      });
      reply.header('Location', `${BASE}/${id}/runs/${run.id}`);
      return sendCreated(reply, run);
    }
  );

  // ── Batch Status ───────────────────────────────────────────────────────────
  app.get(
    `${BASE}/batches/:batchId`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.WORKFLOW_READ),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { batchId } = request.params as { batchId: string };
      const result = await workflowService.getBatchStatus(organizationId, batchId);
      return sendSuccess(reply, result);
    }
  );

  // ── Workflow Runs ───────────────────────────────────────────────────────────
  app.get(
    `${BASE}/:id/runs`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.WORKFLOW_READ),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const { page, limit } = request.query as any;
      const result = await workflowService.getWorkflowRuns(organizationId, id, {
        page: page ? Number(page) : undefined,
        limit: limit ? Number(limit) : undefined,
      });
      return sendPaginated(reply, result.data, result.pagination);
    }
  );

  // ── Get Single Run ────────────────────────────────────────────────────────
  app.get(
    `${BASE}/runs/:runId`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.WORKFLOW_READ),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { runId } = request.params as { runId: string };
      const run = await workflowService.getRun(organizationId, runId);
      return sendSuccess(reply, run);
    }
  );

  // ── Pending Approval Runs ─────────────────────────────────────────────────
  app.get(
    `${BASE}/runs/pending`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.WORKFLOW_READ),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const runs = await workflowService.listPendingRuns(organizationId);
      return sendSuccess(reply, runs);
    }
  );

  // ── Cancel Run ────────────────────────────────────────────────────────────
  app.patch(
    `${BASE}/runs/:runId/cancel`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.WORKFLOW_UPDATE),
        auditLog('workflow', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { runId } = request.params as { runId: string };
      const run = await workflowService.cancelRun(organizationId, runId, userId);
      return sendSuccess(reply, run);
    }
  );

  // ── Approve Run ───────────────────────────────────────────────────────────
  app.patch(
    `${BASE}/runs/:runId/approve`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.WORKFLOW_UPDATE),
        auditLog('workflow', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { runId } = request.params as { runId: string };
      const run = await workflowService.approveRun(organizationId, runId);
      return sendSuccess(reply, run);
    }
  );

  // ── Reject Run ────────────────────────────────────────────────────────────
  app.patch(
    `${BASE}/runs/:runId/reject`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.WORKFLOW_UPDATE),
        auditLog('workflow', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { runId } = request.params as { runId: string };
      const run = await workflowService.rejectRun(organizationId, runId);
      return sendSuccess(reply, run);
    }
  );
}
