import { queues } from '../queues.js';
import { logger } from '../../observability/logger.js';

interface ImportJobData {
  orgId: string;
  jobId: string;
  userId: string;
}

(queues.reports as any).process('run-import', 2, async (job: any) => {
  const { orgId, jobId, userId } = job.data as ImportJobData;
  logger.info({ jobId, orgId }, 'Starting background import');

  try {
    const { importExportService } = await import('../../../modules/import-export/service.js');
    await importExportService.runImport(orgId, jobId, userId);
    logger.info({ jobId, orgId }, 'Background import completed');
  } catch (err: any) {
    logger.error({ err, jobId, orgId }, 'Background import failed');
    throw err;
  }
});
