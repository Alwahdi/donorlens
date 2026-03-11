import { db } from '../../infrastructure/database/kysely.js';
import { sql } from 'kysely';
import { queues } from '../../infrastructure/jobs/queues.js';

export interface CreatePlaybookInput {
  name: string;
  description?: string;
  category: 'retention' | 'acquisition' | 'engagement' | 'campaign' | 'event';
  triggerConditions?: Record<string, unknown>;
  steps: Array<{ type: string; config: Record<string, unknown> }>;
  approvalRequired?: boolean;
  successMetric?: string;
}

export async function listPlaybooks(
  orgId: string,
  opts: { category?: string; includeTemplates?: boolean } = {}
) {
  let query = db
    .selectFrom('playbooks')
    .selectAll()
    .where((eb) =>
      eb.or([
        eb('organization_id', '=', orgId),
        ...(opts.includeTemplates !== false ? [eb('is_template', '=', true)] : []),
      ])
    )
    .orderBy('created_at', 'desc');

  if (opts.category) {
    query = query.where('category', '=', opts.category);
  }

  return query.execute();
}

export async function getPlaybook(orgId: string, playbookId: string) {
  return db
    .selectFrom('playbooks')
    .selectAll()
    .where('id', '=', playbookId)
    .where((eb) => eb.or([eb('organization_id', '=', orgId), eb('is_template', '=', true)]))
    .executeTakeFirst();
}

export async function createPlaybook(orgId: string, data: CreatePlaybookInput) {
  const [row] = await db
    .insertInto('playbooks')
    .values({
      organization_id: orgId,
      name: data.name,
      description: data.description ?? null,
      category: data.category,
      trigger_conditions: (data.triggerConditions ?? {}) as any,
      steps: data.steps as any,
      approval_required: data.approvalRequired ?? true,
      success_metric: data.successMetric ?? null,
    })
    .returningAll()
    .execute();
  return row;
}

export async function startPlaybookRun(
  orgId: string,
  playbookId: string,
  opts: { contactIds?: string[]; triggeredBy?: string }
) {
  const playbook = await getPlaybook(orgId, playbookId);
  if (!playbook) throw new Error('Playbook not found');

  const approvalRequired =
    (playbook as any).approvalRequired ?? (playbook as any).approval_required;
  const status = approvalRequired ? 'pending_approval' : 'approved';

  const [run] = await db
    .insertInto('playbook_runs')
    .values({
      organization_id: orgId,
      playbook_id: playbookId,
      status,
      triggered_by: opts.triggeredBy ?? null,
      contact_ids:
        sql`${sql.raw(`ARRAY[${(opts.contactIds ?? []).map((id) => `'${id}'::uuid`).join(',')}]::uuid[]`)}` as any,
      step_results: [] as any,
    })
    .returningAll()
    .execute();

  if (status === 'approved') {
    await queues.workflows.add('run-playbook', {
      organizationId: orgId,
      runId: run.id,
    });
  }

  return run;
}

export async function approveRun(orgId: string, runId: string) {
  const run = await db
    .updateTable('playbook_runs')
    .set({ status: 'approved' })
    .where('id', '=', runId)
    .where('organization_id', '=', orgId)
    .where('status', '=', 'pending_approval')
    .returningAll()
    .executeTakeFirst();

  if (!run) throw new Error('Run not found or not pending approval');

  await queues.workflows.add('run-playbook', {
    organizationId: orgId,
    runId: run.id,
  });

  return run;
}

export async function rejectRun(orgId: string, runId: string) {
  const run = await db
    .updateTable('playbook_runs')
    .set({ status: 'rejected' })
    .where('id', '=', runId)
    .where('organization_id', '=', orgId)
    .where('status', '=', 'pending_approval')
    .returningAll()
    .executeTakeFirst();

  if (!run) throw new Error('Run not found or not pending approval');
  return run;
}

export async function getRunStatus(orgId: string, runId: string) {
  return db
    .selectFrom('playbook_runs')
    .selectAll()
    .where('id', '=', runId)
    .where('organization_id', '=', orgId)
    .executeTakeFirst();
}

export async function listPendingRuns(orgId: string) {
  return db
    .selectFrom('playbook_runs')
    .innerJoin('playbooks', 'playbooks.id', 'playbook_runs.playbook_id')
    .select([
      'playbook_runs.id',
      'playbook_runs.playbook_id',
      'playbook_runs.status',
      'playbook_runs.contact_ids',
      'playbook_runs.current_step',
      'playbook_runs.created_at',
      'playbooks.name as playbook_name',
      'playbooks.description as playbook_description',
      'playbooks.category',
    ])
    .where('playbook_runs.organization_id', '=', orgId)
    .where('playbook_runs.status', '=', 'pending_approval')
    .orderBy('playbook_runs.created_at', 'desc')
    .execute();
}

export async function listRuns(
  orgId: string,
  opts: { playbookId?: string; status?: string; limit?: number } = {}
) {
  let query = db
    .selectFrom('playbook_runs')
    .innerJoin('playbooks', 'playbooks.id', 'playbook_runs.playbook_id')
    .select([
      'playbook_runs.id',
      'playbook_runs.playbook_id',
      'playbook_runs.status',
      'playbook_runs.contact_ids',
      'playbook_runs.current_step',
      'playbook_runs.step_results',
      'playbook_runs.started_at',
      'playbook_runs.completed_at',
      'playbook_runs.created_at',
      'playbooks.name as playbook_name',
      'playbooks.category',
    ])
    .where('playbook_runs.organization_id', '=', orgId)
    .orderBy('playbook_runs.created_at', 'desc');

  if (opts.playbookId) {
    query = query.where('playbook_runs.playbook_id', '=', opts.playbookId);
  }
  if (opts.status) {
    query = query.where('playbook_runs.status', '=', opts.status);
  }

  return query.limit(opts.limit ?? 50).execute();
}
