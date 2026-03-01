import type { FastifyInstance } from 'fastify';

/**
 * Bull Board admin UI for queue monitoring.
 * Mount at /admin/queues — requires auth.
 *
 * To enable: install @bull-board/api and @bull-board/fastify,
 * then import your queues and register the adapters here.
 *
 * Example:
 *   import { BullMQAdapter } from '@bull-board/api/bullMQAdapter.js';
 *   import { FastifyAdapter } from '@bull-board/fastify';
 *   import { createBullBoard } from '@bull-board/api';
 *   import { myQueue } from '../../infrastructure/queues/my-queue.js';
 *
 *   const serverAdapter = new FastifyAdapter();
 *   createBullBoard({ queues: [new BullMQAdapter(myQueue)], serverAdapter });
 *   serverAdapter.setBasePath('/admin/queues');
 *   await fastify.register(serverAdapter.registerPlugin(), { prefix: '/admin/queues' });
 */
export async function bullBoardRoutes(fastify: FastifyInstance): Promise<void> {
  fastify.get('/admin/queues', async (request, reply) => {
    return reply.send({
      message: 'Bull Board not yet configured. Add queue adapters to enable.',
      docs: 'https://github.com/felixmosh/bull-board',
    });
  });
}
