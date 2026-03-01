import { eventBus } from '../../bus.js';
import { queues } from '../../../jobs/queues.js';
import { logger } from '../../../observability/logger.js';
import { DomainEvents } from '../../domain-events.js';
import { db } from '../../../database/kysely.js';
import { env } from '../../../env.js';

async function getDonorInfo(donationId: string, organizationId: string) {
  const result = await db
    .selectFrom('donations as d')
    .leftJoin('contacts as c', 'c.id', 'd.contact_id')
    .leftJoin('organizations as o', 'o.id', 'd.organization_id')
    .select([
      'd.amount',
      'd.donor_email',
      'd.donor_name',
      'c.first_name',
      'c.last_name',
      'c.email as contact_email',
      'o.name as org_name',
    ] as any)
    .where('d.id', '=', donationId)
    .where('d.organization_id', '=', organizationId)
    .executeTakeFirst();

  if (!result) return null;

  const r = result as any;
  const email = r.donorEmail ?? r.contactEmail;
  const name = r.donorName ?? ([r.firstName, r.lastName].filter(Boolean).join(' ') || 'Valued Donor');
  const orgName = r.orgName ?? 'Your Organization';
  const amount = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(r.amount ?? 0);

  return { email, name, orgName, amount };
}

eventBus.subscribe(DomainEvents.DONATION_FAILED, async (event) => {
  const { donationId, organizationId, failureCode, failureMessage } = event;

  if (!donationId || !organizationId) {
    logger.warn(event, 'DONATION_FAILED missing donationId or organizationId');
    return;
  }

  const donor = await getDonorInfo(donationId, organizationId);
  if (!donor?.email) return;

  logger.info({ donationId }, 'Queueing payment-failed email');

  await queues.emails.add('send-email', {
    type: 'payment-failed',
    payload: {
      to: donor.email,
      donorName: donor.name,
      amount: donor.amount,
      organizationName: donor.orgName,
      failureReason: failureMessage,
    },
  });
});

eventBus.subscribe(DomainEvents.DONATION_REFUNDED, async (event) => {
  const { donationId, organizationId, amount: refundAmount } = event;

  if (!donationId || !organizationId) {
    logger.warn(event, 'DONATION_REFUNDED missing donationId or organizationId');
    return;
  }

  const donor = await getDonorInfo(donationId, organizationId);
  if (!donor?.email) return;

  logger.info({ donationId }, 'Queueing refund-issued email');

  const formattedRefund = refundAmount
    ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(refundAmount / 100)
    : donor.amount;

  await queues.emails.add('send-email', {
    type: 'refund-issued',
    payload: {
      to: donor.email,
      donorName: donor.name,
      amount: formattedRefund,
      organizationName: donor.orgName,
    },
  });
});

eventBus.subscribe(DomainEvents.DONATION_RECURRING_CANCELED, async (event) => {
  const { subscriptionId, organizationId } = event;

  const donation = await db
    .selectFrom('donations as d')
    .leftJoin('contacts as c', 'c.id', 'd.contact_id')
    .leftJoin('organizations as o', 'o.id', 'd.organization_id')
    .select([
      'd.donor_email',
      'd.donor_name',
      'c.first_name',
      'c.last_name',
      'c.email as contact_email',
      'o.name as org_name',
    ] as any)
    .where('d.stripe_subscription_id' as any, '=', subscriptionId)
    .where('d.organization_id', '=', organizationId)
    .executeTakeFirst();

  if (!donation) return;

  const d = donation as any;
  const email = d.donorEmail ?? d.contactEmail;
  if (!email) return;

  const name = d.donorName ?? ([d.firstName, d.lastName].filter(Boolean).join(' ') || 'Valued Donor');

  logger.info({ subscriptionId }, 'Queueing recurring-donation-canceled email');

  await queues.emails.add('send-email', {
    type: 'recurring-donation-canceled',
    payload: {
      to: email,
      donorName: name,
      organizationName: d.orgName ?? 'Your Organization',
    },
  });
});

eventBus.subscribe(DomainEvents.DONATION_CREATED, async (event) => {
  const { donationId, organizationId, data } = event;

  if (!data?.contactId || !data?.totalGiven) return;

  const milestones = [100, 500, 1000, 5000, 10000];
  const totalGiven = typeof data.totalGiven === 'number' ? data.totalGiven : 0;
  const previousTotal = totalGiven - (data.amount ?? 0);

  const crossedMilestone = milestones.find(
    (m) => previousTotal < m && totalGiven >= m
  );
  if (!crossedMilestone) return;

  const donor = await getDonorInfo(donationId, organizationId);
  if (!donor?.email) return;

  logger.info({ donationId, milestone: crossedMilestone }, 'Queueing donor-milestone email');

  await queues.emails.add('send-email', {
    type: 'donor-milestone',
    payload: {
      to: donor.email,
      donorName: donor.name,
      organizationName: donor.orgName,
      milestoneAmount: new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(crossedMilestone),
      lifetimeTotal: new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(totalGiven),
    },
  });
});
