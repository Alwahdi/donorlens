import { queues } from './queues.js';
import { logger } from '../observability/logger.js';

export async function initializeScheduledJobs(): Promise<void> {
  // Clean existing repeatable jobs before adding new ones
  const existingEmailJobs = await queues.emails.getRepeatableJobs();
  for (const job of existingEmailJobs) {
    await queues.emails.removeRepeatableByKey(job.key);
  }
  const existingReportJobs = await queues.reports.getRepeatableJobs();
  for (const job of existingReportJobs) {
    await queues.reports.removeRepeatableByKey(job.key);
  }

  // Check for events starting in ~24h — runs every hour
  await queues.emails.add(
    'check-event-reminders',
    {},
    {
      repeat: { cron: '0 * * * *' }, // every hour
      jobId: 'check-event-reminders',
      removeOnComplete: true,
    }
  );

  // Weekly digest — every Monday at 9:00 AM UTC
  await queues.reports.add(
    'send-weekly-digests',
    {},
    {
      repeat: { cron: '0 9 * * 1' },
      jobId: 'send-weekly-digests',
      removeOnComplete: true,
    }
  );

  // Monthly report — 1st of each month at 9:00 AM UTC
  await queues.reports.add(
    'send-monthly-reports',
    {},
    {
      repeat: { cron: '0 9 1 * *' },
      jobId: 'send-monthly-reports',
      removeOnComplete: true,
    }
  );

  // Scheduled campaign sender — every minute
  await queues.emails.add(
    'check-scheduled-campaigns',
    {},
    {
      repeat: { cron: '* * * * *' },
      jobId: 'check-scheduled-campaigns',
      removeOnComplete: true,
    }
  );

  // Post-event followup check — daily at 10:00 AM UTC
  await queues.emails.add(
    'check-post-event-followups',
    {},
    {
      repeat: { cron: '0 10 * * *' },
      jobId: 'check-post-event-followups',
      removeOnComplete: true,
    }
  );

  // Overdue task checker — daily at 8:00 AM UTC
  const existingAiJobs = await queues.ai.getRepeatableJobs();
  for (const job of existingAiJobs) {
    await queues.ai.removeRepeatableByKey(job.key);
  }
  const existingWorkflowJobs = await queues.workflows.getRepeatableJobs();
  for (const job of existingWorkflowJobs) {
    await queues.workflows.removeRepeatableByKey(job.key);
  }

  await queues.emails.add(
    'check-overdue-tasks',
    {},
    {
      repeat: { cron: '0 8 * * *' },
      jobId: 'check-overdue-tasks',
      removeOnComplete: true,
    }
  );

  // AI insight generation — daily at 6:00 AM UTC
  await queues.ai.add(
    'generate-insights',
    {},
    {
      repeat: { cron: '0 6 * * *' },
      jobId: 'generate-insights',
      removeOnComplete: true,
    }
  );

  // Resume delayed workflow runs — every 5 minutes
  await queues.workflows.add(
    'resume-delayed-runs',
    {},
    {
      repeat: { cron: '*/5 * * * *' },
      jobId: 'resume-delayed-runs',
      removeOnComplete: true,
    }
  );

  // Nightly signal computation — 3:00 AM UTC
  const existingAnalyticsJobs = await queues.analytics.getRepeatableJobs();
  for (const job of existingAnalyticsJobs) {
    await queues.analytics.removeRepeatableByKey(job.key);
  }

  await queues.analytics.add(
    'compute-signals',
    {},
    {
      repeat: { cron: '0 3 * * *' },
      jobId: 'nightly-signal-computation',
      removeOnComplete: true,
    }
  );

  // Campaign lifecycle — every 15 minutes (auto-activate on start_date, auto-complete on end_date)
  await queues.analytics.add(
    'check-campaign-lifecycle',
    {},
    {
      repeat: { cron: '*/15 * * * *' },
      jobId: 'check-campaign-lifecycle',
      removeOnComplete: true,
    }
  );

  // Event lifecycle — every 15 minutes (auto-publish, auto-complete, no-show marking, invitation expiry)
  await queues.analytics.add(
    'check-event-lifecycle',
    {},
    {
      repeat: { cron: '*/15 * * * *' },
      jobId: 'check-event-lifecycle',
      removeOnComplete: true,
    }
  );

  logger.info('Scheduled jobs initialized');
}
