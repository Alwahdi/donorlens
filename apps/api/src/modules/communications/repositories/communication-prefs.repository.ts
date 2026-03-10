import { db } from '../../../infrastructure/database/kysely.js';
import type { PaginationResult } from '../../../infrastructure/database/base-repository.js';

export class CommunicationPrefsRepository {
  async findByContact(organizationId: string, contactId: string): Promise<any | null> {
    const result = await db
      .selectFrom('communication_preferences' as any)
      .where('organization_id', '=', organizationId)
      .where('contact_id', '=', contactId)
      .selectAll()
      .executeTakeFirst();
    return result || null;
  }

  async upsertOptOut(organizationId: string, contactId: string, optedOut: boolean): Promise<any> {
    const now = new Date();
    const result = await db
      .insertInto('communication_preferences' as any)
      .values({
        organization_id: organizationId,
        contact_id: contactId,
        email_opted_out: optedOut,
        opted_out_at: optedOut ? now : null,
      } as any)
      .onConflict((oc: any) =>
        oc.columns(['organization_id', 'contact_id']).doUpdateSet({
          email_opted_out: optedOut,
          opted_out_at: optedOut ? now : null,
        } as any)
      )
      .returningAll()
      .executeTakeFirstOrThrow();
    return result;
  }

  async isOptedOut(organizationId: string, contactId: string): Promise<boolean> {
    const pref = await this.findByContact(organizationId, contactId);
    return pref?.emailOptedOut === true || pref?.email_opted_out === true;
  }

  async countOptedOut(organizationId: string): Promise<number> {
    const result = await db
      .selectFrom('communication_preferences' as any)
      .where('organization_id', '=', organizationId)
      .where('email_opted_out', '=', true)
      .select((eb: any) => eb.fn.countAll().as('count'))
      .executeTakeFirst();
    return Number((result as any)?.count ?? 0);
  }

  async getOptedOutContactIds(organizationId: string): Promise<string[]> {
    const rows = await db
      .selectFrom('communication_preferences' as any)
      .where('organization_id', '=', organizationId)
      .where('email_opted_out', '=', true)
      .select('contact_id')
      .execute();
    return rows.map((r: any) => r.contactId ?? r.contact_id);
  }

  async findOptedOutPaginated(
    organizationId: string,
    filters: { page: number; limit: number }
  ): Promise<PaginationResult<any>> {
    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(100, Math.max(1, filters.limit ?? 20));
    const offset = (page - 1) * limit;

    const countResult = await db
      .selectFrom('communication_preferences as cp')
      .innerJoin('contacts as c', 'c.id', 'cp.contact_id')
      .where('cp.organization_id', '=', organizationId)
      .where('cp.email_opted_out', '=', true)
      .select((eb: any) => eb.fn.countAll().as('count'))
      .executeTakeFirst();

    const total = Number((countResult as any)?.count ?? 0);

    const data = await db
      .selectFrom('communication_preferences as cp')
      .innerJoin('contacts as c', 'c.id', 'cp.contact_id')
      .where('cp.organization_id', '=', organizationId)
      .where('cp.email_opted_out', '=', true)
      .select([
        'cp.id',
        'cp.contact_id',
        'cp.email_opted_out',
        'cp.opted_out_at',
        'c.first_name',
        'c.last_name',
        'c.email',
      ] as any)
      .orderBy('cp.opted_out_at', 'desc')
      .limit(limit)
      .offset(offset)
      .execute();

    return {
      data: data as any,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNext: page * limit < total,
        hasPrev: page > 1,
      },
    };
  }
}

export const communicationPrefsRepository = new CommunicationPrefsRepository();
