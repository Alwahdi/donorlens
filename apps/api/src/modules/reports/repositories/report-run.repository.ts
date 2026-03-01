import { db } from '../../../infrastructure/database/kysely.js';
import { NotFoundError } from '../../../infrastructure/errors/index.js';
import type { ReportParameters, ReportStatus, TriggeredBy } from '../types.js';

export class ReportRunRepository {
  async create(params: {
    organizationId: string;
    definitionId?: string;
    reportType: string;
    parameters: ReportParameters;
    triggeredBy: TriggeredBy;
    userId: string;
  }) {
    return db
      .insertInto('report_runs')
      .values({
        organization_id: params.organizationId,
        definition_id: params.definitionId ?? null,
        report_type: params.reportType,
        parameters: params.parameters as any,
        triggered_by: params.triggeredBy,
        created_by: params.userId,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async findById(id: string, organizationId: string) {
    const row = await db
      .selectFrom('report_runs')
      .selectAll()
      .where('id', '=', id)
      .where('organization_id', '=', organizationId)
      .executeTakeFirst();
    if (!row) throw new NotFoundError('Report run not found', 'REPORT_RUN_NOT_FOUND');
    return row;
  }

  async updateStatus(
    id: string,
    status: ReportStatus,
    extra?: {
      resultRows?: number;
      resultSummary?: Record<string, any>;
      errorMessage?: string;
      startedAt?: Date;
      completedAt?: Date;
      durationMs?: number;
    }
  ) {
    const updates: Record<string, any> = { status };
    if (extra?.resultRows !== undefined) updates.result_rows = extra.resultRows;
    if (extra?.resultSummary !== undefined) updates.result_summary = extra.resultSummary;
    if (extra?.errorMessage !== undefined) updates.error_message = extra.errorMessage;
    if (extra?.startedAt !== undefined) updates.started_at = extra.startedAt;
    if (extra?.completedAt !== undefined) updates.completed_at = extra.completedAt;
    if (extra?.durationMs !== undefined) updates.duration_ms = extra.durationMs;

    return db.updateTable('report_runs').set(updates).where('id', '=', id).execute();
  }

  async findPaginated(
    organizationId: string,
    params: {
      page: number;
      limit: number;
      reportType?: string;
      status?: string;
    }
  ) {
    const offset = (params.page - 1) * params.limit;
    let query = db
      .selectFrom('report_runs')
      .selectAll()
      .where('organization_id', '=', organizationId);

    if (params.reportType) query = query.where('report_type', '=', params.reportType);
    if (params.status) query = query.where('status', '=', params.status);

    const [rows, countRow] = await Promise.all([
      query.orderBy('created_at', 'desc').limit(params.limit).offset(offset).execute(),
      db
        .selectFrom('report_runs')
        .select(db.fn.countAll().as('count'))
        .where('organization_id', '=', organizationId)
        .executeTakeFirst(),
    ]);

    const total = Number((countRow as any)?.count ?? 0);
    return {
      data: rows,
      pagination: {
        page: params.page,
        limit: params.limit,
        total,
        totalPages: Math.ceil(total / params.limit),
      },
    };
  }
}

export const reportRunRepository = new ReportRunRepository();
