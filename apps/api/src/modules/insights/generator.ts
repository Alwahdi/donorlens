import { db } from '../../infrastructure/database/kysely.js';
import { sql } from 'kysely';
import { anthropic } from '../../infrastructure/ai/providers/anthropic.js';
import { env } from '../../infrastructure/env.js';
import { insightRepository } from './repositories/insight.repository.js';
import { logger } from '../../infrastructure/observability/logger.js';
import type { InsightType, InsightSeverity } from './types.js';

interface RawInsight {
  type: InsightType;
  title: string;
  summary: string;
  severity: InsightSeverity;
  details: Record<string, any>;
  entity_type?: string | null;
  entity_id?: string | null;
}

export class InsightGenerator {
  private get aiEnabled(): boolean {
    return Boolean(env.ANTHROPIC_API_KEY) && !env.ANTHROPIC_API_KEY!.includes('your-');
  }

  async generateForOrg(organizationId: string): Promise<number> {
    const stats = await this.gatherOrgStats(organizationId);

    let insights: RawInsight[];

    if (this.aiEnabled) {
      try {
        insights = await this.generateWithAI(stats);
      } catch (err) {
        logger.warn({ err }, 'AI insight generation failed, falling back to rules');
        insights = this.generateRuleBased(stats);
      }
    } else {
      insights = this.generateRuleBased(stats);
    }

    let created = 0;
    for (const insight of insights) {
      await insightRepository.create({
        organization_id: organizationId,
        type: insight.type,
        title: insight.title,
        summary: insight.summary,
        details: insight.details,
        severity: insight.severity,
        entity_type: insight.entity_type ?? null,
        entity_id: insight.entity_id ?? null,
      });
      created++;
    }

    return created;
  }

  private async gatherOrgStats(organizationId: string) {
    const now = new Date();
    const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const twelveMonthsAgo = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());

    const [thisMonthDonations, lastMonthDonations, lapsedDonors, topDonors, recentDonations] =
      await Promise.all([
        this.getDonationTotal(organizationId, thisMonthStart, now),
        this.getDonationTotal(organizationId, lastMonthStart, thisMonthStart),
        this.getLapsedDonors(organizationId, twelveMonthsAgo),
        this.getTopDonors(organizationId),
        this.getRecentDonations(organizationId, 30),
      ]);

