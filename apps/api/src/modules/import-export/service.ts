import { db, withTransaction } from '../../infrastructure/database/kysely.js';
import { importJobRepository } from './repository.js';
import { fieldMaps, autoDetectMapping, detectEntityTypeFromHeaders, isCustomFieldTarget, isDirectColumn } from './field-maps.js';
import { filterCoreHeaders, summarizeClassification } from './column-classifier.js';
import { parseCsv } from './parsers/csv-parser.js';
import { parseXlsx } from './parsers/xlsx-parser.js';
import { CsvExporter } from '../reports/exporters/csv-exporter.js';
import { XlsxExporter } from '../reports/exporters/xlsx-exporter.js';
import { NotFoundError, BadRequestError } from '../../infrastructure/errors/index.js';
import { logger } from '../../infrastructure/observability/index.js';
import { applyFieldTransform, splitFullName } from './transforms.js';
import { getPresetMapping } from './platform-presets.js';
import { aiDetectMapping, aiDetectEntityType } from './ai-mapper.js';
import { cache } from '../../infrastructure/cache/redis.js';
import type {
  EntityType,
  ExportFormat,
  ImportPreview,
  ImportResult,
  PreviewRow,
  ValidationError,
  ParsedFileData,
  DuplicateStrategy,
  MappingConfidence,
  MappingSource,
  DataQualitySuggestion,
  EntityTypeDetection,
  ImportFieldDef,
} from './types.js';
import type { ColumnClassificationSummary } from './column-classifier.js';
import type { ReportResult, ColumnDefinition } from '../reports/types.js';

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const MAX_ROWS = 50_000;
const BATCH_SIZE = 500;
const PREVIEW_ROWS = 50;
const IMPORT_STORE_TTL = 1800; // 30min in seconds

interface StoredJob {
  rows: Record<string, string>[];
  headers: string[];
}

function importCacheKey(jobId: string): string {
  return `import:${jobId}`;
}

async function storeJobData(jobId: string, data: StoredJob): Promise<void> {
  await cache.set(importCacheKey(jobId), data, IMPORT_STORE_TTL);
}

async function getJobData(jobId: string): Promise<StoredJob | null> {
  return cache.get<StoredJob>(importCacheKey(jobId));
}

async function deleteJobData(jobId: string): Promise<void> {
  await cache.del(importCacheKey(jobId));
}

