import { db } from '../../infrastructure/database/kysely.js';
import { sql } from 'kysely';
import type { ImportJob, ImportStatus, ValidationError, MappingTemplate } from './types.js';

export class ImportJobRepository {
  async create(data: {
    organizationId: string;
    entityType: string;
    fileName: string;
    totalRows: number;
    validRows: number;
    invalidRows: number;
    columnMapping: Record<string, string>;
    validationErrors: ValidationError[];
    createdBy: string;
  }): Promise<ImportJob> {
    const row = await db
      .insertInto('import_jobs')
      .values({
        organization_id: data.organizationId,
        entity_type: data.entityType,
        file_name: data.fileName,
        total_rows: data.totalRows,
        valid_rows: data.validRows,
        invalid_rows: data.invalidRows,
        column_mapping: sql`${JSON.stringify(data.columnMapping)}::jsonb`,
        validation_errors: sql`${JSON.stringify(data.validationErrors)}::jsonb`,
        created_by: data.createdBy,
        status: 'pending',
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    return this.toEntity(row);
  }

  async findById(orgId: string, id: string): Promise<ImportJob | null> {
    const row = await db
      .selectFrom('import_jobs')
      .selectAll()
      .where('id', '=', id)
      .where('organization_id', '=', orgId)
      .executeTakeFirst();

    return row ? this.toEntity(row) : null;
  }

  async findPaginated(
    orgId: string,
    page: number,
    limit: number
  ): Promise<{ data: ImportJob[]; total: number }> {
    const offset = (page - 1) * limit;

    const [rows, countResult] = await Promise.all([
      db
        .selectFrom('import_jobs')
        .selectAll()
        .where('organization_id', '=', orgId)
        .orderBy('created_at', 'desc')
        .offset(offset)
        .limit(limit)
        .execute(),
      db
        .selectFrom('import_jobs')
        .select(db.fn.count<number>('id').as('count'))
        .where('organization_id', '=', orgId)
        .executeTakeFirstOrThrow(),
    ]);

    return {
      data: rows.map((r) => this.toEntity(r)),
      total: Number(countResult.count),
    };
  }

  async updateStatus(
    id: string,
    status: ImportStatus,
    counts?: Partial<{
      validRows: number;
      invalidRows: number;
      importedRows: number;
      skippedRows: number;
      updatedRows: number;
      errorRows: number;
    }>,
    extras?: Partial<{
      columnMapping: Record<string, string>;
      duplicateStrategy: string;
      validationErrors: ValidationError[];
      entityType: string;
      importedRecordIds: string[];
    }>
  ): Promise<void> {
    const set: Record<string, any> = {
      status,
      updated_at: new Date(),
    };
    if (status === 'processing') set.started_at = new Date();
    if (status === 'completed' || status === 'failed') set.completed_at = new Date();
    if (counts?.validRows !== undefined) set.valid_rows = counts.validRows;
    if (counts?.invalidRows !== undefined) set.invalid_rows = counts.invalidRows;
    if (counts?.importedRows !== undefined) set.imported_rows = counts.importedRows;
    if (counts?.skippedRows !== undefined) set.skipped_rows = counts.skippedRows;
    if (counts?.updatedRows !== undefined) set.updated_rows = counts.updatedRows;
    if (counts?.errorRows !== undefined) set.error_rows = counts.errorRows;
    if (extras?.columnMapping !== undefined) set.column_mapping = sql`${JSON.stringify(extras.columnMapping)}::jsonb`;
    if (extras?.duplicateStrategy !== undefined) set.duplicate_strategy = extras.duplicateStrategy;
    if (extras?.validationErrors !== undefined) set.validation_errors = sql`${JSON.stringify(extras.validationErrors)}::jsonb`;
    if (extras?.entityType !== undefined) set.entity_type = extras.entityType;
    if (extras?.importedRecordIds !== undefined) set.imported_record_ids = sql`${JSON.stringify(extras.importedRecordIds)}::jsonb`;

    await (db.updateTable('import_jobs') as any)
      .set(set)
      .where('id', '=', id)
      .execute();
  }

  async hasActiveImport(orgId: string): Promise<boolean> {
    const active = await db
      .selectFrom('import_jobs')
      .select('id')
      .where('organization_id', '=', orgId)
      .where('status', '=', 'processing')
      .executeTakeFirst();
    return !!active;
  }

  async updateProgress(id: string, progress: number, processedRows: number, counts?: Partial<{
    importedRows: number;
    skippedRows: number;
    updatedRows: number;
    errorRows: number;
  }>): Promise<void> {
    const set: Record<string, any> = {
      progress,
      processed_rows: processedRows,
      updated_at: new Date(),
    };
    if (counts?.importedRows !== undefined) set.imported_rows = counts.importedRows;
    if (counts?.skippedRows !== undefined) set.skipped_rows = counts.skippedRows;
    if (counts?.updatedRows !== undefined) set.updated_rows = counts.updatedRows;
    if (counts?.errorRows !== undefined) set.error_rows = counts.errorRows;

    await (db.updateTable('import_jobs') as any)
      .set(set)
      .where('id', '=', id)
      .execute();
  }

  private toEntity(row: any): ImportJob {
    return {
      id: row.id,
      organizationId: row.organizationId ?? row.organization_id,
      entityType: row.entityType ?? row.entity_type,
      status: row.status,
      fileName: row.fileName ?? row.file_name,
      totalRows: row.totalRows ?? row.total_rows,
      validRows: row.validRows ?? row.valid_rows,
      invalidRows: row.invalidRows ?? row.invalid_rows,
      importedRows: row.importedRows ?? row.imported_rows,
      skippedRows: row.skippedRows ?? row.skipped_rows,
      updatedRows: row.updatedRows ?? row.updated_rows,
      errorRows: row.errorRows ?? row.error_rows,
      columnMapping: typeof row.columnMapping === 'string' ? JSON.parse(row.columnMapping) : (row.columnMapping ?? row.column_mapping ?? {}),
      duplicateStrategy: row.duplicateStrategy ?? row.duplicate_strategy,
      validationErrors: typeof row.validationErrors === 'string' ? JSON.parse(row.validationErrors) : (row.validationErrors ?? row.validation_errors ?? []),
      importedRecordIds: typeof row.importedRecordIds === 'string' ? JSON.parse(row.importedRecordIds) : (row.importedRecordIds ?? row.imported_record_ids ?? []),
      progress: row.progress ?? 0,
      processedRows: row.processedRows ?? row.processed_rows ?? 0,
      startedAt: row.startedAt ?? row.started_at ?? null,
      completedAt: row.completedAt ?? row.completed_at ?? null,
      createdBy: row.createdBy ?? row.created_by,
      createdAt: row.createdAt ?? row.created_at,
      updatedAt: row.updatedAt ?? row.updated_at,
    };
  }
}

export const importJobRepository = new ImportJobRepository();

export class MappingTemplateRepository {
  async create(data: {
    organizationId: string;
    name: string;
    entityType: string;
    columnMapping: Record<string, string>;
    sourcePlatform?: string;
    createdBy: string;
  }): Promise<MappingTemplate> {
    const row = await db
      .insertInto('import_mapping_templates')
      .values({
        organization_id: data.organizationId,
        name: data.name,
        entity_type: data.entityType,
        column_mapping: sql`${JSON.stringify(data.columnMapping)}::jsonb`,
        source_platform: data.sourcePlatform || null,
        created_by: data.createdBy,
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    return this.toEntity(row);
  }

  async findByOrg(orgId: string, entityType?: string): Promise<MappingTemplate[]> {
    let query = db
      .selectFrom('import_mapping_templates')
      .selectAll()
      .where('organization_id', '=', orgId);

    if (entityType) {
      query = query.where('entity_type', '=', entityType);
    }

    const rows = await query.orderBy('is_default', 'desc').orderBy('name', 'asc').execute();
    return rows.map((r) => this.toEntity(r));
  }

  async findById(orgId: string, id: string): Promise<MappingTemplate | null> {
    const row = await db
      .selectFrom('import_mapping_templates')
      .selectAll()
      .where('id', '=', id)
      .where('organization_id', '=', orgId)
      .executeTakeFirst();

    return row ? this.toEntity(row) : null;
  }

  async update(id: string, orgId: string, data: {
    name?: string;
    columnMapping?: Record<string, string>;
    isDefault?: boolean;
  }): Promise<MappingTemplate> {
    const set: Record<string, any> = { updated_at: new Date() };
    if (data.name !== undefined) set.name = data.name;
    if (data.columnMapping !== undefined) set.column_mapping = sql`${JSON.stringify(data.columnMapping)}::jsonb`;
    if (data.isDefault !== undefined) set.is_default = data.isDefault;

    const row = await (db.updateTable('import_mapping_templates') as any)
      .set(set)
      .where('id', '=', id)
      .where('organization_id', '=', orgId)
      .returningAll()
      .executeTakeFirstOrThrow();

    return this.toEntity(row);
  }

  async delete(id: string, orgId: string): Promise<void> {
    await db
      .deleteFrom('import_mapping_templates')
      .where('id', '=', id)
      .where('organization_id', '=', orgId)
      .execute();
  }

  private toEntity(row: any): MappingTemplate {
    return {
      id: row.id,
      organizationId: row.organizationId ?? row.organization_id,
      name: row.name,
      entityType: row.entityType ?? row.entity_type,
      columnMapping: typeof row.columnMapping === 'string' ? JSON.parse(row.columnMapping) : (row.columnMapping ?? row.column_mapping ?? {}),
      sourcePlatform: row.sourcePlatform ?? row.source_platform ?? null,
      isDefault: row.isDefault ?? row.is_default ?? false,
      createdBy: row.createdBy ?? row.created_by,
      createdAt: row.createdAt ?? row.created_at,
      updatedAt: row.updatedAt ?? row.updated_at,
    };
  }
}

export const mappingTemplateRepository = new MappingTemplateRepository();
