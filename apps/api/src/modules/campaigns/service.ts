import { CampaignRepository, campaignRepository } from './repositories/campaign.repository.js';
import { cache } from '../../infrastructure/cache/redis.js';
import { eventBus } from '../../infrastructure/events/bus.js';
import { auditLog as auditService } from '../../infrastructure/audit/service.js';
import {
  NotFoundError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
} from '../../infrastructure/errors/index.js';
import { stripeAccountRepository } from '../payments/repository.js';
import type { CreateCampaignDto, UpdateCampaignDto, CampaignFiltersDto } from './validation.js';
import type {
  PaginationResult,
  PaginationParams,
} from '../../infrastructure/database/base-repository.js';

const VALID_TRANSITIONS: Record<string, string[]> = {
  draft: ['active'],
  active: ['paused', 'completed'],
  paused: ['active', 'completed'],
  completed: ['draft'],
};

export class CampaignService {
  constructor(private readonly repository: CampaignRepository = campaignRepository) {}

  // ─── Core CRUD ──────────────────────────────────────────────────────────────

  async listCampaigns(
    organizationId: string,
    filters: CampaignFiltersDto
  ): Promise<PaginationResult<any>> {
    const cacheKey = `campaigns:list:${organizationId}:${JSON.stringify(filters, Object.keys(filters).sort())}`;

    return cache.getOrSet(
      cacheKey,
      () => this.repository.findPaginated(organizationId, filters),
      30
    );
  }

  async getCampaign(organizationId: string, campaignId: string): Promise<any> {
    const campaign = await this.repository.findById(campaignId);

    if (!campaign || campaign.organizationId !== organizationId) {
      throw new NotFoundError('Campaign not found', 'CAMPAIGN_NOT_FOUND');
    }

    return campaign;
  }

  async createCampaign(
    organizationId: string,
    data: CreateCampaignDto,
    userId: string
  ): Promise<any> {
    if (data.status === 'active') {
      await this.requireStripeSetup(organizationId);
    }

    const campaign = await this.createWithUniqueSlug(organizationId, data, userId);

    await eventBus.publish('campaign.created', {
      campaignId: campaign.id,
      organizationId,
      userId,
      data: campaign,
    });

    await this.invalidateListCache(organizationId);
    return campaign;
  }

  async updateCampaign(
    organizationId: string,
    campaignId: string,
    data: UpdateCampaignDto,
    userId: string
  ): Promise<any> {
    const existing = await this.getCampaign(organizationId, campaignId);

    if (data.status && data.status !== existing.status) {
      this.validateStatusTransition(existing.status, data.status);

      if (data.status === 'active') {
        await this.requireStripeSetup(organizationId);
      }
    }

    const updated = await this.repository.update(campaignId, data as any, userId);

    if (!updated) {
      throw new NotFoundError('Campaign not found', 'CAMPAIGN_NOT_FOUND');
    }

    await eventBus.publish('campaign.updated', {
      campaignId: updated.id,
      organizationId,
      userId,
      before: existing,
      after: updated,
      changes: data,
    });

    if (existing.status !== 'completed' && updated.status === 'completed') {
      await eventBus.publish('campaign.completed', {
        campaignId: updated.id,
        organizationId,
        userId,
        data: updated,
      });
    }

    const goal = updated.goalAmount ?? updated.goal_amount ?? 0;
    const raised = updated.raisedAmount ?? updated.raised_amount ?? 0;
    const prevRaised = existing.raisedAmount ?? existing.raised_amount ?? 0;
    if (goal > 0 && prevRaised < goal && raised >= goal) {
      await eventBus.publish('campaign.goal_reached', {
        campaignId: updated.id,
        organizationId,
        userId,
        data: updated,
      });
    }

    await this.invalidateListCache(organizationId);
    return updated;
  }

