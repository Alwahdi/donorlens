import { Job } from 'bull';
import { queues } from '../queues.js';
import { db } from '../../database/kysely.js';
import { sql } from 'kysely';
import { logger } from '../../observability/logger.js';

queues.emails.process('check-pledge-reminders', async (_job: Job) => {
  // Find installments due within their pledge's reminder window that haven't been reminded yet
  const installments = await db
    .selectFrom('pledge_installments as pi')
    .innerJoin('pledges as p', 'p.id', 'pi.pledge_id')
    .leftJoin('contacts as c', 'c.id', 'p.contact_id')
    .where('pi.status', '=', 'pending')
    .where('pi.reminder_sent', '=', false)
    .where('p.deleted_at', 'is', null)
    .where('p.status', 'in', ['active', 'overdue'])
    .where(sql`pi.due_date <= NOW() + (p.reminder_days_before || ' days')::interval` as any)
    .where(sql`pi.due_date > NOW()` as any)
    .select([
      'pi.id as installment_id',
      'pi.amount',
      'pi.due_date',
      'p.id as pledge_id',
      'p.organization_id',
      'p.schedule',
      'p.total_amount',
      'p.currency',
      'c.first_name',
      'c.last_name',
      'c.email',
    ] as any)
    .execute();

  let sentCount = 0;

  for (const inst of installments as any[]) {
    if (!inst.email) continue;

    const donorName =
      `${inst.firstName ?? inst.first_name ?? ''} ${inst.lastName ?? inst.last_name ?? ''}`.trim() ||
      'Donor';
    const amount = Number(inst.amount);
    const dueDate = new Date(inst.dueDate ?? inst.due_date).toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });

    // Get org name
    const org = await db
      .selectFrom('organizations')
      .where('id', '=', inst.organizationId ?? inst.organization_id)
      .select(['name'] as any)
      .executeTakeFirst();

    const orgName = (org as any)?.name ?? 'Our Organization';

    await queues.emails.add('send-email', {
      type: 'pledge-reminder',
      payload: {
        to: inst.email,
        donorName,
        amount: new Intl.NumberFormat('en-US', {
          style: 'currency',
          currency: inst.currency ?? 'USD',
        }).format(amount),
        dueDate,
        pledgeTotal: new Intl.NumberFormat('en-US', {
          style: 'currency',
          currency: inst.currency ?? 'USD',
        }).format(Number(inst.totalAmount ?? inst.total_amount)),
        organizationName: orgName,
        schedule: inst.schedule,
      },
    });

    // Mark reminder as sent
    await db
      .updateTable('pledge_installments')
      .set({ reminder_sent: true, reminder_sent_at: new Date(), updated_at: new Date() })
      .where('id', '=', inst.installmentId ?? inst.installment_id)
      .execute();

    sentCount++;
  }

  logger.info({ sentCount, totalDue: installments.length }, 'Pledge reminder check completed');
});
