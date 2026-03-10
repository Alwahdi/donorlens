import { db, type SegmentTemplateRow } from '../../../infrastructure/database/kysely.js';
import { sql, type Insertable } from 'kysely';
import type { SegmentTemplateFiltersDto } from '../segment-template.validation.js';

export class SegmentTemplateRepository {
  async findAll(organizationId: string, filters: SegmentTemplateFiltersDto) {
    const { page, limit, category } = filters;
    const offset = (page - 1) * limit;

    const baseWhere = db
      .selectFrom('segment_templates')
      .where((eb) =>
        eb.or([eb('organization_id', '=', organizationId), eb('is_global', '=', true)])
      );

    const filteredBase = category ? baseWhere.where('category', '=', category) : baseWhere;

    const [data, countResult] = await Promise.all([
      filteredBase
        .selectAll()
        .orderBy('is_global', 'desc')
        .orderBy('usage_count', 'desc')
        .orderBy('name', 'asc')
        .limit(limit)
        .offset(offset)
        .execute(),
      filteredBase.select(sql<number>`count(*)::int`.as('total')).executeTakeFirst(),
    ]);

    const total = countResult?.total ?? 0;

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNext: page * limit < total,
        hasPrev: page > 1,
      },
    };
  }

  async findById(id: string) {
    return db.selectFrom('segment_templates').selectAll().where('id', '=', id).executeTakeFirst();
  }

  async create(data: Insertable<SegmentTemplateRow>) {
    return db.insertInto('segment_templates').values(data).returningAll().executeTakeFirstOrThrow();
  }

  async update(id: string, organizationId: string, data: Record<string, any>) {
    return db
      .updateTable('segment_templates')
      .set({ ...data, updated_at: new Date() })
      .where('id', '=', id)
      .where('organization_id', '=', organizationId)
      .returningAll()
      .executeTakeFirst();
  }

  async delete(id: string, organizationId: string) {
    const result = await db
      .deleteFrom('segment_templates')
      .where('id', '=', id)
      .where('organization_id', '=', organizationId)
      .executeTakeFirst();
    return (result.numDeletedRows ?? 0n) > 0n;
  }

  async incrementUsage(id: string) {
    return db
      .updateTable('segment_templates')
      .set({ usage_count: sql`usage_count + 1` })
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
  }
}

export const segmentTemplateRepository = new SegmentTemplateRepository();
