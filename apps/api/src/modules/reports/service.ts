import { db } from '../../infrastructure/database/kysely.js';
import { cache } from '../../infrastructure/cache/redis.js';
import { queues } from '../../infrastructure/jobs/queues.js';
import { NotFoundError, BadRequestError } from '../../infrastructure/errors/index.js';
import { runnerRegistry } from './runners/runner.registry.js';
import { getExporter } from './exporters/base-exporter.js';
import { reportDefinitionRepository } from './repositories/report-definition.repository.js';
import { reportRunRepository } from './repositories/report-run.repository.js';
import { reportScheduleRepository } from './repositories/report-schedule.repository.js';
import type { RunReportDto, CreateReportDefinitionDto, CreateScheduleDto } from './validation.js';
import type { ExportFormat, TriggeredBy } from './types.js';

function computeNextRun(cronExpression: string): Date {
  const parts = cronExpression.split(' ');
  if (parts.length !== 5) return new Date(Date.now() + 24 * 60 * 60 * 1000);
  const [minute, hour, dayOfMonth, , dayOfWeek] = parts;
  const now = new Date();
  const next = new Date(now);

  if (hour !== '*') next.setHours(parseInt(hour, 10));
  if (minute !== '*') next.setMinutes(parseInt(minute, 10));
  next.setSeconds(0);
  next.setMilliseconds(0);

  if (next <= now) {
    if (dayOfMonth !== '*') {
      next.setMonth(next.getMonth() + 1);
    } else if (dayOfWeek !== '*') {
      next.setDate(next.getDate() + 7);
    } else {
      next.setDate(next.getDate() + 1);
    }
  }
  return next;
}

export class ReportService {
  async enqueueReport(
    organizationId: string,
    dto: RunReportDto,
    userId: string,
    triggeredBy: TriggeredBy = 'manual'
  ) {
    const reportType = dto.reportType ?? (await this.getDefinitionType(dto.definitionId!));
    if (!runnerRegistry.has(reportType)) {
      throw new BadRequestError(`Unknown report type: ${reportType}`, 'UNKNOWN_REPORT_TYPE');
    }

    const run = await reportRunRepository.create({
      organizationId,
      definitionId: dto.definitionId,
      reportType,
      parameters: dto.parameters,
      triggeredBy,
      userId,
    });

    await queues.reports.add(
      'run-report',
      {
        runId: run.id,
        organizationId,
        reportType,
        parameters: dto.parameters,
        exportFormats: dto.formats ?? [],
      },
      { priority: triggeredBy === 'schedule' ? 5 : 1 }
    );

    return run;
  }

  async executeReport(
    runId: string,
    organizationId: string,
    reportType: string,
    parameters: Record<string, any>
  ): Promise<void> {
    await reportRunRepository.updateStatus(runId, 'running', { startedAt: new Date() });

    const t0 = Date.now();
    try {
      const RunnerClass = runnerRegistry.get(reportType);
      if (!RunnerClass) throw new BadRequestError(`No runner for: ${reportType}`, 'NO_RUNNER');

      const runner = new RunnerClass(db);
      const result = await runner.run(organizationId, parameters);
      const durationMs = Date.now() - t0;

      await reportRunRepository.updateStatus(runId, 'completed', {
        resultRows: result.rows.length,
        resultSummary: result.summary,
        completedAt: new Date(),
        durationMs,
      });

      await cache.set(`report:result:${runId}`, result, 3600);
    } catch (err: any) {
      await reportRunRepository.updateStatus(runId, 'failed', {
        errorMessage: err.message,
        completedAt: new Date(),
        durationMs: Date.now() - t0,
      });
      throw err;
    }
  }

  async getRunWithResult(organizationId: string, runId: string) {
    return reportRunRepository.findById(runId, organizationId);
  }

  async getExport(organizationId: string, runId: string, format: ExportFormat) {
    const run = await reportRunRepository.findById(runId, organizationId);
    if ((run as any).status !== 'completed') {
      throw new BadRequestError('Report not yet completed', 'REPORT_NOT_READY');
    }

    const result = await cache.get<any>(`report:result:${runId}`);
    if (!result) {
      throw new BadRequestError(
        'Report result expired. Please re-run the report.',
        'RESULT_EXPIRED'
      );
    }

    const reportType = (run as any).reportType ?? (run as any).report_type;
    const exporter = await getExporter(format);
    const buffer = await exporter.export(result, reportType);
    const contentType = {
      pdf: 'application/pdf',
      csv: 'text/csv',
      xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }[format];

    return { buffer, contentType, filename: `donorLens-report-${runId.slice(0, 8)}.${format}` };
  }

  async listDefinitions(organizationId: string, params: { page: number; limit: number }) {
    return reportDefinitionRepository.findPaginated(organizationId, params.page, params.limit);
  }

  async createDefinition(organizationId: string, dto: CreateReportDefinitionDto, userId: string) {
    return reportDefinitionRepository.create(organizationId, dto, userId);
  }

  async deleteDefinition(organizationId: string, id: string, userId: string) {
    return reportDefinitionRepository.softDelete(id, organizationId, userId);
  }

  async listRuns(
    organizationId: string,
    params: { page: number; limit: number; reportType?: string; status?: string }
  ) {
    return reportRunRepository.findPaginated(organizationId, params);
  }

  async listSchedules(organizationId: string) {
    return reportScheduleRepository.findActive(organizationId);
  }

  async createSchedule(organizationId: string, dto: CreateScheduleDto, userId: string) {
    const nextRunAt = computeNextRun(dto.cronExpression);
    return reportScheduleRepository.create(organizationId, dto, nextRunAt, userId);
  }

  async deleteSchedule(organizationId: string, id: string) {
    return reportScheduleRepository.deactivate(id, organizationId);
  }

  private async getDefinitionType(definitionId: string): Promise<string> {
    const def = await reportDefinitionRepository.findById(definitionId);
    if (!def) throw new NotFoundError('Report definition not found', 'REPORT_DEF_NOT_FOUND');
    return (def as any).reportType ?? (def as any).report_type;
  }
}

export const reportService = new ReportService();