export class ImportExportService {
  async uploadAndPreview(
    orgId: string,
    userId: string,
    entityType: EntityType | undefined,
    fileName: string,
    buffer: Buffer,
    presetId?: string
  ): Promise<ImportPreview & { detectedType?: EntityTypeDetection; columnClassification?: ColumnClassificationSummary }> {
    if (buffer.length > MAX_FILE_SIZE) {
      throw new BadRequestError('File exceeds 10MB limit', 'FILE_TOO_LARGE');
    }

    const ext = fileName.toLowerCase().split('.').pop();
    let parsed: ParsedFileData;

    if (ext === 'xlsx' || ext === 'xls') {
      parsed = await parseXlsx(buffer);
    } else if (ext === 'csv') {
      parsed = parseCsv(buffer);
    } else {
      throw new BadRequestError('Unsupported file type. Use CSV or XLSX.', 'UNSUPPORTED_FILE_TYPE');
    }

    if (parsed.rows.length === 0) {
      throw new BadRequestError('File is empty', 'EMPTY_FILE');
    }
    if (parsed.rows.length > MAX_ROWS) {
      throw new BadRequestError(`File exceeds ${MAX_ROWS.toLocaleString()} row limit`, 'TOO_MANY_ROWS');
    }

    // Step 1: Classify columns — filter noise before detection/mapping
    const classification = summarizeClassification(parsed.headers);
    const { coreHeaders } = filterCoreHeaders(parsed.headers);

    logger.info({
      fileName,
      totalHeaders: parsed.headers.length,
      coreHeaders: coreHeaders.length,
      skippedHeaders: classification.skipped,
      breakdown: classification.breakdown,
    }, 'Column classification complete');

    // Step 2: Auto-detect entity type if not provided (using core headers only)
    let detectedType: EntityTypeDetection | undefined;
    if (!entityType) {
      const heuristic = detectEntityTypeFromHeaders(parsed.headers, parsed.rows.slice(0, 10));

      if (heuristic.confidence < 0.6) {
        try {
          const aiDetection = await aiDetectEntityType(coreHeaders, parsed.rows.slice(0, 5));
          if (aiDetection && aiDetection.confidence > heuristic.confidence) {
            detectedType = aiDetection;
            entityType = aiDetection.entityType;
          } else {
            detectedType = heuristic;
            entityType = heuristic.entityType;
          }
        } catch {
          detectedType = heuristic;
          entityType = heuristic.entityType;
        }
      } else {
        detectedType = heuristic;
        entityType = heuristic.entityType;
      }
    }

    // Step 3: Mapping priority — preset → AI (core headers only) → alias-based
    let suggestedMapping: Record<string, string>;
    let mappingConfidence: Record<string, MappingConfidence> | undefined;
    let mappingSource: MappingSource | undefined;

    if (presetId) {
      const presetMapping = getPresetMapping(presetId, entityType);
      if (presetMapping) {
        suggestedMapping = this.applyPresetMapping(parsed.headers, presetMapping);
        mappingSource = 'preset';
      } else {
        suggestedMapping = autoDetectMapping(coreHeaders, entityType);
        mappingSource = 'alias';
      }
    } else {
      try {
        const aiResult = await aiDetectMapping(parsed.headers, parsed.rows.slice(0, 5), entityType);
        if (aiResult) {
          suggestedMapping = aiResult.mapping;
          mappingConfidence = aiResult.confidence;
          mappingSource = 'ai';
        } else {
          suggestedMapping = autoDetectMapping(coreHeaders, entityType);
          mappingSource = 'alias';
        }
      } catch {
        suggestedMapping = autoDetectMapping(coreHeaders, entityType);
        mappingSource = 'alias';
      }
    }

    const { validRows, invalidRows, previewRows, errors } = this.validateRows(
      parsed.rows.slice(0, PREVIEW_ROWS),
      suggestedMapping,
      entityType,
      0
    );

    const fullValidation = this.validateRows(parsed.rows, suggestedMapping, entityType, 0);

    const job = await importJobRepository.create({
      organizationId: orgId,
      entityType,
      fileName,
      totalRows: parsed.rows.length,
      validRows: fullValidation.validRows,
      invalidRows: fullValidation.invalidRows,
      columnMapping: suggestedMapping,
      validationErrors: fullValidation.errors.slice(0, 500),
      createdBy: userId,
    });

    await storeJobData(job.id, {
      rows: parsed.rows,
      headers: parsed.headers,
    });

    return {
      jobId: job.id,
      entityType,
      fileName,
      totalRows: parsed.rows.length,
      validRows: fullValidation.validRows,
      invalidRows: fullValidation.invalidRows,
      suggestedMapping,
      headers: parsed.headers,
      preview: previewRows,
      availableFields: fieldMaps[entityType],
      mappingConfidence,
      mappingSource,
      detectedType,
      columnClassification: classification,
    };
  }

  async applyMapping(
    orgId: string,
    jobId: string,
    columnMapping: Record<string, string>,
    duplicateStrategy: DuplicateStrategy,
    entityTypeOverride?: EntityType
  ): Promise<{ validRows: number; invalidRows: number; preview: PreviewRow[]; errors: ValidationError[]; availableFields?: ImportFieldDef[] }> {
    const job = await importJobRepository.findById(orgId, jobId);
    if (!job) throw new NotFoundError('Import job not found', 'IMPORT_JOB_NOT_FOUND');

    const stored = await getJobData(jobId);
    if (!stored) throw new BadRequestError('File data expired. Please re-upload.', 'DATA_EXPIRED');

    const entityType = entityTypeOverride || job.entityType as EntityType;
    const entityTypeChanged = entityTypeOverride && entityTypeOverride !== job.entityType;

    let finalMapping = columnMapping;
    if (entityTypeChanged) {
      const { coreHeaders } = filterCoreHeaders(stored.headers);
      finalMapping = autoDetectMapping(coreHeaders, entityType);
    }

    const { validRows, invalidRows, previewRows, errors } = this.validateRows(
      stored.rows,
      finalMapping,
      entityType,
      0
    );

    const extras: Record<string, any> = {
      columnMapping: finalMapping,
      duplicateStrategy,
      validationErrors: errors.slice(0, 500),
    };
    if (entityTypeChanged) extras.entityType = entityType;

    await importJobRepository.updateStatus(jobId, 'ready', { validRows, invalidRows }, extras);

    return {
      validRows,
      invalidRows,
      preview: previewRows.slice(0, PREVIEW_ROWS),
      errors: errors.slice(0, 500),
      ...(entityTypeChanged ? { availableFields: fieldMaps[entityType] } : {}),
    };
  }

