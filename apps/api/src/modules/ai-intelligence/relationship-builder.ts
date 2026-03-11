import { db } from '../../infrastructure/database/kysely.js';
import { sql } from 'kysely';
import { logger } from '../../infrastructure/observability/logger.js';

const PUBLIC_DOMAINS = new Set([
  'gmail.com',
  'yahoo.com',
  'hotmail.com',
  'outlook.com',
  'aol.com',
  'icloud.com',
  'mail.com',
  'protonmail.com',
  'live.com',
  'msn.com',
]);

interface Relationship {
  sourceType: string;
  sourceId: string;
  targetType: string;
  targetId: string;
  relationshipType: string;
  strength: number;
  properties: Record<string, unknown>;
}

async function upsertRelationship(orgId: string, rel: Relationship): Promise<void> {
  await (db.insertInto('entity_relationships' as any) as any)
    .values({
      organization_id: orgId,
      source_type: rel.sourceType,
      source_id: rel.sourceId,
      target_type: rel.targetType,
      target_id: rel.targetId,
      relationship_type: rel.relationshipType,
      strength: rel.strength,
      properties: JSON.stringify(rel.properties),
      last_activity_at: sql`now()`,
    })
    .onConflict((oc: any) =>
      oc
        .columns([
          'organization_id',
          'source_type',
          'source_id',
          'target_type',
          'target_id',
          'relationship_type',
        ])
        .doUpdateSet({
          strength: rel.strength,
          properties: JSON.stringify(rel.properties),
          last_activity_at: sql`now()`,
        })
    )
    .execute();
}

async function buildDonorCampaignRelationships(orgId: string): Promise<number> {
  const rows = await sql<any>`
    SELECT d.contact_id, d.campaign_id,
           COUNT(*)::int AS donation_count,
           SUM(d.amount)::numeric AS total_amount,
           c.goal_amount
    FROM donations d
    JOIN campaigns c ON c.id = d.campaign_id AND c.organization_id = d.organization_id
    WHERE d.organization_id = ${orgId}
      AND d.contact_id IS NOT NULL
      AND d.campaign_id IS NOT NULL
    GROUP BY d.contact_id, d.campaign_id, c.goal_amount
  `.execute(db);

  for (const row of rows.rows) {
    const goalAmount = Number(row.goal_amount) || 1;
    const totalAmount = Number(row.total_amount) || 0;
    const strength = Math.min(1, totalAmount / goalAmount);

    await upsertRelationship(orgId, {
      sourceType: 'contact',
      sourceId: row.contact_id,
      targetType: 'campaign',
      targetId: row.campaign_id,
      relationshipType: 'donated_to',
      strength: Math.round(strength * 10000) / 10000,
      properties: { donationCount: row.donation_count, totalAmount },
    });
  }

  return rows.rows.length;
}

async function buildDonorEventRelationships(orgId: string): Promise<number> {
  const rows = await sql<any>`
    SELECT ea.contact_id, ea.event_id, ea.status, ea.checked_in_at
    FROM event_attendees ea
    WHERE ea.organization_id = ${orgId}
      AND ea.contact_id IS NOT NULL
  `.execute(db);

  for (const row of rows.rows) {
    const strength = row.checked_in_at ? 1.0 : 0.5;

    await upsertRelationship(orgId, {
      sourceType: 'contact',
      sourceId: row.contact_id,
      targetType: 'event',
      targetId: row.event_id,
      relationshipType: 'attended',
      strength,
      properties: { status: row.status, checkedIn: !!row.checked_in_at },
    });
  }

  return rows.rows.length;
}

async function buildHouseholdRelationships(orgId: string): Promise<number> {
  const rows = await sql<any>`
    SELECT c1.id AS id_a, c2.id AS id_b,
           SPLIT_PART(c1.email, '@', 2) AS domain
    FROM contacts c1
    JOIN contacts c2
      ON c1.organization_id = c2.organization_id
      AND c1.id < c2.id
      AND SPLIT_PART(c1.email, '@', 2) = SPLIT_PART(c2.email, '@', 2)
      AND c1.last_name = c2.last_name
    WHERE c1.organization_id = ${orgId}
      AND c1.email IS NOT NULL
      AND c2.email IS NOT NULL
      AND c1.last_name IS NOT NULL
      AND c1.deleted_at IS NULL
      AND c2.deleted_at IS NULL
  `.execute(db);

  let count = 0;
  for (const row of rows.rows) {
    const domain = row.domain as string;
    if (PUBLIC_DOMAINS.has(domain)) continue;

    await upsertRelationship(orgId, {
      sourceType: 'contact',
      sourceId: row.id_a,
      targetType: 'contact',
      targetId: row.id_b,
      relationshipType: 'household',
      strength: 0.8,
      properties: { domain },
    });
    count++;
  }

  return count;
}