  async deleteCampaign(organizationId: string, campaignId: string, userId: string): Promise<void> {
    const existing = await this.getCampaign(organizationId, campaignId);

    const deleted = await this.repository.softDelete(campaignId, userId);
    if (!deleted) {
      throw new NotFoundError('Campaign not found', 'CAMPAIGN_NOT_FOUND');
    }

    await eventBus.publish('campaign.deleted', {
      campaignId,
      organizationId,
      userId,
      data: existing,
    });

    await this.invalidateListCache(organizationId);
  }

  async cloneCampaign(organizationId: string, campaignId: string, userId: string): Promise<any> {
    const existing = await this.getCampaign(organizationId, campaignId);

    const baseName = `${existing.name} (Copy)`;
    const baseSlug = `${existing.slug}-copy`;

    const clone = await this.createWithUniqueSlug(
      organizationId,
      {
        name: baseName,
        slug: baseSlug,
        description: existing.description ?? undefined,
        type: existing.type ?? undefined,
        status: 'draft' as const,
        goal_amount: existing.goalAmount ?? existing.goal_amount ?? undefined,
        start_date: undefined,
        end_date: undefined,
        image_url: existing.imageUrl ?? existing.image_url ?? undefined,
        settings: existing.settings ?? {},
        donation_tiers: existing.donationTiers ?? existing.donation_tiers ?? null,
      } as CreateCampaignDto,
      userId
    );

    await eventBus.publish('campaign.created', {
      campaignId: clone.id,
      organizationId,
      userId,
      data: clone,
      clonedFrom: campaignId,
    });

    await this.invalidateListCache(organizationId);
    return clone;
  }

  async getPublicCampaign(orgSlug: string, campaignSlug: string): Promise<any> {
    const cacheKey = `campaigns:public:${orgSlug}:${campaignSlug}`;

    const campaign = await cache.getOrSet(
      cacheKey,
      () => this.repository.findPublicBySlug(orgSlug, campaignSlug),
      60
    );

    if (!campaign) {
      throw new NotFoundError('Campaign not found', 'CAMPAIGN_NOT_FOUND');
    }

    return campaign;
  }

  // ─── Bulk Status Change ─────────────────────────────────────────────────────

  async bulkStatusChange(
    organizationId: string,
    campaignIds: string[],
    status: string,
    userId: string
  ): Promise<{ succeeded: string[]; failed: Array<{ id: string; error: string }> }> {
    const succeeded: string[] = [];
    const failed: Array<{ id: string; error: string }> = [];

    for (const id of campaignIds) {
      try {
        await this.updateCampaign(organizationId, id, { status } as UpdateCampaignDto, userId);
        succeeded.push(id);
      } catch (err: any) {
        failed.push({ id, error: err.message });
      }
    }

    return { succeeded, failed };
  }

  // ─── Campaign Templates ─────────────────────────────────────────────────────

  async listTemplates(
    organizationId: string,
    params: PaginationParams = {}
  ): Promise<PaginationResult<any>> {
    return this.repository.findTemplates(organizationId, params);
  }

  async saveAsTemplate(
    organizationId: string,
    campaignId: string,
    templateName: string,
    userId: string
  ): Promise<any> {
    const existing = await this.getCampaign(organizationId, campaignId);

    const template = await this.repository.create(
      {
        organization_id: organizationId,
        name: `[Template] ${existing.name}`,
        slug: `template-${existing.slug}-${Date.now()}`,
        description: existing.description ?? undefined,
        type: existing.type ?? undefined,
        status: 'draft',
        goal_amount: existing.goalAmount ?? existing.goal_amount ?? undefined,
        image_url: existing.imageUrl ?? existing.image_url ?? undefined,
        settings: existing.settings ?? {},
        donation_tiers: existing.donationTiers ?? existing.donation_tiers ?? null,
        is_template: true,
        template_name: templateName,
      } as any,
      userId
    );

    return template;
  }