  async executeImport(orgId: string, jobId: string, userId: string): Promise<ImportResult> {
    const job = await importJobRepository.findById(orgId, jobId);
    if (!job) throw new NotFoundError('Import job not found', 'IMPORT_JOB_NOT_FOUND');
    if (job.status !== 'ready' && job.status !== 'pending') {
      throw new BadRequestError('Import job is not in a valid state for execution', 'INVALID_JOB_STATE');
    }

    const stored = await getJobData(jobId);
    if (!stored) throw new BadRequestError('File data expired. Please re-upload.', 'DATA_EXPIRED');

    await importJobRepository.updateStatus(jobId, 'processing');

    const entityType = job.entityType as EntityType;
    const mapping = job.columnMapping;
    const strategy = job.duplicateStrategy as DuplicateStrategy;

    let importedRows = 0;
    let skippedRows = 0;
    let updatedRows = 0;
    let errorRows = 0;
    const importErrors: ValidationError[] = [];

    try {
      const { validMapped } = this.mapRows(stored.rows, mapping, entityType);

      for (let batchStart = 0; batchStart < validMapped.length; batchStart += BATCH_SIZE) {
        const batch = validMapped.slice(batchStart, batchStart + BATCH_SIZE);

        try {
          const result = await this.insertBatch(orgId, entityType, batch, strategy, userId);
          importedRows += result.imported;
          skippedRows += result.skipped;
          updatedRows += result.updated;
        } catch (err: any) {
          logger.error({ err, jobId, batchStart }, 'Batch import failed');
          errorRows += batch.length;
          importErrors.push({
            row: batchStart + 1,
            field: '',
            message: `Batch failed: ${err.message}`,
          });
        }
      }

      const finalStatus = errorRows === 0 ? 'completed' : (importedRows > 0 ? 'completed' : 'failed');
      await importJobRepository.updateStatus(
        jobId,
        finalStatus,
        { importedRows, skippedRows, updatedRows, errorRows },
        { validationErrors: importErrors.slice(0, 500) }
      );

      await deleteJobData(jobId);

      return {
        jobId,
        status: finalStatus,
        totalRows: stored.rows.length,
        importedRows,
        skippedRows,
        updatedRows,
        errorRows,
        errors: importErrors.slice(0, 500),
      };
    } catch (err: any) {
      await importJobRepository.updateStatus(jobId, 'failed', undefined, {
        validationErrors: [{ row: 0, field: '', message: err.message }],
      });
      throw err;
    }
  }

  async getJob(orgId: string, jobId: string) {
    const job = await importJobRepository.findById(orgId, jobId);
    if (!job) throw new NotFoundError('Import job not found', 'IMPORT_JOB_NOT_FOUND');
    return job;
  }

  async getHistory(orgId: string, page: number, limit: number) {
    return importJobRepository.findPaginated(orgId, page, limit);
  }

  async exportData(
    orgId: string,
    entityType: EntityType,
    format: ExportFormat,
    filters?: Record<string, any>
  ): Promise<{ buffer: Buffer; contentType: string; fileName: string }> {
    const { columns, rows } = await this.fetchExportData(orgId, entityType, filters);

    const reportResult: ReportResult = {
      columns,
      rows,
      summary: { totalRows: rows.length, exportedAt: new Date().toISOString() },
    };

    const title = `${entityType}-export`;
    let buffer: Buffer;
    let contentType: string;
    let ext: string;

    if (format === 'xlsx') {
      const exporter = new XlsxExporter();
      buffer = await exporter.export(reportResult, title);
      contentType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      ext = 'xlsx';
    } else {
      const exporter = new CsvExporter();
      buffer = await exporter.export(reportResult, title);
      contentType = 'text/csv';
      ext = 'csv';
    }

    const date = new Date().toISOString().split('T')[0];
    return { buffer, contentType, fileName: `${entityType}-export-${date}.${ext}` };
  }

