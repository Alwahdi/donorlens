import { DonationRepository, donationRepository } from './repositories/donation.repository.js';
import { cache } from '../../infrastructure/cache/redis.js';
import { eventBus } from '../../infrastructure/events/bus.js';
import { NotFoundError } from '../../infrastructure/errors/index.js';
import { generateReceiptPdf } from '../../infrastructure/pdf/receipt.js';
import { db, withTransaction } from '../../infrastructure/database/kysely.js';
import type { CreateDonationDto, UpdateDonationDto, DonationFiltersDto } from './validation.js';
import type { PaginationResult } from '../../infrastructure/database/base-repository.js';
import type { Donation, InsertDonation } from '@dl/shared/types';
import { randomUUID } from 'crypto';

interface DonationWithRelations extends Donation {
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  contact_id: string | null;
  campaign_name: string | null;
  campaign_id: string | null;
}

/**
 * Donation Service
 *
 * Business logic for donations management.
 */
export class DonationService {
  constructor(private readonly repository: DonationRepository = donationRepository) {}

  /**
   * List donations with pagination and filters
   */
  async listDonations(
    organizationId: string,
    filters: DonationFiltersDto
  ): Promise<PaginationResult<any>> {
    const cacheKey = `donations:list:${organizationId}:${JSON.stringify(filters)}`;

    return cache.getOrSet(
      cacheKey,
      () => this.repository.findPaginated(organizationId, filters),
      300 // 5 minutes
    );
  }

  /**
   * Get single donation by ID
   */
  async getDonation(organizationId: string, donationId: string): Promise<any> {
    const donation = await db
      .selectFrom('donations as d')
      .leftJoin('contacts as c', 'c.id', 'd.contact_id')
      .leftJoin('campaigns as camp', 'camp.id', 'd.campaign_id')
      .select([
        'd.id',
        'd.amount',
        'd.currency',
        'd.date',
        'd.status',
        'd.payment_method',
        'd.receipt_number',
        'd.notes',
        'd.is_recurring',
        'd.recurring_frequency',
        'd.created_at',
        'd.updated_at',
        'c.first_name',
        'c.last_name',
        'c.email',
        'c.id as contact_id',
        'camp.name as campaign_name',
        'camp.id as campaign_id',
      ] as any)
      .where('d.id', '=', donationId)
      .where('d.organization_id', '=', organizationId)
      .where('d.deleted_at', 'is', null)
      .executeTakeFirst();

    if (!donation) {
      throw new NotFoundError('Donation not found', 'DONATION_NOT_FOUND');
    }

    return donation;
  }

  /**
   * Create new donation
   */
  async createDonation(
    organizationId: string,
    data: CreateDonationDto,
    userId: string
  ): Promise<any> {
    const nameParts = data.donorName.trim().split(' ');
    const firstName = nameParts[0];
    const lastName = nameParts.slice(1).join(' ') || '';

    const donation = await withTransaction(async (trx) => {
      // 1. Find or create Contact
      let contactId: string | null = null;

      const existingContact = await trx
        .selectFrom('contacts')
        .where('organization_id', '=', organizationId)
        .where('first_name', 'ilike', firstName)
        .where('last_name', 'ilike', lastName)
        .select('id')
        .executeTakeFirst();

      if (existingContact) {
        contactId = existingContact.id;
      } else {
        const newContact = await trx
          .insertInto('contacts')
          .values({
            id: randomUUID(),
            organization_id: organizationId,
            first_name: firstName,
            last_name: lastName,
            donor_status: 'active',
            total_given: 0,
            total_gifts: 0,
            tags: [],
            custom_fields: {},
            created_at: new Date(),
            updated_at: new Date(),
            created_by: userId,
            updated_by: userId,
          })
          .returning('id')
          .executeTakeFirstOrThrow();
        contactId = newContact.id;
      }

      // 2. Resolve Campaign ID if name provided
      let campaignId: string | null = null;
      if (data.campaign && data.campaign !== 'none') {
        const campaign = await trx
          .selectFrom('campaigns')
          .where('organization_id', '=', organizationId)
          .where('name', '=', data.campaign)
          .select('id')
          .executeTakeFirst();
        if (campaign) campaignId = campaign.id;
      }

      // 3. Create Donation
      const donationRow = await trx
        .insertInto('donations')
        .values({
          organization_id: organizationId,
          contact_id: contactId,
          campaign_id: campaignId,
          amount: data.amount,
          currency: 'USD',
          payment_method: data.paymentMethod,
          date: new Date(data.date),
          status: 'completed',
          notes: data.notes ?? null,
          receipt_number: `RCP-${new Date().getFullYear()}-${randomUUID().split('-')[0].toUpperCase()}`,
          is_recurring: data.isRecurring ?? false,
          recurring_frequency: data.isRecurring ? (data.recurringFrequency ?? null) : null,
          created_by: userId,
          updated_by: userId,
        } as any)
        .returningAll()
        .executeTakeFirstOrThrow();

      // 4. Update Contact Totals
      await trx
        .updateTable('contacts')
        .set((eb) => ({
          total_given: eb('total_given', '+', data.amount),
          total_gifts: eb('total_gifts', '+', 1),
          last_gift_date: new Date(data.date),
        }))
        .where('id', '=', contactId)
        .execute();

      return donationRow;
    });

    await eventBus.publish('donation.created', {
      donationId: donation.id,
      organizationId,
      userId,
      data: donation,
    });

    await this.invalidateListCache(organizationId);
    return donation;
  }

