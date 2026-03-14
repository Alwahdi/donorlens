import { formRepository, FormRepository } from './repository.js';
import { cache } from '../../infrastructure/cache/redis.js';
import { NotFoundError, ConflictError, badRequest } from '../../infrastructure/errors/index.js';
import { db } from '../../infrastructure/database/kysely.js';
import { env } from '../../infrastructure/env.js';
import type { CreateFormDto, UpdateFormDto, FormFiltersDto, SubmitFormDto } from './validation.js';

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .substring(0, 100);
}

export class FormService {
  constructor(private readonly repo: FormRepository = formRepository) {}

  async listForms(organizationId: string, filters: FormFiltersDto) {
    return this.repo.findPaginated(organizationId, filters);
  }

  async getForm(organizationId: string, id: string) {
    const form = await this.repo.findById(id, organizationId);
    if (!form) throw new NotFoundError('Form not found');
    return form;
  }

  async createForm(organizationId: string, data: CreateFormDto, userId: string) {
    const baseSlug = slugify(data.name);
    const MAX_RETRIES = 10;

    for (let i = 0; i <= MAX_RETRIES; i++) {
      const slug = i === 0 ? baseSlug : `${baseSlug}-${i}`;
      try {
        return await this.repo.create({
          organization_id: organizationId,
          name: data.name,
          slug,
          description: data.description || null,
          type: data.type,
          status: 'draft',
          fields: JSON.stringify(data.fields),
          settings: JSON.stringify(data.settings),
          branding: JSON.stringify(data.branding),
          campaign_id: data.campaignId || null,
          event_id: data.eventId || null,
          created_by: userId,
          updated_by: userId,
        });
      } catch (err: any) {
        const isUniqueViolation = err.code === '23505' || err.constraint?.includes('slug');
        if (!isUniqueViolation) throw err;
        if (i === MAX_RETRIES) {
          throw new ConflictError(
            `A form with slug '${baseSlug}' already exists. Please choose a different name.`
          );
        }
      }
    }
    throw new ConflictError(`A form with slug '${baseSlug}' already exists.`);
  }

  async updateForm(organizationId: string, id: string, data: UpdateFormDto, userId: string) {
    const existing = await this.repo.findById(id, organizationId);
    if (!existing) throw new NotFoundError('Form not found');

    const update: Record<string, any> = { updated_by: userId };
    if (data.name !== undefined) update.name = data.name;
    if (data.description !== undefined) update.description = data.description;
    if (data.status !== undefined) update.status = data.status;
    if (data.fields !== undefined) update.fields = JSON.stringify(data.fields);
    if (data.settings !== undefined) update.settings = JSON.stringify(data.settings);
    if (data.branding !== undefined) update.branding = JSON.stringify(data.branding);
    if (data.campaignId !== undefined) update.campaign_id = data.campaignId;
    if (data.eventId !== undefined) update.event_id = data.eventId;

    const result = await this.repo.update(id, organizationId, update);
    if (!result) throw new NotFoundError('Form not found');
    await cache.delete(`form:public:${(existing as any).slug}`);
    return result;
  }

  async deleteForm(organizationId: string, id: string, userId: string) {
    await this.repo.softDelete(id, organizationId, userId);
  }

  async cloneForm(organizationId: string, id: string, userId: string) {
    const original = await this.repo.findById(id, organizationId);
    if (!original) throw new NotFoundError('Form not found');
    const o = original as any;

    return this.createForm(
      organizationId,
      {
        name: `${o.name} (Copy)`,
        type: o.type,
        description: o.description,
        fields: typeof o.fields === 'string' ? JSON.parse(o.fields) : o.fields,
        settings: typeof o.settings === 'string' ? JSON.parse(o.settings) : o.settings,
        branding: typeof o.branding === 'string' ? JSON.parse(o.branding) : o.branding,
        campaignId: o.campaignId ?? o.campaign_id,
        eventId: o.eventId ?? o.event_id,
      },
      userId
    );
  }

  async getPublicForm(orgSlug: string, formSlug: string) {
    const cacheKey = `form:public:${orgSlug}:${formSlug}`;
    return cache.getOrSet(
      cacheKey,
      async () => {
        const form = await this.repo.findPublicBySlug(orgSlug, formSlug);
        if (!form) throw new NotFoundError('Form not found');
        return form;
      },
      300
    );
  }

  async trackView(orgSlug: string, formSlug: string) {
    const form = await this.repo.findPublicBySlug(orgSlug, formSlug);
    if (form) await this.repo.incrementViewCount((form as any).id);
  }

  async submitForm(
    orgSlug: string,
    formSlug: string,
    data: SubmitFormDto,
    meta: {
      ipAddress?: string;
      userAgent?: string;
      referrer?: string;
      utmSource?: string;
      utmMedium?: string;
      utmCampaign?: string;
    }
  ) {
    const form = await this.repo.findPublicBySlug(orgSlug, formSlug);
    if (!form) throw new NotFoundError('Form not found');
    const f = form as any;

    let contactId: string | null = null;
    if (data.donorEmail) {
      const existing = await db
        .selectFrom('contacts')
        .select('id')
        .where('organization_id', '=', f.organizationId ?? f.organization_id)
        .where('email', '=', data.donorEmail)
        .where('deleted_at', 'is', null)
        .executeTakeFirst();
      contactId = (existing as any)?.id ?? null;
    }

    const submission = await this.repo.createSubmission({
      form_id: f.id,
      organization_id: f.organizationId ?? f.organization_id,
      contact_id: contactId,
      data: JSON.stringify(data.fields),
      payment_status: data.amountCents ? 'pending' : 'none',
      amount_cents: data.amountCents || null,
      ip_address: meta.ipAddress || null,
      user_agent: meta.userAgent || null,
      referrer: meta.referrer || null,
      utm_source: meta.utmSource || null,
      utm_medium: meta.utmMedium || null,
      utm_campaign: meta.utmCampaign || null,
    });

    await this.repo.incrementSubmissionCount(f.id);

    return { submissionId: (submission as any).id, contactId };
  }

  async getFormAnalytics(organizationId: string, formId: string) {
    await this.getForm(organizationId, formId);
    return this.repo.getAnalytics(formId, organizationId);
  }

  async getFormSubmissions(organizationId: string, formId: string, page = 1, limit = 20) {
    await this.getForm(organizationId, formId);
    return this.repo.findSubmissions(formId, organizationId, page, limit);
  }

  async getEmbedCode(organizationId: string, formId: string) {
    const form = await this.getForm(organizationId, formId);
    const f = form as any;
    const org = await db
      .selectFrom('organizations')
      .select('slug')
      .where('id', '=', organizationId)
      .executeTakeFirst();
    const orgSlug = (org as any)?.slug || organizationId;
    const baseUrl = env.FRONTEND_URL || 'http://localhost:3000';
    const hostedUrl = `${baseUrl}/f/${orgSlug}/${f.slug}`;
    const embedUrl = `${baseUrl}/embed/${orgSlug}/${f.slug}`;

    return {
      iframe: `<iframe src="${embedUrl}" width="100%" height="600" frameborder="0" style="border:none;"></iframe>`,
      hostedUrl,
    };
  }
}

export const formService = new FormService();