async function cleanupOrphanedRelationships(orgId: string): Promise<void> {
  await sql`
    DELETE FROM entity_relationships er
    WHERE er.organization_id = ${orgId}
    AND (
      (er.source_type = 'contact' AND NOT EXISTS (
        SELECT 1 FROM contacts c WHERE c.id = er.source_id AND c.deleted_at IS NULL
      ))
      OR
      (er.target_type = 'contact' AND NOT EXISTS (
        SELECT 1 FROM contacts c WHERE c.id = er.target_id AND c.deleted_at IS NULL
      ))
      OR
      (er.target_type = 'campaign' AND NOT EXISTS (
        SELECT 1 FROM campaigns c WHERE c.id = er.target_id AND c.deleted_at IS NULL
      ))
      OR
      (er.target_type = 'event' AND NOT EXISTS (
        SELECT 1 FROM events e WHERE e.id = er.target_id
      ))
    )
  `.execute(db);
}

export async function buildRelationships(organizationId: string): Promise<void> {
  const start = Date.now();

  const [donorCampaign, donorEvent, household] = await Promise.all([
    buildDonorCampaignRelationships(organizationId),
    buildDonorEventRelationships(organizationId),
    buildHouseholdRelationships(organizationId),
  ]);

  await cleanupOrphanedRelationships(organizationId);

  logger.info(
    { organizationId, donorCampaign, donorEvent, household, durationMs: Date.now() - start },
    'Relationship graph built'
  );
}

export async function getEntityRelationships(
  orgId: string,
  entityType: string,
  entityId: string,
  opts: { depth?: number; types?: string[] } = {}
): Promise<Relationship[]> {
  const maxDepth = Math.min(opts.depth ?? 1, 3);
  const visited = new Set<string>();
  const results: Relationship[] = [];
  const queue: Array<{ type: string; id: string; depth: number }> = [
    { type: entityType, id: entityId, depth: 0 },
  ];

  while (queue.length > 0) {
    const current = queue.shift()!;
    const key = `${current.type}:${current.id}`;
    if (visited.has(key)) continue;
    visited.add(key);

    if (current.depth >= maxDepth) continue;

    let query = (db.selectFrom('entity_relationships' as any) as any)
      .where('organization_id', '=', orgId)
      .where((eb: any) =>
        eb.or([
          eb.and([eb('source_type', '=', current.type), eb('source_id', '=', current.id)]),
          eb.and([eb('target_type', '=', current.type), eb('target_id', '=', current.id)]),
        ])
      )
      .selectAll();

    if (opts.types && opts.types.length > 0) {
      query = query.where('relationship_type', 'in', opts.types);
    }

    const rows: any[] = await query.execute();

    for (const row of rows) {
      const rel: Relationship = {
        sourceType: row.sourceType ?? row.source_type,
        sourceId: row.sourceId ?? row.source_id,
        targetType: row.targetType ?? row.target_type,
        targetId: row.targetId ?? row.target_id,
        relationshipType: row.relationshipType ?? row.relationship_type,
        strength: Number(row.strength),
        properties:
          typeof row.properties === 'string' ? JSON.parse(row.properties) : (row.properties ?? {}),
      };

      const relKey = `${rel.sourceType}:${rel.sourceId}-${rel.targetType}:${rel.targetId}-${rel.relationshipType}`;
      if (
        !results.some(
          (r) =>
            `${r.sourceType}:${r.sourceId}-${r.targetType}:${r.targetId}-${r.relationshipType}` ===
            relKey
        )
      ) {
        results.push(rel);
      }

      const nextType =
        rel.sourceId === current.id && rel.sourceType === current.type
          ? rel.targetType
          : rel.sourceType;
      const nextId =
        rel.sourceId === current.id && rel.sourceType === current.type
          ? rel.targetId
          : rel.sourceId;
      queue.push({ type: nextType, id: nextId, depth: current.depth + 1 });
    }
  }

  return results;
}

