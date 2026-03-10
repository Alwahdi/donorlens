import { db } from '../../infrastructure/database/kysely.js';
import { sql } from 'kysely';
import { cache } from '../../infrastructure/cache/redis.js';
import type { ContextualInsight } from './types.js';

export async function getDonorInsights(
  organizationId: string,
  donorId: string
): Promise<ContextualInsight[]> {
  const cacheKey = `ctx:donor:${donorId}`;

  return cache.getOrSet(
    cacheKey,
    async () => {
      const insights: ContextualInsight[] = [];

      const donor = await (db.selectFrom('contacts' as any) as any)
        .where('id', '=', donorId)
        .where('organization_id', '=', organizationId)
        .selectAll()
        .executeTakeFirst();

      if (!donor) return insights;

      const d = donor as any;
      const totalGiven = Number(d.totalGiven ?? d.total_given ?? 0);
      const totalGifts = Number(d.totalGifts ?? d.total_gifts ?? 0);
      const lastGift = d.lastGiftDate ?? d.last_gift_date;
      const avgGift = totalGifts > 0 ? totalGiven / totalGifts : 0;

      // Lapsing risk
      if (lastGift) {
        const daysSinceGift = Math.floor(
          (Date.now() - new Date(lastGift).getTime()) / (1000 * 60 * 60 * 24)
        );
        if (daysSinceGift > 90 && totalGifts >= 2) {
          insights.push({
            type: 'lapsing_risk',
            title: 'At risk of lapsing',
            description: `Last gift was ${daysSinceGift} days ago. This donor has given ${totalGifts} times — consider a re-engagement outreach.`,
            severity: daysSinceGift > 180 ? 'warning' : 'info',
            suggestedAction: {
              label: 'Draft re-engagement email',
              action: 'stream_prompt',
              params: {
                prompt: `Draft a re-engagement email for this donor who last gave ${daysSinceGift} days ago`,
              },
            },
            confidence: 0.85,
          });
        }
      }

      // Upgrade candidate
      if (totalGifts >= 3) {
        const recentDonations = await (db.selectFrom('donations' as any) as any)
          .where('contact_id', '=', donorId)
          .where('organization_id', '=', organizationId)
          .orderBy('created_at', 'desc')
          .select(['amount', 'created_at'])
          .limit(5)
          .execute();

        if (recentDonations.length >= 3) {
          const recent3 = recentDonations.slice(0, 3).map((d: any) => Number(d.amount));
          const recentAvg = recent3.reduce((a: number, b: number) => a + b, 0) / recent3.length;
          if (recentAvg > avgGift * 1.3) {
            insights.push({
              type: 'upgrade_candidate',
              title: 'Giving is trending up',
              description: `Recent average ($${(recentAvg / 100).toFixed(0)}) is ${Math.round((recentAvg / avgGift - 1) * 100)}% higher than lifetime average. Consider a higher ask.`,
              severity: 'opportunity',
              suggestedAction: {
                label: 'Suggest upgrade ask',
                action: 'stream_prompt',
                params: {
                  prompt: `This donor's giving is trending up. Suggest an appropriate upgrade ask amount and a cultivation strategy.`,
                },
              },
              confidence: 0.75,
            });
          }
        }
      }

      // Milestone approaching
      const milestones = [10000, 25000, 50000, 100000, 250000, 500000];
      const nextMilestone = milestones.find((m) => totalGiven > m * 0.8 && totalGiven < m);
      if (nextMilestone) {
        const remaining = nextMilestone - totalGiven;
        insights.push({
          type: 'milestone',
          title: `$${(nextMilestone / 100).toLocaleString()} milestone approaching`,
          description: `Only $${(remaining / 100).toLocaleString()} away. A personal note from leadership could be meaningful.`,
          severity: 'opportunity',
          suggestedAction: {
            label: 'Draft milestone acknowledgment',
            action: 'stream_prompt',
            params: {
              prompt: `Draft a personal milestone acknowledgment for this donor approaching $${(nextMilestone / 100).toLocaleString()} in total giving`,
            },
          },
          confidence: 0.9,
        });
      }

      return insights;
    },
    180
  ); // 3 min cache
}

