import { db } from '../database/kysely.js';
import { cache } from '../cache/redis.js';
import { createServiceLogger } from '../observability/logger.js';

const logger = createServiceLogger('feature-flags');

export interface FeatureFlagContext {
  orgId?: string;
  userId?: string;
  plan?: string;
}

export interface FlagDefinition {
  key: string;
  name: string | null;
  description: string | null;
  enabled: boolean;
  rolloutPercentage: number;
  rules?: FlagRule[];
}

export interface FlagRule {
  field: 'orgId' | 'userId' | 'plan';
  operator: 'eq' | 'in';
  value: string | string[];
  enabled: boolean;
}

const CACHE_PREFIX = 'ff:v2:';
const CACHE_TTL = 30; // 30 seconds
let flagCache: Map<string, FlagDefinition> = new Map();
let lastRefresh = 0;
const REFRESH_INTERVAL_MS = 30_000;

async function refreshFlags(): Promise<void> {
  const now = Date.now();
  if (now - lastRefresh < REFRESH_INTERVAL_MS && flagCache.size > 0) {
    return;
  }

  try {
    const flags = await db
      .selectFrom('feature_flags')
      .select([
        'key',
        'flag_name',
        'name',
        'description',
        'enabled',
        'enabled_globally',
        'rollout_percentage',
        'metadata',
      ])
      .where('organization_id', 'is', null)
      .execute();

    const newCache = new Map<string, FlagDefinition>();
    for (const f of flags) {
      const flagKey = f.key || f.flag_name;
      newCache.set(flagKey, {
        key: flagKey,
        name: f.name,
        description: f.description,
        enabled: f.enabled_globally ?? f.enabled,
        rolloutPercentage: f.rollout_percentage ?? 100,
        rules: parseRules(f.metadata),
      });
    }

    flagCache = newCache;
    lastRefresh = now;
  } catch (err) {
    logger.error({ err }, 'Failed to refresh feature flags');
  }
}

function parseRules(metadata: Record<string, any> | null): FlagRule[] | undefined {
  if (!metadata?.rules || !Array.isArray(metadata.rules)) return undefined;
  return metadata.rules as FlagRule[];
}

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return Math.abs(hash);
}

function evaluateRules(rules: FlagRule[], ctx: FeatureFlagContext): boolean | null {
  for (const rule of rules) {
    const ctxValue = ctx[rule.field];
    if (!ctxValue) continue;

    let matches = false;
    if (rule.operator === 'eq') {
      matches = ctxValue === rule.value;
    } else if (rule.operator === 'in') {
      matches = Array.isArray(rule.value) && rule.value.includes(ctxValue);
    }

    if (matches) return rule.enabled;
  }
  return null;
}

export async function isEnabled(key: string, ctx?: FeatureFlagContext): Promise<boolean> {
  await refreshFlags();

  const flag = flagCache.get(key);
  if (!flag) return false;
  if (!flag.enabled) return false;

  // Check org-level override
  if (ctx?.orgId) {
    const cacheKey = `${CACHE_PREFIX}org:${ctx.orgId}:${key}`;
    let override = await cache.get<boolean | null>(cacheKey);

    if (override === undefined || override === null) {
      const row = await db
        .selectFrom('org_feature_flags')
        .select('enabled')
        .where('flag_key', '=', key)
        .where('organization_id', '=', ctx.orgId)
        .executeTakeFirst();

      override = row ? row.enabled : null;
      await cache.set(cacheKey, override, CACHE_TTL);
    }

    if (override !== null && override !== undefined) {
      return override;
    }
  }

  // Evaluate rules against context
  if (flag.rules && ctx) {
    const ruleResult = evaluateRules(flag.rules, ctx);
    if (ruleResult !== null) return ruleResult;
  }

  // Rollout percentage
  if (flag.rolloutPercentage < 100) {
    const id = ctx?.orgId || ctx?.userId || '';
    if (!id) return false;
    const bucket = hashString(id) % 100;
    return bucket < flag.rolloutPercentage;
  }

  return true;
}

export async function getAllFlags(): Promise<FlagDefinition[]> {
  await refreshFlags();
  return Array.from(flagCache.values());
}

export async function setFlag(key: string, enabled: boolean): Promise<void> {
  await db
    .updateTable('feature_flags')
    .set({ enabled_globally: enabled, enabled, updated_at: new Date() })
    .where('key', '=', key)
    .where('organization_id', 'is', null)
    .execute();

  flagCache.delete(key);
  lastRefresh = 0;
  await cache.deletePattern(`${CACHE_PREFIX}*`);
  logger.info({ key, enabled }, 'Feature flag updated');
}

export function invalidateCache(): void {
  flagCache.clear();
  lastRefresh = 0;
}

export const DEFAULT_FLAGS = [
  {
    key: 'ai.streaming',
    name: 'AI Streaming',
    description: 'AI streaming responses',
    enabled: true,
  },
  {
    key: 'ai.intelligence',
    name: 'AI Intelligence Hub',
    description: 'AI intelligence hub features',
    enabled: true,
  },
  {
    key: 'payments.refunds',
    name: 'Refund Processing',
    description: 'Allow refund processing',
    enabled: true,
  },
  {
    key: 'dashboard.builder',
    name: 'Dashboard Builder',
    description: 'Drag-and-drop dashboard builder',
    enabled: true,
  },
  {
    key: 'imports.ai_mapping',
    name: 'AI Import Mapping',
    description: 'AI-powered import field mapping',
    enabled: false,
  },
  {
    key: 'webhooks.outbound',
    name: 'Outbound Webhooks',
    description: 'Outbound webhook delivery',
    enabled: true,
  },
  {
    key: 'communications.bulk',
    name: 'Bulk Communications',
    description: 'Bulk email campaigns',
    enabled: false,
  },
] as const;
