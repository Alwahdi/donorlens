import { db } from '../../infrastructure/database/kysely.js';
import { sql } from 'kysely';
import { createAlert } from './alert-service.js';
import { logger } from '../../infrastructure/observability/logger.js';

export async function detectOpportunities(organizationId: string): Promise<number> {
  let alertCount = 0;

  try {
    alertCount += await detectGivingAnniversaries(organizationId);
  } catch (err) {
    logger.error({ err, organizationId }, 'Giving anniversary detection failed');
  }

  try {
    alertCount += await detectUpgradeCandidates(organizationId);
  } catch (err) {
    logger.error({ err, organizationId }, 'Upgrade candidate detection failed');
  }

  try {
    alertCount += await detectLapsedMajorDonors(organizationId);
  } catch (err) {
    logger.error({ err, organizationId }, 'Lapsed major donor detection failed');
  }

  return alertCount;
}

async function detectGivingAnniversaries(organizationId: string): Promise<number> {
  const donors = await db
    .selectFrom('donations')
    .innerJoin('contacts', 'contacts.id', 'donations.contact_id')
    .select([
      'contacts.id as contactId',
      'contacts.first_name',
      'contacts.last_name',
      sql<Date>`min(donations.created_at)`.as('firstGiftDate'),
    ])
    .where('donations.organization_id', '=', organizationId)
    .where('contacts.deleted_at', 'is', null)
    .groupBy(['contacts.id', 'contacts.first_name', 'contacts.last_name'])
    .having(
      sql`extract(month from min(donations.created_at)) = extract(month from current_date + interval '7 days')
        and extract(day from min(donations.created_at)) = extract(day from current_date + interval '7 days')
        and extract(year from min(donations.created_at)) < extract(year from current_date)` as any
    )
    .execute();

  let alertCount = 0;

  for (const d of donors) {
    const donor = d as any;
    const donorName =
      [donor.firstName ?? donor.first_name, donor.lastName ?? donor.last_name]
        .filter(Boolean)
        .join(' ') || 'Unknown donor';
    const years =
      new Date().getFullYear() -
      new Date(donor.firstGiftDate ?? donor.first_gift_date).getFullYear();

    await createAlert({
      organizationId,
      alertType: 'anniversary',
      severity: 'info',
      title: `${donorName}'s ${years}-year giving anniversary`,
      description: `${donorName}'s first donation anniversary is coming up in 7 days. This is a great opportunity to send a personalized thank-you or recognition.`,
      entityType: 'contact',
      entityId: donor.contactId,
      suggestedAction: {
        type: 'send_thank_you',
        label: `Send ${donorName} a thank-you`,
        url: `/dashboard/donors/${donor.contactId}`,
      },
      expiresAt: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
    });
    alertCount++;
  }

  return alertCount;
}

async function detectUpgradeCandidates(organizationId: string): Promise<number> {
  const tableExists = await db
    .selectFrom('information_schema.tables' as any)
    .select('table_name')
    .where('table_schema', '=', 'public')
    .where('table_name', '=', 'donor_scores')
    .executeTakeFirst();

  if (!tableExists) return 0;

  const candidates = await db
    .selectFrom('contacts')
    .innerJoin('donor_scores', 'donor_scores.contact_id', 'contacts.id')
    .select([
      'contacts.id',
      'contacts.first_name',
      'contacts.last_name',
      'contacts.total_given',
      'contacts.total_gifts',
      'donor_scores.churn_risk',
      'donor_scores.upgrade_likelihood',
    ])
    .where('contacts.organization_id', '=', organizationId)
    .where('contacts.deleted_at', 'is', null)
    .where('contacts.donor_status', '=', 'active')
    .where('contacts.total_gifts', '>=', 3)
    .where('donor_scores.churn_risk', '<', 0.3)
    .where('donor_scores.upgrade_likelihood', '>', 0.5)
    .orderBy('donor_scores.upgrade_likelihood', 'desc')
    .limit(10)
    .execute();

  let alertCount = 0;

  for (const c of candidates) {
    const donor = c as any;
    const donorName =
      [donor.firstName ?? donor.first_name, donor.lastName ?? donor.last_name]
        .filter(Boolean)
        .join(' ') || 'Unknown donor';
    const totalGifts = donor.totalGifts ?? donor.total_gifts;
    const totalGiven = donor.totalGiven ?? donor.total_given;
    const churnRisk = donor.churnRisk ?? donor.churn_risk;

    await createAlert({
      organizationId,
      alertType: 'opportunity',
      severity: 'info',
      title: `Upgrade candidate: ${donorName}`,
      description: `${donorName} has made ${totalGifts} gifts totaling $${Number(totalGiven).toLocaleString()} with low churn risk (${(Number(churnRisk) * 100).toFixed(0)}%). Consider reaching out with an upgraded giving opportunity.`,
      entityType: 'contact',
      entityId: donor.id,
      suggestedAction: {
        type: 'view_donor',
        label: `View ${donorName}'s profile`,
        url: `/dashboard/donors/${donor.id}`,
      },
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });
    alertCount++;
  }

  return alertCount;
}

async function detectLapsedMajorDonors(organizationId: string): Promise<number> {
  const donors = await db
    .selectFrom('contacts')
    .select(['id', 'first_name', 'last_name', 'total_given', 'last_gift_date'])
    .where('organization_id', '=', organizationId)
    .where('deleted_at', 'is', null)
    .where('donor_status', '=', 'lapsed')
    .where('total_given', '>=', 5000)
    .orderBy('total_given', 'desc')
    .limit(20)
    .execute();

  let alertCount = 0;

  for (const d of donors) {
    const donor = d as any;
    const donorName =
      [donor.firstName ?? donor.first_name, donor.lastName ?? donor.last_name]
        .filter(Boolean)
        .join(' ') || 'Unknown donor';
    const totalGiven = donor.totalGiven ?? donor.total_given;
    const lastGiftDate = donor.lastGiftDate ?? donor.last_gift_date;

    await createAlert({
      organizationId,
      alertType: 'opportunity',
      severity: 'warning',
      title: `Lapsed major donor: ${donorName}`,
      description: `${donorName} has given $${Number(totalGiven).toLocaleString()} lifetime but is currently lapsed. Last gift was ${lastGiftDate ? new Date(lastGiftDate as string).toLocaleDateString() : 'unknown'}. Consider a re-engagement outreach.`,
      entityType: 'contact',
      entityId: donor.id,
      suggestedAction: {
        type: 'reengage_donor',
        label: `Re-engage ${donorName}`,
        url: `/dashboard/donors/${donor.id}`,
      },
      expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    });
    alertCount++;
  }

  return alertCount;
}
