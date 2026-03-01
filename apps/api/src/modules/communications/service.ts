import { EmailCampaignRepository, emailCampaignRepository } from './repositories/email-campaign.repository.js';
import { CampaignSendRepository, campaignSendRepository } from './repositories/campaign-send.repository.js';
import { CommunicationPrefsRepository, communicationPrefsRepository } from './repositories/communication-prefs.repository.js';
import { cache } from '../../infrastructure/cache/redis.js';
import { eventBus } from '../../infrastructure/events/bus.js';
import { NotFoundError, BadRequestError } from '../../infrastructure/errors/index.js';
import { queues } from '../../infrastructure/jobs/queues.js';
import { db } from '../../infrastructure/database/kysely.js';
import type { CreateCampaignDto, UpdateCampaignDto, CampaignFiltersDto } from './validation.js';
import type { PaginationResult } from '../../infrastructure/database/base-repository.js';
import type { CampaignStats } from './types.js';

export class CommunicationService {
  constructor(
    private readonly campaignRepo: EmailCampaignRepository = emailCampaignRepository,
    private readonly sendRepo: CampaignSendRepository = campaignSendRepository,
    private readonly prefsRepo: CommunicationPrefsRepository = communicationPrefsRepository
  ) {}

  async listCampaigns(
    organizationId: string,
    filters: CampaignFiltersDto
  ): Promise<PaginationResult<any>> {
    const cacheKey = `campaigns:email:${organizationId}:${JSON.stringify(filters)}`;
    return cache.getOrSet(
      cacheKey,
      () => this.campaignRepo.findPaginated(organizationId, filters),
      120
    );
  }

  async getCampaign(organizationId: string, campaignId: string): Promise<any> {
    const campaign = await this.campaignRepo.findById(campaignId);
    if (!campaign || (campaign.organizationId ?? campaign.organization_id) !== organizationId) {
      throw new NotFoundError('Campaign not found', 'CAMPAIGN_NOT_FOUND');
    }
    return campaign;
  }

  async createCampaign(
    organizationId: string,
    data: CreateCampaignDto,
    userId: string
  ): Promise<any> {
    const campaign = await this.campaignRepo.create({
      ...data,
      organization_id: organizationId,
      created_by: userId,
    });

    await eventBus.publish('communication.campaign_created', {
      campaignId: campaign.id,
      organizationId,
      userId,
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
    if (existing.status !== 'draft' && existing.status !== 'scheduled') {
      throw new BadRequestError(
        'Only draft or scheduled campaigns can be updated',
        'CAMPAIGN_NOT_EDITABLE'
      );
    }

    const updated = await this.campaignRepo.update(campaignId, data as any);
    if (!updated) throw new NotFoundError('Campaign not found', 'CAMPAIGN_NOT_FOUND');

    await eventBus.publish('communication.campaign_updated', {
      campaignId,
      organizationId,
      userId,
      changes: data,
    });
    await this.invalidateListCache(organizationId);
    return updated;
  }

  async deleteCampaign(organizationId: string, campaignId: string, userId: string): Promise<void> {
    const existing = await this.getCampaign(organizationId, campaignId);
    if (existing.status === 'sending') {
      throw new BadRequestError('Cannot delete a campaign that is currently sending', 'CAMPAIGN_SENDING');
    }

    const deleted = await this.campaignRepo.delete(campaignId);
    if (!deleted) throw new NotFoundError('Campaign not found', 'CAMPAIGN_NOT_FOUND');

    await eventBus.publish('communication.campaign_deleted', {
      campaignId,
      organizationId,
      userId,
    });
    await this.invalidateListCache(organizationId);
  }

  async sendCampaign(organizationId: string, campaignId: string, userId: string): Promise<any> {
    const campaign = await this.getCampaign(organizationId, campaignId);
    if (campaign.status !== 'draft' && campaign.status !== 'scheduled') {
      throw new BadRequestError('Campaign must be in draft or scheduled status to send', 'CAMPAIGN_NOT_SENDABLE');
    }

    const segmentId = campaign.segmentId ?? campaign.segment_id;
    if (!segmentId) {
      throw new BadRequestError('Campaign must have a segment assigned', 'NO_SEGMENT');
    }

    // Load segment contacts
    const members = await db
      .selectFrom('segment_members' as any)
      .innerJoin('contacts' as any, 'contacts.id', 'segment_members.contact_id')
      .where('segment_members.segment_id' as any, '=', segmentId)
      .where('contacts.deleted_at' as any, 'is', null)
      .select(['contacts.id' as any, 'contacts.email' as any])
      .execute();

    // Filter opted-out contacts
    const optedOutIds = new Set(await this.prefsRepo.getOptedOutContactIds(organizationId));
    const eligible = (members as any[]).filter(
      (m: any) => (m.email ?? m.email) && !optedOutIds.has(m.id ?? m.id)
    );

    if (eligible.length === 0) {
      throw new BadRequestError('No eligible recipients in the selected segment', 'NO_RECIPIENTS');
    }

    // Create send records
    const sends = eligible.map((m: any) => ({
      campaign_id: campaignId,
      contact_id: m.id,
      email: m.email,
    }));
    await this.sendRepo.createMany(sends);

    // Update campaign status and recipient count
    await this.campaignRepo.update(campaignId, {
      status: 'sending',
      recipient_count: eligible.length,
    } as any);

    // Enqueue email job
    await queues.emails.add('send-campaign', {
      campaignId,
      organizationId,
    });

    await eventBus.publish('communication.campaign_sending', {
      campaignId,
      organizationId,
      userId,
      recipientCount: eligible.length,
    });

    await this.invalidateListCache(organizationId);

    return { campaignId, recipientCount: eligible.length, status: 'sending' };
  }

  async getCampaignStats(organizationId: string, campaignId: string): Promise<CampaignStats> {
    const campaign = await this.getCampaign(organizationId, campaignId);
    const recipientCount = Number(campaign.recipientCount ?? campaign.recipient_count ?? 0);
    const sentCount = Number(campaign.sentCount ?? campaign.sent_count ?? 0);
    const openCount = Number(campaign.openCount ?? campaign.open_count ?? 0);
    const clickCount = Number(campaign.clickCount ?? campaign.click_count ?? 0);
    const bounceCount = Number(campaign.bounceCount ?? campaign.bounce_count ?? 0);
    const unsubscribeCount = Number(campaign.unsubscribeCount ?? campaign.unsubscribe_count ?? 0);

    return {
      recipientCount,
      sentCount,
      openCount,
      clickCount,
      bounceCount,
      unsubscribeCount,
      openRate: sentCount > 0 ? (openCount / sentCount) * 100 : 0,
      clickRate: sentCount > 0 ? (clickCount / sentCount) * 100 : 0,
      bounceRate: sentCount > 0 ? (bounceCount / sentCount) * 100 : 0,
    };
  }

  async getContactCommunications(organizationId: string, contactId: string): Promise<any[]> {
    return this.sendRepo.findByContactAndOrg(contactId, organizationId);
  }

  private async invalidateListCache(organizationId: string): Promise<void> {
    await (cache as any).deletePattern?.(`campaigns:email:${organizationId}:*`);
  }
}

export const communicationService = new CommunicationService();
