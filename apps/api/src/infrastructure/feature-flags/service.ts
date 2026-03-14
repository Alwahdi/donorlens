/**
 * Feature Flags Service
 *
 * Enable/disable features per organization for:
 * - A/B testing
 * - Gradual rollouts
 * - Kill switches
 * - Cost control
 */

import { randomUUID } from 'crypto';
import { db } from '../database/kysely.js';
import { cache } from '../cache/redis.js';
import { logger } from '../observability/logger.js';

export interface FeatureFlag {
  id: string;
  flagName: string;
  description?: string;
  enabled: boolean;
  organizationId?: string;
  rolloutPercentage: number;
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export class FeatureFlagService {
  private readonly cacheTTL = 300; // 5 minutes
  private readonly localCache = new Map<string, boolean>(); // In-memory L1 cache

  /**
   * Check if a feature flag is enabled
   *
   * Checks in order:
   * 1. Organization-specific flag
   * 2. Global flag
   * 3. Rollout percentage (deterministic based on org ID)
   */
  async isEnabled(flag: string, organizationId?: string, userId?: string): Promise<boolean> {
    const cacheKey = this.getCacheKey(flag, organizationId, userId);

    // L1: Check in-memory cache
    if (this.localCache.has(cacheKey)) {
      return this.localCache.get(cacheKey)!;
    }

    // L2: Check Redis cache
    const cached = await cache.get<boolean>(cacheKey);
    if (cached !== null) {
      this.localCache.set(cacheKey, cached);
      return cached;
    }

    // L3: Check database
    const enabled = await this.checkDatabase(flag, organizationId, userId);

    // Cache result
    await cache.set(cacheKey, enabled, this.cacheTTL);
    this.localCache.set(cacheKey, enabled);

    return enabled;
  }

  /**
   * Check database for flag status
   *
   * Resolution order:
   * 1. org_feature_flags override (v2 per-org overrides)
   * 2. feature_flags row scoped to organization_id (v1 per-org flags)
   * 3. Global flag (enabled_globally or enabled)
   */
  private async checkDatabase(
    flag: string,
    organizationId?: string,
    userId?: string
  ): Promise<boolean> {
    // Check v2 org-level override first
    if (organizationId) {
      const orgOverride = await db
        .selectFrom('org_feature_flags')
        .select('enabled')
        .where('flag_key', '=', flag)
        .where('organization_id', '=', organizationId)
        .executeTakeFirst();

      if (orgOverride) {
        return orgOverride.enabled;
      }

      // Check v1 org-scoped flag
      const orgFlag = await db
        .selectFrom('feature_flags')
        .where('flag_name', '=', flag)
        .where('organization_id', '=', organizationId)
        .where('enabled', '=', true)
        .selectAll()
        .executeTakeFirst();

      if (orgFlag) {
        return this.checkRollout(orgFlag as unknown as FeatureFlag, organizationId, userId);
      }
    }

    // Check global flag (support both v1 flag_name and v2 key)
    const globalFlag = await db
      .selectFrom('feature_flags')
      .where((eb) => eb.or([eb('flag_name', '=', flag), eb('key', '=', flag)]))
      .where('organization_id', 'is', null)
      .selectAll()
      .executeTakeFirst();

    if (!globalFlag) {
      return false;
    }

    // Use enabled_globally if available, fall back to enabled
    const isGloballyEnabled = (globalFlag as any).enabled_globally ?? globalFlag.enabled;
    if (!isGloballyEnabled) {
      return false;
    }

    return this.checkRollout(globalFlag as unknown as FeatureFlag, organizationId, userId);
  }

  /**
   * Check rollout percentage (deterministic based on ID)
   */
  private checkRollout(flag: FeatureFlag, organizationId?: string, userId?: string): boolean {
    if (flag.rolloutPercentage === 100) {
      return true;
    }

    if (flag.rolloutPercentage === 0) {
      return false;
    }

    // Use organization ID or user ID for deterministic rollout
    const id = organizationId || userId || '';
    const hash = this.hashString(id);
    const bucket = hash % 100;

    return bucket < flag.rolloutPercentage;
  }

  /**
   * Simple hash function for deterministic rollout
   */
  private hashString(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash);
  }

