import { db } from '../../../infrastructure/database/kysely.js';
import { NotFoundError } from '../../../infrastructure/errors/index.js';
import type { CreateReportDefinitionDto } from '../validation.js';

export class ReportDefinitionRepository {
  async create(organizationId: string, dto: CreateReportDefinitionDto, userId: string) {
    return db
      .insertInto('report_definitions')
      .values({
        organization_id: organizationId,
        name: dto.name,
        description: dto.description ?? null,
        report_type: dto.reportType,
        parameters: dto.parameters as any,
        created_by: userId,
        updated_by: userId,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async findById(id: string) {
    return db
      .selectFrom('report_definitions')
      .selectAll()
      .where('id', '=', id)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
  }

  async findPaginated(organizationId: string, page: number, limit: number) {
    const offset = (page - 1) * limit;
    const [rows, countRow] = await Promise.all([
      db
        .selectFrom('report_definitions')
        .selectAll()
        .where('organization_id', '=', organizationId)
        .where('deleted_at', 'is', null)
        .orderBy('updated_at', 'desc')
        .limit(limit)
        .offset(offset)
        .execute(),
      db
        .selectFrom('report_definitions')
        .select(db.fn.countAll().as('count'))
        .where('organization_id', '=', organizationId)
        .where('deleted_at', 'is', null)
        .executeTakeFirst(),
    ]);
    const total = Number((countRow as any)?.count ?? 0);
    return {
      data: rows,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async softDelete(id: string, organizationId: string, userId: string) {
    const result = await db
      .updateTable('report_definitions')
      .set({ deleted_at: new Date(), updated_by: userId })
      .where('id', '=', id)
      .where('organization_id', '=', organizationId)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
    if (!result.numUpdatedRows) {
      throw new NotFoundError('Report definition not found', 'REPORT_DEF_NOT_FOUND');
    }
  }
}

export const reportDefinitionRepository = new ReportDefinitionRepository();
