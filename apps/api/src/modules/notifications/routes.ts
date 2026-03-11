import { FastifyInstance } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import {
  sendSuccess,
  sendCreated,
  sendPaginated,
  calculatePaginationMeta,
} from '../../infrastructure/http/response.js';
import { notificationService } from './service.js';
import {
  notificationFiltersSchema,
  bulkUpdatePreferencesSchema,
  updateSettingsSchema,
  createChannelSchema,
  updateChannelSchema,
} from './validation.js';
import { channelRepository } from './channels.js';

export async function notificationRoutes(app: FastifyInstance) {
  const preHandler = [requireAuth, requireTenantContext()];

  app.get('/api/notifications', { preHandler }, async (request, reply) => {
    const { organizationId, userId } = request.tenant!;
    const filters = notificationFiltersSchema.parse(request.query);

    const { data, total } = await notificationService.list(organizationId, userId, filters);
    const meta = calculatePaginationMeta(filters.page, filters.limit, total);
    return sendPaginated(reply, data, meta);
  });

  app.get('/api/notifications/unread-count', { preHandler }, async (request, reply) => {
    const { organizationId, userId } = request.tenant!;
    const count = await notificationService.unreadCount(organizationId, userId);
    return sendSuccess(reply, { count });
  });

  app.patch('/api/notifications/:id/read', { preHandler }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { id } = request.params as { id: string };
    await notificationService.markRead(id, organizationId);
    return sendSuccess(reply, { success: true });
  });

  app.patch('/api/notifications/read-all', { preHandler }, async (request, reply) => {
    const { organizationId, userId } = request.tenant!;
    await notificationService.markAllRead(organizationId, userId);
    return sendSuccess(reply, { success: true });
  });

  app.delete('/api/notifications/:id', { preHandler }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { id } = request.params as { id: string };
    await notificationService.deleteNotification(id, organizationId);
    return reply.status(204).send();
  });

  // ─── Settings (quiet hours, sound, desktop, digest, frequency cap) ──

  app.get('/api/notifications/settings', { preHandler }, async (request, reply) => {
    const { organizationId, userId } = request.tenant!;
    const settings = await notificationService.getSettings(userId, organizationId);
    return sendSuccess(reply, settings);
  });

  app.put('/api/notifications/settings', { preHandler }, async (request, reply) => {
    const { organizationId, userId } = request.tenant!;
    const updates = updateSettingsSchema.parse(request.body);
    const settings = await notificationService.updateSettings(userId, organizationId, updates);
    return sendSuccess(reply, settings);
  });

  // ─── Preferences ─────────────────────────────────────────────────────

  app.get('/api/notifications/preferences', { preHandler }, async (request, reply) => {
    const { organizationId, userId } = request.tenant!;
    const preferences = await notificationService.getPreferences(userId, organizationId);
    return sendSuccess(reply, preferences);
  });

  app.put('/api/notifications/preferences', { preHandler }, async (request, reply) => {
    const { organizationId, userId } = request.tenant!;
    const updates = bulkUpdatePreferencesSchema.parse(request.body);
    const preferences = await notificationService.updatePreferences(
      userId,
      organizationId,
      updates
    );
    return sendSuccess(reply, preferences);
  });

  // ─── Channels (Slack / Teams / Webhook) ──────────────────────────────

  app.get('/api/notifications/channels', { preHandler }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const channels = await channelRepository.list(organizationId);
    return sendSuccess(reply, channels);
  });

  app.post('/api/notifications/channels', { preHandler }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const data = createChannelSchema.parse(request.body);
    const channel = await channelRepository.create({ ...data, organizationId });
    reply.header('Location', `/api/notifications/channels/${channel.id}`);
    return sendCreated(reply, channel);
  });

  app.put('/api/notifications/channels/:id', { preHandler }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { id } = request.params as { id: string };
    const updates = updateChannelSchema.parse(request.body);
    const channel = await channelRepository.update(id, organizationId, updates);
    return sendSuccess(reply, channel);
  });

  app.delete('/api/notifications/channels/:id', { preHandler }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { id } = request.params as { id: string };
    await channelRepository.deleteOne(id, organizationId);
    return reply.status(204).send();
  });
}

export { createNotification } from './service.js';
