import { sql } from 'kysely';
import { db } from '../../database/kysely.js';
import { registerSignalComputer } from './signal-computer.js';
import type { SignalComputer, UpsertSignalDto } from '../types.js';

const SIGNAL_NAME = 'campaign_velocity' as const;

const campaignVelocityComputer: SignalComputer = {
  name: SIGNAL_NAME,
  entityType: 'campaign',

  async compute(organizationId: string, entityId: string): Promise<UpsertSignalDto | null> {
    const campaign = await db
      .selectFrom('campaigns')
      .select(['id', 'start_date', 'created_at'])
      .where('organization_id', '=', organizationId)
      .where('id', '=', entityId)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();

    if (!campaign) return null;

    const startDate = (campaign as any).startDate ?? (campaign as any).start_date ?? (campaign as any).createdAt ?? (campaign as any).created_at;
    const daysSinceStart = Math.max(1, Math.floor((Date.now() - new Date(startDate).getTime()) / 86400000));

    const countResult = await db
      .selectFrom('donations')
      .select(sql<number>`count(*)::int`.as('count'))
      .where('organization_id', '=', organizationId)
      .where('campaign_id', '=', entityId)
      .executeTakeFirstOrThrow();

    const velocity = Math.round((countResult.count / daysSinceStart) * 1000) / 1000;

    return {
      organizationId,
      entityType: 'campaign',
      entityId,
      signalName: SIGNAL_NAME,
      signalValue: velocity,
      signalMetadata: { donationCount: countResult.count, daysSinceStart },
    };
  },

  async computeBatch(organizationId: string): Promise<UpsertSignalDto[]> {
    const campaigns = await db
      .selectFrom('campaigns')
      .select(['id', 'start_date', 'created_at'])
      .where('organization_id', '=', organizationId)
      .where('deleted_at', 'is', null)
      .execute();

    if (campaigns.length === 0) return [];

    const ids = campaigns.map((c) => c.id);

    const donationCounts = await db
      .selectFrom('donations')
      .select(['campaign_id', sql<number>`count(*)::int`.as('count')])
      .where('organization_id', '=', organizationId)
      .where('campaign_id', 'in', ids)
      .groupBy('campaign_id')
      .execute();

    const countMap = new Map(donationCounts.map((r) => [
      (r as any).campaignId ?? (r as any).campaign_id,
      r.count,
    ]));

    const results: UpsertSignalDto[] = [];
    for (const c of campaigns) {
      const startDate = (c as any).startDate ?? (c as any).start_date ?? (c as any).createdAt ?? (c as any).created_at;
      const daysSinceStart = Math.max(1, Math.floor((Date.now() - new Date(startDate).getTime()) / 86400000));
      const donationCount = countMap.get(c.id) ?? 0;
      const velocity = Math.round((donationCount / daysSinceStart) * 1000) / 1000;

      results.push({
        organizationId,
        entityType: 'campaign',
        entityId: c.id,
        signalName: SIGNAL_NAME,
        signalValue: velocity,
        signalMetadata: { donationCount, daysSinceStart },
      });
    }

    return results;
  },
};

registerSignalComputer(campaignVelocityComputer);
