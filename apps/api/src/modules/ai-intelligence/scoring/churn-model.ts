import { db } from '../../../infrastructure/database/kysely.js';
import { sql } from 'kysely';

interface ChurnResult {
  contactId: string;
  churnRisk: number;
  factors: {
    recency: number;
    frequency: number;
    monetary: number;
    daysSinceLastGift: number;
  };
}

export async function computeChurnRisk(orgId: string): Promise<ChurnResult[]> {
  const donors = await (db.selectFrom('contacts' as any) as any)
    .where('organization_id', '=', orgId)
    .where('donor_status', 'in', ['active', 'lapsed'])
    .where('total_gifts', '>', 0)
    .where('deleted_at', 'is', null)
    .select(['id', 'total_gifts', 'total_given', 'last_gift_date'])
    .execute();

  const now = Date.now();
  const THRESHOLD = 90;
  const K = 0.05;

  return donors.map((d: any) => {
    const lastGift = d.lastGiftDate ?? d.last_gift_date;
    const daysSinceLastGift = lastGift
      ? Math.floor((now - new Date(lastGift).getTime()) / 86_400_000)
      : 365;
    const frequency = Number(d.totalGifts ?? d.total_gifts ?? 0);
    const monetary = Number(d.totalGiven ?? d.total_given ?? 0);

    let churnRisk = 1 / (1 + Math.exp(-K * (daysSinceLastGift - THRESHOLD)));
    churnRisk *= Math.max(0.3, 1 - Math.log2(Math.max(frequency, 1)) * 0.15);
    churnRisk = Math.min(1, Math.max(0, churnRisk));

    return {
      contactId: d.id,
      churnRisk: Math.round(churnRisk * 10000) / 10000,
      factors: {
        recency: daysSinceLastGift,
        frequency,
        monetary,
        daysSinceLastGift,
      },
    };
  });
}
