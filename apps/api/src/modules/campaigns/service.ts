import { CampaignRepository, campaignRepository } from './repositories/campaign.repository.js';
import { cache } from '../../infrastructure/cache/redis.js';
import { eventBus } from '../../infrastructure/events/bus.js';
import { NotFoundError, ConflictError, BadRequestError, ForbiddenError } from '../../infrastructure/errors/index.js';
import { stripeAccountRepository } from '../payments/repository.js';
import type { CreateCampaignDto, UpdateCampaignDto, CampaignFiltersDto } from './validation.js';
import type { PaginationResult } from '../../infrastructure/database/base-repository.js';

const VALID_TRANSITIONS: Record<string, string[]> = {
  draft: ['active'],
  active: ['paused', 'completed'],
  paused: ['active', 'completed'],
  completed: ['draft'],
};

export class CampaignService {
  constructor(private readonly repository: CampaignRepository = campaignRepository) {}

  async listCampaigns(
    organizationId: string,
    filters: CampaignFiltersDto
  ): Promise<PaginationResult<any>> {
    const cacheKey = `campaigns:list:${organizationId}:${JSON.stringify(filters)}`;

    return cache.getOrSet(
      cacheKey,
      () => this.repository.findPaginated(organizationId, filters),
      300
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
    const campaign = await this.repository.create(
      {
        ...data,
        organization_id: organizationId,
      } as any,
      userId
    );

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

  async cloneCampaign(
    organizationId: string,
    campaignId: string,
    userId: string
  ): Promise<any> {
    const existing = await this.getCampaign(organizationId, campaignId);

    const baseName = `${existing.name} (Copy)`;
    const baseSlug = `${existing.slug}-copy`;

    const clone = await this.repository.create(
      {
        organization_id: organizationId,
        name: baseName,
        slug: baseSlug,
        description: existing.description ?? undefined,
        type: existing.type ?? undefined,
        status: 'draft',
        goal_amount: existing.goalAmount ?? existing.goal_amount ?? undefined,
        start_date: undefined,
        end_date: undefined,
        image_url: existing.imageUrl ?? existing.image_url ?? undefined,
        settings: existing.settings ?? {},
        donation_tiers: existing.donationTiers ?? existing.donation_tiers ?? null,
      } as any,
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

  async getPublicCampaign(slug: string): Promise<any> {
    const cacheKey = `campaigns:public:slug:${slug}`;

    const campaign = await cache.getOrSet(
      cacheKey,
      () => this.repository.findBySlug(slug),
      60
    );

    if (!campaign) {
      throw new NotFoundError('Campaign not found', 'CAMPAIGN_NOT_FOUND');
    }

    return campaign;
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
    await cache.clear(pattern);
  }
}

export const campaignService = new CampaignService();
