import { db } from '../../database/kysely.js';
import { registerSignalComputer } from './signal-computer.js';
import type { SignalComputer, UpsertSignalDto } from '../types.js';

const SIGNAL_NAME = 'churn_risk' as const;

function computeChurnProbability(daysSinceLastGift: number, avgFrequencyDays: number): number {
  if (avgFrequencyDays <= 0) return 0.5;
  const ratio = daysSinceLastGift / avgFrequencyDays;
  // Sigmoid curve: risk rises sharply after 1.5x the average gap
  const risk = 1 / (1 + Math.exp(-2 * (ratio - 1.5)));
  return Math.round(risk * 1000) / 1000;
}

const churnRiskComputer: SignalComputer = {
  name: SIGNAL_NAME,
  entityType: 'person',

  async compute(organizationId: string, entityId: string): Promise<UpsertSignalDto | null> {
    const freq = await db
      .selectFrom('mv_giving_frequency')
      .select(['contact_id', 'total_gifts_ever', 'days_since_last_gift', 'most_recent_gift', 'years_active'])
      .where('organization_id', '=', organizationId)
      .where('contact_id', '=', entityId)
      .executeTakeFirst();

    if (!freq) return null;

    const totalGifts = Number((freq as any).totalGiftsEver ?? (freq as any).total_gifts_ever ?? 0);
    const daysSinceLastGift = Number((freq as any).daysSinceLastGift ?? (freq as any).days_since_last_gift ?? 999);
    const yearsActive = Number((freq as any).yearsActive ?? (freq as any).years_active ?? 1);

    if (totalGifts < 2) return null;

    const totalDays = yearsActive * 365;
    const avgFrequencyDays = totalGifts > 1 ? totalDays / (totalGifts - 1) : 365;

    const risk = computeChurnProbability(daysSinceLastGift, avgFrequencyDays);

    return {
      organizationId,
      entityType: 'person',
      entityId,
      signalName: SIGNAL_NAME,
      signalValue: risk,
      signalMetadata: { daysSinceLastGift, avgFrequencyDays: Math.round(avgFrequencyDays), totalGifts },
    };
  },

  async computeBatch(organizationId: string): Promise<UpsertSignalDto[]> {
    const donors = await db
      .selectFrom('mv_giving_frequency')
      .select(['contact_id', 'total_gifts_ever', 'days_since_last_gift', 'years_active'])
      .where('organization_id', '=', organizationId)
      .where('total_gifts_ever', '>=', 2)
      .execute();

    const results: UpsertSignalDto[] = [];
    for (const d of donors) {
      const totalGifts = Number((d as any).totalGiftsEver ?? (d as any).total_gifts_ever ?? 0);
      const daysSinceLastGift = Number((d as any).daysSinceLastGift ?? (d as any).days_since_last_gift ?? 999);
      const yearsActive = Number((d as any).yearsActive ?? (d as any).years_active ?? 1);

      const totalDays = yearsActive * 365;
      const avgFrequencyDays = totalGifts > 1 ? totalDays / (totalGifts - 1) : 365;

      const risk = computeChurnProbability(daysSinceLastGift, avgFrequencyDays);
      const contactId = (d as any).contactId ?? (d as any).contact_id;

      results.push({
        organizationId,
        entityType: 'person',
        entityId: contactId,
        signalName: SIGNAL_NAME,
        signalValue: risk,
        signalMetadata: { daysSinceLastGift, avgFrequencyDays: Math.round(avgFrequencyDays), totalGifts },
      });
    }

    return results;
  },
};

registerSignalComputer(churnRiskComputer);