export async function findConnections(
  orgId: string,
  entityAType: string,
  entityAId: string,
  entityBType: string,
  entityBId: string
): Promise<Relationship[]> {
  const maxDepth = 4;
  const visited = new Map<string, { parent: string | null; rel: Relationship | null }>();
  const queue: Array<{ type: string; id: string }> = [{ type: entityAType, id: entityAId }];
  const targetKey = `${entityBType}:${entityBId}`;

  visited.set(`${entityAType}:${entityAId}`, { parent: null, rel: null });

  for (let depth = 0; depth < maxDepth && queue.length > 0; depth++) {
    const nextQueue: Array<{ type: string; id: string }> = [];

    for (const current of queue) {
      const rows: any[] = await (db.selectFrom('entity_relationships' as any) as any)
        .where('organization_id', '=', orgId)
        .where((eb: any) =>
          eb.or([
            eb.and([eb('source_type', '=', current.type), eb('source_id', '=', current.id)]),
            eb.and([eb('target_type', '=', current.type), eb('target_id', '=', current.id)]),
          ])
        )
        .selectAll()
        .execute();

      for (const row of rows) {
        const sType = row.sourceType ?? row.source_type;
        const sId = row.sourceId ?? row.source_id;
        const tType = row.targetType ?? row.target_type;
        const tId = row.targetId ?? row.target_id;

        const nextType = sId === current.id && sType === current.type ? tType : sType;
        const nextId = sId === current.id && sType === current.type ? tId : sId;
        const nextKey = `${nextType}:${nextId}`;

        if (visited.has(nextKey)) continue;

        const rel: Relationship = {
          sourceType: sType,
          sourceId: sId,
          targetType: tType,
          targetId: tId,
          relationshipType: row.relationshipType ?? row.relationship_type,
          strength: Number(row.strength),
          properties:
            typeof row.properties === 'string'
              ? JSON.parse(row.properties)
              : (row.properties ?? {}),
        };

        visited.set(nextKey, { parent: `${current.type}:${current.id}`, rel });

        if (nextKey === targetKey) {
          const path: Relationship[] = [];
          let cur: string | null = targetKey;
          while (cur) {
            const entry = visited.get(cur);
            if (entry?.rel) path.unshift(entry.rel);
            cur = entry?.parent ?? null;
          }
          return path;
        }

        nextQueue.push({ type: nextType, id: nextId });
      }
    }

    queue.length = 0;
    queue.push(...nextQueue);
  }

  return [];
}

export async function getInfluenceMap(
  orgId: string,
  entityType: string,
  entityId: string
): Promise<
  Array<{
    entityType: string;
    entityId: string;
    influenceScore: number;
    relationship: Relationship;
  }>
> {
  const relationships = await getEntityRelationships(orgId, entityType, entityId, { depth: 1 });

  const influencers: Array<{
    entityType: string;
    entityId: string;
    influenceScore: number;
    relationship: Relationship;
  }> = [];

  for (const rel of relationships) {
    const connType =
      rel.sourceId === entityId && rel.sourceType === entityType ? rel.targetType : rel.sourceType;
    const connId =
      rel.sourceId === entityId && rel.sourceType === entityType ? rel.targetId : rel.sourceId;

    let engagement = 0;

    if (connType === 'contact') {
      const donor = await (db.selectFrom('contacts' as any) as any)
        .where('id', '=', connId)
        .where('organization_id', '=', orgId)
        .select(['total_given', 'total_gifts'])
        .executeTakeFirst();

      if (donor) {
        engagement = Number(donor.totalGiven ?? donor.total_given ?? 0);
      }
    } else if (connType === 'campaign') {
      const campaign = await (db.selectFrom('campaigns' as any) as any)
        .where('id', '=', connId)
        .where('organization_id', '=', orgId)
        .select(['current_amount'])
        .executeTakeFirst();

      if (campaign) {
        engagement = Number(campaign.currentAmount ?? campaign.current_amount ?? 0);
      }
    }

    influencers.push({
      entityType: connType,
      entityId: connId,
      influenceScore: rel.strength * engagement,
      relationship: rel,
    });
  }

  return influencers.sort((a, b) => b.influenceScore - a.influenceScore).slice(0, 10);
}
