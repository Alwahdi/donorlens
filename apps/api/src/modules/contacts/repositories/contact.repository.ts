import {
  BaseRepository,
  PaginationResult,
} from '../../../infrastructure/database/base-repository.js';
import { sql } from 'kysely';
import type { ContactFiltersDto } from '../validation.js';

/**
 * Contact / Donor Repository
 */
export class ContactRepository extends BaseRepository<'contacts', any> {
  constructor() {
    super('contacts');
  }

  /**
   * Find contacts with pagination, search, and donor filters
   */
  async findPaginated(
    organizationId: string,
    filters: ContactFiltersDto
  ): Promise<PaginationResult<any>> {
    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(100, Math.max(1, filters.limit ?? 20));
    const offset = (page - 1) * limit;

    // Build base query with all filters
    const applyFilters = (qb: any) => {
      let q = qb.where('organization_id', '=', organizationId).where('deleted_at', 'is', null);

      if (filters.donorStatus) {
        q = q.where('donor_status', '=', filters.donorStatus);
      }

      if (filters.tag) {
        q = q.where(sql`${filters.tag} = ANY(tags)`);
      }

      if (filters.search) {
        q = q.where(
          sql`to_tsvector('english', coalesce(first_name,'') || ' ' || coalesce(last_name,'') || ' ' || coalesce(email,''))`,
          '@@',
          sql`plainto_tsquery('english', ${filters.search})`
        );
      }

      return q;
    };

    // Count
    const countResult = await applyFilters(this.database.selectFrom('contacts'))
      .select((eb: any) => eb.fn.countAll().as('count'))
      .executeTakeFirst();

    const total = Number(countResult?.count ?? 0);
    const totalPages = Math.ceil(total / limit);

    // Data
    const data = await applyFilters(this.database.selectFrom('contacts'))
      .selectAll()
      .orderBy('created_at', 'desc')
      .limit(limit)
      .offset(offset)
      .execute();

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  }

  /**
   * Find contact by email within an org
   */
  async findByEmail(organizationId: string, email: string): Promise<any | null> {
    const result = await this.database
      .selectFrom('contacts')
      .where('organization_id', '=', organizationId)
      .where(sql`lower(email)`, '=', email.toLowerCase())
      .where('deleted_at', 'is', null)
      .selectAll()
      .executeTakeFirst();

    return result ?? null;
  }
}

export const contactRepository = new ContactRepository();
