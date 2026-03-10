import { sql } from 'kysely';
import { db } from '../../../infrastructure/database/kysely.js';
import type { AIExperiment, AIExperimentAssignment } from '../types.js';

export async function createExperiment(data: {
  organizationId?: string;
  name: string;
  description?: string;
  experimentType: string;
  targetFlag?: string;
  variants: unknown[];
  minSampleSize?: number;
  confidenceLevel?: number;
}): Promise<AIExperiment> {
  const row = await db
    .insertInto('ai_experiments' as any)
    .values({
      organization_id: data.organizationId ?? null,
      name: data.name,
      description: data.description ?? null,
      experiment_type: data.experimentType,
      target_flag: data.targetFlag ?? null,
      variants: JSON.stringify(data.variants),
      min_sample_size: data.minSampleSize ?? 100,
      confidence_level: data.confidenceLevel ?? 0.95,
    })
    .returningAll()
    .executeTakeFirstOrThrow();

  return mapExperiment(row);
}

export async function getExperimentById(id: string): Promise<AIExperiment | null> {
  const row = await db
    .selectFrom('ai_experiments' as any)
    .where('id', '=', id)
    .selectAll()
    .executeTakeFirst();

  return row ? mapExperiment(row) : null;
}

export async function listExperiments(
  organizationId: string,
  status?: string
): Promise<AIExperiment[]> {
  let query = db
    .selectFrom('ai_experiments' as any)
    .where((eb: any) =>
      eb.or([eb('organization_id', '=', organizationId), eb('organization_id', 'is', null)])
    );

  if (status) query = query.where('status', '=', status);

  const rows = await query.selectAll().orderBy('created_at', 'desc').execute();
  return rows.map(mapExperiment);
}

export async function getRunningExperiments(organizationId: string): Promise<AIExperiment[]> {
  const rows = await db
    .selectFrom('ai_experiments' as any)
    .where('status', '=', 'running')
    .where((eb: any) =>
      eb.or([eb('organization_id', '=', organizationId), eb('organization_id', 'is', null)])
    )
    .selectAll()
    .execute();

  return rows.map(mapExperiment);
}

export async function updateExperiment(
  id: string,
  data: Partial<{
    name: string;
    description: string;
    status: string;
    winnerVariant: string;
    results: unknown;
    startedAt: Date;
    endedAt: Date;
  }>
): Promise<AIExperiment> {
  const values: Record<string, unknown> = { updated_at: new Date() };
  if (data.name !== undefined) values.name = data.name;
  if (data.description !== undefined) values.description = data.description;
  if (data.status !== undefined) values.status = data.status;
  if (data.winnerVariant !== undefined) values.winner_variant = data.winnerVariant;
  if (data.results !== undefined) values.results = JSON.stringify(data.results);
  if (data.startedAt !== undefined) values.started_at = data.startedAt;
  if (data.endedAt !== undefined) values.ended_at = data.endedAt;

  const row = await db
    .updateTable('ai_experiments' as any)
    .set(values)
    .where('id', '=', id)
    .returningAll()
    .executeTakeFirstOrThrow();

  return mapExperiment(row);
}

export async function deleteExperiment(id: string): Promise<void> {
  await db
    .deleteFrom('ai_experiments' as any)
    .where('id', '=', id)
    .execute();
}

export async function getAssignment(
  experimentId: string,
  userId: string
): Promise<AIExperimentAssignment | null> {
  const row = await db
    .selectFrom('ai_experiment_assignments' as any)
    .where('experiment_id', '=', experimentId)
    .where('user_id', '=', userId)
    .selectAll()
    .executeTakeFirst();

  return row ? mapAssignment(row) : null;
}

export async function createAssignment(data: {
  experimentId: string;
  organizationId: string;
  userId: string;
  variantId: string;
}): Promise<AIExperimentAssignment> {
  const row = await db
    .insertInto('ai_experiment_assignments' as any)
    .values({
      experiment_id: data.experimentId,
      organization_id: data.organizationId,
      user_id: data.userId,
      variant_id: data.variantId,
    })
    .returningAll()
    .executeTakeFirstOrThrow();

  return mapAssignment(row);
}

export async function getVariantCounts(experimentId: string): Promise<Record<string, number>> {
  const rows = await db
    .selectFrom('ai_experiment_assignments' as any)
    .where('experiment_id', '=', experimentId)
    .select(['variant_id', sql<number>`count(*)`.as('count')])
    .groupBy('variant_id')
    .execute();

  const counts: Record<string, number> = {};
  for (const r of rows as any[]) {
    counts[r.variantId ?? r.variant_id] = Number(r.count ?? 0);
  }
  return counts;
}

function mapExperiment(row: any): AIExperiment {
  return {
    id: row.id,
    organizationId: row.organizationId ?? row.organization_id ?? undefined,
    name: row.name,
    description: row.description ?? undefined,
    status: row.status,
    experimentType: row.experimentType ?? row.experiment_type,
    targetFlag: row.targetFlag ?? row.target_flag ?? undefined,
    variants: typeof row.variants === 'string' ? JSON.parse(row.variants) : row.variants,
    minSampleSize: Number(row.minSampleSize ?? row.min_sample_size ?? 100),
    confidenceLevel: Number(row.confidenceLevel ?? row.confidence_level ?? 0.95),
    winnerVariant: row.winnerVariant ?? row.winner_variant ?? undefined,
    results: typeof row.results === 'string' ? JSON.parse(row.results) : (row.results ?? {}),
    startedAt:
      (row.startedAt ?? row.started_at)?.toISOString?.() ??
      row.startedAt ??
      row.started_at ??
      undefined,
    endedAt:
      (row.endedAt ?? row.ended_at)?.toISOString?.() ?? row.endedAt ?? row.ended_at ?? undefined,
    createdAt:
      (row.createdAt ?? row.created_at)?.toISOString?.() ?? row.createdAt ?? row.created_at,
    updatedAt:
      (row.updatedAt ?? row.updated_at)?.toISOString?.() ?? row.updatedAt ?? row.updated_at,
  };
}

function mapAssignment(row: any): AIExperimentAssignment {
  return {
    id: row.id,
    experimentId: row.experimentId ?? row.experiment_id,
    organizationId: row.organizationId ?? row.organization_id,
    userId: row.userId ?? row.user_id,
    variantId: row.variantId ?? row.variant_id,
    createdAt:
      (row.createdAt ?? row.created_at)?.toISOString?.() ?? row.createdAt ?? row.created_at,
  };
}
