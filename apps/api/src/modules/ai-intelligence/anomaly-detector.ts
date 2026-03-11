import { db } from '../../infrastructure/database/kysely.js';
import { sql } from 'kysely';
import { createAlert } from './alert-service.js';
import { logger } from '../../infrastructure/observability/logger.js';

export async function detectAnomalies(organizationId: string): Promise<number> {
  let alertCount = 0;

  try {
    alertCount += await detectDonationVelocityAnomaly(organizationId);
  } catch (err) {
    logger.error({ err, organizationId }, 'Donation velocity anomaly detection failed');
  }

  try {
    alertCount += await detectChurnSurge(organizationId);
  } catch (err) {
    logger.error({ err, organizationId }, 'Churn surge detection failed');
  }

  try {
    alertCount += await detectCampaignVelocityDrop(organizationId);
  } catch (err) {
    logger.error({ err, organizationId }, 'Campaign velocity drop detection failed');
  }

  try {
    alertCount += await detectLargeGifts(organizationId);
  } catch (err) {
    logger.error({ err, organizationId }, 'Large gift detection failed');
  }

  return alertCount;
}

async function detectDonationVelocityAnomaly(organizationId: string): Promise<number> {
  const today = (await db
    .selectFrom('donations')
    .select([
      sql<number>`count(*)::int`.as('todayCount'),
      sql<number>`coalesce(sum(amount), 0)`.as('todayTotal'),
    ])
    .where('organization_id', '=', organizationId)
    .where('created_at', '>=', sql`current_date` as any)
    .executeTakeFirst()) as any;

  const hist = await sql<{
    avgDailyCount: number;
    stddevDailyCount: number;
    avgDailyTotal: number;
    stddevDailyTotal: number;
  }>`
    select
      coalesce(avg(cnt), 0) as avg_daily_count,
      coalesce(stddev(cnt), 0) as stddev_daily_count,
      coalesce(avg(total), 0) as avg_daily_total,
      coalesce(stddev(total), 0) as stddev_daily_total
    from (
      select count(*)::int as cnt, coalesce(sum(amount), 0) as total
      from donations
      where organization_id = ${organizationId}
        and created_at >= current_date - interval '30 days'
        and created_at < current_date
      group by created_at::date
    ) daily
  `.execute(db);

  const stats = hist.rows[0];
  if (!today || !stats || stats.avgDailyCount === 0) return 0;

  const countThreshold = stats.avgDailyCount + 2 * stats.stddevDailyCount;
  const totalThreshold = stats.avgDailyTotal + 2 * stats.stddevDailyTotal;

  if (today.todayCount > countThreshold || today.todayTotal > totalThreshold) {
    await createAlert({
      organizationId,
      alertType: 'anomaly',
      severity: 'warning',
      title: 'Unusual donation activity detected',
      description: `Today's donations (${today.todayCount} gifts, $${Number(today.todayTotal).toLocaleString()}) significantly exceed the 30-day average (${Math.round(stats.avgDailyCount)} gifts/day, $${Math.round(stats.avgDailyTotal).toLocaleString()}/day).`,
      suggestedAction: {
        type: 'review_donations',
        label: "Review today's donations",
        url: '/dashboard/donations?sort=created_at&order=desc',
      },
    });
    return 1;
  }
  return 0;
}

async function detectChurnSurge(organizationId: string): Promise<number> {
  const result = await db
    .selectFrom('contacts')
    .select(sql<number>`count(*)::int`.as('lapsedCount'))
    .where('organization_id', '=', organizationId)
    .where('donor_status', '=', 'lapsed')
    .where('updated_at', '>=', sql<Date>`now() - interval '7 days'`)
    .executeTakeFirst();

  if (!result || result.lapsedCount <= 5) return 0;

  await createAlert({
    organizationId,
    alertType: 'anomaly',
    severity: 'critical',
    title: 'Donor churn surge detected',
    description: `${result.lapsedCount} donors moved to "lapsed" status in the past week. This is above the threshold of 5 and may indicate an issue with donor engagement.`,
    suggestedAction: {
      type: 'view_lapsed_donors',
      label: 'View lapsed donors',
      url: '/dashboard/donors?status=lapsed&sort=updated_at&order=desc',
    },
  });
  return 1;
}