  /**
   * Update donation
   */
  async updateDonation(
    organizationId: string,
    donationId: string,
    data: UpdateDonationDto,
    userId: string
  ): Promise<any> {
    const existing = await this.getDonation(organizationId, donationId);

    const updated = await this.repository.update(donationId, data as any, userId);

    if (!updated) {
      throw new NotFoundError('Donation not found', 'DONATION_NOT_FOUND');
    }

    // Publish domain event
    await eventBus.publish('donation.updated', {
      donationId: updated.id,
      organizationId,
      userId,
      before: existing,
      after: updated,
      changes: data,
    });

    await this.invalidateListCache(organizationId);
    return updated;
  }

  /**
   * Delete donation (soft delete)
   */
  async deleteDonation(organizationId: string, donationId: string, userId: string): Promise<void> {
    const existing = await this.getDonation(organizationId, donationId);

    const deleted = await this.repository.softDelete(donationId, userId);
    if (!deleted) {
      throw new NotFoundError('Donation not found', 'DONATION_NOT_FOUND');
    }

    // Publish domain event
    await eventBus.publish('donation.deleted', {
      donationId,
      organizationId,
      userId,
      data: existing,
    });

    await this.invalidateListCache(organizationId);
  }

  /**
   * Generate PDF receipt for a donation
   */
  async getReceiptPdf(organizationId: string, donationId: string): Promise<Buffer> {
    const row = (await db
      .selectFrom('donations as d')
      .leftJoin('contacts as c', 'c.id', 'd.contact_id')
      .leftJoin('organizations as o', 'o.id', 'd.organization_id')
      .select([
        'd.id',
        'd.amount',
        'd.currency',
        'd.date',
        'd.receipt_number',
        'd.is_recurring',
        'd.recurring_frequency',
        'c.first_name',
        'c.last_name',
        'o.name as org_name',
      ] as any)
      .where('d.id', '=', donationId)
      .where('d.organization_id', '=', organizationId)
      .where('d.deleted_at', 'is', null)
      .executeTakeFirst()) as any;

    if (!row) throw new NotFoundError('Donation not found', 'DONATION_NOT_FOUND');

    const donorName = [row.firstName, row.lastName].filter(Boolean).join(' ') || 'Valued Donor';
    const donatedAt = new Date(row.date);
    const receiptNumber =
      (row.receiptNumber ?? row.receipt_number) || `RCP-${donationId.slice(0, 8).toUpperCase()}`;

    const amountFormatted = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(row.amount);
    const dateFormatted = donatedAt.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    const orgName = (row.orgName ?? row.org_name) || 'Your Organization';

    return generateReceiptPdf({
      receiptNumber,
      organizationName: orgName,
      donorName,
      amountFormatted,
      date: dateFormatted,
      isRecurring: row.isRecurring ?? row.is_recurring,
      recurringFrequency: row.recurringFrequency ?? row.recurring_frequency,
    });
  }

  // ===========================================================================
  // Private Helpers
  // ===========================================================================

  private async invalidateListCache(organizationId: string): Promise<void> {
    const pattern = `donations:list:${organizationId}:*`;
    await cache.deletePattern(pattern);
  }
}

// =============================================================================
// Singleton Export
// =============================================================================

export const donationService = new DonationService();
