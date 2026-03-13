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

  // Overdue pledge detection — daily at 7:00 AM UTC
  await queues.emails.add(
    'check-overdue-pledges',
    {},
    {
      repeat: { cron: '0 7 * * *' },
      jobId: 'check-overdue-pledges',
      removeOnComplete: true,
    }
  );

  // Pledge installment reminders — daily at 9:30 AM UTC
  await queues.emails.add(
    'check-pledge-reminders',
    {},
    {
      repeat: { cron: '30 9 * * *' },
      jobId: 'check-pledge-reminders',
      removeOnComplete: true,
    }
  );

  // Summarize stale conversations — every 30 minutes
  await queues.ai.add(
    'summarize-stale-conversations',
    {},
    {
      repeat: { cron: '*/30 * * * *' },
      jobId: 'summarize-stale-conversations',
      removeOnComplete: true,
    }
  );

  // Anomaly detection — every hour
  await queues.ai.add(
    'detect-anomalies',
    {},
    {
      repeat: { cron: '0 * * * *' },
      jobId: 'detect-anomalies',
      removeOnComplete: true,
    }
  );

  // Opportunity detection — daily at 4:00 AM UTC
  await queues.ai.add(
    'detect-opportunities',
    {},
    {
      repeat: { cron: '0 4 * * *' },
      jobId: 'detect-opportunities',
      removeOnComplete: true,
    }
  );

  // Clean expired alerts — daily at 5:00 AM UTC
  await queues.ai.add(
    'clean-expired-alerts',
    {},
    {
      repeat: { cron: '0 5 * * *' },
      jobId: 'clean-expired-alerts',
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

  // Detect stuck workflow runs — every 5 minutes
  await queues.workflows.add(
    'detect-stuck-runs',
    {},
    {
      repeat: { cron: '*/5 * * * *' },
      jobId: 'detect-stuck-runs',
      removeOnComplete: true,
    }
  );

  // resume-playbook-runs removed — playbooks merged into workflows (uses resume-delayed-runs)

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

  // Scoring pipeline — 3:30 AM UTC (after nightly signal computation)
  await queues.ai.add(
    'run-scoring-pipeline',
    {},
    {
      repeat: { cron: '30 3 * * *' },
      jobId: 'run-scoring-pipeline',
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

  // Relationship graph building — daily at 4:30 AM UTC
  await queues.analytics.add(
    'build-relationships',
    {},
    {
      repeat: { cron: '30 4 * * *' },
      jobId: 'build-relationships',
      removeOnComplete: true,
    }
  );

  // Goal snapshot computation — daily at 6:30 AM UTC
  await queues.ai.add(
    'compute-goal-snapshots',
    {},
    {
      repeat: { cron: '30 6 * * *' },
      jobId: 'compute-goal-snapshots',
      removeOnComplete: true,
    }
  );

  // Auto-close resolved support tickets — daily at 2:00 AM UTC
  await queues.emails.add(
    'auto-close-support-tickets',
    {},
    {
      repeat: { cron: '0 2 * * *' },
      jobId: 'auto-close-support-tickets',
      removeOnComplete: true,
    }
  );

  logger.info('Scheduled jobs initialized');
}