async function detectCampaignVelocityDrop(organizationId: string): Promise<number> {
  const campaigns = await db
    .selectFrom('campaigns')
    .select(['id', 'name', 'start_date', 'created_at'])
    .where('organization_id', '=', organizationId)
    .where('status', '=', 'active')
    .where('deleted_at', 'is', null)
    .execute();

  let alertCount = 0;

  for (const campaign of campaigns) {
    const rates = await db
      .selectFrom('donations')
      .select([
        sql<number>`count(*) filter (where created_at >= current_date - interval '3 days')::int`.as(
          'recentCount'
        ),
        sql<number>`count(*)::int`.as('totalCount'),
      ])
      .where('organization_id', '=', organizationId)
      .where('campaign_id', '=', campaign.id)
      .executeTakeFirst();

    if (!rates || rates.totalCount === 0) continue;

    const c = campaign as any;
    const startDate =
      (c.startDate ?? c.start_date)
        ? new Date((c.startDate ?? c.start_date) as string)
        : new Date((c.createdAt ?? c.created_at) as string);
    const totalDays = Math.max(1, (Date.now() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    const overallDailyRate = rates.totalCount / totalDays;
    const recentDailyRate = rates.recentCount / 3;

    if (overallDailyRate > 0 && recentDailyRate < overallDailyRate * 0.3 && totalDays > 7) {
      await createAlert({
        organizationId,
        alertType: 'anomaly',
        severity: 'warning',
        title: `Campaign "${campaign.name}" momentum declining`,
        description: `The past 3 days' donation rate (${recentDailyRate.toFixed(1)}/day) is less than 30% of the overall campaign rate (${overallDailyRate.toFixed(1)}/day).`,
        entityType: 'campaign',
        entityId: campaign.id,
        suggestedAction: {
          type: 'view_campaign',
          label: 'View campaign details',
          url: `/dashboard/campaigns/${campaign.id}`,
        },
      });
      alertCount++;
    }
  }

  return alertCount;
}

async function detectLargeGifts(organizationId: string): Promise<number> {
  const avgResult = await db
    .selectFrom('donations')
    .select(sql<number>`coalesce(avg(amount), 0)`.as('avgAmount'))
    .where('organization_id', '=', organizationId)
    .executeTakeFirst();

  if (!avgResult || avgResult.avgAmount === 0) return 0;

  const threshold = avgResult.avgAmount * 5;

  const largeGifts = await db
    .selectFrom('donations')
    .innerJoin('contacts', 'contacts.id', 'donations.contact_id')
    .select([
      'donations.id',
      'donations.amount',
      'donations.contact_id',
      'contacts.first_name',
      'contacts.last_name',
    ])
    .where('donations.organization_id', '=', organizationId)
    .where('donations.amount', '>=', threshold)
    .where('donations.created_at', '>=', sql<Date>`now() - interval '1 hour'`)
    .execute();

  let alertCount = 0;

  for (const g of largeGifts) {
    const gift = g as any;
    const donorName =
      [gift.firstName ?? gift.first_name, gift.lastName ?? gift.last_name]
        .filter(Boolean)
        .join(' ') || 'Unknown donor';
    const contactId = gift.contactId ?? gift.contact_id;

    await createAlert({
      organizationId,
      alertType: 'anomaly',
      severity: 'info',
      title: `Large gift received: $${Number(gift.amount).toLocaleString()}`,
      description: `${donorName} made a donation of $${Number(gift.amount).toLocaleString()}, which is more than 5x your average gift of $${Math.round(avgResult.avgAmount).toLocaleString()}.`,
      entityType: 'donation',
      entityId: gift.id,
      suggestedAction: {
        type: 'view_donor',
        label: `View ${donorName}'s profile`,
        url: `/dashboard/donors/${contactId}`,
      },
    });
    alertCount++;
  }

  return alertCount;
}
