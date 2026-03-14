import {
  BaseRepository,
  type PaginationResult,
  type PaginationParams,
} from '../../../infrastructure/database/base-repository.js';
import { sql } from 'kysely';
import type { CampaignFiltersDto } from '../validation.js';

let hasTemplateColumn: boolean | null = null;

export class CampaignRepository extends BaseRepository<'campaigns', any> {
  constructor() {
    super('campaigns');
  }

  private async checkTemplateColumn(): Promise<boolean> {
    if (hasTemplateColumn !== null) return hasTemplateColumn;
    try {
      await this.database
        .selectFrom('campaigns')
        .select(sql`is_template`.as('col'))
        .limit(0)
        .execute();
      hasTemplateColumn = true;
    } catch {
      hasTemplateColumn = false;
    }
    return hasTemplateColumn;
  }

  /**
   * Paginated campaign list with full filtering, search, and sorting.
   * Excludes templates from normal listings when the column exists.
   */
  override async findPaginated(
    organizationId: string,
    params: Partial<CampaignFiltersDto> & PaginationParams = {}
  ): Promise<PaginationResult<any>> {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 20));
    const offset = (page - 1) * limit;

    let base = this.query().where('organization_id', '=', organizationId);

    if (await this.checkTemplateColumn()) {
      base = base.where(sql`coalesce(is_template, false) = false`);
    }

    if (params.status) {
      base = base.where('status', '=', params.status);
    }
    if ((params as any).type) {
      base = base.where('type', '=', (params as any).type);
    }
    if ((params as any).startDateFrom) {
      base = base.where('start_date', '>=', (params as any).startDateFrom);
    }
    if ((params as any).startDateTo) {
      base = base.where('start_date', '<=', (params as any).startDateTo);
    }
    if ((params as any).raisedMin !== undefined) {
      base = base.where('raised_amount', '>=', (params as any).raisedMin);
    }
    if ((params as any).raisedMax !== undefined) {
      base = base.where('raised_amount', '<=', (params as any).raisedMax);
    }
    if (params.search) {
      base = base.where(
        sql`to_tsvector('english', coalesce(name, '') || ' ' || coalesce(description, ''))`,
        '@@',
        sql`plainto_tsquery('english', ${params.search})`
      );
    }

    const countResult = await base
      .select((eb: any) => eb.fn.countAll().as('count'))
      .executeTakeFirst();
    const total = Number(countResult?.count || 0);
    const totalPages = Math.ceil(total / limit);

    const sortBy = (params as any).sortBy || 'created_at';
    const sortOrder = (params as any).sortOrder || 'desc';

    const data = await base
      .selectAll()
      .orderBy(sortBy, sortOrder)
      .limit(limit)
      .offset(offset)
      .execute();

    return {
      data: data as any[],
      pagination: { page, limit, total, totalPages, hasNext: page < totalPages, hasPrev: page > 1 },
    };
  }

  async search(organizationId: string, searchQuery: string): Promise<any[]> {
    return this.database
      .selectFrom('campaigns')
      .where('organization_id', '=', organizationId)
      .where('deleted_at', 'is', null)
      .where(
        sql`to_tsvector('english', coalesce(name, '') || ' ' || coalesce(description, ''))`,
        '@@',
        sql`plainto_tsquery('english', ${searchQuery})`
      )
      .selectAll()
      .limit(100)
      .execute();
  }

  async findByName(organizationId: string, name: string): Promise<any | null> {
    const result = await this.query()
      .where('organization_id', '=', organizationId)
      .where('name', '=', name)
      .selectAll()
      .executeTakeFirst();
    return result || null;
  }

  async findBySlug(slug: string): Promise<any | null> {
    // Slugs are unique per org — multiple orgs may share the same slug.
    // Return the most recently created active match for determinism.
    const result = await this.query()
      .where('slug', '=', slug)
      .where('status', '=', 'active')
      .where('deleted_at', 'is', null)
      .selectAll()
      .orderBy('created_at', 'desc')
      .executeTakeFirst();
    return result || null;
  }

  async findPublicBySlug(orgSlug: string, campaignSlug: string): Promise<any | null> {
    const result = await this.database
      .selectFrom('campaigns as c')
      .innerJoin('organizations as o', 'o.id', 'c.organization_id')
      .where('o.slug', '=', orgSlug)
      .where('c.slug', '=', campaignSlug)
      .where('c.status', '=', 'active')
      .where('c.deleted_at', 'is', null)
      .selectAll('c')
      .executeTakeFirst();
    return result || null;
  }

  async findBySlugForPayment(orgSlug: string, campaignSlug: string): Promise<any | null> {
    const result = await this.database
      .selectFrom('campaigns as c')
      .innerJoin('organizations as o', 'o.id', 'c.organization_id')
      .where('o.slug', '=', orgSlug)
      .where('c.slug', '=', campaignSlug)
      .where('c.status', '=', 'active')
      .where('c.deleted_at', 'is', null)
      .selectAll('c')
      .executeTakeFirst();
    return result || null;
  }

  // ─── Template Operations ────────────────────────────────────────────────────

  async findTemplates(
    organizationId: string,
    params: PaginationParams = {}
  ): Promise<PaginationResult<any>> {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(50, Math.max(1, params.limit || 20));
    const offset = (page - 1) * limit;

    let base = this.query().where('organization_id', '=', organizationId);

    if (await this.checkTemplateColumn()) {
      base = base.where(sql`is_template = true`);
    } else {
      // Column doesn't exist yet — no templates possible
      return {
        data: [],
        pagination: { page, limit, total: 0, totalPages: 0, hasNext: false, hasPrev: false },
      };
    }

    const countResult = await base
      .select((eb: any) => eb.fn.countAll().as('count'))
      .executeTakeFirst();
    const total = Number(countResult?.count || 0);
    const totalPages = Math.ceil(total / limit);

    const data = await base
      .selectAll()
      .orderBy('created_at', 'desc')
      .limit(limit)
      .offset(offset)
      .execute();

    return {
      data: data as any[],
      pagination: { page, limit, total, totalPages, hasNext: page < totalPages, hasPrev: page > 1 },
    };
  }

  // ─── Scheduling: find campaigns needing auto-transition ─────────────────────

  async findDraftsPastStartDate(): Promise<any[]> {
    let q = this.database
      .selectFrom('campaigns')
      .where('status', '=', 'draft')
      .where('start_date', '<=', new Date())
      .where('start_date', 'is not', null)
      .where('deleted_at', 'is', null);

    if (await this.checkTemplateColumn()) {
      q = q.where(sql`coalesce(is_template, false) = false` as any);
    }

    return q.select(['id', 'organization_id']).execute();
  }

  async findActivePastEndDate(): Promise<any[]> {
    return this.database
      .selectFrom('campaigns')
      .where('status', '=', 'active')
      .where('end_date', '<=', new Date())
      .where('end_date', 'is not', null)
      .where('deleted_at', 'is', null)
      .select(['id', 'organization_id'])
      .execute();
  }
}

export const campaignRepository = new CampaignRepository();
