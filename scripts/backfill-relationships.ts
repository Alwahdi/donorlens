/**
 * Backfill entity_relationships from existing FK data.
 *
 * Usage: npx tsx scripts/backfill-relationships.ts
 */

import { sql } from 'kysely';
import { db } from '../apps/api/src/infrastructure/database/kysely.js';
import { relationshipRepository } from '../apps/api/src/infrastructure/ontology/repositories/relationship.repository.js';
import { RELATIONSHIP_DEFS } from '../apps/api/src/infrastructure/ontology/schema.js';
import type { CreateRelationshipDto } from '../apps/api/src/infrastructure/ontology/types.js';

const CHUNK_SIZE = 1000;

async function backfill() {
  console.log('Starting relationship backfill...\n');

  let grandTotal = 0;

  for (const def of RELATIONSHIP_DEFS) {
    console.log(`Processing ${def.type} (${def.sourceType} → ${def.targetType})...`);
    const { table, sourceIdColumn, targetIdColumn, orgJoin } = def.fkSource;

    let offset = 0;
    let relCount = 0;

    while (true) {
      let rows: any[];

      if (orgJoin) {
        // Table doesn't have organization_id — join to parent
        rows = await sql`
          SELECT t.${sql.ref(sourceIdColumn)} as source_id,
                 t.${sql.ref(targetIdColumn)} as target_id,
                 p.${sql.ref(orgJoin.parentOrgColumn)} as organization_id
          FROM ${sql.table(table)} t
          JOIN ${sql.table(orgJoin.parentTable)} p ON t.${sql.ref(orgJoin.localKey)} = p.${sql.ref(orgJoin.parentKey)}
          WHERE t.${sql.ref(sourceIdColumn)} IS NOT NULL
            AND t.${sql.ref(targetIdColumn)} IS NOT NULL
          ORDER BY t.${sql.ref(targetIdColumn)}
          LIMIT ${CHUNK_SIZE} OFFSET ${offset}
        `.execute(db);
        rows = (rows as any).rows ?? rows;
      } else {
        rows = await (db as any)
          .selectFrom(table)
          .select([
            `${sourceIdColumn} as source_id`,
            `${targetIdColumn} as target_id`,
            'organization_id',
          ])
          .where(sourceIdColumn, 'is not', null)
          .where(targetIdColumn, 'is not', null)
          .orderBy(targetIdColumn, 'asc')
          .limit(CHUNK_SIZE)
          .offset(offset)
          .execute();
      }

      if (!rows || rows.length === 0) break;

      const dtos: CreateRelationshipDto[] = rows.map((row: any) => ({
        organizationId: row.organization_id ?? row.organizationId,
        sourceType: def.sourceType,
        sourceId: row.source_id ?? row.sourceId,
        targetType: def.targetType,
        targetId: row.target_id ?? row.targetId,
        relationshipType: def.type,
      })).filter((d: CreateRelationshipDto) => d.organizationId && d.sourceId && d.targetId);

      if (dtos.length > 0) {
        await relationshipRepository.bulkUpsert(dtos);
        relCount += dtos.length;
      }

      offset += CHUNK_SIZE;
      if (rows.length < CHUNK_SIZE) break;
    }

    console.log(`  → ${relCount} ${def.type} relationships upserted`);
    grandTotal += relCount;
  }

  console.log(`\nBackfill complete. Total relationships: ${grandTotal}`);
  process.exit(0);
}

backfill().catch((err) => {
  console.error('Backfill failed:', err);
  process.exit(1);
});
