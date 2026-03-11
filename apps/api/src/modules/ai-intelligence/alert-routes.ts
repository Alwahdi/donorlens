import { FastifyInstance } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { sendSuccess } from '../../infrastructure/http/response.js';
import { getAlerts, getUnreadCount, markRead, dismissAlert } from './alert-service.js';

export async function alertRoutes(app: FastifyInstance) {
  const pre = [requireAuth, requireTenantContext()];

  app.get('/api/ai/alerts', { preHandler: pre }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { unread, limit, offset } = request.query as {
      unread?: string;
      limit?: string;
      offset?: string;
    };

    const alerts = await getAlerts(organizationId, {
      unread: unread === 'true',
      limit: limit ? parseInt(limit, 10) : 20,
      offset: offset ? parseInt(offset, 10) : 0,
    });

    return sendSuccess(reply, alerts);
  });

  app.get('/api/ai/alerts/count', { preHandler: pre }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const count = await getUnreadCount(organizationId);
    return sendSuccess(reply, { count });
  });

  app.patch('/api/ai/alerts/:id/read', { preHandler: pre }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { id } = request.params as { id: string };
    await markRead(organizationId, id);
    return sendSuccess(reply, { success: true });
  });

  app.patch('/api/ai/alerts/:id/dismiss', { preHandler: pre }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { id } = request.params as { id: string };
    await dismissAlert(organizationId, id);
    return sendSuccess(reply, { success: true });
  });
}
