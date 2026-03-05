import { BaseRepository } from '../../../infrastructure/database/base-repository.js';
import { sql } from 'kysely';

/**
 * Campaign Repository
 *
 * Data access layer for campaigns.
 */
export class CampaignRepository extends BaseRepository<'campaigns', any> {
  constructor() {
    super('campaigns');
  }

  /**
   * Search campaigns by name (full-text search)
   */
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

  /**
   * Find campaign by name
   */
  async findByName(organizationId: string, name: string): Promise<any | null> {
    const result = await this.query()
      .where('organization_id', '=', organizationId)
      .where('name', '=', name)
      .selectAll()
      .executeTakeFirst();

    return result || null;
  }

  /**
   * Find active campaign by slug (public, no org filter needed)
   */
  async findBySlug(slug: string): Promise<any | null> {
    const result = await this.query()
      .where('slug', '=', slug)
      .where('status', '=', 'active')
      .where('deleted_at', 'is', null)
      .selectAll()
      .executeTakeFirst();

    return result || null;
  }

  /**
   * Find campaign by slug OR id for payment purposes — allows any non-deleted status.
   * Needed because share URLs use slug when available, but fall back to UUID.
   */
  async findBySlugForPayment(slugOrId: string): Promise<any | null> {
    const bySlug = await this.query()
      .where('slug', '=', slugOrId)
      .where('deleted_at', 'is', null)
      .selectAll()
      .executeTakeFirst();
    if (bySlug) return bySlug;

    const byId = await this.query()
      .where('id', '=', slugOrId)
      .where('deleted_at', 'is', null)
      .selectAll()
      .executeTakeFirst();
    return byId || null;
  }
}

// Export singleton instance
export const campaignRepository = new CampaignRepository();
