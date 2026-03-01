import { sql } from 'kysely';
import { db } from '../../../infrastructure/database/kysely.js';
import type { PaginationResult } from '../../../infrastructure/database/base-repository.js';

export class WorkflowRunRepository {
  async create(data: any): Promise<any> {
    return db
      .insertInto('workflow_runs')
      .values(data)
      .returningAll()
      .executeTakeFirstOrThrow();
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

    const total = Number(countResult?.count || 0);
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

  async setNextStepAt(id: string, nextStepAt: Date): Promise<void> {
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
}

export const workflowRunRepository = new WorkflowRunRepository();
