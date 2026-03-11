import { FastifyInstance } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { sendSuccess, sendNotFound } from '../../infrastructure/http/response.js';
import * as service from './service.js';

export async function activeSessionRoutes(app: FastifyInstance) {
  app.get(
    '/api/sessions',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const userId = request.user!.id;
      const { organizationId } = request.tenant!;
      const sessions = await service.listSessions(userId, organizationId);
      return sendSuccess(reply, sessions);
    }
  );

  app.delete(
    '/api/sessions/:id',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const userId = request.user!.id;
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const deleted = await service.revokeSession(userId, organizationId, id);
      if (!deleted) {
        return sendNotFound(reply, 'Session not found');
      }
      return sendSuccess(reply, { revoked: true });
    }
  );

  app.post(
    '/api/sessions/revoke-others',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const userId = request.user!.id;
      const { organizationId } = request.tenant!;
      const { currentSessionId } = (request.body as { currentSessionId?: string }) || {};
      const revoked = await service.revokeOtherSessions(
        userId,
        organizationId,
        currentSessionId || ''
      );
      return sendSuccess(reply, { revokedCount: revoked });
    }
  );
}
