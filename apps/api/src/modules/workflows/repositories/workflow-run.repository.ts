import { sql } from 'kysely';
import { db } from '../../../infrastructure/database/kysely.js';
import type { PaginationResult } from '../../../infrastructure/database/base-repository.js';

export class WorkflowRunRepository {
  async create(data: any): Promise<any> {
    return db.insertInto('workflow_runs').values(data).returningAll().executeTakeFirstOrThrow();
  }

  async findByWorkflow(
    workflowId: string,
    params: { page?: number; limit?: number } = {}
  ): Promise<PaginationResult<any>> {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 20));
    const offset = (page - 1) * limit;

    const countResult = await db
      .selectFrom('workflow_runs')
      .where('workflow_id', '=', workflowId)
      .select((eb: any) => eb.fn.countAll().as('count'))
      .executeTakeFirst();

    const total = Number((countResult as any)?.count || 0);
    const totalPages = Math.ceil(total / limit);

    const data = await db
      .selectFrom('workflow_runs')
      .where('workflow_id', '=', workflowId)
      .selectAll()
      .orderBy('started_at', 'desc')
      .limit(limit)
      .offset(offset)
      .execute();

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  }

  async findById(id: string): Promise<any | null> {
    const result = await db
      .selectFrom('workflow_runs')
      .where('id', '=', id)
      .selectAll()
      .executeTakeFirst();
    return result || null;
  }

  async updateStep(id: string, currentStep: number, stepResults: any[]): Promise<any | null> {
    const result = await db
      .updateTable('workflow_runs')
      .set({
        current_step: currentStep,
        step_results: JSON.stringify(stepResults),
      } as any)
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
    return result || null;
  }

  async markCompleted(id: string): Promise<any | null> {
    const result = await db
      .updateTable('workflow_runs')
      .set({
        status: 'completed',
        completed_at: new Date(),
      })
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
    return result || null;
  }

  async markFailed(id: string, errorMessage: string): Promise<any | null> {
    const result = await db
      .updateTable('workflow_runs')
      .set({
        status: 'failed',
        completed_at: new Date(),
        error_message: errorMessage,
      })
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
    return result || null;
  }

  async setNextStepAt(id: string, nextStepAt: Date | null): Promise<void> {
    await db
      .updateTable('workflow_runs')
      .set({ next_step_at: nextStepAt } as any)
      .where('id', '=', id)
      .execute();
  }

  async findPendingResume(): Promise<any[]> {
    return db
      .selectFrom('workflow_runs')
      .where('status', '=', 'running')
      .where('next_step_at', '<=', new Date())
      .where('next_step_at', 'is not', null)
      .selectAll()
      .execute();
  }

  async updateStatus(id: string, status: string): Promise<any | null> {
    const result = await db
      .updateTable('workflow_runs')
      .set({
        status,
        ...(status === 'approved' ? { started_at: new Date() } : {}),
      } as any)
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
    return result || null;
  }

  async findPendingApproval(organizationId: string): Promise<any[]> {
    return (
      db
        .selectFrom('workflow_runs')
        .innerJoin('workflows', 'workflows.id', 'workflow_runs.workflow_id') as any
    )
      .select([
        'workflow_runs.id',
        'workflow_runs.workflow_id',
        'workflow_runs.status',
        'workflow_runs.contact_ids',
        'workflow_runs.current_step',
        'workflow_runs.created_at',
        'workflows.name as workflow_name',
        'workflows.description as workflow_description',
        'workflows.category',
      ])
      .where('workflows.organization_id', '=', organizationId)
      .where('workflow_runs.status', '=', 'pending_approval')
      .orderBy('workflow_runs.created_at', 'desc')
      .execute();
  }

  // ── New methods for hardening ───────────────────────────────────────────────

  async countRunsToday(workflowId: string): Promise<number> {
    const result = await db
      .selectFrom('workflow_runs')
      .where('workflow_id', '=', workflowId)
      .where('created_at', '>=', sql`now() - interval '24 hours'` as any)
      .select((eb: any) => eb.fn.countAll().as('count'))
      .executeTakeFirst();
    return Number((result as any)?.count || 0);
  }

  async countActiveRuns(workflowId: string): Promise<number> {
    const result = await db
      .selectFrom('workflow_runs')
      .where('workflow_id', '=', workflowId)
      .where('status', 'in', ['running', 'pending_approval', 'approved'])
      .select((eb: any) => eb.fn.countAll().as('count'))
      .executeTakeFirst();
    return Number((result as any)?.count || 0);
  }

  async cancelRun(id: string, userId: string): Promise<any | null> {
    const result = await db
      .updateTable('workflow_runs')
      .set({
        status: 'canceled',
        completed_at: new Date(),
        canceled_at: new Date(),
        canceled_by: userId,
      } as any)
      .where('id', '=', id)
      .where('status', 'in', ['running', 'pending_approval', 'approved'])
      .returningAll()
      .executeTakeFirst();
    return result || null;
  }

  async claimDelayedRun(id: string): Promise<boolean> {
    const result = await db
      .updateTable('workflow_runs')
      .set({ next_step_at: null } as any)
      .where('id', '=', id)
      .where('status', '=', 'running')
      .where('next_step_at', 'is not', null)
      .executeTakeFirst();
    return Number(result.numUpdatedRows) > 0;
  }

  async updateHeartbeat(id: string): Promise<void> {
    await db
      .updateTable('workflow_runs')
      .set({ last_heartbeat_at: new Date() } as any)
      .where('id', '=', id)
      .execute();
  }

  async updateRetryState(id: string, retryCount: number, errorHistory: any[]): Promise<void> {
    await db
      .updateTable('workflow_runs')
      .set({
        retry_count: retryCount,
        error_history: JSON.stringify(errorHistory),
      } as any)
      .where('id', '=', id)
      .execute();
  }

  async findStuckRuns(thresholdMinutes: number): Promise<any[]> {
    const threshold = new Date(Date.now() - thresholdMinutes * 60000);
    return db
      .selectFrom('workflow_runs')
      .where('status', '=', 'running')
      .where('last_heartbeat_at', '<', threshold)
      .where('last_heartbeat_at', 'is not', null)
      .selectAll()
      .execute();
  }

  async findByBatchId(batchId: string): Promise<any[]> {
    return db
      .selectFrom('workflow_runs')
      .where('batch_id', '=', batchId)
      .selectAll()
      .orderBy('created_at', 'asc')
      .execute();
  }

  async updateParallelState(id: string, parallelState: any): Promise<void> {
    await db
      .updateTable('workflow_runs')
      .set({ parallel_state: parallelState ? JSON.stringify(parallelState) : null } as any)
      .where('id', '=', id)
      .execute();
  }

  async updateBranchStatus(id: string, branchKey: string, status: string): Promise<void> {
    await db
      .updateTable('workflow_runs')
      .set({
        parallel_state: sql`jsonb_set(
          COALESCE(parallel_state, '{}'),
          ${sql.lit(`{branches,${branchKey}}`)},
          ${sql.lit(`"${status}"`)}::jsonb
        )`,
      } as any)
      .where('id', '=', id)
      .execute();
  }

  async appendBranchResult(id: string, branchKey: string, result: any): Promise<void> {
    await db
      .updateTable('workflow_runs')
      .set({
        parallel_state: sql`jsonb_set(
          COALESCE(parallel_state, '{}'),
          ${sql.lit(`{results,${branchKey}}`)},
          COALESCE(parallel_state->'results'->${sql.lit(branchKey)}, '[]'::jsonb) || ${sql.lit(JSON.stringify(result))}::jsonb
        )`,
      } as any)
      .where('id', '=', id)
      .execute();
  }

  async findChildRuns(parentRunId: string): Promise<any[]> {
    return db
      .selectFrom('workflow_runs')
      .where('parent_run_id', '=', parentRunId)
      .selectAll()
      .execute();
  }
}

export const workflowRunRepository = new WorkflowRunRepository();
