import { db } from '../../infrastructure/database/kysely.js';
import { sql } from 'kysely';
import { logger } from '../../infrastructure/observability/logger.js';
import { queues } from '../../infrastructure/jobs/queues.js';
import type { PlaybookStep } from './playbook-templates.js';

interface StepResult {
  stepIndex: number;
  type: string;
  label: string;
  status: 'completed' | 'skipped' | 'paused' | 'failed';
  data?: Record<string, unknown>;
  error?: string;
  completedAt: string;
}

export async function executePlaybookRun(orgId: string, runId: string): Promise<void> {
  const run = await db
    .selectFrom('playbook_runs')
    .selectAll()
    .where('id', '=', runId)
    .where('organization_id', '=', orgId)
    .executeTakeFirst();

  if (!run) throw new Error(`Playbook run ${runId} not found`);
  if (run.status !== 'approved' && run.status !== 'running' && run.status !== 'paused') {
    throw new Error(`Run ${runId} is in status ${run.status}, cannot execute`);
  }

  const playbookId = (run as any).playbookId ?? (run as any).playbook_id;
  const playbook = await db
    .selectFrom('playbooks')
    .selectAll()
    .where('id', '=', playbookId)
    .executeTakeFirst();

  if (!playbook) throw new Error(`Playbook ${playbookId} not found`);

  const steps = playbook.steps as PlaybookStep[];
  const rawResults = (run as any).stepResults ?? (run as any).step_results;
  const stepResults: StepResult[] = Array.isArray(rawResults) ? (rawResults as StepResult[]) : [];
  const rawContacts = (run as any).contactIds ?? (run as any).contact_ids;
  let contactIds: string[] = Array.isArray(rawContacts) ? (rawContacts as string[]) : [];
  const currentStep = (run as any).currentStep ?? (run as any).current_step ?? 0;
  const startedAt = (run as any).startedAt ?? (run as any).started_at;

  await db
    .updateTable('playbook_runs')
    .set({ status: 'running', started_at: startedAt ?? new Date() })
    .where('id', '=', runId)
    .execute();

  try {
    for (let i = currentStep; i < steps.length; i++) {
      const step = steps[i];
      const result = await executeStep(orgId, step, contactIds, run, stepResults);

      stepResults.push(result);

      await db
        .updateTable('playbook_runs')
        .set({
          current_step: i + 1,
          step_results: stepResults as any,
        })
        .where('id', '=', runId)
        .execute();

      if (result.status === 'paused') {
        const waitDays = (step.config.days as number) || 1;
        await db
          .updateTable('playbook_runs')
          .set({ status: 'paused' })
          .where('id', '=', runId)
          .execute();

        await queues.workflows.add(
          'run-playbook',
          { organizationId: orgId, runId },
          { delay: waitDays * 24 * 60 * 60 * 1000 }
        );

        logger.info({ runId, stepIndex: i, waitDays }, 'Playbook run paused at wait step');
        return;
      }

      if (result.type === 'segment' && result.data?.contactIds) {
        contactIds = result.data.contactIds as string[];
        if (contactIds.length > 0) {
          await db
            .updateTable('playbook_runs')
            .set({
              contact_ids:
                sql`${sql.raw(`ARRAY[${contactIds.map((id) => `'${id}'::uuid`).join(',')}]::uuid[]`)}` as any,
            })
            .where('id', '=', runId)
            .execute();
        }
      }
    }

    await db
      .updateTable('playbook_runs')
      .set({ status: 'completed', completed_at: new Date() })
      .where('id', '=', runId)
      .execute();

    await db
      .updateTable('playbooks')
      .set({
        run_count: sql`run_count + 1`,
        success_count: sql`success_count + 1`,
      })
      .where('id', '=', playbook.id)
      .execute();

    logger.info({ runId, playbookId: playbook.id }, 'Playbook run completed');
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);

    stepResults.push({
      stepIndex: currentStep + stepResults.length,
      type: 'error',
      label: 'Unexpected error',
      status: 'failed',
      error: errorMsg,
      completedAt: new Date().toISOString(),
    });

    await db
      .updateTable('playbook_runs')
      .set({
        status: 'failed',
        step_results: stepResults as any,
        completed_at: new Date(),
      })
      .where('id', '=', runId)
      .execute();

    await db
      .updateTable('playbooks')
      .set({ run_count: sql`run_count + 1` })
      .where('id', '=', playbook.id)
      .execute();

    logger.error({ err, runId, playbookId: playbook.id }, 'Playbook run failed');
    throw err;
  }
}