  /**
   * Enable a feature flag
   */
  async enable(flag: string, organizationId?: string): Promise<void> {
    await db
      .updateTable('feature_flags')
      .set({ enabled: true, updated_at: new Date() })
      .where('flag_name', '=', flag)
      .where((eb) =>
        organizationId
          ? eb('organization_id', '=', organizationId)
          : eb('organization_id', 'is', null)
      )
      .execute();

    await this.invalidateCache(flag, organizationId);
    logger.info({ flag, organizationId }, 'Feature flag enabled');
  }

  /**
   * Disable a feature flag
   */
  async disable(flag: string, organizationId?: string): Promise<void> {
    await db
      .updateTable('feature_flags')
      .set({ enabled: false, updated_at: new Date() })
      .where('flag_name', '=', flag)
      .where((eb) =>
        organizationId
          ? eb('organization_id', '=', organizationId)
          : eb('organization_id', 'is', null)
      )
      .execute();

    await this.invalidateCache(flag, organizationId);
    logger.info({ flag, organizationId }, 'Feature flag disabled');
  }

  /**
   * Set rollout percentage
   */
  async setRollout(flag: string, percentage: number, organizationId?: string): Promise<void> {
    if (percentage < 0 || percentage > 100) {
      throw new Error('Rollout percentage must be between 0 and 100');
    }

    await db
      .updateTable('feature_flags')
      .set({ rollout_percentage: percentage, updated_at: new Date() })
      .where('flag_name', '=', flag)
      .where((eb) =>
        organizationId
          ? eb('organization_id', '=', organizationId)
          : eb('organization_id', 'is', null)
      )
      .execute();

    await this.invalidateCache(flag, organizationId);
    logger.info({ flag, organizationId, percentage }, 'Feature flag rollout updated');
  }

  /**
   * Create a new feature flag
   */
  async create(data: {
    flagName: string;
    description?: string;
    enabled?: boolean;
    organizationId?: string;
    rolloutPercentage?: number;
  }): Promise<FeatureFlag> {
    const flag = await db
      .insertInto('feature_flags')
      .values({
        id: randomUUID(),
        flag_name: data.flagName,
        key: data.flagName,
        name: data.description || data.flagName,
        description: data.description,
        enabled: data.enabled ?? false,
        enabled_globally: data.enabled ?? false,
        organization_id: data.organizationId,
        rollout_percentage: data.rolloutPercentage ?? 100,
        metadata: {},
        created_at: new Date(),
        updated_at: new Date(),
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    return flag as unknown as FeatureFlag;
  }

  /**
   * List all feature flags
   */
  async list(organizationId?: string): Promise<FeatureFlag[]> {
    const query = db.selectFrom('feature_flags').selectAll();

    if (organizationId) {
      // Return org-specific + global flags
      const flags = await query
        .where((eb) =>
          eb.or([eb('organization_id', '=', organizationId), eb('organization_id', 'is', null)])
        )
        .execute();

      return flags as unknown as FeatureFlag[];
    }

    // Return all flags
    const flags = await query.execute();
    return flags as unknown as FeatureFlag[];
  }

  /**
   * Get all enabled flags for an organization
   */
  async getEnabledFlags(organizationId: string): Promise<string[]> {
    const cacheKey = `feature-flags:enabled:${organizationId}`;

    const cached = await cache.get<string[]>(cacheKey);
    if (cached) {
      return cached;
    }

    const flags = await db
      .selectFrom('feature_flags')
      .select('flag_name')
      .where('enabled', '=', true)
      .where((eb) =>
        eb.or([eb('organization_id', '=', organizationId), eb('organization_id', 'is', null)])
      )
      .execute();

    const enabledFlags = flags.map((f) => f.flag_name);

    await cache.set(cacheKey, enabledFlags, this.cacheTTL);

    return enabledFlags;
  }

  /**
   * Invalidate cache for a flag
   */
  private async invalidateCache(flag: string, organizationId?: string): Promise<void> {
    // Clear local cache
    this.localCache.clear();

    // Clear Redis cache
    const patterns = [`feature-flag:${flag}:*`, `feature-flags:enabled:*`];

    for (const pattern of patterns) {
      await cache.deletePattern(pattern);
    }
  }

  /**
   * Generate cache key
   */
  private getCacheKey(flag: string, organizationId?: string, userId?: string): string {
    return `feature-flag:${flag}:${organizationId || 'global'}:${userId || 'any'}`;
  }
}

// Singleton export
export const featureFlags = new FeatureFlagService();
