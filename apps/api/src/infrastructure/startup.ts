/**
 * Application Startup
 *
 * Register event handlers and job workers
 */

import { logger } from './observability/logger.js';
import { eventBus } from './events/bus.js';
import { deadLetterQueue } from './events/dead-letter-queue.js';

export async function initializeEventHandlers(): Promise<void> {
  // Import event handlers (they auto-register on import)
  await import('./events/handlers/embedding-handlers.js');
  await import('./events/handlers/contact-handlers.js');
  await import('./events/handlers/donation-handlers.js');
  await import('./events/handlers/campaign-handlers.js');
  await import('./events/handlers/organization-handlers.js');

  // Email notification handlers
  await import('./events/handlers/email/index.js');

  // Notification handlers (wires domain events → in-app notifications)
  await import('./events/handlers/notification-handlers.js');

  // Workflow event-trigger handler
  await import('./events/handlers/workflow-trigger-handler.js');

  // Ontology: relationship sync + signal triggers
  await import('./ontology/sync/relationship-sync.js');
  await import('./ontology/signals/signal-triggers.js');

  // AI attribution handler (links AI recommendations to domain outcomes)
  await import('./events/handlers/ai-attribution-handler.js');

  // Wire persistent dead-letter queue
  eventBus.onDeadLetter((eventType, payload, error, orgId) =>
    deadLetterQueue.addToDeadLetter(eventType, payload, error, orgId)
  );

  logger.info('Event handlers registered');
}

export async function initializeJobWorkers(): Promise<void> {
  // Import job workers (they auto-register on import)
  await import('./jobs/workers/generate-embedding.worker.js');
  await import('./jobs/workers/send-email.worker.js');
  await import('./jobs/workers/scheduled-email.worker.js');
  await import('./jobs/workers/run-report.worker.js');
  await import('./jobs/workers/scheduled-report.worker.js');
  await import('./jobs/workers/refresh-views.worker.js');
  await import('./jobs/workers/check-overdue-tasks.worker.js');
  await import('./jobs/workers/send-campaign.worker.js');
  await import('./jobs/workers/scheduled-campaign.worker.js');
  await import('./jobs/workers/generate-insights.worker.js');
  await import('./jobs/workers/resume-delayed-runs.worker.js');
  await import('./jobs/workers/execute-workflow-step.worker.js');
  await import('./jobs/workers/detect-stuck-runs.worker.js');
  await import('./jobs/workers/run-import.worker.js');
  await import('./jobs/workers/campaign-lifecycle.worker.js');
  await import('./jobs/workers/event-lifecycle.worker.js');
  await import('./ontology/jobs/compute-signals.worker.js');
  await import('./jobs/workers/outbox-poller.worker.js');
  await import('./jobs/workers/insight-generator.worker.js');
  await import('./jobs/workers/pledge-overdue.worker.js');
  await import('./jobs/workers/pledge-reminder.worker.js');
  await import('./jobs/workers/proactive-alerts.worker.js');
  // run-playbook worker removed — playbooks merged into workflows
  await import('./jobs/workers/compute-goal-snapshots.worker.js');
  await import('./jobs/workers/summarize-conversation.worker.js');
  await import('./jobs/workers/summarize-stale-conversations.worker.js');
  await import('./jobs/workers/run-scoring-pipeline.worker.js');
  await import('./jobs/workers/build-relationships.worker.js');
  await import('./jobs/workers/auto-close-support-tickets.worker.js');

  // Initialize scheduled/repeatable jobs
  const { initializeScheduledJobs } = await import('./jobs/scheduled-jobs.js');
  await initializeScheduledJobs();

  logger.info('Job workers registered');
}
