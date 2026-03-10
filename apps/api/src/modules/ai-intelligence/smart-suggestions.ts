import { db } from '../../infrastructure/database/kysely.js';
import { sql } from 'kysely';
import { cache } from '../../infrastructure/cache/redis.js';
import type { SmartSuggestion } from './types.js';

export async function getSegmentSuggestions(organizationId: string): Promise<SmartSuggestion[]> {
  const cacheKey = `suggest:segment:${organizationId}`;

  return cache.getOrSet(
    cacheKey,
    async () => {
      const suggestions: SmartSuggestion[] = [];

      // 1. High-value donors
      const highValueCount = await (db.selectFrom('contacts' as any) as any)
        .where('organization_id', '=', organizationId)
        .where('total_given', '>', 50000) // $500+
        .where('deleted_at', 'is', null)
        .select(sql`count(*)`.as('count'))
        .executeTakeFirst();

      const hvCount = Number(highValueCount?.count ?? 0);
      if (hvCount > 0) {
        suggestions.push({
          id: 'seg-high-value',
          type: 'segment_rule',
          title: 'High-value donors ($500+)',
          description: `${hvCount} donors who have given $500 or more in total`,
          data: {
            rules: [{ field: 'total_given', operator: 'gt', value: 50000 }],
            name: 'High-Value Donors',
          },
          confidence: 0.9,
          context: 'segment_builder',
        });
      }

      // 2. Lapsing donors
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - 90);
      const lapsingCount = await (db.selectFrom('contacts' as any) as any)
        .where('organization_id', '=', organizationId)
        .where('donor_status', '=', 'active')
        .where('last_gift_date', '<', cutoff)
        .where('total_gifts', '>=', 2)
        .where('deleted_at', 'is', null)
        .select(sql`count(*)`.as('count'))
        .executeTakeFirst();

      const lCount = Number(lapsingCount?.count ?? 0);
      if (lCount > 0) {
        suggestions.push({
          id: 'seg-lapsing',
          type: 'segment_rule',
          title: 'At-risk donors (90+ days)',
          description: `${lCount} active donors who haven't given in 90+ days`,
          data: {
            rules: [
              { field: 'donor_status', operator: 'eq', value: 'active' },
              {
                field: 'last_gift_date',
                operator: 'lt',
                value: cutoff.toISOString().split('T')[0],
              },
              { field: 'total_gifts', operator: 'gte', value: 2 },
            ],
            name: 'At-Risk Donors',
          },
          confidence: 0.85,
          context: 'segment_builder',
        });
      }

      // 3. New donors this month
      const monthStart = new Date();
      monthStart.setDate(1);
      const newCount = await (db.selectFrom('contacts' as any) as any)
        .where('organization_id', '=', organizationId)
        .where('created_at', '>=', monthStart)
        .where('total_gifts', '=', 1)
        .where('deleted_at', 'is', null)
        .select(sql`count(*)`.as('count'))
        .executeTakeFirst();

      const nCount = Number(newCount?.count ?? 0);
      if (nCount > 0) {
        suggestions.push({
          id: 'seg-new-donors',
          type: 'segment_rule',
          title: 'First-time donors this month',
          description: `${nCount} donors who gave their first gift this month`,
          data: {
            rules: [
              { field: 'total_gifts', operator: 'eq', value: 1 },
              {
                field: 'created_at',
                operator: 'gte',
                value: monthStart.toISOString().split('T')[0],
              },
            ],
            name: 'New Donors This Month',
          },
          confidence: 0.9,
          context: 'segment_builder',
        });
      }

      // 4. Recurring donors
      const recurringCount = await (db.selectFrom('contacts' as any) as any)
        .where('organization_id', '=', organizationId)
        .where('total_gifts', '>=', 3)
        .where('donor_status', '=', 'active')
        .where('deleted_at', 'is', null)
        .select(sql`count(*)`.as('count'))
        .executeTakeFirst();

      const rCount = Number(recurringCount?.count ?? 0);
      if (rCount > 0) {
        suggestions.push({
          id: 'seg-recurring',
          type: 'segment_rule',
          title: 'Loyal repeat donors (3+ gifts)',
          description: `${rCount} active donors with 3 or more gifts`,
          data: {
            rules: [
              { field: 'total_gifts', operator: 'gte', value: 3 },
              { field: 'donor_status', operator: 'eq', value: 'active' },
            ],
            name: 'Loyal Repeat Donors',
          },
          confidence: 0.85,
          context: 'segment_builder',
        });
      }

      return suggestions;
    },
    600
  ); // 10 min cache
}

