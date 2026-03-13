import {
  EmailCampaignRepository,
  emailCampaignRepository,
} from './repositories/email-campaign.repository.js';
import {
  CampaignSendRepository,
  campaignSendRepository,
} from './repositories/campaign-send.repository.js';
import {
  CommunicationPrefsRepository,
  communicationPrefsRepository,
} from './repositories/communication-prefs.repository.js';
import {
  SuppressionRepository,
  suppressionRepository,
} from './repositories/suppression.repository.js';
import {
  CampaignVariantRepository,
  campaignVariantRepository,
} from './repositories/campaign-variant.repository.js';
import {
  EmailTemplateRepository,
  emailTemplateRepository,
} from './repositories/email-template.repository.js';
import { cache } from '../../infrastructure/cache/redis.js';
import { eventBus } from '../../infrastructure/events/bus.js';
import { NotFoundError, BadRequestError } from '../../infrastructure/errors/index.js';
import { queues } from '../../infrastructure/jobs/queues.js';
import { emailService } from '../../infrastructure/email/sendgrid.js';
import { db } from '../../infrastructure/database/kysely.js';
import { sql } from 'kysely';
import { validateEmailContent } from './email-validator.js';
import type { EmailValidationResult } from './email-validator.js';
import type {
  CreateCampaignDto,
  UpdateCampaignDto,
  CampaignFiltersDto,
  CreateVariantDto,
  RecipientFiltersDto,
  SaveAsTemplateDto,
} from './validation.js';
import type { PaginationResult } from '../../infrastructure/database/base-repository.js';
import type { CampaignStats, CommunicationAnalytics } from './types.js';
import { logger } from '../../infrastructure/observability/logger.js';

export class CommunicationService {
  constructor(
    private readonly campaignRepo: EmailCampaignRepository = emailCampaignRepository,
    private readonly sendRepo: CampaignSendRepository = campaignSendRepository,
    private readonly prefsRepo: CommunicationPrefsRepository = communicationPrefsRepository,
    private readonly variantRepo: CampaignVariantRepository = campaignVariantRepository,
    private readonly templateRepo: EmailTemplateRepository = emailTemplateRepository,
    private readonly suppressionRepo: SuppressionRepository = suppressionRepository
  ) {}

