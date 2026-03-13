import {
  EmailTemplateRepository,
  emailTemplateRepository,
} from './repositories/email-template.repository.js';
import { cache } from '../../infrastructure/cache/redis.js';
import { NotFoundError } from '../../infrastructure/errors/index.js';
import type { CreateTemplateDto, UpdateTemplateDto, TemplateFiltersDto } from './validation.js';
import type { PaginationResult } from '../../infrastructure/database/base-repository.js';

export class TemplateService {
  constructor(private readonly templateRepo: EmailTemplateRepository = emailTemplateRepository) {}

  async listTemplates(
    organizationId: string,
    filters: TemplateFiltersDto
  ): Promise<PaginationResult<any>> {
    const cacheKey = `templates:email:${organizationId}:${JSON.stringify(filters, Object.keys(filters).sort())}`;
    return cache.getOrSet(
      cacheKey,
      () => this.templateRepo.findPaginated(organizationId, filters),
      120
    );
  }

  async getTemplate(organizationId: string, templateId: string): Promise<any> {
    const template = await this.templateRepo.findById(templateId);
    if (!template || (template.organizationId ?? template.organization_id) !== organizationId) {
      throw new NotFoundError('Template not found', 'TEMPLATE_NOT_FOUND');
    }
    return template;
  }

  async createTemplate(
    organizationId: string,
    data: CreateTemplateDto,
    userId: string
  ): Promise<any> {
    const template = await this.templateRepo.create({
      ...data,
      organization_id: organizationId,
      created_by: userId,
    });
    await this.invalidateListCache(organizationId);
    return template;
  }

  async updateTemplate(
    organizationId: string,
    templateId: string,
    data: UpdateTemplateDto,
    userId: string
  ): Promise<any> {
    await this.getTemplate(organizationId, templateId);
    const updated = await this.templateRepo.update(templateId, data as any);
    if (!updated) throw new NotFoundError('Template not found', 'TEMPLATE_NOT_FOUND');
    await this.invalidateListCache(organizationId);
    return updated;
  }

  async deleteTemplate(organizationId: string, templateId: string, userId: string): Promise<void> {
    await this.getTemplate(organizationId, templateId);
    const deleted = await this.templateRepo.delete(templateId);
    if (!deleted) throw new NotFoundError('Template not found', 'TEMPLATE_NOT_FOUND');
    await this.invalidateListCache(organizationId);
  }

  async getTemplatesByCategory(organizationId: string, category: string): Promise<any[]> {
    const result = await this.templateRepo.findPaginated(organizationId, {
      page: 1,
      limit: 100,
      category: category as any,
    });
    return result.data;
  }

  async incrementUsageCount(templateId: string): Promise<void> {
    await this.templateRepo.incrementUsageCount(templateId);
  }

  private async invalidateListCache(organizationId: string): Promise<void> {
    await cache.deletePattern(`templates:email:${organizationId}:*`);
  }
}

export const templateService = new TemplateService();