    return {
      thisMonthDonations,
      lastMonthDonations,
      lapsedDonors,
      topDonors,
      recentDonations,
      organizationId,
    };
  }

  private async getDonationTotal(orgId: string, from: Date, to: Date): Promise<number> {
    const result = await (db.selectFrom('donations' as any) as any)
      .where('organization_id', '=', orgId)
      .where('created_at', '>=', from)
      .where('created_at', '<', to)
      .select((eb: any) => eb.fn.coalesce(eb.fn.sum('amount'), sql`0`).as('total'))
      .executeTakeFirst();

    return Number(result?.total ?? 0);
  }

  private async getLapsedDonors(orgId: string, cutoffDate: Date) {
    const results = await (db.selectFrom('contacts' as any) as any)
      .where('organization_id', '=', orgId)
      .where('donor_status', '=', 'active')
      .where('last_gift_date', '<', cutoffDate)
      .where('deleted_at', 'is', null)
      .select(['id', 'first_name', 'last_name', 'email', 'total_given', 'last_gift_date'])
      .limit(50)
      .execute();

    return results;
  }

  private async getTopDonors(orgId: string) {
    const milestones = [1000, 2500, 5000, 10000, 25000, 50000, 100000];
    const results = await (db.selectFrom('contacts' as any) as any)
      .where('organization_id', '=', orgId)
      .where('total_given', '>', 0)
      .where('deleted_at', 'is', null)
      .select(['id', 'first_name', 'last_name', 'total_given'])
      .orderBy('total_given', 'desc')
      .limit(20)
      .execute();

    return (results as any[]).filter((d: any) => {
      const total = Number(d.totalGiven ?? d.total_given ?? 0);
      return milestones.some((m) => total > m * 0.8 && total < m);
    });
  }

  private async getRecentDonations(orgId: string, days: number) {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);

    const results = await (db.selectFrom('donations' as any) as any)
      .where('organization_id', '=', orgId)
      .where('created_at', '>=', cutoff)
      .select(['id', 'amount', 'created_at'])
      .orderBy('created_at', 'desc')
      .limit(100)
      .execute();

    return results;
  }

  private async generateWithAI(stats: any): Promise<RawInsight[]> {
    const prompt = `Analyze this nonprofit organization's donor data and generate actionable insights.

Data:
- This month donations total: $${(stats.thisMonthDonations / 100).toFixed(2)}
- Last month donations total: $${(stats.lastMonthDonations / 100).toFixed(2)}
- Lapsed donors (12+ months since last gift): ${stats.lapsedDonors.length}
- Top donors approaching milestones: ${stats.topDonors.length}
- Recent donations (30 days): ${stats.recentDonations.length}

Lapsed donor details (first 10):
${stats.lapsedDonors.slice(0, 10).map((d: any) => `- ${d.firstName ?? d.first_name} ${d.lastName ?? d.last_name}: $${Number(d.totalGiven ?? d.total_given ?? 0) / 100} total, last gift ${d.lastGiftDate ?? d.last_gift_date}`).join('\n')}

Milestone-approaching donors:
${stats.topDonors.map((d: any) => `- ${d.firstName ?? d.first_name} ${d.lastName ?? d.last_name}: $${Number(d.totalGiven ?? d.total_given ?? 0) / 100} total`).join('\n')}

Return a JSON array of insights. Each insight must have:
- type: one of "lapsed_donor", "upgrade_candidate", "anomaly", "engagement_drop", "milestone", "trend", "recommendation"
- title: short title (max 80 chars)
- summary: 1-2 sentence explanation
- severity: "info", "warning", "critical", or "positive"
- details: object with relevant data

Generate 3-8 insights. Return ONLY valid JSON array, no markdown.`;

    const response = await anthropic.complete({
      messages: [{ role: 'user', content: prompt }],
      system: 'You are a nonprofit fundraising analytics expert. Return only valid JSON arrays.',
      maxTokens: 2048,
      temperature: 0.3,
    });

    const cleaned = response.replace(/```json?\n?/g, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(cleaned);

    if (!Array.isArray(parsed)) {
      throw new Error('AI response is not an array');
    }

    return parsed.map((item: any) => ({
      type: item.type,
      title: String(item.title).slice(0, 80),
      summary: String(item.summary),
      severity: item.severity || 'info',
      details: item.details || {},
      entity_type: item.entity_type ?? null,
      entity_id: item.entity_id ?? null,
    }));
  }

  private generateRuleBased(stats: any): RawInsight[] {
    const insights: RawInsight[] = [];

    if (stats.lapsedDonors.length > 0) {
      insights.push({
        type: 'lapsed_donor',
        title: `${stats.lapsedDonors.length} lapsed donor${stats.lapsedDonors.length > 1 ? 's' : ''} detected`,
        summary: `${stats.lapsedDonors.length} donor(s) have not given in over 12 months. Consider a re-engagement campaign.`,
        severity: stats.lapsedDonors.length > 10 ? 'warning' : 'info',
        details: {
          count: stats.lapsedDonors.length,
          topLapsed: stats.lapsedDonors.slice(0, 5).map((d: any) => ({
            name: `${d.firstName ?? d.first_name} ${d.lastName ?? d.last_name}`,
            totalGiven: Number(d.totalGiven ?? d.total_given ?? 0),
          })),
        },
      });
    }

    if (stats.lastMonthDonations > 0) {
      const changePercent =
        ((stats.thisMonthDonations - stats.lastMonthDonations) / stats.lastMonthDonations) * 100;

      if (changePercent < -20) {
        insights.push({
          type: 'trend',
          title: 'Donation revenue dropped significantly',
          summary: `Donations are down ${Math.abs(changePercent).toFixed(0)}% compared to last month.`,
          severity: changePercent < -50 ? 'critical' : 'warning',
          details: {
            thisMonth: stats.thisMonthDonations,
            lastMonth: stats.lastMonthDonations,
            changePercent: Number(changePercent.toFixed(1)),
          },
        });
      } else if (changePercent > 20) {
        insights.push({
          type: 'trend',
          title: 'Donation revenue is growing',
          summary: `Donations are up ${changePercent.toFixed(0)}% compared to last month.`,
          severity: 'positive',
          details: {
            thisMonth: stats.thisMonthDonations,
            lastMonth: stats.lastMonthDonations,
            changePercent: Number(changePercent.toFixed(1)),
          },
        });
      }
    }

    if (stats.topDonors.length > 0) {
      for (const donor of stats.topDonors.slice(0, 3)) {
        const total = Number(donor.totalGiven ?? donor.total_given ?? 0);
        const milestones = [1000, 2500, 5000, 10000, 25000, 50000, 100000];
        const nextMilestone = milestones.find((m) => total < m && total > m * 0.8);
        if (nextMilestone) {
          insights.push({
            type: 'milestone',
            title: `${donor.firstName ?? donor.first_name} ${donor.lastName ?? donor.last_name} approaching $${(nextMilestone / 100).toLocaleString()} milestone`,
            summary: `This donor has given $${(total / 100).toFixed(2)} and is close to the $${(nextMilestone / 100).toLocaleString()} milestone.`,
            severity: 'positive',
            details: {
              currentTotal: total,
              nextMilestone,
              remaining: nextMilestone - total,
            },
            entity_type: 'contact',
            entity_id: donor.id,
          });
        }
      }
    }

    if (insights.length === 0) {
      insights.push({
        type: 'recommendation',
        title: 'No actionable insights at this time',
        summary: 'Your donor data looks stable. Continue monitoring for changes.',
        severity: 'info',
        details: {},
      });
    }

    return insights;
  }
}

export const insightGenerator = new InsightGenerator();
