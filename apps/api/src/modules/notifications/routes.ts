import { FastifyInstance } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { sendSuccess, sendPaginated, calculatePaginationMeta } from '../../infrastructure/http/response.js';
import { notificationService } from './service.js';
import { notificationFiltersSchema, bulkUpdatePreferencesSchema } from './validation.js';

export async function notificationRoutes(app: FastifyInstance) {
  const preHandler = [requireAuth, requireTenantContext()];

  app.get(
    '/api/notifications',
    { preHandler },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const filters = notificationFiltersSchema.parse(request.query);

      const { data, total } = await notificationService.list(organizationId, userId, filters);
      const meta = calculatePaginationMeta(filters.page, filters.limit, total);
      return sendPaginated(reply, data, meta);
    }
  );

  app.get(
    '/api/notifications/unread-count',
    { preHandler },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const count = await notificationService.unreadCount(organizationId, userId);
      return sendSuccess(reply, { count });
    }
  );

  app.patch(
    '/api/notifications/:id/read',
    { preHandler },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      await notificationService.markRead(id, organizationId);
      return sendSuccess(reply, { success: true });
    }
  );

  app.patch(
    '/api/notifications/read-all',
    { preHandler },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      await notificationService.markAllRead(organizationId, userId);
      return sendSuccess(reply, { success: true });
    }
  );

  app.delete(
    '/api/notifications/:id',
    { preHandler },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      await notificationService.deleteNotification(id, organizationId);
      return reply.status(204).send();
    }
  );

  // ─── Preferences ─────────────────────────────────────────────────────

  app.get(
    '/api/notifications/preferences',
    { preHandler },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const preferences = await notificationService.getPreferences(userId, organizationId);
      return sendSuccess(reply, preferences);
    }
  );

  app.put(
    '/api/notifications/preferences',
    { preHandler },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const updates = bulkUpdatePreferencesSchema.parse(request.body);
      const preferences = await notificationService.updatePreferences(userId, organizationId, updates);
      return sendSuccess(reply, preferences);
    }
  );
}

export { createNotification } from './service.js';