  // ─── Private Helpers ───────────────────────────────────────────────────

  private validateRows(
    rows: Record<string, string>[],
    mapping: Record<string, string>,
    entityType: EntityType,
    _offset: number
  ): { validRows: number; invalidRows: number; previewRows: PreviewRow[]; errors: ValidationError[] } {
    const fields = fieldMaps[entityType];
    const realFields = fields.filter((f) => !f.virtual);
    const fieldMap = new Map(fields.map((f) => [f.key, f]));

    const mappedTargets = new Set(Object.values(mapping));
    const needsNameSplit = mappedTargets.has('fullName') && !mappedTargets.has('firstName') && !mappedTargets.has('lastName');

    // For contacts: require at least one identifying field (email OR firstName+lastName)
    const isContactImport = entityType === 'contacts';
    const requiredFields = realFields.filter((f) => f.required);

    let validCount = 0;
    let invalidCount = 0;
    const allErrors: ValidationError[] = [];
    const previewRows: PreviewRow[] = [];

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]!;
      const rowErrors: ValidationError[] = [];
      const mapped: Record<string, any> = {};

      for (const [srcCol, targetField] of Object.entries(mapping)) {
        let val = row[srcCol]?.trim() ?? '';
        const fieldDef = fieldMap.get(targetField);
        if (fieldDef && val) {
          val = applyFieldTransform(val, fieldDef);
        }
        mapped[targetField] = val;
      }

      // Auto-split fullName -> firstName + lastName
      if (needsNameSplit && mapped.fullName) {
        const split = splitFullName(mapped.fullName);
        if (split) {
          mapped.firstName = split.firstName;
          mapped.lastName = split.lastName;
        }
        delete mapped.fullName;
      }

      // Flexible validation for contacts: need email OR name
      if (isContactImport) {
        const hasEmail = mapped.email && mapped.email !== '';
        const hasName = (mapped.firstName && mapped.firstName !== '') || (mapped.lastName && mapped.lastName !== '');
        if (!hasEmail && !hasName) {
          rowErrors.push({ row: i + 1, field: 'email', message: 'Contact needs at least an email or a name' });
        }
      } else {
        for (const req of requiredFields) {
          if (!mapped[req.key] || mapped[req.key] === '') {
            rowErrors.push({ row: i + 1, field: req.key, message: `${req.label} is required` });
          }
        }
      }

      for (const field of realFields) {
        const val = mapped[field.key];
        if (!val || val === '') continue;

        if (field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
          rowErrors.push({ row: i + 1, field: field.key, message: 'Invalid email format', value: val });
        }
        if (field.type === 'number' && isNaN(Number(val))) {
          rowErrors.push({ row: i + 1, field: field.key, message: 'Must be a number', value: val });
        }
        if (field.type === 'date') {
          const d = new Date(val);
          if (isNaN(d.getTime())) {
            rowErrors.push({ row: i + 1, field: field.key, message: 'Invalid date', value: val });
          }
        }
        if (field.type === 'enum' && field.enumValues && !field.enumValues.includes(val.toLowerCase())) {
          rowErrors.push({
            row: i + 1,
            field: field.key,
            message: `Must be one of: ${field.enumValues.join(', ')}`,
            value: val,
          });
        }
      }

      if (rowErrors.length > 0) {
        invalidCount++;
      } else {
        validCount++;
      }

      allErrors.push(...rowErrors);

