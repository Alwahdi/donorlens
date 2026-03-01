import { sql } from 'kysely';
import { db } from '../../database/kysely.js';
import type { UpsertSignalDto, SignalFilter, SignalName } from '../types.js';

const TABLE = 'entity_signals' as const;

export class SignalRepository {
  private get database() {
    return db;
  }

  async upsertSignal(dto: UpsertSignalDto) {
    return this.database
      .insertInto(TABLE)
      .values({
        organization_id: dto.organizationId,
        entity_type: dto.entityType,
        entity_id: dto.entityId,
        signal_name: dto.signalName,
        signal_value: dto.signalValue,
        signal_metadata: dto.signalMetadata ?? {},
        computed_at: new Date(),
        expires_at: dto.expiresAt ?? null,
      })
      .onConflict((oc) =>
        oc
          .constraint('uq_entity_signal')
          .doUpdateSet({
            signal_value: dto.signalValue,
            signal_metadata: dto.signalMetadata ?? {},
            computed_at: new Date(),
            expires_at: dto.expiresAt ?? null,
          })
      )
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async bulkUpsert(dtos: UpsertSignalDto[]) {
    if (dtos.length === 0) return 0;

    const CHUNK_SIZE = 500;
    let total = 0;

    for (let i = 0; i < dtos.length; i += CHUNK_SIZE) {
      const chunk = dtos.slice(i, i + CHUNK_SIZE);
      const values = chunk.map((dto) => ({
        organization_id: dto.organizationId,
        entity_type: dto.entityType,
        entity_id: dto.entityId,
        signal_name: dto.signalName,
        signal_value: dto.signalValue,
        signal_metadata: dto.signalMetadata ?? {},
        computed_at: new Date(),
        expires_at: dto.expiresAt ?? null,
      }));

      const result = await this.database
        .insertInto(TABLE)
        .values(values)
        .onConflict((oc) =>
          oc
            .constraint('uq_entity_signal')
            .doUpdateSet((eb) => ({
              signal_value: eb.ref('excluded.signal_value'),
              signal_metadata: eb.ref('excluded.signal_metadata'),
              computed_at: eb.ref('excluded.computed_at'),
              expires_at: eb.ref('excluded.expires_at'),
            }))
        )
        .execute();

      total += result.length;
    }

    return total;
  }

  async getSignalsForEntity(organizationId: string, entityType: string, entityId: string) {
    return this.database
      .selectFrom(TABLE)
      .where('organization_id', '=', organizationId)
      .where('entity_type', '=', entityType)
      .where('entity_id', '=', entityId)
      .where((eb) =>
        eb.or([
          eb('expires_at', 'is', null),
          eb('expires_at', '>', new Date()),
        ])
      )
      .selectAll()
      .orderBy('signal_name', 'asc')
      .execute();
  }

  async getSignalAcrossEntities(
    organizationId: string,
    signalName: SignalName,
    filter: SignalFilter = {}
  ) {
    const { entityType, page = 1, limit = 50 } = filter;
    const offset = (page - 1) * limit;

    let query = this.database
      .selectFrom(TABLE)
      .where('organization_id', '=', organizationId)
      .where('signal_name', '=', signalName)
      .where((eb) =>
        eb.or([
          eb('expires_at', 'is', null),
          eb('expires_at', '>', new Date()),
        ])
      )
      .selectAll();

    if (entityType) {
      query = query.where('entity_type', '=', entityType);
    }

    const [data, countResult] = await Promise.all([
      query
        .orderBy('signal_value', 'desc')
        .limit(limit)
        .offset(offset)
        .execute(),
      this.database
        .selectFrom(TABLE)
        .select(sql<number>`count(*)::int`.as('total'))
        .where('organization_id', '=', organizationId)
        .where('signal_name', '=', signalName)
        .where((eb) =>
          eb.or([
            eb('expires_at', 'is', null),
            eb('expires_at', '>', new Date()),
          ])
        )
        .$if(!!entityType, (qb) => qb.where('entity_type', '=', entityType!))
        .executeTakeFirstOrThrow(),
    ]);

    return {
      data,
      meta: {
        total: countResult.total,
        page,
        limit,
        totalPages: Math.ceil(countResult.total / limit),
      },
    };
  }

  async deleteExpired() {
    const result = await this.database
      .deleteFrom(TABLE)
      .where('expires_at', 'is not', null)
      .where('expires_at', '<', new Date())
      .execute();

    return result.length;
  }
}

export const signalRepository = new SignalRepository();
