import { FastifyInstance } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { sendSuccess } from '../../infrastructure/http/response.js';
import { fullTextSearch, SearchEntityType } from './full-text.js';
import { z } from 'zod';

const searchQuerySchema = z.object({
  q: z.string().min(1).max(200),
  types: z
    .string()
    .optional()
    .transform((val) =>
      val
        ? (val
            .split(',')
            .filter((t) =>
              ['contacts', 'campaigns', 'donations'].includes(t)
            ) as SearchEntityType[])
        : (['contacts', 'campaigns', 'donations'] as SearchEntityType[])
    ),
  limit: z
    .string()
    .optional()
    .transform((val) => {
      const n = Number(val ?? '5');
      return Math.min(Math.max(n, 1), 20);
    }),
});

export async function fullTextSearchRoutes(app: FastifyInstance) {
  app.get(
    '/api/search',
    {
      preHandler: [requireAuth, requireTenantContext()],
    },
    async (request, reply) => {
      const { organizationId } = (request as any).tenant;
      const { q, types, limit } = searchQuerySchema.parse(request.query);

      const results = await fullTextSearch(organizationId, q, types, limit);
      return sendSuccess(reply, results);
    }
  );
}
