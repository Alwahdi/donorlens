import { db } from '../../../infrastructure/database/kysely.js';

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
    return Number(result?.count ?? 0);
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
}

export const communicationPrefsRepository = new CommunicationPrefsRepository();
