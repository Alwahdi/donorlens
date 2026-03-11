import { Job } from 'bull';
import { queues } from '../queues.js';
import { db } from '../../database/kysely.js';
import { sql } from 'kysely';
import { logger } from '../../observability/logger.js';

queues.emails.process('check-overdue-pledges', async (_job: Job) => {
  // Mark overdue installments across ALL orgs in one query
  const overdueResult = await db
    .updateTable('pledge_installments')
    .set({ status: 'overdue', updated_at: new Date() })
    .where('status', '=', 'pending')
    .where('due_date', '<', sql`NOW()` as any)
    .execute();

  const overdueCount = Number(overdueResult?.[0]?.numUpdatedRows ?? 0);

  // Mark parent pledges as overdue if they have overdue installments and are still 'active'
  await db
    .updateTable('pledges')
    .set({ status: 'overdue', updated_at: new Date() })
    .where('status', '=', 'active')
    .where('deleted_at', 'is', null)
    .where(
      'id',
      'in',
      db
        .selectFrom('pledge_installments')
        .select('pledge_id')
        .where('status', '=', 'overdue')
        .distinct()
    )
    .execute();

  logger.info({ overdueInstallments: overdueCount }, 'Pledge overdue check completed');
});
