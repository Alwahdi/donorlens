import { FastifyInstance } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { sendSuccess, sendCreated } from '../../infrastructure/http/response.js';
import {
  getProgressSchema,
  updateProgressSchema,
  trackEventSchema,
  completeChecklistSchema,
  tourAnalyticsSchema,
} from './validation.js';
import * as service from './service.js';

export async function tourRoutes(app: FastifyInstance) {
  // Get tour progress for a track
  app.get(
    '/api/tour/progress',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const userId = request.user!.id;
      const { track } = getProgressSchema.parse(request.query);
      const progress = await service.getProgress(userId, organizationId, track);
      return sendSuccess(reply, progress);
    }
  );

  // Get all tour progress for the user
  app.get(
    '/api/tour/progress/all',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const userId = request.user!.id;
      const progress = await service.getAllProgress(userId, organizationId);
      return sendSuccess(reply, progress);
    }
  );

  // Update tour progress
  app.put(
    '/api/tour/progress',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const userId = request.user!.id;
      const input = updateProgressSchema.parse(request.body);
      const progress = await service.updateProgress(userId, organizationId, input);
      return sendSuccess(reply, progress);
    }
  );

  // Track a tour event (analytics)
  app.post(
    '/api/tour/events',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const userId = request.user!.id;
      const input = trackEventSchema.parse(request.body);
      const event = await service.trackEvent(userId, organizationId, input);
      return sendCreated(reply, event);
    }
  );

  // Get AI-powered tour recommendation
  app.get(
    '/api/tour/recommendation',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const userId = request.user!.id;
      const recommendation = await service.getRecommendation(userId, organizationId);
      return sendSuccess(reply, recommendation);
    }
  );

  // Get setup checklist for the org
  app.get(
    '/api/tour/checklist',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const checklist = await service.getChecklist(organizationId);
      return sendSuccess(reply, checklist);
    }
  );

  // Complete a checklist item
  app.post(
    '/api/tour/checklist',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const userId = request.user!.id;
      const input = completeChecklistSchema.parse(request.body);
      const item = await service.completeChecklistItem(
        organizationId,
        input.itemKey,
        userId,
        input.metadata
      );
      return sendCreated(reply, item);
    }
  );

  // Get tour analytics (admin)
  app.get(
    '/api/tour/analytics',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { track } = tourAnalyticsSchema.parse(request.query);
      const analytics = await service.getAnalytics(organizationId, track);
      return sendSuccess(reply, analytics);
    }
  );
}
