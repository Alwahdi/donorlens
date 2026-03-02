export type ImportEntityType = 'contacts' | 'donations' | 'campaigns' | 'events';
export type ImportStatus = 'pending' | 'validating' | 'ready' | 'processing' | 'completed' | 'failed';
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
}

export interface PreviewRow {
  row: number;
  data: Record<string, any>;
  valid: boolean;
  errors: ValidationError[];
}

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

export interface ExportInput {
  entityType: ImportEntityType;
  format: ImportExportFormat;
  filters?: Record<string, any>;
}
