import { InsightRepository, insightRepository } from './repositories/insight.repository.js';
import { InsightGenerator, insightGenerator } from './generator.js';
import { cache } from '../../infrastructure/cache/redis.js';
import { eventBus } from '../../infrastructure/events/bus.js';
import { NotFoundError } from '../../infrastructure/errors/index.js';
import type { InsightFilters } from './types.js';

export class InsightService {
  constructor(
    private readonly repository: InsightRepository = insightRepository,
    private readonly generator: InsightGenerator = insightGenerator
  ) {}

  async listInsights(organizationId: string, filters: InsightFilters) {
    const cacheKey = `insights:list:${organizationId}:${JSON.stringify(filters, Object.keys(filters).sort())}`;
    return cache.getOrSet(
      cacheKey,
      () => this.repository.findPaginated(organizationId, filters),
      120
    );
  }

  async getInsight(organizationId: string, insightId: string) {
    const insight = await this.repository.findById(insightId);
    if (!insight || (insight.organizationId ?? insight.organization_id) !== organizationId) {
      throw new NotFoundError('Insight not found', 'INSIGHT_NOT_FOUND');
    }
    return insight;
  }

  async markRead(organizationId: string, insightId: string) {
    await this.getInsight(organizationId, insightId);
    const updated = await this.repository.markRead(insightId);
    if (!updated) throw new NotFoundError('Insight not found', 'INSIGHT_NOT_FOUND');

    await eventBus.publish('insight.read', { insightId, organizationId });
    await this.invalidateCache(organizationId);
    return updated;
  }

  async dismissInsight(organizationId: string, insightId: string) {
    await this.getInsight(organizationId, insightId);
    const updated = await this.repository.markDismissed(insightId);
    if (!updated) throw new NotFoundError('Insight not found', 'INSIGHT_NOT_FOUND');

    await eventBus.publish('insight.dismissed', { insightId, organizationId });
    await this.invalidateCache(organizationId);
    return updated;
  }

  async getUnreadCount(organizationId: string): Promise<number> {
    const cacheKey = `insights:unread:${organizationId}`;
    return cache.getOrSet(cacheKey, () => this.repository.countUnread(organizationId), 60);
  }

  async generateInsights(organizationId: string) {
    const count = await this.generator.generateForOrg(organizationId);

    await eventBus.publish('insight.generated', { organizationId, count });
    await this.invalidateCache(organizationId);

    return { generated: count };
  }

  private async invalidateCache(organizationId: string): Promise<void> {
    await cache.deletePattern(`insights:*:${organizationId}:*`);
    await cache.del(`insights:unread:${organizationId}`);
  }
}

export const insightService = new InsightService();