export async function getCampaignInsights(
  organizationId: string,
  campaignId: string
): Promise<ContextualInsight[]> {
  const cacheKey = `ctx:campaign:${campaignId}`;

  return cache.getOrSet(
    cacheKey,
    async () => {
      const insights: ContextualInsight[] = [];

      const campaign = await (db.selectFrom('campaigns' as any) as any)
        .where('id', '=', campaignId)
        .where('organization_id', '=', organizationId)
        .selectAll()
        .executeTakeFirst();

      if (!campaign) return insights;

      const c = campaign as any;
      const goalAmount = Number(c.goalAmount ?? c.goal_amount ?? 0);
      const raisedAmount = Number(c.raisedAmount ?? c.raised_amount ?? 0);
      const progress = goalAmount > 0 ? raisedAmount / goalAmount : 0;
      const endDate = c.endDate ?? c.end_date;
      const startDate = c.startDate ?? c.start_date;

      // Pace analysis
      if (endDate && startDate && goalAmount > 0) {
        const totalDays =
          (new Date(endDate).getTime() - new Date(startDate).getTime()) / (1000 * 60 * 60 * 24);
        const elapsedDays = (Date.now() - new Date(startDate).getTime()) / (1000 * 60 * 60 * 24);
        const expectedProgress = totalDays > 0 ? elapsedDays / totalDays : 0;

        if (progress < expectedProgress * 0.7 && elapsedDays > 7) {
          insights.push({
            type: 'behind_pace',
            title: 'Behind fundraising pace',
            description: `At ${Math.round(progress * 100)}% of goal with ${Math.round((1 - expectedProgress) * 100)}% of time remaining. Consider a push.`,
            severity: 'warning',
            suggestedAction: {
              label: 'Get campaign recommendations',
              action: 'stream_prompt',
              params: {
                prompt:
                  'This campaign is behind pace. Suggest strategies to accelerate fundraising.',
              },
            },
            confidence: 0.8,
          });
        } else if (progress > expectedProgress * 1.3) {
          insights.push({
            type: 'ahead_of_pace',
            title: 'Ahead of fundraising pace',
            description: `At ${Math.round(progress * 100)}% of goal with plenty of time remaining. Consider raising the goal.`,
            severity: 'opportunity',
            suggestedAction: {
              label: 'Analyze stretch goal',
              action: 'stream_prompt',
              params: {
                prompt:
                  'This campaign is ahead of pace. Should we set a stretch goal? Analyze the data.',
              },
            },
            confidence: 0.7,
          });
        }
      }

      // Donor concentration risk
      const topDonors = await (db.selectFrom('donations' as any) as any)
        .where('organization_id', '=', organizationId)
        .where('campaign_id', '=', campaignId)
        .select(['contact_id', sql`sum(amount)`.as('total')])
        .groupBy('contact_id')
        .orderBy('total', 'desc')
        .limit(3)
        .execute();

      if (topDonors.length > 0 && raisedAmount > 0) {
        const top3Total = topDonors.reduce((s: number, d: any) => s + Number(d.total), 0);
        const concentration = top3Total / raisedAmount;
        if (concentration > 0.5) {
          insights.push({
            type: 'donor_concentration',
            title: 'High donor concentration',
            description: `Top ${topDonors.length} donors account for ${Math.round(concentration * 100)}% of funds. Diversify the donor base to reduce risk.`,
            severity: 'warning',
            suggestedAction: {
              label: 'Find new prospects',
              action: 'stream_prompt',
              params: {
                prompt:
                  'This campaign has high donor concentration. Help me find new prospects who might be interested.',
              },
            },
            confidence: 0.75,
          });
        }
      }

      return insights;
    },
    180
  );
}
