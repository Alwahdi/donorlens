import { db } from '../../infrastructure/database/kysely.js';
import { sql } from 'kysely';
import { cache } from '../../infrastructure/cache/redis.js';
import type { DailyBriefing, BriefingHighlight, BriefingNudge } from './types.js';

export async function generateBriefing(
  organizationId: string,
  userId: string
): Promise<DailyBriefing> {
  const cacheKey = `briefing:${organizationId}:${userId}`;

  return cache.getOrSet(
    cacheKey,
    async () => {
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const yesterdayStart = new Date(todayStart);
      yesterdayStart.setDate(yesterdayStart.getDate() - 1);
      const weekAgo = new Date(todayStart);
      weekAgo.setDate(weekAgo.getDate() - 7);
      const twoWeeksAgo = new Date(todayStart);
      twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);

      const [
        todayDonations,
        yesterdayDonations,
        thisWeekDonations,
        lastWeekDonations,
        newDonorsThisWeek,
        lapsingDonors,
        endingSoonCampaigns,
        recentLargeDonations,
        overdueThankYous,
      ] = await Promise.all([
        getDonationStats(organizationId, todayStart, now),
        getDonationStats(organizationId, yesterdayStart, todayStart),
        getDonationStats(organizationId, weekAgo, now),
        getDonationStats(organizationId, twoWeeksAgo, weekAgo),
        getNewDonors(organizationId, weekAgo),
        getLapsingDonors(organizationId),
        getEndingSoonCampaigns(organizationId),
        getLargeDonations(organizationId, weekAgo),
        getOverdueThankYous(organizationId),
      ]);

      const hour = now.getHours();
      const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

      // Build highlights
      const highlights: BriefingHighlight[] = [];

      highlights.push({
        icon: 'dollar',
        label: "Today's donations",
        value: `$${(todayDonations.total / 100).toLocaleString()}`,
        trend:
          todayDonations.total > yesterdayDonations.total
            ? 'up'
            : todayDonations.total < yesterdayDonations.total
              ? 'down'
              : 'flat',
      });

      const weekChange =
        lastWeekDonations.total > 0
          ? ((thisWeekDonations.total - lastWeekDonations.total) / lastWeekDonations.total) * 100
          : 0;
      highlights.push({
        icon: 'trending',
        label: 'This week',
        value: `$${(thisWeekDonations.total / 100).toLocaleString()} (${thisWeekDonations.count} gifts)`,
        trend: weekChange > 5 ? 'up' : weekChange < -5 ? 'down' : 'flat',
        changePercent: Math.round(weekChange),
      });

      highlights.push({
        icon: 'users',
        label: 'New donors this week',
        value: String(newDonorsThisWeek),
      });

      // Build nudges
      const nudges: BriefingNudge[] = [];

      if (lapsingDonors.length > 0) {
        const top3 = lapsingDonors.slice(0, 3);
        nudges.push({
          id: `lapsing-${Date.now()}`,
          type: 'lapsing_donor',
          severity: lapsingDonors.length > 5 ? 'warning' : 'info',
          title: `${lapsingDonors.length} donor${lapsingDonors.length > 1 ? 's' : ''} at risk of lapsing`,
          description: `${top3.map((d: any) => d.firstName ?? d.first_name).join(', ')}${lapsingDonors.length > 3 ? ` and ${lapsingDonors.length - 3} more` : ''} haven't given in 60+ days.`,
          suggestedAction: {
            label: 'View lapsing donors',
            action: 'navigate',
            params: { href: '/dashboard/donors?status=lapsed' },
          },
        });
      }

      if (overdueThankYous.length > 0) {
        nudges.push({
          id: `thankyou-${Date.now()}`,
          type: 'overdue_thankyou',
          severity: 'warning',
          title: `${overdueThankYous.length} donation${overdueThankYous.length > 1 ? 's' : ''} without a thank-you`,
          description: `Recent donations from ${overdueThankYous
            .slice(0, 2)
            .map((d: any) => d.firstName ?? d.first_name)
            .join(', ')} haven't received follow-up.`,
          suggestedAction: {
            label: 'Draft thank-you emails',
            action: 'stream_prompt',
            params: {
              prompt: "Draft thank-you emails for recent donors who haven't been thanked yet",
            },
          },
        });
      }

      for (const campaign of endingSoonCampaigns) {
        const c = campaign as any;
        const progress =
          c.goalAmount > 0 ? ((c.raisedAmount ?? c.raised_amount ?? 0) / c.goalAmount) * 100 : 0;
        nudges.push({
          id: `campaign-${c.id}`,
          type: 'campaign_ending',
          severity: progress < 50 ? 'warning' : 'opportunity',
          title: `${c.name} ends in ${c.daysLeft} day${c.daysLeft > 1 ? 's' : ''}`,
          description: `${Math.round(progress)}% of goal reached ($${((c.raisedAmount ?? c.raised_amount ?? 0) / 100).toLocaleString()} of $${(c.goalAmount / 100).toLocaleString()})`,
          entityType: 'campaign',
          entityId: c.id,
          suggestedAction: {
            label: progress < 50 ? 'Boost this campaign' : 'View campaign',
            action: 'navigate',
            params: { href: `/dashboard/campaigns/${c.id}` },
          },
        });
      }

      for (const donation of recentLargeDonations) {
        const d = donation as any;
        nudges.push({
          id: `spike-${d.id}`,
          type: 'giving_spike',
          severity: 'opportunity',
          title: `Large donation: $${(d.amount / 100).toLocaleString()} from ${d.firstName ?? d.first_name} ${d.lastName ?? d.last_name}`,
          description: d.avgGift
            ? `This is ${(d.amount / d.avgGift).toFixed(1)}x their average gift`
            : 'Consider a personal thank-you',
          entityType: 'donor',
          entityId: d.contactId ?? d.contact_id,
          suggestedAction: {
            label: 'Send personal thank-you',
            action: 'stream_prompt',
            params: {
              prompt: `Draft a personal thank-you for ${d.firstName ?? d.first_name} ${d.lastName ?? d.last_name} who just gave $${(d.amount / 100).toLocaleString()}`,
            },
          },
        });
      }

      // Predictive nudges from scoring tables
      const highChurnDonors = await (db.selectFrom('donor_scores' as any) as any)
        .innerJoin('contacts as c' as any, (join: any) =>
          join.onRef('c.id', '=', 'donor_scores.contact_id')
        )
        .where('donor_scores.organization_id', '=', organizationId)
        .where('donor_scores.churn_risk', '>', 0.7)
        .select([
          'donor_scores.contact_id',
          'donor_scores.churn_risk',
          'c.first_name',
          'c.last_name',
          'c.total_given',
        ])
        .orderBy('donor_scores.churn_risk', 'desc')
        .limit(3)
        .execute()
        .catch(() => []);

      for (const d of highChurnDonors) {
        const donor = d as any;
        nudges.push({
          id: `churn-${donor.contactId ?? donor.contact_id}`,
          type: 'high_churn_risk',
          severity: 'warning',
          title: `${donor.firstName ?? donor.first_name} ${donor.lastName ?? donor.last_name} at high churn risk`,
          description: `Churn risk score: ${Math.round((donor.churnRisk ?? donor.churn_risk) * 100)}%. Consider reaching out soon.`,
          entityType: 'donor',
          entityId: donor.contactId ?? donor.contact_id,
          suggestedAction: {
            label: 'View donor',
            action: 'navigate',
            params: { href: `/dashboard/donors/${donor.contactId ?? donor.contact_id}` },
          },
        });
      }

      const atRiskCampaigns = await (db.selectFrom('campaign_predictions' as any) as any)
        .innerJoin('campaigns as cam' as any, (join: any) =>
          join.onRef('cam.id', '=', 'campaign_predictions.campaign_id')
        )
        .where('campaign_predictions.organization_id', '=', organizationId)
        .where('campaign_predictions.success_probability', '<', 0.4)
        .select([
          'campaign_predictions.campaign_id',
          'campaign_predictions.success_probability',
          'campaign_predictions.pace_score',
          'cam.name',
        ])
        .execute()
        .catch(() => []);

      for (const c of atRiskCampaigns) {
        const campaign = c as any;
        nudges.push({
          id: `campaign-risk-${campaign.campaignId ?? campaign.campaign_id}`,
          type: 'campaign_at_risk',
          severity: 'warning',
          title: `${campaign.name} may not reach its goal`,
          description: `Success probability: ${Math.round((campaign.successProbability ?? campaign.success_probability) * 100)}%. Pace score: ${((campaign.paceScore ?? campaign.pace_score) * 100).toFixed(0)}%.`,
          entityType: 'campaign',
          entityId: campaign.campaignId ?? campaign.campaign_id,
          suggestedAction: {
            label: 'View campaign',
            action: 'navigate',
            params: { href: `/dashboard/campaigns/${campaign.campaignId ?? campaign.campaign_id}` },
          },
        });
      }

      const upgradeOpps = await (db.selectFrom('donor_scores' as any) as any)
        .innerJoin('contacts as c' as any, (join: any) =>
          join.onRef('c.id', '=', 'donor_scores.contact_id')
        )
        .where('donor_scores.organization_id', '=', organizationId)
        .where('donor_scores.upgrade_likelihood', '>', 0.6)
        .select([
          'donor_scores.contact_id',
          'donor_scores.upgrade_likelihood',
          'donor_scores.giving_capacity',
          'c.first_name',
          'c.last_name',
        ])
        .orderBy('donor_scores.upgrade_likelihood', 'desc')
        .limit(3)
        .execute()
        .catch(() => []);

      for (const d of upgradeOpps) {
        const donor = d as any;
        nudges.push({
          id: `upgrade-${donor.contactId ?? donor.contact_id}`,
          type: 'upgrade_opportunity',
          severity: 'opportunity',
          title: `${donor.firstName ?? donor.first_name} ${donor.lastName ?? donor.last_name} likely to upgrade`,
          description: `Upgrade likelihood: ${Math.round((donor.upgradeLikelihood ?? donor.upgrade_likelihood) * 100)}%. Estimated capacity: $${(Number(donor.givingCapacity ?? donor.giving_capacity) / 100).toLocaleString()}.`,
          entityType: 'donor',
          entityId: donor.contactId ?? donor.contact_id,
          suggestedAction: {
            label: 'View donor',
            action: 'navigate',
            params: { href: `/dashboard/donors/${donor.contactId ?? donor.contact_id}` },
          },
        });
      }

      return {
        greeting,
        highlights,
        nudges: nudges.slice(0, 12),
        generatedAt: now.toISOString(),
      };
    },
    300
  ); // 5 min cache
}

