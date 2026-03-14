export type ImportEntityType = 'contacts' | 'donations' | 'campaigns' | 'events';
export type ImportStatus =
  | 'pending'
  | 'validating'
  | 'ready'
  | 'processing'
  | 'completed'
  | 'failed';
export type DuplicateStrategy = 'skip' | 'update' | 'create';
export type ImportExportFormat = 'csv' | 'xlsx' | 'pdf';

export type TransformRuleType =
  | 'value_map'
  | 'concatenate'
  | 'split'
  | 'date_normalize'
  | 'currency_clean'
  | 'phone_normalize'
  | 'case_transform'
  | 'trim_whitespace'
  | 'regex_replace'
  | 'conditional_set'
  | 'default_value'
  | 'address_parse';

export interface TransformRule {
  id: string;
  type: TransformRuleType;
  sourceField: string;
  targetField?: string;
  config: Record<string, any>;
  order: number;
}

export interface TransformConfig {
  rules: TransformRule[];
}

export interface TransformLogEntry {
  ruleId: string;
  rowsAffected: number;
  fieldsTouched: string[];
}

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
  sheetNames?: string[];
  selectedSheet?: string;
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
  transformRules?: TransformRule[];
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
  transformRules?: TransformRule[];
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
  sheetNames?: string[];
  selectedSheet?: string;
}

export interface TransformPreviewResult {
  preview: PreviewRow[];
  transformLog: TransformLogEntry[];
}

// ─── Fuzzy Duplicate Detection Types ──────────────────────────────────────

export interface FuzzyDedupConfig {
  enabled: boolean;
  threshold: number;
  fields: string[];
}

export interface FuzzyMatch {
  rowIndex: number;
  matchedRowIndex: number;
  score: number;
  matchedFields: string[];
}

export interface FuzzyDedupResult {
  duplicateGroups: FuzzyMatch[][];
  totalDuplicates: number;
  defaultFields: string[];
}
