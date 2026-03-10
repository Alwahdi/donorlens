import { FastifyInstance } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { sendSuccess, sendCreated } from '../../infrastructure/http/response.js';
import {
  submitFeedbackSchema,
  createExperimentSchema,
  updateExperimentSchema,
  analyticsQuerySchema,
} from './validation.js';
import * as service from './service.js';

export async function aiAnalyticsRoutes(app: FastifyInstance) {
  // ─── Feedback ────────────────────────────────────────────────────────────────

  app.post(
    '/api/ai/feedback',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const userId = request.user!.id;
      const input = submitFeedbackSchema.parse(request.body);
      const feedback = await service.submitFeedback(organizationId, userId, input);
      return sendCreated(reply, feedback);
    }
  );

  app.get(
    '/api/ai/feedback/:messageId',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const userId = request.user!.id;
      const { messageId } = request.params as { messageId: string };
      const feedback = await service.getFeedback(messageId, userId);
      return sendSuccess(reply, feedback);
    }
  );

  app.delete(
    '/api/ai/feedback/:feedbackId',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { feedbackId } = request.params as { feedbackId: string };
      await service.deleteFeedback(feedbackId, organizationId);
      return sendSuccess(reply, { deleted: true });
    }
  );

  // ─── Experiments ─────────────────────────────────────────────────────────────

  app.get(
    '/api/ai/experiments',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { status } = request.query as { status?: string };
      const experiments = await service.listExperiments(organizationId, status);
      return sendSuccess(reply, experiments);
    }
  );

  app.post(
    '/api/ai/experiments',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const input = createExperimentSchema.parse(request.body);
      const experiment = await service.createExperiment(organizationId, input);
      return sendCreated(reply, experiment);
    }
  );

  app.patch(
    '/api/ai/experiments/:id',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const input = updateExperimentSchema.parse(request.body);
      const experiment = await service.updateExperiment(id, input);
      return sendSuccess(reply, experiment);
    }
  );

  app.get(
    '/api/ai/experiments/:id/results',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const results = await service.getExperimentResults(id);
      return sendSuccess(reply, results);
    }
  );

  app.delete(
    '/api/ai/experiments/:id',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      await service.deleteExperiment(id);
      return sendSuccess(reply, { deleted: true });
    }
  );

  // ─── Analytics ───────────────────────────────────────────────────────────────

  app.get(
    '/api/ai/analytics/overview',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const query = analyticsQuerySchema.parse(request.query);
      const from = query.from ? new Date(query.from) : undefined;
      const to = query.to ? new Date(query.to) : undefined;
      const overview = await service.getOverview(organizationId, from, to);
      return sendSuccess(reply, overview);
    }
  );

  app.get(
    '/api/ai/analytics/tools',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const query = analyticsQuerySchema.parse(request.query);
      const from = query.from ? new Date(query.from) : undefined;
      const to = query.to ? new Date(query.to) : undefined;
      const tools = await service.getToolMetrics(organizationId, from, to);
      return sendSuccess(reply, tools);
    }
  );

  app.get(
    '/api/ai/analytics/attribution',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const query = analyticsQuerySchema.parse(request.query);
      const from = query.from ? new Date(query.from) : undefined;
      const to = query.to ? new Date(query.to) : undefined;
      const attribution = await service.getAttributionMetrics(organizationId, from, to);
      return sendSuccess(reply, attribution);
    }
  );

  app.get(
    '/api/ai/analytics/feedback',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const query = analyticsQuerySchema.parse(request.query);
      const from = query.from ? new Date(query.from) : undefined;
      const to = query.to ? new Date(query.to) : undefined;
      const feedback = await service.getFeedbackMetrics(organizationId, from, to);
      return sendSuccess(reply, feedback);
    }
  );
}
