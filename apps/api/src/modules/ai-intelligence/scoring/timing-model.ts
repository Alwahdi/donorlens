import { db } from '../../../infrastructure/database/kysely.js';
import { sql } from 'kysely';

interface TimingResult {
  contactId: string;
  optimalDay: number;
  optimalHour: number;
}

export async function computeOptimalTiming(orgId: string): Promise<TimingResult[]> {
  const rows = await (db.selectFrom('donations' as any) as any)
    .where('organization_id', '=', orgId)
    .select([
      'contact_id',
      sql`extract(dow from created_at)::int`.as('dow'),
      sql`extract(hour from created_at)::int`.as('hour'),
      sql`count(*)`.as('cnt'),
    ])
    .groupBy([
      'contact_id',
      sql`extract(dow from created_at)::int`,
      sql`extract(hour from created_at)::int`,
    ])
    .execute();

  const contactMap = new Map<string, Map<string, number>>();

  for (const row of rows) {
    const r = row as any;
    const contactId = r.contactId ?? r.contact_id;
    const dow = Number(r.dow);
    const hour = Number(r.hour);
    const cnt = Number(r.cnt);

    if (!contactMap.has(contactId)) {
      contactMap.set(contactId, new Map());
    }
    const map = contactMap.get(contactId)!;
    const key = `${dow}:${hour}`;
    map.set(key, (map.get(key) ?? 0) + cnt);
  }

  const results: TimingResult[] = [];

  for (const [contactId, slots] of contactMap) {
    let bestKey = '2:10';
    let bestCount = 0;

    for (const [key, count] of slots) {
      if (count > bestCount) {
        bestCount = count;
        bestKey = key;
      }
    }

    const [day, hour] = bestKey.split(':').map(Number);
    results.push({ contactId, optimalDay: day, optimalHour: hour });
  }

  return results;
}
