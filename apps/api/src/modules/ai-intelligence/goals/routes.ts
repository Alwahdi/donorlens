import { FastifyInstance } from 'fastify';
import { requireAuth } from '../../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../../infrastructure/tenant/context.js';
import {
  sendSuccess,
  sendCreated,
  sendNotFound,
  sendNoContent,
} from '../../../infrastructure/http/response.js';
import {
  createGoal,
  listGoals,
  getGoal,
  updateGoal,
  deleteGoal,
  getSnapshots,
  whatIfScenario,
} from './service.js';

export async function goalRoutes(app: FastifyInstance) {
  const pre = [requireAuth, requireTenantContext()];

  app.post('/api/ai/goals', { preHandler: pre }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const body = request.body as any;
    const goal = await createGoal(organizationId, body);
    return sendCreated(reply, goal);
  });

  app.get('/api/ai/goals', { preHandler: pre }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { status } = request.query as { status?: string };
    const goals = await listGoals(organizationId, { status: status as any });
    return sendSuccess(reply, goals);
  });

  app.get('/api/ai/goals/:id', { preHandler: pre }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { id } = request.params as { id: string };
    const goal = await getGoal(organizationId, id);
    if (!goal) return sendNotFound(reply, 'Goal not found');
    return sendSuccess(reply, goal);
  });

  app.put('/api/ai/goals/:id', { preHandler: pre }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { id } = request.params as { id: string };
    const body = request.body as any;
    const goal = await updateGoal(organizationId, id, body);
    if (!goal) return sendNotFound(reply, 'Goal not found');
    return sendSuccess(reply, goal);
  });

  app.delete('/api/ai/goals/:id', { preHandler: pre }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { id } = request.params as { id: string };
    await deleteGoal(organizationId, id);
    return sendNoContent(reply);
  });

  app.get('/api/ai/goals/:id/snapshots', { preHandler: pre }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { id } = request.params as { id: string };
    const { days } = request.query as { days?: string };
    const snapshots = await getSnapshots(organizationId, id, {
      days: days ? parseInt(days, 10) : 30,
    });
    return sendSuccess(reply, snapshots);
  });

  app.post('/api/ai/goals/:id/what-if', { preHandler: pre }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { id } = request.params as { id: string };
    const body = request.body as { adjustedDailyRate?: number; additionalDays?: number };
    const result = await whatIfScenario(organizationId, id, body);
    if (!result) return sendNotFound(reply, 'Goal not found');
    return sendSuccess(reply, result);
  });
}
