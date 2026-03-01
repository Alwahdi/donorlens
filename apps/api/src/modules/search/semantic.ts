import { FastifyInstance } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { sendSuccess } from '../../infrastructure/http/response.js';
import { embeddingsService } from '../../infrastructure/ai/embeddings.js';
import { aiRateLimit } from '../../infrastructure/http/rate-limit-enhanced.js';
import { z } from 'zod';

const searchSchema = z.object({
  query: z.string().min(1),
  type: z.enum(['contact', 'campaign']),
  limit: z.number().min(1).max(50).default(10),
  threshold: z.number().min(0).max(1).default(0.7),
});

export async function semanticSearchRoutes(app: FastifyInstance) {
  app.post(
    '/api/search/semantic',
    {
      preHandler: [requireAuth, requireTenantContext()],
      config: { rateLimit: aiRateLimit },
    },
    async (request, reply) => {
      const { organizationId } = (request as any).tenant;
      const body = searchSchema.parse(request.body);

      const queryEmbedding = await embeddingsService.embed(body.query);

      const table = body.type === 'contact' ? 'contact_embeddings' : 'campaign_embeddings';
      const results = await embeddingsService.findSimilar(
        table,
        queryEmbedding.embedding,
        body.limit,
        body.threshold
      );

      return sendSuccess(reply, results);
    }
  );
}