// ---- Helpers ----

async function getDonationStats(orgId: string, from: Date, to: Date) {
  const result = await (db.selectFrom('donations' as any) as any)
    .where('organization_id', '=', orgId)
    .where('created_at', '>=', from)
    .where('created_at', '<', to)
    .select([sql`coalesce(sum(amount), 0)`.as('total'), sql`count(*)`.as('count')])
    .executeTakeFirst();
  return { total: Number(result?.total ?? 0), count: Number(result?.count ?? 0) };
}

async function getNewDonors(orgId: string, since: Date): Promise<number> {
  const result = await (db.selectFrom('contacts' as any) as any)
    .where('organization_id', '=', orgId)
    .where('created_at', '>=', since)
    .where('total_gifts', '>', 0)
    .where('deleted_at', 'is', null)
    .select(sql`count(*)`.as('count'))
    .executeTakeFirst();
  return Number(result?.count ?? 0);
}

async function getLapsingDonors(orgId: string) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 60);
  return (db.selectFrom('contacts' as any) as any)
    .where('organization_id', '=', orgId)
    .where('donor_status', '=', 'active')
    .where('last_gift_date', '<', cutoff)
    .where('total_gifts', '>=', 2)
    .where('deleted_at', 'is', null)
    .select(['id', 'first_name', 'last_name', 'total_given', 'last_gift_date'])
    .orderBy('total_given', 'desc')
    .limit(20)
    .execute();
}

