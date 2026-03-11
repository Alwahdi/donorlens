import type { FastifyInstance } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { sendSuccess, sendCreated, sendNotFound } from '../../infrastructure/http/response.js';
import {
  listPlaybooks,
  getPlaybook,
  createPlaybook,
  startPlaybookRun,
  approveRun,
  rejectRun,
  getRunStatus,
  listPendingRuns,
  listRuns,
} from './playbook-service.js';

export async function playbookRoutes(app: FastifyInstance) {
  const pre = [requireAuth, requireTenantContext()];

  app.get('/api/ai/playbooks', { preHandler: pre }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { category, includeTemplates } = request.query as {
      category?: string;
      includeTemplates?: string;
    };
    const playbooks = await listPlaybooks(organizationId, {
      category,
      includeTemplates: includeTemplates !== 'false',
    });
    return sendSuccess(reply, playbooks);
  });

  app.get('/api/ai/playbooks/:id', { preHandler: pre }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { id } = request.params as { id: string };
    const playbook = await getPlaybook(organizationId, id);
    if (!playbook) return sendNotFound(reply, 'Playbook not found');
    return sendSuccess(reply, playbook);
  });

  app.post('/api/ai/playbooks', { preHandler: pre }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const body = request.body as {
      name: string;
      description?: string;
      category: 'retention' | 'acquisition' | 'engagement' | 'campaign' | 'event';
      triggerConditions?: Record<string, unknown>;
      steps: Array<{ type: string; config: Record<string, unknown> }>;
      approvalRequired?: boolean;
      successMetric?: string;
    };
    const playbook = await createPlaybook(organizationId, body);
    return sendCreated(reply, playbook);
  });

  app.post('/api/ai/playbooks/:id/run', { preHandler: pre }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const userId = request.user!.id;
    const { id } = request.params as { id: string };
    const { contactIds } = (request.body as { contactIds?: string[] }) || {};
    const run = await startPlaybookRun(organizationId, id, {
      contactIds,
      triggeredBy: userId,
    });
    return sendCreated(reply, run);
  });

  app.get('/api/ai/playbooks/runs/pending', { preHandler: pre }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const runs = await listPendingRuns(organizationId);
    return sendSuccess(reply, runs);
  });

  app.get('/api/ai/playbooks/runs/:runId', { preHandler: pre }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { runId } = request.params as { runId: string };
    const run = await getRunStatus(organizationId, runId);
    if (!run) return sendNotFound(reply, 'Run not found');
    return sendSuccess(reply, run);
  });

  app.patch(
    '/api/ai/playbooks/runs/:runId/approve',
    { preHandler: pre },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { runId } = request.params as { runId: string };
      const run = await approveRun(organizationId, runId);
      return sendSuccess(reply, run);
    }
  );

  app.patch('/api/ai/playbooks/runs/:runId/reject', { preHandler: pre }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { runId } = request.params as { runId: string };
    const run = await rejectRun(organizationId, runId);
    return sendSuccess(reply, run);
  });
}
