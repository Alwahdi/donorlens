import { db } from '../../database/kysely.js';
import { signalRepository } from '../repositories/signal.repository.js';
import { registerSignalComputer } from './signal-computer.js';
import type { SignalComputer, UpsertSignalDto } from '../types.js';

const SIGNAL_NAME = 'upgrade_potential' as const;

function computeUpgradePotential(
  givingTrend: number,
  engagementScore: number,
  totalGifts: number,
  avgGift: number
): number {
  // givingTrend: positive means increasing gift amounts
  const trendFactor = givingTrend > 0 ? Math.min(givingTrend * 0.3, 0.3) : 0;
  // engagement cross-signal (normalized to 0-0.3)
  const engagementFactor = Math.min(engagementScore / 10 * 0.3, 0.3);
  // consistency: more gifts = more predictable = more upgradeable
  const consistencyFactor = Math.min(totalGifts / 20, 0.2);
  // room to grow: lower average gifts = more room
  const roomFactor = avgGift < 100 ? 0.2 : avgGift < 500 ? 0.1 : 0;

  const potential = Math.round((trendFactor + engagementFactor + consistencyFactor + roomFactor) * 1000) / 1000;
  return Math.min(potential, 1);
}

const upgradePotentialComputer: SignalComputer = {
  name: SIGNAL_NAME,
  entityType: 'person',

  async compute(organizationId: string, entityId: string): Promise<UpsertSignalDto | null> {
    const contact = await db
      .selectFrom('contacts')
      .select(['id', 'total_given', 'total_gifts'])
      .where('organization_id', '=', organizationId)
      .where('id', '=', entityId)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();

    if (!contact) return null;

    const totalGifts = Number((contact as any).totalGifts ?? (contact as any).total_gifts ?? 0);
    const totalGiven = Number((contact as any).totalGiven ?? (contact as any).total_given ?? 0);

    if (totalGifts < 2) return null;

    const avgGift = totalGiven / totalGifts;

    // Check engagement signal
    const engagementSignals = await signalRepository.getSignalsForEntity(organizationId, 'person', entityId);
    const engagementSignal = engagementSignals.find(
      (s) => ((s as any).signalName ?? (s as any).signal_name) === 'engagement_score'
    );
    const engagementScore = engagementSignal
      ? Number((engagementSignal as any).signalValue ?? (engagementSignal as any).signal_value ?? 0)
      : 0;

    // Simple trend: compare last gift to average
    const recentDonations = await db
      .selectFrom('donations')
      .select('amount')
      .where('organization_id', '=', organizationId)
      .where('contact_id', '=', entityId)
      .orderBy('created_at', 'desc')
      .limit(5)
      .execute();

    let givingTrend = 0;
    if (recentDonations.length >= 2) {
      const recentAvg = recentDonations.slice(0, Math.ceil(recentDonations.length / 2))
        .reduce((sum, d) => sum + Number(d.amount), 0) / Math.ceil(recentDonations.length / 2);
      givingTrend = avgGift > 0 ? (recentAvg - avgGift) / avgGift : 0;
    }

    const potential = computeUpgradePotential(givingTrend, engagementScore, totalGifts, avgGift);

    return {
      organizationId,
      entityType: 'person',
      entityId,
      signalName: SIGNAL_NAME,
      signalValue: potential,
      signalMetadata: { givingTrend: Math.round(givingTrend * 100) / 100, engagementScore, avgGift: Math.round(avgGift), totalGifts },
    };
  },

  async computeBatch(organizationId: string): Promise<UpsertSignalDto[]> {
    const contacts = await db
      .selectFrom('contacts')
      .select(['id', 'total_given', 'total_gifts'])
      .where('organization_id', '=', organizationId)
      .where('deleted_at', 'is', null)
      .where('total_gifts', '>=', 2)
      .execute();

    const results: UpsertSignalDto[] = [];
    for (const contact of contacts) {
      const result = await this.compute(organizationId, contact.id);
      if (result) results.push(result);
    }

    return results;
  },
};

registerSignalComputer(upgradePotentialComputer);
