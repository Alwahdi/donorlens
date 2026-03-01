import { Job } from 'bull';
import { queues } from '../queues.js';
import { reportService } from '../../../modules/reports/service.js';
import { logger } from '../../observability/logger.js';

type RunReportPayload = {
  runId: string;
  organizationId: string;
  reportType: string;
  parameters: Record<string, any>;
  exportFormats: string[];
};

queues.reports.process('run-report', 4, async (job: Job<RunReportPayload>) => {
  const { runId, organizationId, reportType, parameters, exportFormats } = job.data;
  logger.info({ runId, reportType, jobId: job.id }, 'Processing report job');

  await reportService.executeReport(runId, organizationId, reportType, parameters);

  for (const format of exportFormats) {
    await queues.reports.add('export-report', { runId, organizationId, format }, { priority: 2 });
  }

  logger.info({ runId, jobId: job.id }, 'Report job completed');
});

type ExportReportPayload = {
  runId: string;
  organizationId: string;
  format: string;
};

queues.reports.process('export-report', 2, async (job: Job<ExportReportPayload>) => {
  const { runId, organizationId, format } = job.data;
  logger.info({ runId, format, jobId: job.id }, 'Processing export job');
  await reportService.getExport(organizationId, runId, format as any);
  logger.info({ runId, format, jobId: job.id }, 'Export job completed');
});
