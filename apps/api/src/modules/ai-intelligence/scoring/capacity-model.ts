import { db } from '../../../infrastructure/database/kysely.js';
import { sql } from 'kysely';

interface CapacityResult {
  contactId: string;
  givingCapacity: number;
  upgradeLikelihood: number;
  factors: {
    avgGift: number;
    trendMultiplier: number;
    engagementModifier: number;
    recentAvg: number;
    priorAvg: number;
  };
}

export async function computeGivingCapacity(orgId: string): Promise<CapacityResult[]> {
  const now = new Date();
  const sixMonthsAgo = new Date(now);
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
  const twelveMonthsAgo = new Date(now);
  twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 12);

  const donors = await (db.selectFrom('contacts' as any) as any)
    .where('organization_id', '=', orgId)
    .where('total_gifts', '>', 0)
    .where('deleted_at', 'is', null)
    .select(['id', 'total_gifts', 'total_given'])
    .execute();

  if (donors.length === 0) return [];

  const donorIds = donors.map((d: any) => d.id);

  const recentStats = await (db.selectFrom('donations' as any) as any)
    .where('organization_id', '=', orgId)
    .where('contact_id', 'in', donorIds)
    .where('created_at', '>=', sixMonthsAgo)
    .groupBy('contact_id')
    .select([
      'contact_id',
      sql`coalesce(avg(amount), 0)`.as('avg_amount'),
      sql`count(*)`.as('gift_count'),
    ])
    .execute();

  const priorStats = await (db.selectFrom('donations' as any) as any)
    .where('organization_id', '=', orgId)
    .where('contact_id', 'in', donorIds)
    .where('created_at', '>=', twelveMonthsAgo)
    .where('created_at', '<', sixMonthsAgo)
    .groupBy('contact_id')
    .select([
      'contact_id',
      sql`coalesce(avg(amount), 0)`.as('avg_amount'),
      sql`count(*)`.as('gift_count'),
    ])
    .execute();

  const recentMap = new Map<string, { avg: number; count: number }>();
  for (const r of recentStats) {
    const id = (r as any).contactId ?? (r as any).contact_id;
    recentMap.set(id, {
      avg: Number((r as any).avgAmount ?? (r as any).avg_amount ?? 0),
      count: Number((r as any).giftCount ?? (r as any).gift_count ?? 0),
    });
  }

  const priorMap = new Map<string, { avg: number; count: number }>();
  for (const r of priorStats) {
    const id = (r as any).contactId ?? (r as any).contact_id;
    priorMap.set(id, {
      avg: Number((r as any).avgAmount ?? (r as any).avg_amount ?? 0),
      count: Number((r as any).giftCount ?? (r as any).gift_count ?? 0),
    });
  }

  return donors.map((d: any) => {
    const totalGifts = Number(d.totalGifts ?? d.total_gifts ?? 1);
    const totalGiven = Number(d.totalGiven ?? d.total_given ?? 0);
    const avgGift = totalGifts > 0 ? totalGiven / totalGifts : 0;

    const recent = recentMap.get(d.id);
    const prior = priorMap.get(d.id);

    const recentAvg = recent?.avg ?? 0;
    const priorAvg = prior?.avg ?? 0;

    let trendMultiplier = 1.0;
    if (priorAvg > 0 && recentAvg > 0) {
      trendMultiplier = Math.min(2.0, Math.max(0.5, recentAvg / priorAvg));
    }

    const recentCount = recent?.count ?? 0;
    const engagementModifier = Math.min(1.5, 1.0 + recentCount * 0.1);

    const givingCapacity = Math.round(avgGift * trendMultiplier * engagementModifier * 100) / 100;

    let upgradeLikelihood = 0;
    if (trendMultiplier > 1.1 && recentCount >= 2) {
      upgradeLikelihood = Math.min(1, (trendMultiplier - 1) * 0.5 + recentCount * 0.05);
    }
    upgradeLikelihood = Math.round(upgradeLikelihood * 10000) / 10000;

    return {
      contactId: d.id,
      givingCapacity,
      upgradeLikelihood,
      factors: {
        avgGift,
        trendMultiplier: Math.round(trendMultiplier * 100) / 100,
        engagementModifier: Math.round(engagementModifier * 100) / 100,
        recentAvg,
        priorAvg,
      },
    };
  });
}
