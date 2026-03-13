import { FastifyInstance } from 'fastify';
import { z } from 'zod';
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

const createGoalSchema = z.object({
  name: z.string().min(1).max(255),
  goalType: z.enum(['annual', 'quarterly', 'campaign', 'custom']),
  metric: z.enum(['total_raised', 'donor_count', 'new_donors', 'recurring_donors', 'avg_gift']),
  targetValue: z.number().positive(),
  startDate: z.string().min(1),
  endDate: z.string().min(1),
  campaignId: z.string().uuid().optional(),
  milestones: z.array(z.number().min(1).max(100)).optional(),
});

const updateGoalSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  targetValue: z.number().positive().optional(),
  endDate: z.string().min(1).optional(),
  status: z.enum(['active', 'completed', 'missed', 'paused']).optional(),
  milestones: z.array(z.number().min(1).max(100)).optional(),
});

const whatIfSchema = z.object({
  adjustedDailyRate: z.number().optional(),
  additionalDays: z.number().int().optional(),
});

export async function goalRoutes(app: FastifyInstance) {
  const pre = [requireAuth, requireTenantContext()];

  app.post('/api/ai/goals', { preHandler: pre }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const body = createGoalSchema.parse(request.body);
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
    const body = updateGoalSchema.parse(request.body);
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
    const body = whatIfSchema.parse(request.body);
    const result = await whatIfScenario(organizationId, id, body);
    if (!result) return sendNotFound(reply, 'Goal not found');
    return sendSuccess(reply, result);
  });
}