      if (i < PREVIEW_ROWS) {
        previewRows.push({
          row: i + 1,
          data: mapped,
          valid: rowErrors.length === 0,
          errors: rowErrors,
        });
      }
    }

    return { validRows: validCount, invalidRows: invalidCount, previewRows, errors: allErrors };
  }

  private mapRows(
    rows: Record<string, string>[],
    mapping: Record<string, string>,
    entityType: EntityType
  ): { validMapped: Record<string, any>[] } {
    const fields = fieldMaps[entityType];
    const realFields = fields.filter((f) => !f.virtual);
    const fieldMap = new Map(fields.map((f) => [f.key, f]));
    const mappedTargets = new Set(Object.values(mapping));
    const needsNameSplit = mappedTargets.has('fullName') && !mappedTargets.has('firstName') && !mappedTargets.has('lastName');
    const isContactImport = entityType === 'contacts';
    const requiredFields = realFields.filter((f) => f.required);
    const validMapped: Record<string, any>[] = [];

    for (const row of rows) {
      const mapped: Record<string, any> = {};
      for (const [srcCol, targetField] of Object.entries(mapping)) {
        let val = row[srcCol]?.trim() ?? '';
        const fieldDef = fieldMap.get(targetField);
        if (fieldDef && val) {
          val = applyFieldTransform(val, fieldDef);
        }
        mapped[targetField] = val;
      }

      if (needsNameSplit && mapped.fullName) {
        const split = splitFullName(mapped.fullName);
        if (split) {
          mapped.firstName = split.firstName;
          mapped.lastName = split.lastName;
        }
        delete mapped.fullName;
      }

      // Collect custom fields for contacts
      if (isContactImport) {
        const customFields: Record<string, any> = {};
        for (const [key, val] of Object.entries(mapped)) {
          if (val && val !== '' && isCustomFieldTarget(entityType, key)) {
            customFields[key] = val;
          }
        }
        if (Object.keys(customFields).length > 0) {
          mapped._customFields = customFields;
        }
      }

      // Flexible validation: contacts need email OR name
      if (isContactImport) {
        const hasEmail = mapped.email && mapped.email !== '';
        const hasName = (mapped.firstName && mapped.firstName !== '') || (mapped.lastName && mapped.lastName !== '');
        if (hasEmail || hasName) validMapped.push(mapped);
      } else {
        const hasRequired = requiredFields.every((f) => mapped[f.key] && mapped[f.key] !== '');
        if (hasRequired) validMapped.push(mapped);
      }
    }

    return { validMapped };
  }

  private async insertBatch(
    orgId: string,
    entityType: EntityType,
    rows: Record<string, any>[],
    strategy: DuplicateStrategy,
    userId: string
  ): Promise<{ imported: number; skipped: number; updated: number }> {
    let imported = 0;
    let skipped = 0;
    let updated = 0;

    await withTransaction(async (trx) => {
      for (const row of rows) {
        try {
          const result = await this.insertRow(trx, orgId, entityType, row, strategy, userId);
          if (result === 'imported') imported++;
          else if (result === 'skipped') skipped++;
          else if (result === 'updated') updated++;
        } catch (err: any) {
          logger.warn({ err, entityType, row }, 'Row insert failed');
          skipped++;
        }
      }
    });

    return { imported, skipped, updated };
  }

  private async insertRow(
    trx: any,
    orgId: string,
    entityType: EntityType,
    row: Record<string, any>,
    strategy: DuplicateStrategy,
    userId: string
  ): Promise<'imported' | 'skipped' | 'updated'> {
    switch (entityType) {
      case 'contacts':
        return this.insertContact(trx, orgId, row, strategy, userId);
      case 'donations':
        return this.insertDonation(trx, orgId, row, strategy, userId);
      case 'campaigns':
        return this.insertCampaign(trx, orgId, row, strategy, userId);
      case 'events':
        return this.insertEvent(trx, orgId, row, strategy, userId);
    }
  }

  private async insertContact(
    trx: any,
    orgId: string,
    row: Record<string, any>,
    strategy: DuplicateStrategy,
    userId: string
  ): Promise<'imported' | 'skipped' | 'updated'> {
    // Duplicate detection: match on email if present, else on firstName+lastName
    let existing: any = null;
    if (row.email) {
      existing = await trx
        .selectFrom('contacts')
        .select(['id', 'custom_fields'])
        .where('organization_id', '=', orgId)
        .where('email', '=', row.email)
        .where('deleted_at', 'is', null)
        .executeTakeFirst();
    } else if (row.firstName && row.lastName) {
      existing = await trx
        .selectFrom('contacts')
        .select(['id', 'custom_fields'])
        .where('organization_id', '=', orgId)
        .where('first_name', '=', row.firstName)
        .where('last_name', '=', row.lastName)
        .where('deleted_at', 'is', null)
        .executeTakeFirst();
    }

    if (existing) {
      if (strategy === 'skip') return 'skipped';
      if (strategy === 'update') {
        // Merge custom fields
        const existingCustom = typeof existing.customFields === 'string'
          ? JSON.parse(existing.customFields)
          : (existing.customFields ?? existing.custom_fields ?? {});
        const mergedCustom = { ...existingCustom, ...(row._customFields || {}) };

        await trx
          .updateTable('contacts')
          .set({
            first_name: row.firstName || undefined,
            last_name: row.lastName || undefined,
            phone: row.phone || undefined,
            address_line1: row.addressLine1 || undefined,
            address_line2: row.addressLine2 || undefined,
            city: row.city || undefined,
            state: row.state || undefined,
            postal_code: row.postalCode || undefined,
            country: row.country || undefined,
            donor_status: row.donorStatus || undefined,
            notes: row.notes || undefined,
            custom_fields: JSON.stringify(mergedCustom),
            updated_by: userId,
            updated_at: new Date(),
          })
          .where('id', '=', existing.id)
          .execute();
        return 'updated';
      }
    }

    const tags = row.tags ? row.tags.split(',').map((t: string) => t.trim()).filter(Boolean) : [];
    const customFields = row._customFields || {};

    await trx.insertInto('contacts').values({
      organization_id: orgId,
      first_name: row.firstName || null,
      last_name: row.lastName || null,
      email: row.email || null,
      phone: row.phone || null,
      address_line1: row.addressLine1 || null,
      address_line2: row.addressLine2 || null,
      city: row.city || null,
      state: row.state || null,
      postal_code: row.postalCode || null,
      country: row.country || null,
      donor_status: row.donorStatus || 'prospect',
      notes: row.notes || null,
      tags,
      custom_fields: JSON.stringify(customFields),
      created_by: userId,
      updated_by: userId,
    }).execute();

    return 'imported';
  }

  private async insertDonation(
    trx: any,
    orgId: string,
    row: Record<string, any>,
    strategy: DuplicateStrategy,
    userId: string
  ): Promise<'imported' | 'skipped' | 'updated'> {
    let contactId: string | null = null;

    // Try to find contact by email first, then by name
    if (row.contactEmail) {
      const contact = await trx
        .selectFrom('contacts')
        .select('id')
        .where('organization_id', '=', orgId)
        .where('email', '=', row.contactEmail)
        .where('deleted_at', 'is', null)
        .executeTakeFirst();
      contactId = contact?.id ?? null;
    }
    if (!contactId && row.contactFirstName && row.contactLastName) {
      const contact = await trx
        .selectFrom('contacts')
        .select('id')
        .where('organization_id', '=', orgId)
        .where('first_name', '=', row.contactFirstName)
        .where('last_name', '=', row.contactLastName)
        .where('deleted_at', 'is', null)
        .executeTakeFirst();
      contactId = contact?.id ?? null;
    }

    let campaignId: string | null = null;
    if (row.campaignName) {
      const campaign = await trx
        .selectFrom('campaigns')
        .select('id')
        .where('organization_id', '=', orgId)
        .where('name', '=', row.campaignName)
        .where('deleted_at', 'is', null)
        .executeTakeFirst();
      campaignId = campaign?.id ?? null;
    }

    await trx.insertInto('donations').values({
      organization_id: orgId,
      contact_id: contactId,
      campaign_id: campaignId,
      amount: Number(row.amount) || 0,
      currency: row.currency || 'USD',
      donation_date: row.donationDate ? new Date(row.donationDate) : new Date(),
      payment_method: row.paymentMethod || null,
      notes: row.notes || null,
      is_recurring: ['true', 'yes'].includes((row.isRecurring || '').toLowerCase()),
      created_by: userId,
    }).execute();

    return 'imported';
  }

  private async insertCampaign(
    trx: any,
    orgId: string,
    row: Record<string, any>,
    strategy: DuplicateStrategy,
    userId: string
  ): Promise<'imported' | 'skipped' | 'updated'> {
    if (row.name) {
      const existing = await trx
        .selectFrom('campaigns')
        .select('id')
        .where('organization_id', '=', orgId)
        .where('name', '=', row.name)
        .where('deleted_at', 'is', null)
        .executeTakeFirst();

      if (existing) {
        if (strategy === 'skip') return 'skipped';
        if (strategy === 'update') {
          await trx
            .updateTable('campaigns')
            .set({
              description: row.description || undefined,
              type: row.type || undefined,
              goal_amount: row.goalAmount ? Number(row.goalAmount) : undefined,
              start_date: row.startDate ? new Date(row.startDate) : undefined,
              end_date: row.endDate ? new Date(row.endDate) : undefined,
              status: row.status || undefined,
              updated_by: userId,
              updated_at: new Date(),
            })
            .where('id', '=', existing.id)
            .execute();
          return 'updated';
        }
      }
    }

    await trx.insertInto('campaigns').values({
      organization_id: orgId,
      name: row.name,
      description: row.description || null,
      type: row.type || 'fundraising',
      goal_amount: row.goalAmount ? Number(row.goalAmount) : null,
      start_date: row.startDate ? new Date(row.startDate) : null,
      end_date: row.endDate ? new Date(row.endDate) : null,
      status: row.status || 'draft',
      created_by: userId,
      updated_by: userId,
    }).execute();

    return 'imported';
  }

  private async insertEvent(
    trx: any,
    orgId: string,
    row: Record<string, any>,
    strategy: DuplicateStrategy,
    userId: string
  ): Promise<'imported' | 'skipped' | 'updated'> {
    if (row.name) {
      const q = trx
        .selectFrom('events')
        .select('id')
        .where('organization_id', '=', orgId)
        .where('name', '=', row.name)
        .where('deleted_at', 'is', null);

      if (row.startDate) {
        q.where('start_date', '=', new Date(row.startDate));
      }

      const existing = await q.executeTakeFirst();

      if (existing) {
        if (strategy === 'skip') return 'skipped';
        if (strategy === 'update') {
          await trx
            .updateTable('events')
            .set({
              description: row.description || undefined,
              type: row.type || undefined,
              venue_name: row.venueName || undefined,
              venue_address: row.venueAddress || undefined,
              capacity: row.capacity ? Number(row.capacity) : undefined,
              end_date: row.endDate ? new Date(row.endDate) : undefined,
              is_virtual: ['true', 'yes'].includes((row.isVirtual || '').toLowerCase()),
              virtual_url: row.virtualUrl || undefined,
              updated_by: userId,
              updated_at: new Date(),
            })
            .where('id', '=', existing.id)
            .execute();
          return 'updated';
        }
      }
    }

    const slug = (row.name || 'event')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      + '-' + Date.now();

    await trx.insertInto('events').values({
      organization_id: orgId,
      name: row.name,
      slug,
      description: row.description || null,
      type: row.type || 'other',
      status: 'draft',
      venue_name: row.venueName || null,
      venue_address: row.venueAddress || null,
      is_virtual: ['true', 'yes'].includes((row.isVirtual || '').toLowerCase()),
      virtual_url: row.virtualUrl || null,
      start_date: row.startDate ? new Date(row.startDate) : new Date(),
      end_date: row.endDate ? new Date(row.endDate) : null,
      capacity: row.capacity ? Number(row.capacity) : null,
      registration_required: false,
      created_by: userId,
      updated_by: userId,
    }).execute();

    return 'imported';
  }

  async analyzeImportData(orgId: string, jobId: string): Promise<DataQualitySuggestion[]> {
    const job = await importJobRepository.findById(orgId, jobId);
    if (!job) throw new NotFoundError('Import job not found', 'IMPORT_JOB_NOT_FOUND');

    const stored = await getJobData(jobId);
    if (!stored) throw new BadRequestError('File data expired. Please re-upload.', 'DATA_EXPIRED');

    const entityType = job.entityType as EntityType;
    const { analyzeDataQuality } = await import('./ai-cleaner.js');
    return analyzeDataQuality(stored.rows, job.columnMapping, entityType);
  }

  private applyPresetMapping(
    headers: string[],
    presetMapping: Record<string, string>
  ): Record<string, string> {
    const result: Record<string, string> = {};
    for (const header of headers) {
      const normalized = header.toLowerCase().trim();
      if (presetMapping[normalized]) {
        result[header] = presetMapping[normalized]!;
      }
    }
    return result;
  }

  private async fetchExportData(
    orgId: string,
    entityType: EntityType,
    _filters?: Record<string, any>
  ): Promise<{ columns: ColumnDefinition[]; rows: Record<string, any>[] }> {
    switch (entityType) {
      case 'contacts': {
        const rows = await db
          .selectFrom('contacts')
          .selectAll()
          .where('organization_id', '=', orgId)
          .where('deleted_at', 'is', null)
          .orderBy('created_at', 'desc')
          .execute();
        return {
          columns: [
            { key: 'firstName', label: 'First Name', type: 'string' },
            { key: 'lastName', label: 'Last Name', type: 'string' },
            { key: 'email', label: 'Email', type: 'string' },
            { key: 'phone', label: 'Phone', type: 'string' },
            { key: 'addressLine1', label: 'Address Line 1', type: 'string' },
            { key: 'addressLine2', label: 'Address Line 2', type: 'string' },
            { key: 'city', label: 'City', type: 'string' },
            { key: 'state', label: 'State', type: 'string' },
            { key: 'postalCode', label: 'Postal Code', type: 'string' },
            { key: 'country', label: 'Country', type: 'string' },
            { key: 'donorStatus', label: 'Status', type: 'string' },
            { key: 'totalGiven', label: 'Total Given', type: 'currency' },
            { key: 'totalGifts', label: 'Total Gifts', type: 'number' },
            { key: 'lastGiftDate', label: 'Last Gift Date', type: 'date' },
            { key: 'notes', label: 'Notes', type: 'string' },
            { key: 'tags', label: 'Tags', type: 'string' },
            { key: 'createdAt', label: 'Created', type: 'date' },
          ],
          rows: rows.map((r: any) => ({
            ...r,
            tags: Array.isArray(r.tags) ? r.tags.join(', ') : r.tags,
          })),
        };
      }
      case 'donations': {
        const rows = await db
          .selectFrom('donations')
          .selectAll()
          .where('organization_id', '=', orgId)
          .orderBy('created_at', 'desc')
          .execute();
        return {
          columns: [
            { key: 'amount', label: 'Amount', type: 'currency' },
            { key: 'currency', label: 'Currency', type: 'string' },
            { key: 'donationDate', label: 'Date', type: 'date' },
            { key: 'paymentMethod', label: 'Payment Method', type: 'string' },
            { key: 'notes', label: 'Notes', type: 'string' },
            { key: 'createdAt', label: 'Created', type: 'date' },
          ],
          rows,
        };
      }
      case 'campaigns': {
        const rows = await db
          .selectFrom('campaigns')
          .selectAll()
          .where('organization_id', '=', orgId)
          .where('deleted_at', 'is', null)
          .orderBy('created_at', 'desc')
          .execute();
        return {
          columns: [
            { key: 'name', label: 'Name', type: 'string' },
            { key: 'description', label: 'Description', type: 'string' },
            { key: 'type', label: 'Type', type: 'string' },
            { key: 'status', label: 'Status', type: 'string' },
            { key: 'goalAmount', label: 'Goal', type: 'currency' },
            { key: 'startDate', label: 'Start Date', type: 'date' },
            { key: 'endDate', label: 'End Date', type: 'date' },
            { key: 'createdAt', label: 'Created', type: 'date' },
          ],
          rows,
        };
      }
      case 'events': {
        const rows = await db
          .selectFrom('events')
          .selectAll()
          .where('organization_id', '=', orgId)
          .where('deleted_at', 'is', null)
          .orderBy('created_at', 'desc')
          .execute();
        return {
          columns: [
            { key: 'name', label: 'Name', type: 'string' },
            { key: 'description', label: 'Description', type: 'string' },
            { key: 'type', label: 'Type', type: 'string' },
            { key: 'status', label: 'Status', type: 'string' },
            { key: 'startDate', label: 'Start Date', type: 'date' },
            { key: 'endDate', label: 'End Date', type: 'date' },
            { key: 'venueName', label: 'Venue', type: 'string' },
            { key: 'capacity', label: 'Capacity', type: 'number' },
            { key: 'createdAt', label: 'Created', type: 'date' },
          ],
          rows,
        };
      }
    }
  }
}

export const importExportService = new ImportExportService();
