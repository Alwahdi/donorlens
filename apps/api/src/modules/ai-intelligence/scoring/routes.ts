import { FastifyInstance } from 'fastify';
import { requireAuth } from '../../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../../infrastructure/tenant/context.js';
import { sendSuccess } from '../../../infrastructure/http/response.js';
import { db } from '../../../infrastructure/database/kysely.js';

export async function scoringRoutes(app: FastifyInstance) {
  const pre = [requireAuth, requireTenantContext()];

  app.get('/api/ai/scores/donor/:contactId', { preHandler: pre }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { contactId } = request.params as { contactId: string };

    const score = await (db.selectFrom('donor_scores' as any) as any)
      .where('organization_id', '=', organizationId)
      .where('contact_id', '=', contactId)
      .selectAll()
      .executeTakeFirst();

    if (!score) {
      return reply
        .status(404)
        .send({ error: { message: 'No scores found for this donor', code: 'NOT_FOUND' } });
    }

    return sendSuccess(reply, score);
  });

  app.get('/api/ai/scores/donors', { preHandler: pre }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const {
      sort = 'churn_risk',
      limit = '20',
      order = 'desc',
    } = request.query as {
      sort?: string;
      limit?: string;
      order?: string;
    };

    const validSorts = ['churn_risk', 'giving_capacity', 'upgrade_likelihood'];
    const sortCol = validSorts.includes(sort) ? sort : 'churn_risk';
    const sortOrder = order === 'asc' ? 'asc' : 'desc';
    const take = Math.min(Math.max(1, Number(limit) || 20), 100);

    const scores = await (db.selectFrom('donor_scores' as any) as any)
      .where('organization_id', '=', organizationId)
      .selectAll()
      .orderBy(sortCol, sortOrder)
      .limit(take)
      .execute();

    return sendSuccess(reply, scores);
  });

  app.get(
    '/api/ai/predictions/campaign/:campaignId',
    { preHandler: pre },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { campaignId } = request.params as { campaignId: string };

      const prediction = await (db.selectFrom('campaign_predictions' as any) as any)
        .where('organization_id', '=', organizationId)
        .where('campaign_id', '=', campaignId)
        .selectAll()
        .executeTakeFirst();

      if (!prediction) {
        return reply
          .status(404)
          .send({ error: { message: 'No prediction found for this campaign', code: 'NOT_FOUND' } });
      }

      return sendSuccess(reply, prediction);
    }
  );
}