  async listCampaigns(
    organizationId: string,
    filters: CampaignFiltersDto
  ): Promise<PaginationResult<any>> {
    const cacheKey = `campaigns:email:${organizationId}:${JSON.stringify(filters, Object.keys(filters).sort())}`;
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
      contact_ids: data.contact_ids ? JSON.stringify(data.contact_ids) : undefined,
      organization_id: organizationId,
      created_by: userId,
    } as any);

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

    // Handle scheduled_at: set status accordingly
    const updatePayload: Record<string, any> = { ...data };
    if (updatePayload.contact_ids) {
      updatePayload.contact_ids = JSON.stringify(updatePayload.contact_ids);
    }
    if ('scheduled_at' in data) {
      if (data.scheduled_at) {
        updatePayload.status = 'scheduled';
      } else {
        updatePayload.status = 'draft';
        updatePayload.scheduled_at = null;
      }
    }

    const updated = await this.campaignRepo.update(campaignId, updatePayload);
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
      throw new BadRequestError(
        'Cannot delete a campaign that is currently sending',
        'CAMPAIGN_SENDING'
      );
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
      throw new BadRequestError(
        'Campaign must be in draft or scheduled status to send',
        'CAMPAIGN_NOT_SENDABLE'
      );
    }

    // Validate email content before sending
    const htmlContent = campaign.htmlContent ?? campaign.html_content ?? '';
    const validation = validateEmailContent(htmlContent, {
      subject: campaign.subject,
      textContent: campaign.textContent ?? campaign.text_content,
      previewText: campaign.previewText ?? campaign.preview_text,
    });
    const errors = validation.issues.filter((i) => i.severity === 'error');
    if (errors.length > 0) {
      throw new BadRequestError(
        `Email content validation failed: ${errors.map((e) => e.message).join('; ')}`,
        'CONTENT_VALIDATION_FAILED'
      );
    }

    const segmentId = campaign.segmentId ?? campaign.segment_id;
    const rawContactIds = campaign.contactIds ?? campaign.contact_ids;
    const contactIds: string[] | null = Array.isArray(rawContactIds)
      ? rawContactIds
      : typeof rawContactIds === 'string'
        ? JSON.parse(rawContactIds)
        : null;

    if (!segmentId && (!contactIds || contactIds.length === 0)) {
      throw new BadRequestError(
        'Campaign must have a segment or contacts assigned',
        'NO_RECIPIENTS'
      );
    }

    // Load recipients: from segment OR direct contact IDs
    let members: Array<{ id: string; email: string }>;
    if (segmentId) {
      members = await (
        db
          .selectFrom('segment_members' as any)
          .innerJoin('contacts' as any, 'contacts.id', 'segment_members.contact_id') as any
      )
        .where('segment_members.segment_id', '=', segmentId)
        .where('contacts.deleted_at', 'is', null)
        .select(['contacts.id', 'contacts.email'])
        .execute();
    } else {
      members = await (db.selectFrom('contacts' as any) as any)
        .where('contacts.id', 'in', contactIds!)
        .where('contacts.organization_id', '=', organizationId)
        .where('contacts.deleted_at', 'is', null)
        .select(['contacts.id', 'contacts.email'])
        .execute();
    }

    // Filter opted-out contacts and suppressed emails
    const [optedOutIds, suppressedEmails] = await Promise.all([
      this.prefsRepo.getOptedOutContactIds(organizationId),
      this.suppressionRepo.getSuppressedEmails(organizationId),
    ]);
    const optedOutSet = new Set(optedOutIds);
    const suppressedSet = new Set(suppressedEmails.map((e: string) => e.toLowerCase()));
    const eligible = (members as any[]).filter(
      (m: any) =>
        m.email && !optedOutSet.has(m.id) && !suppressedSet.has(String(m.email).toLowerCase())
    );

    if (eligible.length === 0) {
      throw new BadRequestError('No eligible recipients found', 'NO_RECIPIENTS');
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
    const failedCount = Number(campaign.failedCount ?? campaign.failed_count ?? 0);
    const deliveredCount = Number(campaign.deliveredCount ?? campaign.delivered_count ?? 0);
    const openCount = Number(campaign.openCount ?? campaign.open_count ?? 0);
    const clickCount = Number(campaign.clickCount ?? campaign.click_count ?? 0);
    const bounceCount = Number(campaign.bounceCount ?? campaign.bounce_count ?? 0);
    const unsubscribeCount = Number(campaign.unsubscribeCount ?? campaign.unsubscribe_count ?? 0);

    return {
      recipientCount,
      sentCount,
      failedCount,
      deliveredCount,
      openCount,
      clickCount,
      bounceCount,
      unsubscribeCount,
      openRate: sentCount > 0 ? (openCount / sentCount) * 100 : 0,
      clickRate: sentCount > 0 ? (clickCount / sentCount) * 100 : 0,
      bounceRate: sentCount > 0 ? (bounceCount / sentCount) * 100 : 0,
    };
  }

  async cloneCampaign(organizationId: string, campaignId: string, userId: string): Promise<any> {
    const original = await this.getCampaign(organizationId, campaignId);

    const cloned = await this.campaignRepo.create({
      name: `${original.name ?? original.name} (Copy)`,
      subject: original.subject,
      from_name: original.fromName ?? original.from_name ?? undefined,
      preview_text: original.previewText ?? original.preview_text ?? undefined,
      html_content: original.htmlContent ?? original.html_content,
      text_content: original.textContent ?? original.text_content ?? undefined,
      segment_id: original.segmentId ?? original.segment_id ?? undefined,
      organization_id: organizationId,
      created_by: userId,
    } as any);

    // Set cloned_from reference
    await this.campaignRepo.update(cloned.id, {
      cloned_from: campaignId,
      template_id: original.templateId ?? original.template_id ?? null,
    } as any);

    await eventBus.publish('communication.campaign_cloned', {
      campaignId: cloned.id,
      originalCampaignId: campaignId,
      organizationId,
      userId,
    });
    await this.invalidateListCache(organizationId);

    return { ...cloned, clonedFrom: campaignId };
  }

  async saveAsTemplate(
    organizationId: string,
    campaignId: string,
    data: SaveAsTemplateDto,
    userId: string
  ): Promise<any> {
    const campaign = await this.getCampaign(organizationId, campaignId);

    const template = await this.templateRepo.create({
      name: data.name,
      description: data.description,
      category: data.category ?? 'general',
      subject: campaign.subject,
      html_content: campaign.htmlContent ?? campaign.html_content,
      text_content: campaign.textContent ?? campaign.text_content ?? undefined,
      organization_id: organizationId,
      created_by: userId,
    } as any);

    return template;
  }

  async getContactCommunications(organizationId: string, contactId: string): Promise<any[]> {
    return this.sendRepo.findByContactAndOrg(contactId, organizationId);
  }

  async sendTestEmail(
    organizationId: string,
    campaignId: string,
    toEmail: string,
    userId: string
  ): Promise<{ message: string }> {
    const campaign = await this.getCampaign(organizationId, campaignId);
    const htmlContent = campaign.htmlContent ?? campaign.html_content ?? '';
    const subject = campaign.subject ?? campaign.name;

    // Load org name for merge field replacement
    const org = await db
      .selectFrom('organizations')
      .where('id', '=', organizationId)
      .select(['name'])
      .executeTakeFirst();
    const orgName = (org as any)?.name ?? 'Your Organization';

    // Replace merge fields with sample data
    const sampleData: Record<string, string> = {
      firstName: 'Jane',
      lastName: 'Doe',
      email: 'jane@example.com',
      orgName,
      organizationName: orgName,
      first_name: 'Jane',
      last_name: 'Doe',
    };

    let renderedHtml = htmlContent;
    for (const [key, value] of Object.entries(sampleData)) {
      renderedHtml = renderedHtml.replace(new RegExp(`\\{${key}\\}`, 'gi'), value);
    }

    const fromName = campaign.fromName ?? campaign.from_name ?? 'DonorLens';

    await emailService.send({
      to: toEmail,
      from: fromName,
      subject: `[TEST] ${subject}`,
      html: renderedHtml,
      text: campaign.textContent ?? campaign.text_content ?? undefined,
    });

    // Create a test send record (no contact_id for test sends)
    await db
      .insertInto('email_campaign_sends' as any)
      .values({
        campaign_id: campaignId,
        contact_id: userId,
        email: toEmail,
        status: 'sent',
        is_test: true,
      } as any)
      .execute();

    logger.info({ campaignId, toEmail, userId }, 'Test email sent');

    return { message: `Test email sent to ${toEmail}` };
  }

  async validateCampaign(
    organizationId: string,
    campaignId: string
  ): Promise<EmailValidationResult> {
    const campaign = await this.getCampaign(organizationId, campaignId);
    const htmlContent = campaign.htmlContent ?? campaign.html_content ?? '';

    return validateEmailContent(htmlContent, {
      subject: campaign.subject,
      textContent: campaign.textContent ?? campaign.text_content,
      previewText: campaign.previewText ?? campaign.preview_text,
    });
  }

  // ── A/B Variant Methods ──────────────────────────────────────────────────

  async createVariant(
    organizationId: string,
    campaignId: string,
    data: CreateVariantDto,
    userId: string
  ): Promise<any> {
    const campaign = await this.getCampaign(organizationId, campaignId);
    if (campaign.status !== 'draft') {
      throw new BadRequestError(
        'Variants can only be added to draft campaigns',
        'CAMPAIGN_NOT_EDITABLE'
      );
    }

    const currentTotal = await this.variantRepo.getSplitPercentSum(campaignId);
    if (currentTotal + data.split_percent > 100) {
      throw new BadRequestError(
        `Total split percent would exceed 100% (current: ${currentTotal}%, requested: ${data.split_percent}%)`,
        'SPLIT_PERCENT_EXCEEDED'
      );
    }

    const variant = await this.variantRepo.create({
      campaign_id: campaignId,
      ...data,
    });

    if (!(campaign.isAbTest ?? campaign.is_ab_test)) {
      await this.campaignRepo.update(campaignId, { is_ab_test: true } as any);
    }

    await eventBus.publish('communication.variant_created', {
      campaignId,
      variantId: variant.id,
      organizationId,
      userId,
    });
    return variant;
  }

  async getVariants(organizationId: string, campaignId: string): Promise<any[]> {
    await this.getCampaign(organizationId, campaignId);
    return this.variantRepo.findByCampaign(campaignId);
  }

  async deleteVariant(
    organizationId: string,
    campaignId: string,
    variantId: string,
    userId: string
  ): Promise<void> {
    const campaign = await this.getCampaign(organizationId, campaignId);
    if (campaign.status !== 'draft') {
      throw new BadRequestError(
        'Variants can only be deleted from draft campaigns',
        'CAMPAIGN_NOT_EDITABLE'
      );
    }

    const variant = await this.variantRepo.findById(variantId);
    if (!variant || (variant.campaignId ?? variant.campaign_id) !== campaignId) {
      throw new NotFoundError('Variant not found', 'VARIANT_NOT_FOUND');
    }

    const deleted = await this.variantRepo.delete(variantId);
    if (!deleted) throw new NotFoundError('Variant not found', 'VARIANT_NOT_FOUND');

    const remaining = await this.variantRepo.findByCampaign(campaignId);
    if (remaining.length === 0) {
      await this.campaignRepo.update(campaignId, { is_ab_test: false } as any);
    }

    await eventBus.publish('communication.variant_deleted', {
      campaignId,
      variantId,
      organizationId,
      userId,
    });
  }

  async selectWinner(
    organizationId: string,
    campaignId: string,
    variantId: string,
    userId: string
  ): Promise<any> {
    await this.getCampaign(organizationId, campaignId);

    const variant = await this.variantRepo.findById(variantId);
    if (!variant || (variant.campaignId ?? variant.campaign_id) !== campaignId) {
      throw new NotFoundError('Variant not found', 'VARIANT_NOT_FOUND');
    }

    const winner = await this.variantRepo.selectWinner(variantId);

    await this.campaignRepo.update(campaignId, {
      subject: variant.subject,
      html_content: variant.htmlContent ?? variant.html_content,
      text_content: variant.textContent ?? variant.text_content ?? null,
      preview_text: variant.previewText ?? variant.preview_text ?? null,
      ab_winner_selected_at: new Date(),
    } as any);

    await eventBus.publish('communication.variant_winner_selected', {
      campaignId,
      variantId,
      organizationId,
      userId,
    });
    return winner;
  }

  // ── Analytics ─────────────────────────────────────────────────────────────

  async getAnalytics(
    organizationId: string,
    from?: string,
    to?: string
  ): Promise<CommunicationAnalytics> {
    const cacheKey = `campaigns:analytics:${organizationId}:${from ?? ''}:${to ?? ''}`;
    return cache.getOrSet(cacheKey, () => this.buildAnalytics(organizationId, from, to), 300);
  }

  private async buildAnalytics(
    organizationId: string,
    from?: string,
    to?: string
  ): Promise<CommunicationAnalytics> {
    const applyDateFilter = (qb: any) => {
      let q = qb
        .where('organization_id', '=', organizationId)
        .where('deleted_at', 'is', null)
        .where('status', '=', 'sent');
      if (from) q = q.where('sent_at', '>=', from);
      if (to) q = q.where('sent_at', '<=', to);
      return q;
    };

    const totals = await applyDateFilter(db.selectFrom('email_campaigns'))
      .select([
        (eb: any) => eb.fn.countAll().as('totalCampaigns'),
        (eb: any) => eb.fn.sum('sent_count').as('totalSent'),
        (eb: any) => eb.fn.sum('delivered_count').as('totalDelivered'),
        (eb: any) => eb.fn.sum('open_count').as('totalOpened'),
        (eb: any) => eb.fn.sum('click_count').as('totalClicked'),
        (eb: any) => eb.fn.sum('bounce_count').as('totalBounced'),
        (eb: any) => eb.fn.sum('unsubscribe_count').as('totalUnsubscribed'),
      ])
      .executeTakeFirst();

    const totalCampaigns = Number(totals?.totalCampaigns ?? 0);
    const totalSent = Number(totals?.totalSent ?? 0);
    const totalDelivered = Number(totals?.totalDelivered ?? 0);
    const totalOpened = Number(totals?.totalOpened ?? 0);
    const totalClicked = Number(totals?.totalClicked ?? 0);
    const totalBounced = Number(totals?.totalBounced ?? 0);
    const totalUnsubscribed = Number(totals?.totalUnsubscribed ?? 0);

    const campaignsByMonth = await applyDateFilter(db.selectFrom('email_campaigns'))
      .select([
        sql`to_char(date_trunc('month', sent_at), 'YYYY-MM')`.as('month'),
        (eb: any) => eb.fn.countAll().as('count'),
        (eb: any) => eb.fn.sum('sent_count').as('sent'),
      ])
      .groupBy(sql`date_trunc('month', sent_at)`)
      .orderBy(sql`date_trunc('month', sent_at)`, 'asc')
      .execute();

    const topCampaigns = await applyDateFilter(db.selectFrom('email_campaigns'))
      .where('sent_count', '>', 0)
      .select([
        'id',
        'name',
        'sent_count',
        'open_count',
        'click_count',
        sql`ROUND((open_count::numeric / NULLIF(sent_count, 0)) * 100, 2)`.as('openRate'),
        sql`ROUND((click_count::numeric / NULLIF(sent_count, 0)) * 100, 2)`.as('clickRate'),
      ] as any)
      .orderBy(sql`(open_count::numeric / NULLIF(sent_count, 0))`, 'desc')
      .limit(5)
      .execute();

    return {
      totalCampaigns,
      totalSent,
      totalDelivered,
      totalOpened,
      totalClicked,
      totalBounced,
      totalUnsubscribed,
      avgOpenRate: totalSent > 0 ? Math.round((totalOpened / totalSent) * 100 * 100) / 100 : 0,
      avgClickRate: totalSent > 0 ? Math.round((totalClicked / totalSent) * 100 * 100) / 100 : 0,
      avgBounceRate: totalSent > 0 ? Math.round((totalBounced / totalSent) * 100 * 100) / 100 : 0,
      campaignsByMonth: (campaignsByMonth as any[]).map((r: any) => ({
        month: r.month,
        count: Number(r.count),
        sent: Number(r.sent),
      })),
      topCampaigns: (topCampaigns as any[]).map((r: any) => ({
        id: r.id,
        name: r.name,
        openRate: Number(r.openRate ?? 0),
        clickRate: Number(r.clickRate ?? 0),
        sentCount: Number(r.sentCount ?? r.sent_count ?? 0),
      })),
    };
  }

  // ── Per-Recipient Engagement ──────────────────────────────────────────────

  async getCampaignRecipients(
    organizationId: string,
    campaignId: string,
    filters: RecipientFiltersDto
  ): Promise<any> {
    await this.getCampaign(organizationId, campaignId);
    return this.sendRepo.findByCampaignPaginated(campaignId, filters);
  }

  private async invalidateListCache(organizationId: string): Promise<void> {
    await cache.deletePattern(`campaigns:email:${organizationId}:*`);
  }
}

export const communicationService = new CommunicationService();
