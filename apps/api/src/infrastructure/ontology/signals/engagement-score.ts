import { sql } from 'kysely';
import { db } from '../../database/kysely.js';
import { registerSignalComputer } from './signal-computer.js';
import type { SignalComputer, UpsertSignalDto } from '../types.js';

const SIGNAL_NAME = 'engagement_score' as const;
const LOOKBACK_DAYS = 365;

function computeScore(interactions: number, eventsAttended: number, emailsOpened: number): number {
  const interactionScore = Math.min(interactions * 0.5, 4);
  const eventScore = Math.min(eventsAttended * 1.5, 3);
  const emailScore = Math.min(emailsOpened * 0.3, 3);
  return Math.round((interactionScore + eventScore + emailScore) * 100) / 100;
}

const engagementScoreComputer: SignalComputer = {
  name: SIGNAL_NAME,
  entityType: 'person',

  async compute(organizationId: string, entityId: string): Promise<UpsertSignalDto | null> {
    const cutoff = new Date(Date.now() - LOOKBACK_DAYS * 86400000);

    const [interactions, attendances, emailOpens] = await Promise.all([
      db.selectFrom('contact_interactions')
        .select(sql<number>`count(*)::int`.as('count'))
        .where('organization_id', '=', organizationId)
        .where('contact_id', '=', entityId)
        .where('occurred_at', '>=', cutoff)
        .executeTakeFirstOrThrow(),
      db.selectFrom('event_attendees')
        .select(sql<number>`count(*)::int`.as('count'))
        .where('contact_id', '=', entityId)
        .where('status', 'in', ['registered', 'checked_in'])
        .where('registration_date', '>=', cutoff)
        .executeTakeFirstOrThrow(),
      db.selectFrom('email_campaign_sends')
        .select(sql<number>`count(*)::int`.as('count'))
        .where('contact_id', '=', entityId)
        .where('opened_at', 'is not', null)
        .where('created_at', '>=', cutoff)
        .executeTakeFirstOrThrow(),
    ]);

    const score = computeScore(interactions.count, attendances.count, emailOpens.count);
    if (score === 0) return null;

    return {
      organizationId,
      entityType: 'person',
      entityId,
      signalName: SIGNAL_NAME,
      signalValue: score,
      signalMetadata: {
        interactions: interactions.count,
        eventsAttended: attendances.count,
        emailsOpened: emailOpens.count,
      },
    };
  },

  async computeBatch(organizationId: string): Promise<UpsertSignalDto[]> {
    const cutoff = new Date(Date.now() - LOOKBACK_DAYS * 86400000);

    const contacts = await db
      .selectFrom('contacts')
      .select('id')
      .where('organization_id', '=', organizationId)
      .where('deleted_at', 'is', null)
      .execute();

    const results: UpsertSignalDto[] = [];

    // Process in mini-batches to avoid overloading
    const BATCH = 100;
    for (let i = 0; i < contacts.length; i += BATCH) {
      const batch = contacts.slice(i, i + BATCH);
      const ids = batch.map((c) => c.id);

      const [interactionCounts, attendanceCounts, emailCounts] = await Promise.all([
        db.selectFrom('contact_interactions')
          .select(['contact_id', sql<number>`count(*)::int`.as('count')])
          .where('organization_id', '=', organizationId)
          .where('contact_id', 'in', ids)
          .where('occurred_at', '>=', cutoff)
          .groupBy('contact_id')
          .execute(),
        db.selectFrom('event_attendees')
          .select(['contact_id', sql<number>`count(*)::int`.as('count')])
          .where('contact_id', 'in', ids)
          .where('status', 'in', ['registered', 'checked_in'])
          .where('registration_date', '>=', cutoff)
          .groupBy('contact_id')
          .execute(),
        db.selectFrom('email_campaign_sends')
          .select(['contact_id', sql<number>`count(*)::int`.as('count')])
          .where('contact_id', 'in', ids)
          .where('opened_at', 'is not', null)
          .where('created_at', '>=', cutoff)
          .groupBy('contact_id')
          .execute(),
      ]);

      const iMap = new Map(interactionCounts.map((r) => [(r as any).contactId ?? (r as any).contact_id, r.count]));
      const aMap = new Map(attendanceCounts.map((r) => [(r as any).contactId ?? (r as any).contact_id, r.count]));
      const eMap = new Map(emailCounts.map((r) => [(r as any).contactId ?? (r as any).contact_id, r.count]));

      for (const c of batch) {
        const interactions = iMap.get(c.id) ?? 0;
        const attended = aMap.get(c.id) ?? 0;
        const opened = eMap.get(c.id) ?? 0;

        const score = computeScore(interactions, attended, opened);
        if (score > 0) {
          results.push({
            organizationId,
            entityType: 'person',
            entityId: c.id,
            signalName: SIGNAL_NAME,
            signalValue: score,
            signalMetadata: { interactions, eventsAttended: attended, emailsOpened: opened },
          });
        }
      }
    }

    return results;
  },
};

registerSignalComputer(engagementScoreComputer);
