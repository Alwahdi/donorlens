import {
  SegmentTemplateRepository,
  segmentTemplateRepository,
} from './repositories/segment-template.repository.js';
import { cache } from '../../infrastructure/cache/redis.js';
import { NotFoundError } from '../../infrastructure/errors/index.js';
import type {
  CreateSegmentTemplateDto,
  UpdateSegmentTemplateDto,
  SegmentTemplateFiltersDto,
} from './segment-template.validation.js';

export class SegmentTemplateService {
  constructor(private readonly repository: SegmentTemplateRepository = segmentTemplateRepository) {}

  async listTemplates(organizationId: string, filters: SegmentTemplateFiltersDto) {
    const cacheKey = `segment-templates:list:${organizationId}:${JSON.stringify(filters)}`;
    return cache.getOrSet(cacheKey, () => this.repository.findAll(organizationId, filters), 300);
  }

  async getTemplate(id: string, organizationId?: string) {
    const template = await this.repository.findById(id);
    if (!template) {
      throw new NotFoundError('Segment template not found', 'SEGMENT_TEMPLATE_NOT_FOUND');
    }
    if (organizationId && !template.is_global && template.organization_id !== organizationId) {
      throw new NotFoundError('Segment template not found', 'SEGMENT_TEMPLATE_NOT_FOUND');
    }
    return template;
  }

  async createTemplate(organizationId: string, data: CreateSegmentTemplateDto, userId: string) {
    const dbData = {
      organization_id: organizationId,
      name: data.name,
      description: data.description ?? null,
      category: data.category,
      icon: data.icon ?? null,
      rules: data.rules as any,
      is_global: false,
      created_by: userId,
    };

    const template = await this.repository.create(dbData);
    await this.invalidateListCache(organizationId);
    return template;
  }

  async updateTemplate(id: string, organizationId: string, data: UpdateSegmentTemplateDto) {
    const existing = await this.getTemplate(id, organizationId);
    if (existing.is_global) {
      throw new NotFoundError('Segment template not found', 'SEGMENT_TEMPLATE_NOT_FOUND');
    }

    const dbData: Record<string, any> = {};
    if (data.name !== undefined) dbData.name = data.name;
    if (data.description !== undefined) dbData.description = data.description;
    if (data.category !== undefined) dbData.category = data.category;
    if (data.icon !== undefined) dbData.icon = data.icon;
    if (data.rules !== undefined) dbData.rules = JSON.stringify(data.rules);

    const updated = await this.repository.update(id, organizationId, dbData);
    if (!updated) {
      throw new NotFoundError('Segment template not found', 'SEGMENT_TEMPLATE_NOT_FOUND');
    }

    await this.invalidateListCache(organizationId);
    return updated;
  }

  async deleteTemplate(id: string, organizationId: string) {
    const existing = await this.getTemplate(id, organizationId);
    if (existing.is_global) {
      throw new NotFoundError('Segment template not found', 'SEGMENT_TEMPLATE_NOT_FOUND');
    }

    const deleted = await this.repository.delete(id, organizationId);
    if (!deleted) {
      throw new NotFoundError('Segment template not found', 'SEGMENT_TEMPLATE_NOT_FOUND');
    }

    await this.invalidateListCache(organizationId);
  }

  async useTemplate(id: string) {
    const template = await this.repository.incrementUsage(id);
    if (!template) {
      throw new NotFoundError('Segment template not found', 'SEGMENT_TEMPLATE_NOT_FOUND');
    }
    return template;
  }

  private async invalidateListCache(organizationId: string) {
    await cache.deletePattern(`segment-templates:list:${organizationId}:*`);
  }
}

export const segmentTemplateService = new SegmentTemplateService();
