import { FastifyInstance } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { sendSuccess, sendCreated } from '../../infrastructure/http/response.js';
import {
  submitFeedbackSchema,
  createExperimentSchema,
  updateExperimentSchema,
  analyticsQuerySchema,
} from './validation.js';
import * as service from './service.js';
import { pool } from '../../infrastructure/database/client.js';

export async function aiAnalyticsRoutes(app: FastifyInstance) {
  // ─── Feedback ────────────────────────────────────────────────────────────────

  app.post(
    '/api/ai/feedback',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const userId = request.user!.id;
      const input = submitFeedbackSchema.parse(request.body);
      const feedback = await service.submitFeedback(organizationId, userId, input);
      return sendCreated(reply, feedback);
    }
  );

  app.get(
    '/api/ai/feedback/:messageId',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const userId = request.user!.id;
      const { messageId } = request.params as { messageId: string };
      const feedback = await service.getFeedback(messageId, userId);
      return sendSuccess(reply, feedback);
    }
  );

  app.delete(
    '/api/ai/feedback/:feedbackId',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { feedbackId } = request.params as { feedbackId: string };
      await service.deleteFeedback(feedbackId, organizationId);
      return sendSuccess(reply, { deleted: true });
    }
  );

  // ─── Experiments ─────────────────────────────────────────────────────────────

  app.get(
    '/api/ai/experiments',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { status } = request.query as { status?: string };
      const experiments = await service.listExperiments(organizationId, status);
      return sendSuccess(reply, experiments);
    }
  );

  app.post(
    '/api/ai/experiments',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const input = createExperimentSchema.parse(request.body);
      const experiment = await service.createExperiment(organizationId, input);
      return sendCreated(reply, experiment);
    }
  );

  app.patch(
    '/api/ai/experiments/:id',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const input = updateExperimentSchema.parse(request.body);
      const experiment = await service.updateExperiment(id, input);
      return sendSuccess(reply, experiment);
    }
  );

  app.get(
    '/api/ai/experiments/:id/results',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const results = await service.getExperimentResults(id);
      return sendSuccess(reply, results);
    }
  );

  app.delete(
    '/api/ai/experiments/:id',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      await service.deleteExperiment(id);
      return sendSuccess(reply, { deleted: true });
    }
  );

  // ─── Analytics ───────────────────────────────────────────────────────────────

  app.get(
    '/api/ai/analytics/overview',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const query = analyticsQuerySchema.parse(request.query);
      const from = query.from ? new Date(query.from) : undefined;
      const to = query.to ? new Date(query.to) : undefined;
      const overview = await service.getOverview(organizationId, from, to);
      return sendSuccess(reply, overview);
    }
  );

  app.get(
    '/api/ai/analytics/tools',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const query = analyticsQuerySchema.parse(request.query);
      const from = query.from ? new Date(query.from) : undefined;
      const to = query.to ? new Date(query.to) : undefined;
      const tools = await service.getToolMetrics(organizationId, from, to);
      return sendSuccess(reply, tools);
    }
  );

  app.get(
    '/api/ai/analytics/attribution',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const query = analyticsQuerySchema.parse(request.query);
      const from = query.from ? new Date(query.from) : undefined;
      const to = query.to ? new Date(query.to) : undefined;
      const attribution = await service.getAttributionMetrics(organizationId, from, to);
      return sendSuccess(reply, attribution);
    }
  );

  app.get(
    '/api/ai/analytics/feedback',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const query = analyticsQuerySchema.parse(request.query);
      const from = query.from ? new Date(query.from) : undefined;
      const to = query.to ? new Date(query.to) : undefined;
      const feedback = await service.getFeedbackMetrics(organizationId, from, to);
      return sendSuccess(reply, feedback);
    }
  );

  // ─── Usage Analytics ────────────────────────────────────────────────────────

  app.get(
    '/api/ai/analytics/usage',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const monthStart = new Date().toISOString().substring(0, 7) + '-01';

      const [orgUsage, modelBreakdown, topUsers, requestCount] = await Promise.all([
        pool.query<{
          tokens_used: string;
          cost_usd: string;
          token_limit: string | null;
          requests_count: string;
        }>(
          `SELECT tokens_used, cost_usd, token_limit, requests_count
           FROM ai_org_usage
           WHERE organization_id = $1 AND period_start = $2`,
          [organizationId, monthStart]
        ),

        pool.query<{
          model_name: string;
          model_tier: string;
          total_input: string;
          total_output: string;
          total_cost: string;
          request_count: string;
        }>(
          `SELECT
             m.model_name,
             m.model_tier,
             COALESCE(SUM(m.input_tokens), 0) AS total_input,
             COALESCE(SUM(m.output_tokens), 0) AS total_output,
             COALESCE(SUM(m.cost_usd), 0) AS total_cost,
             COUNT(*) AS request_count
           FROM ai_messages m
           JOIN ai_conversations c ON c.id = m.conversation_id
           WHERE c.organization_id = $1
             AND m.created_at >= $2
             AND m.role = 'assistant'
             AND m.model_name IS NOT NULL
           GROUP BY m.model_name, m.model_tier
           ORDER BY total_cost DESC`,
          [organizationId, monthStart]
        ),

        pool.query<{
          user_id: string;
          tokens_used: string;
          requests_count: string;
        }>(
          `SELECT user_id, SUM(tokens_used) AS tokens_used, SUM(requests_count) AS requests_count
           FROM ai_usage_quotas
           WHERE organization_id = $1 AND period_type = 'monthly' AND period_start = $2
           GROUP BY user_id
           ORDER BY tokens_used DESC
           LIMIT 10`,
          [organizationId, monthStart]
        ),

        pool.query<{ count: string }>(
          `SELECT COUNT(*) AS count
           FROM ai_messages m
           JOIN ai_conversations c ON c.id = m.conversation_id
           WHERE c.organization_id = $1
             AND m.created_at >= $2
             AND m.role = 'assistant'`,
          [organizationId, monthStart]
        ),
      ]);

      const org = orgUsage.rows[0];
      const tokensUsed = Number(org?.tokens_used ?? 0);
      const tokenLimit = Number(org?.token_limit ?? 500_000);

      return sendSuccess(reply, {
        currentMonth: monthStart,
        tokensUsed,
        tokenLimit,
        percentUsed: tokenLimit > 0 ? tokensUsed / tokenLimit : 0,
        costUsd: Number(org?.cost_usd ?? 0),
        requestCount: Number(requestCount.rows[0]?.count ?? 0),
        modelBreakdown: modelBreakdown.rows.map((r) => ({
          modelName: r.model_name,
          modelTier: r.model_tier,
          inputTokens: Number(r.total_input),
          outputTokens: Number(r.total_output),
          costUsd: Number(r.total_cost),
          requestCount: Number(r.request_count),
        })),
        topUsers: topUsers.rows.map((r) => ({
          userId: r.user_id,
          tokensUsed: Number(r.tokens_used),
          requestCount: Number(r.requests_count),
        })),
      });
    }
  );

  app.get(
    '/api/ai/analytics/usage/daily',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { days } = request.query as { days?: string };
      const numDays = Math.min(Math.max(Number(days) || 30, 1), 90);
      const since = new Date();
      since.setDate(since.getDate() - numDays);
      const sinceStr = since.toISOString().split('T')[0];

      const result = await pool.query<{
        day: string;
        total_input: string;
        total_output: string;
        total_cost: string;
        request_count: string;
        unique_users: string;
      }>(
        `SELECT
           DATE(m.created_at) AS day,
           COALESCE(SUM(m.input_tokens), 0) AS total_input,
           COALESCE(SUM(m.output_tokens), 0) AS total_output,
           COALESCE(SUM(m.cost_usd), 0) AS total_cost,
           COUNT(*) AS request_count,
           COUNT(DISTINCT c.user_id) AS unique_users
         FROM ai_messages m
         JOIN ai_conversations c ON c.id = m.conversation_id
         WHERE c.organization_id = $1
           AND m.created_at >= $2
           AND m.role = 'assistant'
         GROUP BY DATE(m.created_at)
         ORDER BY day ASC`,
        [organizationId, sinceStr]
      );

      return sendSuccess(reply, {
        days: numDays,
        since: sinceStr,
        daily: result.rows.map((r) => ({
          date: r.day,
          inputTokens: Number(r.total_input),
          outputTokens: Number(r.total_output),
          costUsd: Number(r.total_cost),
          requestCount: Number(r.request_count),
          uniqueUsers: Number(r.unique_users),
        })),
      });
    }
  );
}
