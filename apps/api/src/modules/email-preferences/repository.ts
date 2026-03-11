import { sql } from 'kysely';
import { db } from '../../infrastructure/database/kysely.js';

export async function findSuppression(orgId: string, email: string) {
  return db
    .selectFrom('email_suppressions' as any)
    .where('organization_id', '=', orgId)
    .where('email', '=', email.toLowerCase())
    .selectAll()
    .executeTakeFirst();
}

export async function listSuppressions(orgId: string) {
  return db
    .selectFrom('email_suppressions' as any)
    .where('organization_id', '=', orgId)
    .selectAll()
    .orderBy('created_at', 'desc')
    .execute();
}

export async function upsertSuppression(
  orgId: string,
  email: string,
  reason: string,
  source: string | null
) {
  return db
    .insertInto('email_suppressions' as any)
    .values({
      organization_id: orgId,
      email: email.toLowerCase(),
      reason,
      source,
    } as any)
    .onConflict((oc: any) =>
      oc.columns(['organization_id', 'email']).doUpdateSet({
        reason,
        source: source ?? sql`email_suppressions.source`,
        created_at: sql`NOW()`,
      } as any)
    )
    .returningAll()
    .executeTakeFirstOrThrow();
}

export async function deleteSuppression(orgId: string, email: string) {
  const result = await db
    .deleteFrom('email_suppressions' as any)
    .where('organization_id', '=', orgId)
    .where('email', '=', email.toLowerCase())
    .executeTakeFirst();
  return (result?.numDeletedRows ?? 0) > 0;
}

export async function findPreferences(orgId: string, email: string) {
  return db
    .selectFrom('email_preferences' as any)
    .where('organization_id', '=', orgId)
    .where('email', '=', email.toLowerCase())
    .selectAll()
    .executeTakeFirst();
}

export async function upsertPreferences(
  orgId: string,
  email: string,
  prefs: {
    donationReceipts?: boolean;
    campaignUpdates?: boolean;
    eventInvites?: boolean;
    newsletters?: boolean;
    frequency?: string;
  }
) {
  const values: Record<string, unknown> = {
    organization_id: orgId,
    email: email.toLowerCase(),
  };
  if (prefs.donationReceipts !== undefined) values.donation_receipts = prefs.donationReceipts;
  if (prefs.campaignUpdates !== undefined) values.campaign_updates = prefs.campaignUpdates;
  if (prefs.eventInvites !== undefined) values.event_invites = prefs.eventInvites;
  if (prefs.newsletters !== undefined) values.newsletters = prefs.newsletters;
  if (prefs.frequency !== undefined) values.frequency = prefs.frequency;

  const updateSet: Record<string, unknown> = { updated_at: sql`NOW()` };
  if (prefs.donationReceipts !== undefined) updateSet.donation_receipts = prefs.donationReceipts;
  if (prefs.campaignUpdates !== undefined) updateSet.campaign_updates = prefs.campaignUpdates;
  if (prefs.eventInvites !== undefined) updateSet.event_invites = prefs.eventInvites;
  if (prefs.newsletters !== undefined) updateSet.newsletters = prefs.newsletters;
  if (prefs.frequency !== undefined) updateSet.frequency = prefs.frequency;

  return db
    .insertInto('email_preferences' as any)
    .values(values as any)
    .onConflict((oc: any) => oc.columns(['organization_id', 'email']).doUpdateSet(updateSet as any))
    .returningAll()
    .executeTakeFirstOrThrow();
}
