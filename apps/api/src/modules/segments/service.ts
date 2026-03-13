import { SegmentRepository, segmentRepository } from './repositories/segment.repository.js';
import { cache } from '../../infrastructure/cache/redis.js';
import { eventBus } from '../../infrastructure/events/bus.js';
import { NotFoundError } from '../../infrastructure/errors/index.js';
import type { CreateSegmentDto, UpdateSegmentDto, SegmentFiltersDto } from './validation.js';
import type { PaginationResult } from '../../infrastructure/database/base-repository.js';
import type { RuleGroup } from './types.js';

export class SegmentService {
  constructor(private readonly repository: SegmentRepository = segmentRepository) {}

  async listSegments(
    organizationId: string,
    filters: SegmentFiltersDto
  ): Promise<PaginationResult<any>> {
    const cacheKey = `segments:list:${organizationId}:${JSON.stringify(filters, Object.keys(filters).sort())}`;
    return cache.getOrSet(
      cacheKey,
      () => this.repository.findPaginated(organizationId, filters),
      120
    );
  }

  async getSegment(organizationId: string, segmentId: string): Promise<any> {
    const segment = await this.repository.findById(organizationId, segmentId);
    if (!segment) {
      throw new NotFoundError('Segment not found', 'SEGMENT_NOT_FOUND');
    }
    return segment;
  }

  async createSegment(
    organizationId: string,
    data: CreateSegmentDto,
    userId: string,
    source: string = 'manual'
  ): Promise<any> {
    const dbData = {
      organization_id: organizationId,
      name: data.name,
      description: data.description ?? null,
      rules: JSON.stringify(data.rules),
      is_dynamic: data.isDynamic,
      source,
      created_by: userId,
    };

    const segment = await this.repository.create(dbData);

    if (data.isDynamic && data.rules.rules.length > 0) {
      await this.computeMembers(organizationId, segment.id, data.rules);
    }

    await eventBus.publish('segment.created', {
      segmentId: segment.id,
      organizationId,
      userId,
      data: segment,
    });

    await this.invalidateListCache(organizationId);
    return segment;
  }

  async updateSegment(
    organizationId: string,
    segmentId: string,
    data: UpdateSegmentDto,
    userId: string
  ): Promise<any> {
    const existing = await this.getSegment(organizationId, segmentId);

    const dbData: Record<string, any> = {};
    if (data.name !== undefined) dbData.name = data.name;
    if (data.description !== undefined) dbData.description = data.description;
    if (data.rules !== undefined) dbData.rules = JSON.stringify(data.rules);
    if (data.isDynamic !== undefined) dbData.is_dynamic = data.isDynamic;

    const updated = await this.repository.update(segmentId, organizationId, dbData);
    if (!updated) {
      throw new NotFoundError('Segment not found', 'SEGMENT_NOT_FOUND');
    }

    const rules = data.rules ?? existing.rules;
    const isDynamic = data.isDynamic ?? existing.isDynamic;
    if (isDynamic && rules.rules && rules.rules.length > 0) {
      await this.computeMembers(organizationId, segmentId, rules);
    }

    await eventBus.publish('segment.updated', {
      segmentId: updated.id,
      organizationId,
      userId,
      before: existing,
      after: updated,
    });

    await this.invalidateListCache(organizationId);
    return updated;
  }

  async deleteSegment(organizationId: string, segmentId: string, userId: string): Promise<void> {
    const existing = await this.getSegment(organizationId, segmentId);

    const deleted = await this.repository.softDelete(segmentId, organizationId);
    if (!deleted) {
      throw new NotFoundError('Segment not found', 'SEGMENT_NOT_FOUND');
    }

    await eventBus.publish('segment.deleted', {
      segmentId,
      organizationId,
      userId,
      data: existing,
    });

    await this.invalidateListCache(organizationId);
  }

  async previewSegment(
    organizationId: string,
    rules: RuleGroup
  ): Promise<{ count: number; samples: any[] }> {
    return this.repository.previewRules(organizationId, rules);
  }

  async refreshSegment(organizationId: string, segmentId: string): Promise<any> {
    const segment = await this.getSegment(organizationId, segmentId);
    const rules = typeof segment.rules === 'string' ? JSON.parse(segment.rules) : segment.rules;

    await this.computeMembers(organizationId, segmentId, rules);

    const count = await this.repository.getContactCount(segmentId);
    const updated = await this.repository.update(segmentId, organizationId, {
      contact_count: count,
      last_computed_at: new Date(),
    });

    await this.invalidateListCache(organizationId);
    return updated;
  }

  async getSegmentContacts(
    segmentId: string,
    organizationId: string,
    page: number = 1,
    limit: number = 20
  ): Promise<PaginationResult<any>> {
    await this.getSegment(organizationId, segmentId);
    return this.repository.getMembers(segmentId, page, limit);
  }

  private async computeMembers(
    organizationId: string,
    segmentId: string,
    rules: RuleGroup
  ): Promise<void> {
    const contactIds = await this.repository.getMatchingContactIds(organizationId, rules);
    await this.repository.setMembers(segmentId, contactIds);
    await this.repository.update(segmentId, organizationId, {
      contact_count: contactIds.length,
      last_computed_at: new Date(),
    });
  }

  private async invalidateListCache(organizationId: string): Promise<void> {
    await cache.deletePattern(`segments:list:${organizationId}:*`);
  }
}

export const segmentService = new SegmentService();
