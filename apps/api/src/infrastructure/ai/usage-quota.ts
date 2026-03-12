/**
 * AI Usage Quota Service
 *
 * Tracks per-user daily and per-org monthly token usage.
 * Enforces configurable spend caps to prevent runaway costs.
 */

import { pool } from '../database/client.js';
import { cache } from '../cache/redis.js';
import { logger } from '../observability/logger.js';

const DEFAULT_ORG_MONTHLY_TOKEN_LIMIT = Number(process.env.AI_ORG_TOKEN_LIMIT || 500_000);
const DEFAULT_USER_DAILY_TOKEN_LIMIT = Number(process.env.AI_USER_TOKEN_LIMIT || 50_000);
const QUOTA_WARN_THRESHOLD = 0.8;

export interface QuotaCheck {
  allowed: boolean;
  userTokensUsed: number;
  userTokenLimit: number;
  orgTokensUsed: number;
  orgTokenLimit: number;
  userPercentUsed: number;
  orgPercentUsed: number;
  warning?: string;
}

class UsageQuotaService {
  async checkQuota(organizationId: string, userId: string): Promise<QuotaCheck> {
    const today = new Date().toISOString().split('T')[0];
    const monthStart = today.substring(0, 7) + '-01';

    const cacheKey = `ai:quota:${organizationId}:${userId}:${today}`;
    const cached = await cache.get<QuotaCheck>(cacheKey);
    if (cached) return cached;

    const userResult = await pool.query<{ tokens_used: string; token_limit: string | null }>(
      `SELECT tokens_used, token_limit FROM ai_usage_quotas
       WHERE organization_id = $1 AND user_id = $2 AND period_type = 'daily' AND period_start = $3`,
      [organizationId, userId, today]
    );
    const userTokensUsed = Number(userResult.rows[0]?.tokens_used ?? 0);
    const userTokenLimit = Number(
      userResult.rows[0]?.token_limit ?? DEFAULT_USER_DAILY_TOKEN_LIMIT
    );

    const orgResult = await pool.query<{ tokens_used: string; token_limit: string | null }>(
      `SELECT tokens_used, token_limit FROM ai_org_usage
       WHERE organization_id = $1 AND period_start = $2`,
      [organizationId, monthStart]
    );
    const orgTokensUsed = Number(orgResult.rows[0]?.tokens_used ?? 0);
    const orgTokenLimit = Number(orgResult.rows[0]?.token_limit ?? DEFAULT_ORG_MONTHLY_TOKEN_LIMIT);

    const userPercentUsed = userTokenLimit > 0 ? userTokensUsed / userTokenLimit : 0;
    const orgPercentUsed = orgTokenLimit > 0 ? orgTokensUsed / orgTokenLimit : 0;

    let warning: string | undefined;
    if (userPercentUsed >= QUOTA_WARN_THRESHOLD) {
      warning = `You've used ${Math.round(userPercentUsed * 100)}% of your daily AI quota.`;
    } else if (orgPercentUsed >= QUOTA_WARN_THRESHOLD) {
      warning = `Your organization has used ${Math.round(orgPercentUsed * 100)}% of its monthly AI quota.`;
    }

    const result: QuotaCheck = {
      allowed: userTokensUsed < userTokenLimit && orgTokensUsed < orgTokenLimit,
      userTokensUsed,
      userTokenLimit,
      orgTokensUsed,
      orgTokenLimit,
      userPercentUsed,
      orgPercentUsed,
      warning,
    };

    await cache.set(cacheKey, result, 5);
    return result;
  }

  async recordUsage(
    organizationId: string,
    userId: string,
    tokensUsed: number,
    costUsd: number = 0
  ): Promise<void> {
    const today = new Date().toISOString().split('T')[0];
    const monthStart = today.substring(0, 7) + '-01';

    try {
      await pool.query(
        `INSERT INTO ai_usage_quotas (organization_id, user_id, period_type, period_start, tokens_used, requests_count)
         VALUES ($1, $2, 'daily', $3, $4, 1)
         ON CONFLICT (organization_id, user_id, period_type, period_start)
         DO UPDATE SET
           tokens_used = ai_usage_quotas.tokens_used + $4,
           requests_count = ai_usage_quotas.requests_count + 1,
           updated_at = NOW()`,
        [organizationId, userId, today, tokensUsed]
      );

      await pool.query(
        `INSERT INTO ai_usage_quotas (organization_id, user_id, period_type, period_start, tokens_used, requests_count)
         VALUES ($1, $2, 'monthly', $3, $4, 1)
         ON CONFLICT (organization_id, user_id, period_type, period_start)
         DO UPDATE SET
           tokens_used = ai_usage_quotas.tokens_used + $4,
           requests_count = ai_usage_quotas.requests_count + 1,
           updated_at = NOW()`,
        [organizationId, userId, monthStart, tokensUsed]
      );

      await pool.query(
        `INSERT INTO ai_org_usage (organization_id, period_start, tokens_used, requests_count, cost_usd)
         VALUES ($1, $2, $3, 1, $4)
         ON CONFLICT (organization_id, period_start)
         DO UPDATE SET
           tokens_used = ai_org_usage.tokens_used + $3,
           requests_count = ai_org_usage.requests_count + 1,
           cost_usd = ai_org_usage.cost_usd + $4,
           updated_at = NOW()`,
        [organizationId, monthStart, tokensUsed, costUsd]
      );

      await cache.del(`ai:quota:${organizationId}:${userId}:${today}`);
    } catch (err) {
      logger.error({ err, organizationId, userId, tokensUsed }, 'Failed to record AI usage');
    }
  }

  async getOrgUsage(
    organizationId: string,
    periodStart?: string
  ): Promise<{
    tokensUsed: number;
    requestsCount: number;
    costUsd: number;
    tokenLimit: number;
    percentUsed: number;
  }> {
    const monthStart = periodStart ?? new Date().toISOString().substring(0, 7) + '-01';

    const result = await pool.query<{
      tokens_used: string;
      requests_count: string;
      cost_usd: string;
      token_limit: string | null;
    }>(
      `SELECT tokens_used, requests_count, cost_usd, token_limit FROM ai_org_usage
       WHERE organization_id = $1 AND period_start = $2`,
      [organizationId, monthStart]
    );

    const row = result.rows[0];
    const tokensUsed = Number(row?.tokens_used ?? 0);
    const tokenLimit = Number(row?.token_limit ?? DEFAULT_ORG_MONTHLY_TOKEN_LIMIT);

    return {
      tokensUsed,
      requestsCount: Number(row?.requests_count ?? 0),
      costUsd: Number(row?.cost_usd ?? 0),
      tokenLimit,
      percentUsed: tokenLimit > 0 ? tokensUsed / tokenLimit : 0,
    };
  }
}

export const usageQuotaService = new UsageQuotaService();