async function getEndingSoonCampaigns(orgId: string) {
  const now = new Date();
  const soon = new Date();
  soon.setDate(soon.getDate() + 7);
  return (db.selectFrom('campaigns' as any) as any)
    .where('organization_id', '=', orgId)
    .where('status', '=', 'active')
    .where('end_date', '>=', now)
    .where('end_date', '<=', soon)
    .select([
      'id',
      'name',
      'goal_amount',
      'raised_amount',
      sql`extract(day from end_date - now())::int`.as('daysLeft'),
    ])
    .execute()
    .catch(() => []);
}

async function getLargeDonations(orgId: string, since: Date) {
  return (
    db
      .selectFrom('donations as d' as any)
      .innerJoin('contacts as c' as any, (join: any) =>
        join.onRef('c.id', '=', 'd.contact_id')
      ) as any
  )
    .where('d.organization_id', '=', orgId)
    .where('d.created_at', '>=', since)
    .where('d.amount', '>', 50000) // > $500
    .select([
      'd.id',
      'd.amount',
      'd.contact_id',
      'c.first_name',
      'c.last_name',
      sql`case when c.total_gifts > 1 then c.total_given / c.total_gifts else null end`.as(
        'avgGift'
      ),
    ])
    .orderBy('d.amount', 'desc')
    .limit(5)
    .execute()
    .catch(() => []);
}

async function getOverdueThankYous(orgId: string) {
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);

  // Donations in last 7 days from donors who haven't received a communication since the donation
  return (
    (
      db
        .selectFrom('donations as d' as any)
        .innerJoin('contacts as c' as any, (join: any) =>
          join.onRef('c.id', '=', 'd.contact_id')
        ) as any
    ).leftJoin('communications as cm' as any, (join: any) =>
      join
        .onRef('cm.organization_id', '=', 'd.organization_id')
        .on('cm.created_at', '>', sql`d.created_at`)
    ) as any
  )
    .where('d.organization_id', '=', orgId)
    .where('d.created_at', '>=', weekAgo)
    .where('cm.id', 'is', null)
    .select(['d.id', 'd.amount', 'd.contact_id', 'c.first_name', 'c.last_name'])
    .orderBy('d.amount', 'desc')
    .limit(10)
    .execute()
    .catch(() => []);
}
