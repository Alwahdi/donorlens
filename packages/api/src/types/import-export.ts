export type ImportEntityType = 'contacts' | 'donations' | 'campaigns' | 'events';
export type ImportStatus =
  | 'pending'
  | 'validating'
  | 'ready'
  | 'processing'
  | 'completed'
  | 'failed';
export type DuplicateStrategy = 'skip' | 'update' | 'create';
export type ImportExportFormat = 'csv' | 'xlsx';

export interface ImportJob {
  id: string;
  organizationId: string;
  entityType: ImportEntityType;
  status: ImportStatus;
  fileName: string;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  importedRows: number;
  skippedRows: number;
  updatedRows: number;
  errorRows: number;
  columnMapping: Record<string, string>;
  duplicateStrategy: DuplicateStrategy;
  validationErrors: ValidationError[];
  importedRecordIds: string[];
  progress: number;
  processedRows: number;
  startedAt: string | null;
  completedAt: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ValidationError {
  row: number;
  field: string;
  message: string;
  value?: string;
}

export interface ImportFieldDef {
  key: string;
  label: string;
  required: boolean;
  type: 'string' | 'number' | 'date' | 'email' | 'enum';
  enumValues?: string[];
  aliases: string[];
  transform?: string;
  virtual?: boolean;
}

export interface PreviewRow {
  row: number;
  data: Record<string, any>;
  valid: boolean;
  errors: ValidationError[];
}

export type MappingConfidence = 'high' | 'medium' | 'low';
export type MappingSource = 'ai' | 'preset' | 'alias';

export interface ImportPreview {
  jobId: string;
  entityType: ImportEntityType;
  fileName: string;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  suggestedMapping: Record<string, string>;
  headers: string[];
  preview: PreviewRow[];
  availableFields: ImportFieldDef[];
  mappingConfidence?: Record<string, MappingConfidence>;
  mappingSource?: MappingSource;
}

export interface PlatformPreset {
  id: string;
  name: string;
  logo?: string;
  entityMappings: Partial<Record<ImportEntityType, Record<string, string>>>;
}

export interface DataQualitySuggestion {
  type:
    | 'mixed_dates'
    | 'duplicates'
    | 'outliers'
    | 'inconsistent_casing'
    | 'empty_values'
    | 'ai_pattern';
  severity: 'info' | 'warning' | 'error';
  field?: string;
  message: string;
  affectedRows?: number[];
  suggestion?: string;
}

export interface ImportResult {
  jobId: string;
  status: ImportStatus;
  totalRows: number;
  importedRows: number;
  skippedRows: number;
  updatedRows: number;
  errorRows: number;
  errors: ValidationError[];
  background?: boolean;
}

export interface ApplyMappingInput {
  columnMapping: Record<string, string>;
  duplicateStrategy: DuplicateStrategy;
}

export interface ApplyMappingResult {
  validRows: number;
  invalidRows: number;
  preview: PreviewRow[];
  errors: ValidationError[];
}

export interface EntityTypeDetection {
  entityType: ImportEntityType;
  confidence: number;
  scores: Record<ImportEntityType, number>;
}

export interface ExportInput {
  entityType: ImportEntityType;
  format: ImportExportFormat;
  columns?: string[];
  filters?: Record<string, any>;
}

export interface ImportProgress {
  jobId: string;
  status: ImportStatus;
  progress: number;
  processedRows: number;
  totalRows: number;
  importedRows: number;
  skippedRows: number;
  updatedRows: number;
  errorRows: number;
}

export interface MappingTemplate {
  id: string;
  organizationId: string;
  name: string;
  entityType: ImportEntityType;
  columnMapping: Record<string, string>;
  sourcePlatform: string | null;
  isDefault: boolean;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ExportColumn {
  key: string;
  label: string;
  type: string;
}

export interface ColumnClassificationSummary {
  total: number;
  core: number;
  skipped: number;
  breakdown: Record<string, number>;
}

export interface SmartImportPreview extends ImportPreview {
  detectedType?: EntityTypeDetection;
  columnClassification?: ColumnClassificationSummary;
}
