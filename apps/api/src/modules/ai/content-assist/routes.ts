import { FastifyInstance } from 'fastify';
import { requireAuth } from '../../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../../infrastructure/tenant/context.js';
import { sendSuccess } from '../../../infrastructure/http/response.js';
import { aiUserRateLimit } from '../../../infrastructure/http/rate-limit-enhanced.js';
import { contentAssistRequestSchema } from './validation.js';
import { generateContent } from './service.js';
import { streamContentAssist } from './stream-handler.js';
import { getRecipe, listRecipes } from './recipe-registry.js';

export async function contentAssistRoutes(app: FastifyInstance) {
  // List available recipes (public metadata, no template strings)
  app.get(
    '/api/ai/content-assist/recipes',
    {
      preHandler: [requireAuth, requireTenantContext()],
    },
    async (_request, reply) => {
      const recipes = listRecipes().map((r) => ({
        id: r.id,
        tier: r.tier,
        label: r.label,
        description: r.description,
        requiredContext: r.requiredContext,
        tones: r.tones,
        cacheable: r.cacheable,
        maxTokens: r.maxTokens,
      }));
      return sendSuccess(reply, recipes);
    }
  );

  // Generate content (T1/T2 sync, T3 streaming)
  app.post(
    '/api/ai/content-assist',
    {
      preHandler: [requireAuth, requireTenantContext()],
      config: { rateLimit: aiUserRateLimit },
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const body = contentAssistRequestSchema.parse(request.body);

      const recipe = getRecipe(body.recipeId);
      if (!recipe) {
        return reply.code(404).send({
          error: { message: `Unknown recipe: ${body.recipeId}` },
        });
      }

      // T3: Stream via SSE
      if (recipe.tier === 3) {
        reply.hijack();

        const origin = request.headers.origin;
        const allowedOrigins = new Set(
          [
            'http://localhost:3000',
            'http://localhost:3002',
            'http://localhost:3003',
            process.env.FRONTEND_URL,
            process.env.ORG_WEB_URL,
            ...(process.env.CORS_ORIGINS?.split(',').map((s) => s.trim()) ?? []),
            ...(process.env.ALLOWED_ORIGINS?.split(',').map((s) => s.trim()) ?? []),
          ].filter(Boolean)
        );
        const validOrigin = origin && allowedOrigins.has(origin) ? origin : undefined;

        reply.raw.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          'X-Accel-Buffering': 'no',
          ...(validOrigin
            ? {
                'Access-Control-Allow-Origin': validOrigin,
                'Access-Control-Allow-Credentials': 'true',
              }
            : {}),
        });

        const send = (event: string, data: object) => {
          reply.raw.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
        };

        try {
          await streamContentAssist(body, { organizationId, userId }, send);
        } catch (err: any) {
          request.log.error({ err }, 'Content assist stream error');
          try {
            send('error', { message: 'An error occurred generating content.' });
          } catch {
            /* stream closed */
          }
        } finally {
          reply.raw.end();
        }
        return;
      }

      // T1/T2: Synchronous JSON response
      const result = await generateContent(body, { organizationId, userId });
      return sendSuccess(reply, result);
    }
  );
}
