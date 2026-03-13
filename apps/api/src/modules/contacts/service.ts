import { ContactRepository, contactRepository } from './repositories/contact.repository.js';
import { cache } from '../../infrastructure/cache/redis.js';
import { eventBus } from '../../infrastructure/events/bus.js';
import { NotFoundError } from '../../infrastructure/errors/index.js';
import type { CreateContactDto, UpdateContactDto, ContactFiltersDto } from './validation.js';
import type { PaginationResult } from '../../infrastructure/database/base-repository.js';

/**
 * Contact / Donor Service
 *
 * Business logic for donor management.
 */
export class ContactService {
  constructor(private readonly repository: ContactRepository = contactRepository) {}

  async listContacts(
    organizationId: string,
    filters: ContactFiltersDto
  ): Promise<PaginationResult<any>> {
    const cacheKey = `contacts:list:${organizationId}:${JSON.stringify(filters, Object.keys(filters).sort())}`;

    return cache.getOrSet(
      cacheKey,
      () => this.repository.findPaginated(organizationId, filters),
      300
    );
  }

  async getContact(organizationId: string, contactId: string): Promise<any> {
    const contact = await this.repository.findById(contactId);

    if (!contact || contact.organizationId !== organizationId) {
      throw new NotFoundError('Donor not found', 'CONTACT_NOT_FOUND');
    }

    return contact;
  }

  async createContact(
    organizationId: string,
    data: CreateContactDto,
    userId: string
  ): Promise<any> {
    // Map camelCase DTO fields to snake_case DB columns
    const dbData = {
      organization_id: organizationId,
      first_name: data.firstName ?? null,
      last_name: data.lastName ?? null,
      email: data.email || null,
      phone: data.phone ?? null,
      address_line1: data.addressLine1 ?? null,
      address_line2: data.addressLine2 ?? null,
      city: data.city ?? null,
      state: data.state ?? null,
      postal_code: data.postalCode ?? null,
      country: data.country ?? null,
      donor_status: data.donorStatus,
      notes: data.notes ?? null,
      tags: JSON.stringify(data.tags ?? []),
      custom_fields: JSON.stringify(data.customFields ?? {}),
    } as any;

    const contact = await this.repository.create(dbData, userId);

    await eventBus.publish('contact.created', {
      contactId: contact.id,
      organizationId,
      userId,
      data: contact,
    });

    await this.invalidateListCache(organizationId);
    return contact;
  }

  async updateContact(
    organizationId: string,
    contactId: string,
    data: UpdateContactDto,
    userId: string
  ): Promise<any> {
    const existing = await this.getContact(organizationId, contactId);

    // Build partial update — only include fields that were provided
    const dbData: Record<string, any> = {};
    if (data.firstName !== undefined) dbData.first_name = data.firstName;
    if (data.lastName !== undefined) dbData.last_name = data.lastName;
    if (data.email !== undefined) dbData.email = data.email || null;
    if (data.phone !== undefined) dbData.phone = data.phone;
    if (data.addressLine1 !== undefined) dbData.address_line1 = data.addressLine1;
    if (data.addressLine2 !== undefined) dbData.address_line2 = data.addressLine2;
    if (data.city !== undefined) dbData.city = data.city;
    if (data.state !== undefined) dbData.state = data.state;
    if (data.postalCode !== undefined) dbData.postal_code = data.postalCode;
    if (data.country !== undefined) dbData.country = data.country;
    if (data.donorStatus !== undefined) dbData.donor_status = data.donorStatus;
    if (data.notes !== undefined) dbData.notes = data.notes;
    if (data.tags !== undefined) dbData.tags = JSON.stringify(data.tags);
    if (data.customFields !== undefined) dbData.custom_fields = JSON.stringify(data.customFields);
    if (data.totalGiven !== undefined) dbData.total_given = data.totalGiven;
    if (data.totalGifts !== undefined) dbData.total_gifts = data.totalGifts;
    if (data.lastGiftDate !== undefined) dbData.last_gift_date = data.lastGiftDate;

    const updated = await this.repository.update(contactId, dbData as any, userId);

    if (!updated) {
      throw new NotFoundError('Donor not found', 'CONTACT_NOT_FOUND');
    }

    await eventBus.publish('contact.updated', {
      contactId: updated.id,
      organizationId,
      userId,
      before: existing,
      after: updated,
    });

    await this.invalidateListCache(organizationId);
    return updated;
  }

  async deleteContact(organizationId: string, contactId: string, userId: string): Promise<void> {
    const existing = await this.getContact(organizationId, contactId);

    const deleted = await this.repository.softDelete(contactId, userId);
    if (!deleted) {
      throw new NotFoundError('Donor not found', 'CONTACT_NOT_FOUND');
    }

    await eventBus.publish('contact.deleted', {
      contactId,
      organizationId,
      userId,
      data: existing,
    });

    await this.invalidateListCache(organizationId);
  }

  private async invalidateListCache(organizationId: string): Promise<void> {
    await cache.deletePattern(`contacts:list:${organizationId}:*`);
  }
}

export const contactService = new ContactService();
