import {
  BaseRepository,
  PaginationResult,
  PaginationParams,
} from '../../../infrastructure/database/base-repository.js';
import { sql } from 'kysely';
import { activeRecords } from '../../../infrastructure/database/kysely.js';

/**
 * Organization Repository
 *
 * Data access layer for organizations.
 * Overrides base findPaginated because the organizations table uses `id`
 * rather than `organization_id` for tenant filtering.
 */
export class OrganizationRepository extends BaseRepository<'organizations', any> {
  constructor() {
    super('organizations');
  }

  async findPaginated(
    organizationId: string,
    params: PaginationParams = {}
  ): Promise<PaginationResult<any>> {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 20));
    const offset = (page - 1) * limit;

    const countResult = await activeRecords('organizations')
      .where('id', '=', organizationId)
      .select((eb: any) => eb.fn.countAll().as('count'))
      .executeTakeFirst();

    const total = Number(countResult?.count || 0);
    const totalPages = Math.ceil(total / limit);

    const data = await activeRecords('organizations')
      .where('id', '=', organizationId)
      .selectAll()
      .limit(limit)
      .offset(offset)
      .execute();

    return {
      data: data as any[],
      pagination: { page, limit, total, totalPages, hasNext: page < totalPages, hasPrev: page > 1 },
    };
  }

  /**
   * Search organizations by name (full-text search)
   */
  async search(organizationId: string, searchQuery: string): Promise<any[]> {
    return this.database
      .selectFrom('organizations')
      .where('id', '=', organizationId)
      .where('deleted_at' as any, 'is', null)
      .where(
        sql`to_tsvector('english', coalesce(name, '') || ' ' || coalesce(description, ''))`,
        '@@',
        sql`plainto_tsquery('english', ${searchQuery})`
      )
      .selectAll()
      .execute();
  }

  /**
   * Find organization by name
   */
  async findByName(organizationId: string, name: string): Promise<any | null> {
    const result = await this.query()
      .where('organization_id', '=', organizationId)
      .where('name', '=', name)
      .selectAll()
      .executeTakeFirst();

    return result || null;
  }
}

// Export singleton instance
export const organizationRepository = new OrganizationRepository();
