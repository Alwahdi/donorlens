import { Job } from 'bull';
import { queues } from '../queues.js';
import { db } from '../../database/kysely.js';
import { sql } from 'kysely';
import { logger } from '../../observability/logger.js';

queues.emails.process('check-scheduled-campaigns', async (_job: Job) => {
  const due = await db
    .selectFrom('email_campaigns')
    .where('status', '=', 'scheduled')
    .where('scheduled_at', '<=', sql`NOW()` as any)
    .where('deleted_at', 'is', null)
    .select(['id', 'organization_id', 'segment_id'] as any)
    .execute();

  if (due.length === 0) {
    logger.debug('No scheduled campaigns due');
    return;
  }

  for (const row of due as any[]) {
    const campaignId = row.id;
    const organizationId = row.organizationId ?? row.organization_id;
    const segmentId = row.segmentId ?? row.segment_id;

    if (!segmentId) {
      logger.warn({ campaignId }, 'Scheduled campaign has no segment, skipping');
      await db
        .updateTable('email_campaigns')
        .set({ status: 'failed', error_message: 'No segment assigned', updated_at: new Date() } as any)
        .where('id', '=', campaignId)
        .execute();
      continue;
    }

    // Transition to 'sending'
    await db
      .updateTable('email_campaigns')
      .set({ status: 'sending', updated_at: new Date() } as any)
      .where('id', '=', campaignId)
      .where('status', '=', 'scheduled')
      .execute();

    // Load segment contacts
    const members = await (db as any)
      .selectFrom('segment_members')
      .innerJoin('contacts', 'contacts.id', 'segment_members.contact_id')
      .where('segment_members.segment_id', '=', segmentId)
      .where('contacts.deleted_at', 'is', null)
      .select(['contacts.id', 'contacts.email'])
      .execute();

    // Filter opted-out and suppressed
    const [optedOut, suppressed] = await Promise.all([
      db
        .selectFrom('communication_preferences' as any)
        .where('organization_id', '=', organizationId)
        .where('email_opted_out', '=', true)
        .select(['contact_id'])
        .execute(),
      db
        .selectFrom('email_suppression_list' as any)
        .where('organization_id', '=', organizationId)
        .select(['email'])
        .execute(),
    ]);
    const optedOutIds = new Set((optedOut as any[]).map((r: any) => r.contactId ?? r.contact_id));
    const suppressedEmails = new Set((suppressed as any[]).map((r: any) => String(r.email).toLowerCase()));

    const eligible = (members as any[]).filter(
      (m: any) => m.email && !optedOutIds.has(m.id) && !suppressedEmails.has(String(m.email).toLowerCase())
    );

    if (eligible.length === 0) {
      logger.warn({ campaignId }, 'Scheduled campaign has no eligible recipients');
      await db
        .updateTable('email_campaigns')
        .set({ status: 'failed', error_message: 'No eligible recipients', updated_at: new Date() } as any)
        .where('id', '=', campaignId)
        .execute();
      continue;
    }

    // Create send records
    const sends = eligible.map((m: any) => ({
      campaign_id: campaignId,
      contact_id: m.id,
      email: m.email,
    }));

    const BATCH = 500;
    for (let i = 0; i < sends.length; i += BATCH) {
      await db
        .insertInto('email_campaign_sends' as any)
        .values(sends.slice(i, i + BATCH) as any)
        .execute();
    }

    // Update recipient count
    await db
      .updateTable('email_campaigns')
      .set({ recipient_count: eligible.length, updated_at: new Date() } as any)
      .where('id', '=', campaignId)
      .execute();

    // Enqueue the actual send job
    await queues.emails.add('send-campaign', { campaignId, organizationId });

    logger.info(
      { campaignId, organizationId, recipientCount: eligible.length },
      'Scheduled campaign triggered'
    );
  }

  logger.info({ count: due.length }, 'Scheduled campaign check completed');
});
