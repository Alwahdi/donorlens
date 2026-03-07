import {
  BaseRepository,
  PaginationResult,
} from '../../../infrastructure/database/base-repository.js';
import { sql } from 'kysely';
import type { DonationFiltersDto } from '../validation.js';

/**
 * Donation Repository
 *
 * Data access layer for donations.
 */
export class DonationRepository extends BaseRepository<'donations', any> {
  constructor() {
    super('donations');
  }

  /**
   * Find donations with pagination, filtering, and joining contacts/campaigns
   */
  async findPaginated(
    organizationId: string,
    filters: DonationFiltersDto
  ): Promise<PaginationResult<any>> {
    const page = Math.max(1, filters.page || 1);
    const limit = Math.min(100, Math.max(1, filters.limit || 20));
    const offset = (page - 1) * limit;

    let baseQuery = this.database
      .selectFrom('donations as d')
      .leftJoin('contacts as c', 'c.id', 'd.contact_id')
      .leftJoin('campaigns as camp', 'camp.id', 'd.campaign_id')
      .where('d.organization_id', '=', organizationId)
      .where('d.deleted_at', 'is', null);

    // Apply Search
    if (filters.search) {
      baseQuery = baseQuery.where((eb) =>
        eb.or([
          eb('c.first_name', 'ilike', `%${filters.search}%`),
          eb('c.last_name', 'ilike', `%${filters.search}%`),
          eb('d.receipt_number', 'ilike', `%${filters.search}%`),
        ])
      );
    }

    // Apply Filters
    if (filters.contactId) {
      baseQuery = baseQuery.where('d.contact_id', '=', filters.contactId);
    }
    if (filters.campaignId) {
      baseQuery = baseQuery.where('d.campaign_id', '=', filters.campaignId);
    }
    if (filters.campaign) {
      baseQuery = baseQuery.where('camp.name', 'ilike', `%${filters.campaign}%`);
    }
    if (filters.isRecurring !== undefined) {
      baseQuery = baseQuery.where('d.is_recurring' as any, '=', filters.isRecurring);
    }
    if (filters.status) {
      baseQuery = baseQuery.where('d.status' as any, '=', filters.status);
    }
    if (filters.minAmount) {
      baseQuery = baseQuery.where('d.amount' as any, '>=', filters.minAmount);
    }
    if (filters.maxAmount) {
      baseQuery = baseQuery.where('d.amount' as any, '<=', filters.maxAmount);
    }
    if (filters.startDate) {
      baseQuery = baseQuery.where(sql`d.date` as any, '>=', filters.startDate);
    }
    if (filters.endDate) {
      baseQuery = baseQuery.where(sql`d.date` as any, '<=', filters.endDate);
    }

    // Count total
    const { count } = await baseQuery
      .select((eb) => eb.fn.countAll().as('count'))
      .executeTakeFirstOrThrow();

    const total = Number(count);
    const totalPages = Math.ceil(total / limit);

    // Get Data
    const data = (await baseQuery
      .select([
        'd.id',
        'd.organization_id',
        'd.amount',
        'd.currency',
        'd.date',
        'd.status',
        'd.payment_method',
        'd.receipt_number',
        'd.notes',
        'd.is_recurring',
        'd.recurring_frequency',
        'd.stripe_subscription_id',
        'd.created_at',
        'd.updated_at',
        'd.contact_id',
        'd.campaign_id',
        'c.first_name',
        'c.last_name',
        'c.email',
        'camp.name as campaign_name',
      ] as any)
      .orderBy('d.date' as any, 'desc')
      .limit(limit)
      .offset(offset)
      .execute()) as any[];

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
   * Search donations by name (full-text search)
   */
  async search(organizationId: string, searchQuery: string): Promise<any[]> {
    return this.database
      .selectFrom('donations as d')
      .leftJoin('contacts as c', 'c.id', 'd.contact_id')
      .where('d.organization_id', '=', organizationId)
      .where('d.deleted_at', 'is', null)
      .where(
        sql`to_tsvector('english', coalesce(c.first_name, '') || ' ' || coalesce(c.last_name, ''))`,
        '@@',
        sql`plainto_tsquery('english', ${searchQuery})`
      )
      .selectAll()
      .limit(100)
      .execute();
  }
}

// Export singleton instance
export const donationRepository = new DonationRepository();
