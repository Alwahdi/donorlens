import { eventBus } from '../bus.js';
import { logger } from '../../observability/logger.js';
import { workflowRepository } from '../../../modules/workflows/repositories/workflow.repository.js';
import { workflowRunRepository } from '../../../modules/workflows/repositories/workflow-run.repository.js';
import { queues } from '../../jobs/queues.js';

const TRIGGERABLE_EVENTS = [
  'contact.created',
  'contact.updated',
  'donation.created',
  'donation.completed',
  'donation.refunded',
  'campaign.created',
  'campaign.launched',
  'campaign.goal_reached',
  'event.attendee_registered',
  'event.attendee_checked_in',
  'task.created',
  'task.completed',
];

for (const eventName of TRIGGERABLE_EVENTS) {
  eventBus.subscribe(eventName, async (payload: any) => {
    try {
      const workflows = await workflowRepository.findActiveByTriggerType('event');

      for (const workflow of workflows) {
        try {
          const triggerConfig =
            typeof workflow.triggerConfig === 'string'
              ? JSON.parse(workflow.triggerConfig)
              : (workflow.triggerConfig ?? workflow.trigger_config);

          const configEvent = triggerConfig?.event;
          if (configEvent !== eventName) continue;

          const contactId = payload.contactId ?? payload.contact_id;
          if (!contactId) {
            logger.debug(
              { eventName, workflowId: workflow.id },
              'Skipping workflow — no contactId in event payload'
            );
            continue;
          }

          const orgId = workflow.organizationId ?? workflow.organization_id;

          const steps =
            typeof workflow.steps === 'string' ? JSON.parse(workflow.steps) : workflow.steps;
          const retryPolicy = workflow.retryPolicy ?? workflow.retry_policy;
          const onFailureSteps = workflow.onFailureSteps ?? workflow.on_failure_steps;

          const snapshotConfig = {
            ...triggerConfig,
            retry_policy: retryPolicy,
            on_failure_steps: onFailureSteps,
          };

          const run = await workflowRunRepository.create({
            workflow_id: workflow.id,
            organization_id: orgId,
            contact_id: contactId,
            triggered_by: payload.userId ?? payload.user_id ?? null,
            status: 'running',
            current_step: 0,
            step_results: JSON.stringify([]),
            snapshot_steps: JSON.stringify(steps),
            snapshot_config: JSON.stringify(snapshotConfig),
          });

          await workflowRepository.incrementRunCount(workflow.id);

          logger.info(
            { workflowId: workflow.id, runId: run.id, contactId, event: eventName, orgId },
            'Workflow triggered by event'
          );

          await queues['workflow-steps'].add(
            'execute-step',
            { runId: run.id, stepIndex: 0 },
            { jobId: `step-${run.id}-0` }
          );
        } catch (err) {
          logger.error(
            { err, workflowId: workflow.id, eventName },
            'Error triggering individual workflow'
          );
        }
      }
    } catch (err) {
      logger.error({ err, event: eventName }, 'Error processing workflow triggers');
    }
  });
}

logger.debug('Workflow event triggers registered');
