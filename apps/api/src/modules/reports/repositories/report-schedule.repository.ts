import { db } from '../../../infrastructure/database/kysely.js';
import { NotFoundError } from '../../../infrastructure/errors/index.js';
import type { CreateScheduleDto } from '../validation.js';

export class ReportScheduleRepository {
  async create(organizationId: string, dto: CreateScheduleDto, nextRunAt: Date, userId: string) {
    return db
      .insertInto('report_schedules')
      .values({
        organization_id: organizationId,
        definition_id: dto.definitionId,
        name: dto.name,
        cron_expression: dto.cronExpression,
        timezone: dto.timezone,
        formats: dto.formats as any,
        recipient_emails: dto.recipientEmails as any,
        next_run_at: nextRunAt,
        created_by: userId,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async findActive(organizationId: string) {
    return db
      .selectFrom('report_schedules')
      .selectAll()
      .where('organization_id', '=', organizationId)
      .where('is_active', '=', true)
      .orderBy('created_at', 'desc')
      .execute();
  }

  async findDue() {
    return db
      .selectFrom('report_schedules')
      .selectAll()
      .where('is_active', '=', true)
      .where('next_run_at', '<=', new Date() as any)
      .execute();
  }

  async updateAfterRun(id: string, lastRunAt: Date, nextRunAt: Date, lastRunId: string) {
    return db
      .updateTable('report_schedules')
      .set({ last_run_at: lastRunAt, next_run_at: nextRunAt, last_run_id: lastRunId })
      .where('id', '=', id)
      .execute();
  }

  async deactivate(id: string, organizationId: string) {
    const result = await db
      .updateTable('report_schedules')
      .set({ is_active: false })
      .where('id', '=', id)
      .where('organization_id', '=', organizationId)
      .executeTakeFirst();
    if (!result.numUpdatedRows) {
      throw new NotFoundError('Schedule not found', 'SCHEDULE_NOT_FOUND');
    }
  }
}

export const reportScheduleRepository = new ReportScheduleRepository();
