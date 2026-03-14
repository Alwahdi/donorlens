import { db, withTransaction } from '../../infrastructure/database/kysely.js';
import { importJobRepository, mappingTemplateRepository } from './repository.js';
import {
  fieldMaps,
  autoDetectMapping,
  detectEntityTypeFromHeaders,
  isCustomFieldTarget,
  isDirectColumn,
} from './field-maps.js';
import { filterCoreHeaders, summarizeClassification } from './column-classifier.js';
import { parseCsv } from './parsers/csv-parser.js';
import { parseXlsx } from './parsers/xlsx-parser.js';
import { parsePdf } from './parsers/pdf-parser.js';
import { parseVCard } from './parsers/vcard-parser.js';
import { parseXml } from './parsers/xml-parser.js';
import { detectFuzzyDuplicates, getDefaultDedupFields } from './fuzzy-dedup.js';
import type { FuzzyDedupConfig, FuzzyDedupResult } from './fuzzy-dedup.js';
import { CsvExporter } from '../reports/exporters/csv-exporter.js';
import { XlsxExporter } from '../reports/exporters/xlsx-exporter.js';
import { NotFoundError, BadRequestError } from '../../infrastructure/errors/index.js';
import { logger } from '../../infrastructure/observability/index.js';
import { applyFieldTransform, splitFullName } from './transforms.js';
import { applyTransformRules } from './transformer.js';
import { getPresetMapping } from './platform-presets.js';
import { aiDetectMapping, aiDetectEntityType } from './ai-mapper.js';
import { cache } from '../../infrastructure/cache/redis.js';
import { queues } from '../../infrastructure/jobs/queues.js';
import { env } from '../../infrastructure/env.js';
import { emitToOrg } from '../../infrastructure/socket.js';
import type {
  ImportEntityType,
  ImportExportFormat,
  ImportPreview,
  ImportResult,
  ImportProgress,
  PreviewRow,
  ValidationError,
  ParsedFileData,
  DuplicateStrategy,
  MappingConfidence,
  MappingSource,
  MappingTemplate,
  DataQualitySuggestion,
  EntityTypeDetection,
  ImportFieldDef,
  TransformRule,
  TransformLogEntry,
} from './types.js';
import type { ColumnClassificationSummary } from './column-classifier.js';
import type { ReportResult, ColumnDefinition } from '../reports/types.js';

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const MAX_ROWS = 50_000;
const BATCH_SIZE = 500;
const PREVIEW_ROWS = 50;
const IMPORT_STORE_TTL = 1800; // 30min in seconds
const BACKGROUND_THRESHOLD = 5000; // rows above this threshold run in background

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
    entityType: ImportEntityType | undefined,
    fileName: string,
    buffer: Buffer,
    presetId?: string,
    sheetName?: string
  ): Promise<
    ImportPreview & {
      detectedType?: EntityTypeDetection;
      columnClassification?: ColumnClassificationSummary;
    }
  > {
    if (buffer.length > MAX_FILE_SIZE) {
      throw new BadRequestError('File exceeds 10MB limit', 'FILE_TOO_LARGE');
    }

    const ext = fileName.toLowerCase().split('.').pop();
    let parsed: ParsedFileData;

    if (ext === 'xlsx' || ext === 'xls') {
      parsed = await parseXlsx(buffer, sheetName);
    } else if (ext === 'csv') {
      parsed = parseCsv(buffer);
    } else if (ext === 'pdf') {
      parsed = await parsePdf(buffer);
    } else if (ext === 'vcf' || ext === 'vcard') {
      parsed = parseVCard(buffer);
    } else if (ext === 'xml') {
      parsed = parseXml(buffer);
    } else {
      throw new BadRequestError(
        'Unsupported file type. Use CSV, XLSX, PDF, VCF, or XML.',
        'UNSUPPORTED_FILE_TYPE'
      );
    }

    if (parsed.rows.length === 0) {
      throw new BadRequestError('File is empty', 'EMPTY_FILE');
    }
    if (parsed.rows.length > MAX_ROWS) {
      throw new BadRequestError(
        `File exceeds ${MAX_ROWS.toLocaleString()} row limit`,
        'TOO_MANY_ROWS'
      );
    }

    // Step 1: Classify columns — filter noise before detection/mapping
    const classification = summarizeClassification(parsed.headers);
    const { coreHeaders } = filterCoreHeaders(parsed.headers);

    logger.info(
      {
        fileName,
        totalHeaders: parsed.headers.length,
        coreHeaders: coreHeaders.length,
        skippedHeaders: classification.skipped,
        breakdown: classification.breakdown,
      },
      'Column classification complete'
    );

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
      sheetNames: parsed.sheetNames,
      selectedSheet: parsed.selectedSheet,
    };
  }

  async applyMapping(
    orgId: string,
    jobId: string,
    columnMapping: Record<string, string>,
    duplicateStrategy: DuplicateStrategy,
    entityTypeOverride?: ImportEntityType,
    transformRules?: TransformRule[]
  ): Promise<{
    validRows: number;
    invalidRows: number;
    preview: PreviewRow[];
    errors: ValidationError[];
    availableFields?: ImportFieldDef[];
    transformLog?: TransformLogEntry[];
  }> {
    const job = await importJobRepository.findById(orgId, jobId);
    if (!job) throw new NotFoundError('Import job not found', 'IMPORT_JOB_NOT_FOUND');

    const stored = await getJobData(jobId);
    if (!stored) throw new BadRequestError('File data expired. Please re-upload.', 'DATA_EXPIRED');

    const entityType = entityTypeOverride || (job.entityType as ImportEntityType);
    const entityTypeChanged = entityTypeOverride && entityTypeOverride !== job.entityType;

    let finalMapping = columnMapping;
    if (entityTypeChanged) {
      const { coreHeaders } = filterCoreHeaders(stored.headers);
      finalMapping = autoDetectMapping(coreHeaders, entityType);
    }

    let processedRows = stored.rows;
    let transformLog: TransformLogEntry[] | undefined;
    if (transformRules && transformRules.length > 0) {
      const result = applyTransformRules(stored.rows, transformRules);
      processedRows = result.rows;
      transformLog = result.transformLog;
    }

    const { validRows, invalidRows, previewRows, errors } = this.validateRows(
      processedRows,
      finalMapping,
      entityType,
      0
    );

    const extras: Record<string, any> = {
      columnMapping: finalMapping,
      duplicateStrategy,
      validationErrors: errors.slice(0, 500),
    };
    if (transformRules && transformRules.length > 0) extras.transformRules = transformRules;
    if (entityTypeChanged) extras.entityType = entityType;

    await importJobRepository.updateStatus(jobId, 'ready', { validRows, invalidRows }, extras);

    return {
      validRows,
      invalidRows,
      preview: previewRows.slice(0, PREVIEW_ROWS),
      errors: errors.slice(0, 500),
      ...(entityTypeChanged ? { availableFields: fieldMaps[entityType] } : {}),
      ...(transformLog ? { transformLog } : {}),
    };
  }

  async transformPreview(
    orgId: string,
    jobId: string,
    transformRules: TransformRule[]
  ): Promise<{ preview: PreviewRow[]; transformLog: TransformLogEntry[] }> {
    const job = await importJobRepository.findById(orgId, jobId);
    if (!job) throw new NotFoundError('Import job not found', 'IMPORT_JOB_NOT_FOUND');

    const stored = await getJobData(jobId);
    if (!stored) throw new BadRequestError('File data expired. Please re-upload.', 'DATA_EXPIRED');

    const { rows: transformed, transformLog } = applyTransformRules(
      stored.rows.slice(0, PREVIEW_ROWS),
      transformRules
    );

    const entityType = job.entityType as ImportEntityType;
    const mapping = job.columnMapping as Record<string, string>;
    const { previewRows } = this.validateRows(transformed, mapping, entityType, 0);

    return {
      preview: previewRows.slice(0, PREVIEW_ROWS),
      transformLog,
    };
  }

  async executeImport(
    orgId: string,
    jobId: string,
    userId: string
  ): Promise<ImportResult & { background?: boolean }> {
    const job = await importJobRepository.findById(orgId, jobId);
    if (!job) throw new NotFoundError('Import job not found', 'IMPORT_JOB_NOT_FOUND');
    if (job.status !== 'ready' && job.status !== 'pending') {
      throw new BadRequestError(
        'Import job is not in a valid state for execution',
        'INVALID_JOB_STATE'
      );
    }

    const hasActive = await importJobRepository.hasActiveImport(orgId);
    if (hasActive) {
      throw new BadRequestError(
        'Another import is already in progress. Please wait for it to complete.',
        'IMPORT_IN_PROGRESS'
      );
    }

    const stored = await getJobData(jobId);
    if (!stored) throw new BadRequestError('File data expired. Please re-upload.', 'DATA_EXPIRED');

    // Large imports run in background via Bull queue (only if Redis is available)
    if (stored.rows.length > BACKGROUND_THRESHOLD && env.REDIS_URL) {
      await importJobRepository.updateStatus(jobId, 'processing');
      await queues.reports.add(
        'run-import',
        { orgId, jobId, userId },
        {
          attempts: 1,
          removeOnComplete: true,
        }
      );
      return {
        jobId,
        status: 'processing',
        totalRows: stored.rows.length,
        importedRows: 0,
        skippedRows: 0,
        updatedRows: 0,
        errorRows: 0,
        errors: [],
        background: true,
      };
    }

    // Small imports run synchronously
    return this.runImport(orgId, jobId, userId, stored);
  }

  async runImport(
    orgId: string,
    jobId: string,
    userId: string,
    stored?: StoredJob | null
  ): Promise<ImportResult> {
    if (!stored) {
      stored = await getJobData(jobId);
      if (!stored)
        throw new BadRequestError('File data expired. Please re-upload.', 'DATA_EXPIRED');
    }

    const job = await importJobRepository.findById(orgId, jobId);
    if (!job) throw new NotFoundError('Import job not found', 'IMPORT_JOB_NOT_FOUND');

    if (job.status !== 'processing') {
      await importJobRepository.updateStatus(jobId, 'processing');
    }

    const entityType = job.entityType as ImportEntityType;
    const mapping = job.columnMapping;
    const strategy = job.duplicateStrategy as DuplicateStrategy;
    const jobTransformRules = (job as any).transformRules as TransformRule[] | undefined;

    let rowsToImport = stored.rows;
    if (jobTransformRules && jobTransformRules.length > 0) {
      const { rows: transformed } = applyTransformRules(stored.rows, jobTransformRules);
      rowsToImport = transformed;
    }

    let importedRows = 0;
    let skippedRows = 0;
    let updatedRows = 0;
    let errorRows = 0;
    const importErrors: ValidationError[] = [];
    const allImportedIds: string[] = [];

    try {
      const { validMapped } = this.mapRows(rowsToImport, mapping, entityType);
      const totalBatches = Math.ceil(validMapped.length / BATCH_SIZE);

      for (let batchStart = 0; batchStart < validMapped.length; batchStart += BATCH_SIZE) {
        const batch = validMapped.slice(batchStart, batchStart + BATCH_SIZE);
        const batchNum = Math.floor(batchStart / BATCH_SIZE) + 1;

        try {
          const result = await this.insertBatch(orgId, entityType, batch, strategy, userId);
          importedRows += result.imported;
          skippedRows += result.skipped;
          updatedRows += result.updated;
          allImportedIds.push(...result.importedIds);
        } catch (err: any) {
          logger.error({ err, jobId, batchStart }, 'Batch import failed');
          errorRows += batch.length;
          importErrors.push({
            row: batchStart + 1,
            field: '',
            message: `Batch failed: ${err.message}`,
          });
        }

        // Update progress after each batch
        const processedRows = Math.min(batchStart + batch.length, validMapped.length);
        const progress = Math.round((batchNum / totalBatches) * 100);

        await importJobRepository.updateProgress(jobId, progress, processedRows, {
          importedRows,
          skippedRows,
          updatedRows,
          errorRows,
        });

        // Emit real-time progress via Socket.IO
        emitToOrg(orgId, 'import:progress', {
          jobId,
          progress,
          processedRows,
          totalRows: validMapped.length,
          importedRows,
          skippedRows,
          updatedRows,
          errorRows,
        } satisfies Omit<ImportProgress, 'status'>);
      }

      const finalStatus = errorRows === 0 ? 'completed' : importedRows > 0 ? 'completed' : 'failed';
      await importJobRepository.updateStatus(
        jobId,
        finalStatus,
        { importedRows, skippedRows, updatedRows, errorRows },
        { validationErrors: importErrors.slice(0, 500), importedRecordIds: allImportedIds }
      );

      await deleteJobData(jobId);

      // Emit completion event
      emitToOrg(orgId, 'import:complete', {
        jobId,
        status: finalStatus,
        importedRows,
        skippedRows,
        updatedRows,
        errorRows,
      });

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
      emitToOrg(orgId, 'import:complete', { jobId, status: 'failed', error: err.message });
      throw err;
    }
  }

  async undoImport(orgId: string, jobId: string): Promise<{ deletedCount: number }> {
    const job = await importJobRepository.findById(orgId, jobId);
    if (!job) throw new NotFoundError('Import job not found', 'IMPORT_JOB_NOT_FOUND');
    if (job.status !== 'completed') {
      throw new BadRequestError('Only completed imports can be undone', 'INVALID_JOB_STATE');
    }

    const ids = job.importedRecordIds;
    if (!ids || ids.length === 0) {
      throw new BadRequestError('No imported records to undo', 'NO_RECORDS');
    }

    const entityType = job.entityType as ImportEntityType;
    const table = this.getTableName(entityType);
    let deletedCount = 0;

    await withTransaction(async (trx) => {
      for (let i = 0; i < ids.length; i += BATCH_SIZE) {
        const batch = ids.slice(i, i + BATCH_SIZE);
        const result = await trx
          .deleteFrom(table as any)
          .where('id', 'in', batch)
          .where('organization_id', '=', orgId)
          .executeTakeFirst();
        deletedCount += Number(result.numDeletedRows ?? 0);
      }
    });

    await importJobRepository.updateStatus(jobId, 'failed', undefined, {
      importedRecordIds: [],
    });

    logger.info({ jobId, entityType, deletedCount }, 'Import undone');
    return { deletedCount };
  }

  async getErrorReport(
    orgId: string,
    jobId: string
  ): Promise<{ buffer: Buffer; fileName: string }> {
    const job = await importJobRepository.findById(orgId, jobId);
    if (!job) throw new NotFoundError('Import job not found', 'IMPORT_JOB_NOT_FOUND');

    const errors = job.validationErrors;
    if (!errors || errors.length === 0) {
      throw new BadRequestError('No errors to export', 'NO_ERRORS');
    }

    const lines: string[] = ['Row,Field,Message,Value'];
    for (const err of errors) {
      const value = (err.value ?? '').replace(/"/g, '""');
      const message = err.message.replace(/"/g, '""');
      lines.push(`${err.row},"${err.field}","${message}","${value}"`);
    }

    const buffer = Buffer.from(lines.join('\n'), 'utf-8');
    return { buffer, fileName: `import-errors-${jobId.slice(0, 8)}.csv` };
  }

  private getTableName(entityType: ImportEntityType): string {
    switch (entityType) {
      case 'contacts':
        return 'contacts';
      case 'donations':
        return 'donations';
      case 'campaigns':
        return 'campaigns';
      case 'events':
        return 'events';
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
    entityType: ImportEntityType,
    format: ImportExportFormat,
    filters?: Record<string, any>,
    selectedColumns?: string[]
  ): Promise<{ buffer: Buffer; contentType: string; fileName: string }> {
    let { columns, rows } = await this.fetchExportData(orgId, entityType, filters);

    // Filter to selected columns if provided
    if (selectedColumns && selectedColumns.length > 0) {
      const selectedSet = new Set(selectedColumns);
      columns = columns.filter((c) => selectedSet.has(c.key));
      rows = rows.map((row) => {
        const filtered: Record<string, any> = {};
        for (const col of columns) {
          filtered[col.key] = row[col.key];
        }
        return filtered;
      });
    }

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
    } else if (format === 'pdf') {
      const { PdfExporter } = await import('../reports/exporters/pdf-exporter.js');
      const exporter = new PdfExporter();
      buffer = await exporter.export(reportResult, title);
      contentType = 'application/pdf';
      ext = 'pdf';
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
    entityType: ImportEntityType,
    _offset: number
  ): {
    validRows: number;
    invalidRows: number;
    previewRows: PreviewRow[];
    errors: ValidationError[];
  } {
    const fields = fieldMaps[entityType];
    const realFields = fields.filter((f) => !f.virtual);
    const fieldMap = new Map(fields.map((f) => [f.key, f]));

    const mappedTargets = new Set(Object.values(mapping));
    const needsNameSplit =
      mappedTargets.has('fullName') &&
      !mappedTargets.has('firstName') &&
      !mappedTargets.has('lastName');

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
        const hasName =
          (mapped.firstName && mapped.firstName !== '') ||
          (mapped.lastName && mapped.lastName !== '');
        if (!hasEmail && !hasName) {
          rowErrors.push({
            row: i + 1,
            field: 'email',
            message: 'Contact needs at least an email or a name',
          });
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
          rowErrors.push({
            row: i + 1,
            field: field.key,
            message: 'Invalid email format',
            value: val,
          });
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
        if (
          field.type === 'enum' &&
          field.enumValues &&
          !field.enumValues.includes(val.toLowerCase())
        ) {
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
    entityType: ImportEntityType
  ): { validMapped: Record<string, any>[] } {
    const fields = fieldMaps[entityType];
    const realFields = fields.filter((f) => !f.virtual);
    const fieldMap = new Map(fields.map((f) => [f.key, f]));
    const mappedTargets = new Set(Object.values(mapping));
    const needsNameSplit =
      mappedTargets.has('fullName') &&
      !mappedTargets.has('firstName') &&
      !mappedTargets.has('lastName');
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
        const hasName =
          (mapped.firstName && mapped.firstName !== '') ||
          (mapped.lastName && mapped.lastName !== '');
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
    entityType: ImportEntityType,
    rows: Record<string, any>[],
    strategy: DuplicateStrategy,
    userId: string
  ): Promise<{ imported: number; skipped: number; updated: number; importedIds: string[] }> {
    let imported = 0;
    let skipped = 0;
    let updated = 0;
    const importedIds: string[] = [];

    await withTransaction(async (trx) => {
      for (const row of rows) {
        try {
          const result = await this.insertRow(trx, orgId, entityType, row, strategy, userId);
          if (result.action === 'imported') {
            imported++;
            if (result.id) importedIds.push(result.id);
          } else if (result.action === 'skipped') {
            skipped++;
          } else if (result.action === 'updated') {
            updated++;
          }
        } catch (err: any) {
          logger.warn({ err, entityType, row }, 'Row insert failed');
          skipped++;
        }
      }
    });

    return { imported, skipped, updated, importedIds };
  }

  private async insertRow(
    trx: any,
    orgId: string,
    entityType: ImportEntityType,
    row: Record<string, any>,
    strategy: DuplicateStrategy,
    userId: string
  ): Promise<{ action: 'imported' | 'skipped' | 'updated'; id?: string }> {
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
  ): Promise<{ action: 'imported' | 'skipped' | 'updated'; id?: string }> {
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
      if (strategy === 'skip') return { action: 'skipped' };
      if (strategy === 'update') {
        const existingCustom =
          typeof existing.customFields === 'string'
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
        return { action: 'updated' };
      }
    }

    const tags = row.tags
      ? row.tags
          .split(',')
          .map((t: string) => t.trim())
          .filter(Boolean)
      : [];
    const customFields = row._customFields || {};

    const inserted = await trx
      .insertInto('contacts')
      .values({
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
      })
      .returning('id')
      .executeTakeFirst();

    return { action: 'imported', id: inserted?.id };
  }

  private async insertDonation(
    trx: any,
    orgId: string,
    row: Record<string, any>,
    strategy: DuplicateStrategy,
    userId: string
  ): Promise<{ action: 'imported' | 'skipped' | 'updated'; id?: string }> {
    let contactId: string | null = null;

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

    // Duplicate detection: same contact + amount + date
    const amount = Number(row.amount) || 0;
    const donationDate = row.donationDate ? new Date(row.donationDate) : new Date();
    if (contactId && amount > 0) {
      const existingDonation = await trx
        .selectFrom('donations')
        .select('id')
        .where('organization_id', '=', orgId)
        .where('contact_id', '=', contactId)
        .where('amount', '=', amount)
        .where('donation_date', '=', donationDate)
        .executeTakeFirst();

      if (existingDonation) {
        if (strategy === 'skip') return { action: 'skipped' };
        if (strategy === 'update') {
          await trx
            .updateTable('donations')
            .set({
              currency: row.currency || undefined,
              payment_method: row.paymentMethod || undefined,
              notes: row.notes || undefined,
              campaign_id: campaignId || undefined,
            })
            .where('id', '=', existingDonation.id)
            .execute();
          return { action: 'updated' };
        }
      }
    }

    const inserted = await trx
      .insertInto('donations')
      .values({
        organization_id: orgId,
        contact_id: contactId,
        campaign_id: campaignId,
        amount,
        currency: row.currency || 'USD',
        donation_date: donationDate,
        payment_method: row.paymentMethod || null,
        notes: row.notes || null,
        is_recurring: ['true', 'yes'].includes((row.isRecurring || '').toLowerCase()),
        created_by: userId,
      })
      .returning('id')
      .executeTakeFirst();

    return { action: 'imported', id: inserted?.id };
  }

  private async insertCampaign(
    trx: any,
    orgId: string,
    row: Record<string, any>,
    strategy: DuplicateStrategy,
    userId: string
  ): Promise<{ action: 'imported' | 'skipped' | 'updated'; id?: string }> {
    if (row.name) {
      const existing = await trx
        .selectFrom('campaigns')
        .select('id')
        .where('organization_id', '=', orgId)
        .where('name', '=', row.name)
        .where('deleted_at', 'is', null)
        .executeTakeFirst();

      if (existing) {
        if (strategy === 'skip') return { action: 'skipped' };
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
          return { action: 'updated' };
        }
      }
    }

    const inserted = await trx
      .insertInto('campaigns')
      .values({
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
      })
      .returning('id')
      .executeTakeFirst();

    return { action: 'imported', id: inserted?.id };
  }

  private async insertEvent(
    trx: any,
    orgId: string,
    row: Record<string, any>,
    strategy: DuplicateStrategy,
    userId: string
  ): Promise<{ action: 'imported' | 'skipped' | 'updated'; id?: string }> {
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
        if (strategy === 'skip') return { action: 'skipped' };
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
          return { action: 'updated' };
        }
      }
    }

    const slug =
      (row.name || 'event')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') +
      '-' +
      Date.now();

    const inserted = await trx
      .insertInto('events')
      .values({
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
      })
      .returning('id')
      .executeTakeFirst();

    return { action: 'imported', id: inserted?.id };
  }

  async analyzeImportData(orgId: string, jobId: string): Promise<DataQualitySuggestion[]> {
    const job = await importJobRepository.findById(orgId, jobId);
    if (!job) throw new NotFoundError('Import job not found', 'IMPORT_JOB_NOT_FOUND');

    const stored = await getJobData(jobId);
    if (!stored) throw new BadRequestError('File data expired. Please re-upload.', 'DATA_EXPIRED');

    const entityType = job.entityType as ImportEntityType;
    const { analyzeDataQuality } = await import('./ai-cleaner.js');
    return analyzeDataQuality(stored.rows, job.columnMapping, entityType);
  }

  async detectDuplicates(
    orgId: string,
    jobId: string,
    config: FuzzyDedupConfig
  ): Promise<FuzzyDedupResult & { defaultFields: string[] }> {
    const job = await importJobRepository.findById(orgId, jobId);
    if (!job) throw new NotFoundError('Import job not found', 'IMPORT_JOB_NOT_FOUND');

    const stored = await getJobData(jobId);
    if (!stored) throw new BadRequestError('File data expired. Please re-upload.', 'DATA_EXPIRED');

    const entityType = job.entityType as ImportEntityType;
    const mapping = job.columnMapping;

    const mappedRows = stored.rows.map((row) => {
      const mapped: Record<string, string> = {};
      for (const [srcCol, targetField] of Object.entries(mapping)) {
        mapped[targetField] = row[srcCol]?.trim() ?? '';
      }
      return mapped;
    });

    const result = detectFuzzyDuplicates(mappedRows, config);
    return {
      ...result,
      defaultFields: getDefaultDedupFields(entityType),
    };
  }

  async getImportProgress(orgId: string, jobId: string): Promise<ImportProgress> {
    const job = await importJobRepository.findById(orgId, jobId);
    if (!job) throw new NotFoundError('Import job not found', 'IMPORT_JOB_NOT_FOUND');
    return {
      jobId: job.id,
      status: job.status,
      progress: job.progress,
      processedRows: job.processedRows,
      totalRows: job.totalRows,
      importedRows: job.importedRows,
      skippedRows: job.skippedRows,
      updatedRows: job.updatedRows,
      errorRows: job.errorRows,
    };
  }

  // ─── Mapping Templates ────────────────────────────────────────────────

  async listMappingTemplates(orgId: string, entityType?: string): Promise<MappingTemplate[]> {
    return mappingTemplateRepository.findByOrg(orgId, entityType);
  }

  async createMappingTemplate(
    orgId: string,
    userId: string,
    data: {
      name: string;
      entityType: string;
      columnMapping: Record<string, string>;
      sourcePlatform?: string;
    }
  ): Promise<MappingTemplate> {
    return mappingTemplateRepository.create({
      organizationId: orgId,
      name: data.name,
      entityType: data.entityType,
      columnMapping: data.columnMapping,
      sourcePlatform: data.sourcePlatform,
      createdBy: userId,
    });
  }

  async updateMappingTemplate(
    orgId: string,
    templateId: string,
    data: { name?: string; columnMapping?: Record<string, string>; isDefault?: boolean }
  ): Promise<MappingTemplate> {
    const existing = await mappingTemplateRepository.findById(orgId, templateId);
    if (!existing) throw new NotFoundError('Mapping template not found', 'TEMPLATE_NOT_FOUND');
    return mappingTemplateRepository.update(templateId, orgId, data);
  }

  async deleteMappingTemplate(orgId: string, templateId: string): Promise<void> {
    const existing = await mappingTemplateRepository.findById(orgId, templateId);
    if (!existing) throw new NotFoundError('Mapping template not found', 'TEMPLATE_NOT_FOUND');
    await mappingTemplateRepository.delete(templateId, orgId);
  }

  async getExportColumns(entityType: ImportEntityType): Promise<ColumnDefinition[]> {
    const { columns } = await this.fetchExportData('__schema_only__', entityType);
    return columns;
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
    entityType: ImportEntityType,
    filters?: Record<string, any>
  ): Promise<{ columns: ColumnDefinition[]; rows: Record<string, any>[] }> {
    const from = filters?.from ? new Date(filters.from) : undefined;
    const to = filters?.to ? new Date(filters.to) : undefined;
    const status = filters?.status as string | undefined;

    switch (entityType) {
      case 'contacts': {
        let query = db
          .selectFrom('contacts')
          .selectAll()
          .where('organization_id', '=', orgId)
          .where('deleted_at', 'is', null);
        if (from) query = query.where('created_at', '>=', from);
        if (to) query = query.where('created_at', '<=', to);
        if (status) query = query.where('donor_status', '=', status as any);
        const rows = await query.orderBy('created_at', 'desc').execute();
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
        let dQuery = db.selectFrom('donations').selectAll().where('organization_id', '=', orgId);
        if (from) dQuery = dQuery.where('donation_date' as any, '>=', from);
        if (to) dQuery = dQuery.where('donation_date' as any, '<=', to);
        if (status) dQuery = dQuery.where('payment_method', '=', status);
        const rows = await dQuery.orderBy('created_at', 'desc').execute();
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
        let cQuery = db
          .selectFrom('campaigns')
          .selectAll()
          .where('organization_id', '=', orgId)
          .where('deleted_at', 'is', null);
        if (from) cQuery = cQuery.where('created_at', '>=', from);
        if (to) cQuery = cQuery.where('created_at', '<=', to);
        if (status) cQuery = cQuery.where('status', '=', status as any);
        const rows = await cQuery.orderBy('created_at', 'desc').execute();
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
        let eQuery = db
          .selectFrom('events')
          .selectAll()
          .where('organization_id', '=', orgId)
          .where('deleted_at', 'is', null);
        if (from) eQuery = eQuery.where('start_date', '>=', from);
        if (to) eQuery = eQuery.where('start_date', '<=', to);
        if (status) eQuery = eQuery.where('status', '=', status);
        const rows = await eQuery.orderBy('created_at', 'desc').execute();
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
