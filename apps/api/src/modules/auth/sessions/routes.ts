/**
 * Session Management Routes
 *
 * Endpoints for viewing and managing user sessions.
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { dbClient } from '../../../infrastructure/database/client-adapter.js';
import { validateParams } from '../../../infrastructure/http/validation.js';
import { createServiceLogger } from '../../../infrastructure/observability/index.js';
import { requireAuth } from '../../../infrastructure/auth/guards.js';
import { createSessionService } from './service.js';

const logger = createServiceLogger('session-routes');

// =============================================================================
// Schemas
// =============================================================================

const sessionIdParamSchema = z.object({
  id: z.string().uuid(),
});

// =============================================================================
// Routes
// =============================================================================

export async function sessionRoutes(server: FastifyInstance) {
  const sessionService = createSessionService(dbClient);

  // Get all active sessions
  server.get(
    '/api/auth/sessions',
    { preHandler: requireAuth },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const userId = request.user!.id;

      try {
        const sessions = await sessionService.getActiveSessions(userId);

        return reply.send({
          data: sessions.map((s) => ({
            id: s.id,
            deviceName: s.deviceName,
            ipAddress: s.ipAddress,
            location: s.location,
            userAgent: s.userAgent,
            createdAt: s.createdAt,
            lastActivityAt: s.lastActivityAt,
          })),
        });
      } catch (error: any) {
        logger.error({ userId, error }, 'Failed to get sessions');
        throw error;
      }
    }
  );

  // Revoke a specific session
  server.delete(
    '/api/auth/sessions/:id',
    { preHandler: requireAuth },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const userId = request.user!.id;
      const { id } = validateParams(request, sessionIdParamSchema);

      try {
        const revoked = await sessionService.revokeSession(id, userId);

        if (!revoked) {
          return reply.status(404).send({
            error: {
              message: 'Session not found',
              code: 'SESSION_NOT_FOUND',
            },
          });
        }

        logger.info({ userId, sessionId: id }, 'Session revoked');

        return reply.send({
          message: 'Session revoked successfully',
        });
      } catch (error: any) {
        logger.error({ userId, sessionId: id, error }, 'Failed to revoke session');
        throw error;
      }
    }
  );

  // Revoke all other sessions (keep current)
  server.post(
    '/api/auth/sessions/revoke-others',
    { preHandler: requireAuth },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const userId = request.user!.id;
      // In a full implementation, you'd extract the current session ID from the token
      const currentSessionId = (request.user as any).sessionId || '';

      try {
        const count = await sessionService.revokeAllOtherSessions(userId, currentSessionId);

        logger.info({ userId, count }, 'Other sessions revoked');

        return reply.send({
          message: `${count} other session(s) revoked`,
          data: { revokedCount: count },
        });
      } catch (error: any) {
        logger.error({ userId, error }, 'Failed to revoke other sessions');
        throw error;
      }
    }
  );
}
