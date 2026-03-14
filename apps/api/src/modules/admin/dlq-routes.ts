import { FastifyInstance } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requirePlatformAdmin } from '../../infrastructure/auth/platform-admin.js';
import {
  sendSuccess,
  sendPaginated,
  sendNotFound,
  sendBadRequest,
} from '../../infrastructure/http/response.js';
import { deadLetterQueue } from '../../infrastructure/events/dead-letter-queue.js';

export async function dlqRoutes(app: FastifyInstance) {
  const adminPreHandler = [requireAuth, requirePlatformAdmin];

  app.get('/api/admin/dlq', { preHandler: adminPreHandler }, async (request, reply) => {
    const query = request.query as {
      status?: string;
      eventType?: string;
      organizationId?: string;
      page?: string;
      limit?: string;
    };

    const status = query.status as 'pending' | 'retrying' | 'permanently_failed' | undefined;
    if (status && !['pending', 'retrying', 'permanently_failed'].includes(status)) {
      return sendBadRequest(reply, 'Invalid status filter');
    }

    const result = await deadLetterQueue.getDeadLetterEvents({
      status,
      eventType: query.eventType,
      organizationId: query.organizationId,
      page: query.page ? parseInt(query.page, 10) : 1,
      limit: query.limit ? Math.min(parseInt(query.limit, 10), 100) : 20,
    });

    return sendPaginated(reply, result.data as any[], result.meta);
  });

  app.post('/api/admin/dlq/:id/retry', { preHandler: adminPreHandler }, async (request, reply) => {
    const { id } = request.params as { id: string };

    const success = await deadLetterQueue.retryEvent(id);
    if (!success) {
      return sendNotFound(reply, 'Dead letter event not found or retry failed');
    }

    return sendSuccess(reply, { message: 'Event retried successfully' });
  });
}
