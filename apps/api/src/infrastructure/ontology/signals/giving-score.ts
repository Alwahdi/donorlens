import { sql } from 'kysely';
import { db } from '../../database/kysely.js';
import { registerSignalComputer } from './signal-computer.js';
import type { SignalComputer, UpsertSignalDto } from '../types.js';

const SIGNAL_NAME = 'giving_score' as const;

function computeRfmScore(recency: number, frequency: number, monetary: number): number {
  // Recency: days since last gift (lower = better)
  const rScore = recency <= 30 ? 10 : recency <= 90 ? 8 : recency <= 180 ? 6 : recency <= 365 ? 4 : 2;
  // Frequency: number of gifts
  const fScore = Math.min(frequency * 2, 10);
  // Monetary: total given (log scale)
  const mScore = monetary <= 0 ? 0 : Math.min(Math.log10(monetary) * 2.5, 10);

  return Math.round(((rScore * 0.35) + (fScore * 0.3) + (mScore * 0.35)) * 100) / 100;
}

const givingScoreComputer: SignalComputer = {
  name: SIGNAL_NAME,
  entityType: 'person',

  async compute(organizationId: string, entityId: string): Promise<UpsertSignalDto | null> {
    const contact = await db
      .selectFrom('contacts')
      .select(['id', 'total_given', 'total_gifts', 'last_gift_date'])
      .where('organization_id', '=', organizationId)
      .where('id', '=', entityId)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();

    if (!contact) return null;

    const totalGiven = Number((contact as any).totalGiven ?? (contact as any).total_given ?? 0);
    const totalGifts = Number((contact as any).totalGifts ?? (contact as any).total_gifts ?? 0);
    const lastGiftDate = (contact as any).lastGiftDate ?? (contact as any).last_gift_date;

    if (totalGifts === 0) return null;

    const daysSinceLastGift = lastGiftDate
      ? Math.floor((Date.now() - new Date(lastGiftDate).getTime()) / 86400000)
      : 999;

    const score = computeRfmScore(daysSinceLastGift, totalGifts, totalGiven);

    return {
      organizationId,
      entityType: 'person',
      entityId,
      signalName: SIGNAL_NAME,
      signalValue: score,
      signalMetadata: { recencyDays: daysSinceLastGift, frequency: totalGifts, monetary: totalGiven },
    };
  },

  async computeBatch(organizationId: string): Promise<UpsertSignalDto[]> {
    const contacts = await db
      .selectFrom('contacts')
      .select(['id', 'total_given', 'total_gifts', 'last_gift_date'])
      .where('organization_id', '=', organizationId)
      .where('deleted_at', 'is', null)
      .where('total_gifts', '>', 0)
      .execute();

    const results: UpsertSignalDto[] = [];
    for (const contact of contacts) {
      const totalGiven = Number((contact as any).totalGiven ?? (contact as any).total_given ?? 0);
      const totalGifts = Number((contact as any).totalGifts ?? (contact as any).total_gifts ?? 0);
      const lastGiftDate = (contact as any).lastGiftDate ?? (contact as any).last_gift_date;

      const daysSinceLastGift = lastGiftDate
        ? Math.floor((Date.now() - new Date(lastGiftDate).getTime()) / 86400000)
        : 999;

      const score = computeRfmScore(daysSinceLastGift, totalGifts, totalGiven);

      results.push({
        organizationId,
        entityType: 'person',
        entityId: contact.id,
        signalName: SIGNAL_NAME,
        signalValue: score,
        signalMetadata: { recencyDays: daysSinceLastGift, frequency: totalGifts, monetary: totalGiven },
      });
    }

    return results;
  },
};

registerSignalComputer(givingScoreComputer);