export async function getEmailSuggestions(
  organizationId: string,
  context?: { campaignId?: string; segmentId?: string }
): Promise<SmartSuggestion[]> {
  const suggestions: SmartSuggestion[] = [];

  // Subject line suggestions based on context
  if (context?.campaignId) {
    const campaign = await (db.selectFrom('campaigns' as any) as any)
      .where('id', '=', context.campaignId)
      .where('organization_id', '=', organizationId)
      .select(['name', 'type'])
      .executeTakeFirst();

    if (campaign) {
      const c = campaign as any;
      suggestions.push(
        {
          id: 'email-campaign-update',
          type: 'email_subject',
          title: `${c.name} — Your impact in action`,
          description: 'Campaign update with impact framing',
          data: { subject: `${c.name} — Your impact in action` },
          confidence: 0.7,
          context: 'email_composer',
        },
        {
          id: 'email-campaign-milestone',
          type: 'email_subject',
          title: `We're so close — ${c.name} needs you`,
          description: 'Urgency-based campaign appeal',
          data: { subject: `We're so close — ${c.name} needs you` },
          confidence: 0.65,
          context: 'email_composer',
        }
      );
    }
  }

  // Generic high-performing templates
  suggestions.push(
    {
      id: 'email-thankyou',
      type: 'email_template',
      title: 'Personal thank-you',
      description: 'Gratitude-focused email template',
      data: { template: 'thankyou' },
      confidence: 0.8,
      context: 'email_composer',
    },
    {
      id: 'email-impact',
      type: 'email_template',
      title: 'Impact report',
      description: 'Show donors what their gifts accomplished',
      data: { template: 'impact_report' },
      confidence: 0.75,
      context: 'email_composer',
    }
  );

  return suggestions;
}

export async function getCampaignGoalSuggestion(
  organizationId: string
): Promise<SmartSuggestion | null> {
  const cacheKey = `suggest:campaign-goal:${organizationId}`;

  return cache.getOrSet(
    cacheKey,
    async () => {
      // Look at past campaign performance to suggest a goal
      const pastCampaigns = await (db.selectFrom('campaigns' as any) as any)
        .where('organization_id', '=', organizationId)
        .where('status', 'in', ['completed', 'active'])
        .where('goal_amount', '>', 0)
        .select(['goal_amount', 'raised_amount'])
        .orderBy('created_at', 'desc')
        .limit(10)
        .execute();

      if (pastCampaigns.length === 0) return null;

      const avgGoal =
        pastCampaigns.reduce(
          (s: number, c: any) => s + Number(c.goalAmount ?? c.goal_amount ?? 0),
          0
        ) / pastCampaigns.length;
      const avgRaised =
        pastCampaigns.reduce(
          (s: number, c: any) => s + Number(c.raisedAmount ?? c.raised_amount ?? 0),
          0
        ) / pastCampaigns.length;
      const avgCompletion = avgGoal > 0 ? avgRaised / avgGoal : 0;

      // Suggest a goal slightly above average if orgs typically hit their goals
      const suggestedGoal =
        avgCompletion > 0.8
          ? Math.round((avgRaised * 1.15) / 100) * 100 // round to nearest $1
          : Math.round(avgRaised / 100) * 100;

      return {
        id: 'campaign-goal',
        type: 'campaign_goal',
        title: `Suggested goal: $${(suggestedGoal / 100).toLocaleString()}`,
        description: `Based on ${pastCampaigns.length} past campaigns (avg raised: $${(avgRaised / 100).toLocaleString()}, avg completion: ${Math.round(avgCompletion * 100)}%)`,
        data: { suggestedGoal, avgRaised, avgCompletion, pastCampaignCount: pastCampaigns.length },
        confidence: pastCampaigns.length >= 3 ? 0.8 : 0.5,
        context: 'campaign_wizard',
      } as SmartSuggestion;
    },
    600
  );
}