  async createFromTemplate(
    organizationId: string,
    templateId: string,
    overrides: Partial<CreateCampaignDto>,
    userId: string
  ): Promise<any> {
    const template = await this.getCampaign(organizationId, templateId);

    const name = overrides.name ?? template.name.replace(/^\[Template\]\s*/, '');
    const slugBase =
      (overrides as any).slug ?? template.slug.replace(/^template-/, '').replace(/-\d+$/, '');

    const campaign = await this.repository.create(
      {
        organization_id: organizationId,
        name,
        slug: `${slugBase}-${Date.now()}`,
        description: overrides.description ?? template.description ?? undefined,
        type: overrides.type ?? template.type ?? undefined,
        status: 'draft',
        goal_amount:
          overrides.goal_amount ?? template.goalAmount ?? template.goal_amount ?? undefined,
        start_date: overrides.start_date ?? undefined,
        end_date: overrides.end_date ?? undefined,
        image_url: overrides.image_url ?? template.imageUrl ?? template.image_url ?? undefined,
        settings: (overrides as any).settings ?? template.settings ?? {},
        donation_tiers:
          overrides.donation_tiers ?? template.donationTiers ?? template.donation_tiers ?? null,
        is_template: false,
      } as any,
      userId
    );

    await eventBus.publish('campaign.created', {
      campaignId: campaign.id,
      organizationId,
      userId,
      data: campaign,
      fromTemplate: templateId,
    });

    await this.invalidateListCache(organizationId);
    return campaign;
  }

  async deleteTemplate(organizationId: string, templateId: string, userId: string): Promise<void> {
    const _template = await this.getCampaign(organizationId, templateId);
    const deleted = await this.repository.softDelete(templateId, userId);
    if (!deleted) {
      throw new NotFoundError('Template not found', 'CAMPAIGN_NOT_FOUND');
    }
  }

  // ─── Activity Log ───────────────────────────────────────────────────────────

  async getActivityLog(
    organizationId: string,
    campaignId: string,
    limit = 50,
    offset = 0
  ): Promise<any[]> {
    await this.getCampaign(organizationId, campaignId);
    return auditService.query({
      organizationId,
      resourceType: 'campaign',
      resourceId: campaignId,
      limit,
      offset,
    });
  }

  // ─── Internals ──────────────────────────────────────────────────────────────

  private async createWithUniqueSlug(
    organizationId: string,
    data: CreateCampaignDto,
    userId: string
  ): Promise<any> {
    const baseSlug = data.slug!;
    const MAX_RETRIES = 5;

    for (let i = 0; i <= MAX_RETRIES; i++) {
      const slug = i === 0 ? baseSlug : `${baseSlug}-${i}`;
      try {
        return await this.repository.create(
          { ...data, slug, organization_id: organizationId } as any,
          userId
        );
      } catch (err: any) {
        const isUniqueViolation = err.code === '23505' || err.constraint?.includes('slug');
        if (!isUniqueViolation || i === MAX_RETRIES) {
          if (isUniqueViolation) {
            throw new ConflictError(
              `A campaign with slug '${baseSlug}' already exists. Please choose a different name or slug.`
            );
          }
          throw err;
        }
      }
    }
    throw new ConflictError(`A campaign with slug '${baseSlug}' already exists.`);
  }

  private async requireStripeSetup(organizationId: string): Promise<void> {
    const account = await stripeAccountRepository.findByOrg(organizationId);
    if (!account?.chargesEnabled) {
      throw new ForbiddenError(
        'Stripe must be set up before launching a campaign. Go to Settings > Payments to connect your Stripe account.',
        'STRIPE_NOT_CONFIGURED'
      );
    }
  }

  private validateStatusTransition(from: string, to: string): void {
    const allowed = VALID_TRANSITIONS[from];
    if (!allowed || !allowed.includes(to)) {
      throw new BadRequestError(
        `Cannot transition from '${from}' to '${to}'. Allowed: ${allowed?.join(', ') ?? 'none'}`,
        'INVALID_STATUS_TRANSITION'
      );
    }
  }

  private async invalidateListCache(organizationId: string): Promise<void> {
    const pattern = `campaigns:list:${organizationId}:*`;
    await cache.deletePattern(pattern);
  }
}

export const campaignService = new CampaignService();