async function executeStep(
  orgId: string,
  step: PlaybookStep,
  contactIds: string[],
  run: any,
  previousResults: StepResult[]
): Promise<StepResult> {
  const label = (step.config.label as string) || step.type;
  const stepIndex = previousResults.length;

  try {
    switch (step.type) {
      case 'segment': {
        const criteria = step.config.criteria as Record<string, unknown> | undefined;
        let ids: string[] = [];

        if (criteria?.donorStatus) {
          const rows = await db
            .selectFrom('contacts')
            .select('id')
            .where('organization_id', '=', orgId)
            .where('donor_status', '=', criteria.donorStatus as any)
            .where('deleted_at', 'is', null)
            .execute();
          ids = rows.map((r) => r.id);
        } else if (criteria?.hasNotDonatedToCampaign) {
          const rows = await db
            .selectFrom('contacts')
            .select('contacts.id')
            .where('contacts.organization_id', '=', orgId)
            .where('contacts.deleted_at', 'is', null)
            .execute();
          ids = rows.map((r) => r.id);
        } else {
          ids = contactIds;
        }

        return {
          stepIndex,
          type: 'segment',
          label,
          status: 'completed',
          data: { contactIds: ids, count: ids.length },
          completedAt: new Date().toISOString(),
        };
      }

      case 'email': {
        const template = step.config.template as string;
        const subject = step.config.subject as string;

        logger.info(
          { orgId, template, subject, recipientCount: contactIds.length },
          'Playbook email step: draft ready for sending'
        );

        return {
          stepIndex,
          type: 'email',
          label,
          status: 'completed',
          data: {
            template,
            subject,
            recipientCount: contactIds.length,
            note: 'Email intent logged. Actual sending requires email campaign integration.',
          },
          completedAt: new Date().toISOString(),
        };
      }

      case 'wait': {
        return {
          stepIndex,
          type: 'wait',
          label,
          status: 'paused',
          data: { days: step.config.days },
          completedAt: new Date().toISOString(),
        };
      }

      case 'check': {
        const checkType = step.config.checkType as string;
        let found = 0;

        if (checkType === 'donation' && contactIds.length > 0) {
          const since = run.startedAt ?? run.started_at ?? run.createdAt ?? run.created_at;
          const result = await db
            .selectFrom('donations')
            .select(sql`count(*)`.as('count'))
            .where('organization_id', '=', orgId)
            .where('contact_id', 'in', contactIds)
            .where('created_at', '>=', since)
            .executeTakeFirst();
          found = Number(result?.count ?? 0);
        }

        return {
          stepIndex,
          type: 'check',
          label,
          status: 'completed',
          data: { checkType, found, contactsChecked: contactIds.length },
          completedAt: new Date().toISOString(),
        };
      }

      case 'task': {
        const title = step.config.title as string;
        const priority = (step.config.priority as string) || 'medium';
        const onlyIfCheckFailed = step.config.onlyIfCheckFailed as boolean | undefined;

        if (onlyIfCheckFailed) {
          const lastCheck = [...previousResults].reverse().find((r) => r.type === 'check');
          if (lastCheck?.data?.found && Number(lastCheck.data.found) > 0) {
            return {
              stepIndex,
              type: 'task',
              label,
              status: 'skipped',
              data: { reason: 'Check passed — task not needed' },
              completedAt: new Date().toISOString(),
            };
          }
        }

        logger.info({ orgId, title, priority }, 'Playbook task step: creating task');

        return {
          stepIndex,
          type: 'task',
          label,
          status: 'completed',
          data: {
            title,
            priority,
            contactCount: contactIds.length,
            note: 'Task creation logged.',
          },
          completedAt: new Date().toISOString(),
        };
      }

      default:
        return {
          stepIndex,
          type: step.type,
          label,
          status: 'skipped',
          data: { reason: `Unknown step type: ${step.type}` },
          completedAt: new Date().toISOString(),
        };
    }
  } catch (err) {
    return {
      stepIndex,
      type: step.type,
      label,
      status: 'failed',
      error: err instanceof Error ? err.message : String(err),
      completedAt: new Date().toISOString(),
    };
  }
}
