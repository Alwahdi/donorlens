import { sql } from 'kysely';
import { db } from '../../database/kysely.js';
import type { CreateRelationshipDto, RelationshipFilter } from '../types.js';

const TABLE = 'entity_relationships' as const;

export class RelationshipRepository {
  private get database() {
    return db;
  }

  async upsertRelationship(dto: CreateRelationshipDto) {
    return this.database
      .insertInto(TABLE)
      .values({
        organization_id: dto.organizationId,
        source_type: dto.sourceType,
        source_id: dto.sourceId,
        target_type: dto.targetType,
        target_id: dto.targetId,
        relationship_type: dto.relationshipType,
        strength: dto.strength ?? 1.0,
        properties: dto.properties ?? {},
        started_at: dto.startedAt ?? new Date(),
      })
      .onConflict((oc) =>
        oc
          .constraint('uq_entity_relationship')
          .doUpdateSet({
            strength: dto.strength ?? 1.0,
            properties: dto.properties ?? {},
            last_activity_at: new Date(),
            ended_at: null,
          })
      )
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async endRelationship(
    organizationId: string,
    sourceType: string,
    sourceId: string,
    targetType: string,
    targetId: string,
    relationshipType: string
  ) {
    return this.database
      .updateTable(TABLE)
      .set({ ended_at: new Date() })
      .where('organization_id', '=', organizationId)
      .where('source_type', '=', sourceType)
      .where('source_id', '=', sourceId)
      .where('target_type', '=', targetType)
      .where('target_id', '=', targetId)
      .where('relationship_type', '=', relationshipType)
      .where('ended_at', 'is', null)
      .executeTakeFirst();
  }

  async findForEntity(
    organizationId: string,
    entityType: string,
    entityId: string,
    filter: RelationshipFilter = {}
  ) {
    const { relationshipType, activeOnly = true, direction = 'both', page = 1, limit = 50 } = filter;

    let query = this.database
      .selectFrom(TABLE)
      .where('organization_id', '=', organizationId)
      .selectAll();

    if (direction === 'source') {
      query = query
        .where('source_type', '=', entityType)
        .where('source_id', '=', entityId);
    } else if (direction === 'target') {
      query = query
        .where('target_type', '=', entityType)
        .where('target_id', '=', entityId);
    } else {
      query = query.where((eb) =>
        eb.or([
          eb.and([eb('source_type', '=', entityType), eb('source_id', '=', entityId)]),
          eb.and([eb('target_type', '=', entityType), eb('target_id', '=', entityId)]),
        ])
      );
    }

    if (relationshipType) {
      query = query.where('relationship_type', '=', relationshipType);
    }

    if (activeOnly) {
      query = query.where('ended_at', 'is', null);
    }

    const offset = (page - 1) * limit;
    const data = await query
      .orderBy('last_activity_at', 'desc')
      .limit(limit)
      .offset(offset)
      .execute();

    return data;
  }

  async bulkUpsert(dtos: CreateRelationshipDto[]) {
    if (dtos.length === 0) return 0;

    const CHUNK_SIZE = 500;
    let total = 0;

    for (let i = 0; i < dtos.length; i += CHUNK_SIZE) {
      const chunk = dtos.slice(i, i + CHUNK_SIZE);
      const values = chunk.map((dto) => ({
        organization_id: dto.organizationId,
        source_type: dto.sourceType,
        source_id: dto.sourceId,
        target_type: dto.targetType,
        target_id: dto.targetId,
        relationship_type: dto.relationshipType,
        strength: dto.strength ?? 1.0,
        properties: dto.properties ?? {},
        started_at: dto.startedAt ?? new Date(),
      }));

      const result = await this.database
        .insertInto(TABLE)
        .values(values)
        .onConflict((oc) =>
          oc
            .constraint('uq_entity_relationship')
            .doUpdateSet({
              last_activity_at: new Date(),
              ended_at: null,
            })
        )
        .execute();

      total += result.length;
    }

    return total;
  }

  async countForEntity(organizationId: string, entityType: string, entityId: string) {
    const result = await this.database
      .selectFrom(TABLE)
      .select(sql<number>`count(*)::int`.as('count'))
      .where('organization_id', '=', organizationId)
      .where('ended_at', 'is', null)
      .where((eb) =>
        eb.or([
          eb.and([eb('source_type', '=', entityType), eb('source_id', '=', entityId)]),
          eb.and([eb('target_type', '=', entityType), eb('target_id', '=', entityId)]),
        ])
      )
      .executeTakeFirstOrThrow();

    return result.count;
  }
}

export const relationshipRepository = new RelationshipRepository();
