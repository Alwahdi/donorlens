export interface DataExplorerResult {
  sql: string;
  rows: Record<string, unknown>[];
  columns: string[];
  rowCount: number;
  visualizationHint: 'table' | 'bar' | 'line' | 'pie' | 'number';
}

export interface SavedQuery {
  id: string;
  organizationId: string;
  userId: string;
  name: string;
  naturalLanguage: string;
  generatedSql: string;
  resultSchema?: Record<string, unknown>;
  visualizationHint?: 'table' | 'bar' | 'line' | 'pie' | 'number';
  createdAt: string;
}

export interface SaveQueryInput {
  name: string;
  naturalLanguage: string;
  generatedSql: string;
  resultSchema?: Record<string, unknown>;
  visualizationHint?: 'table' | 'bar' | 'line' | 'pie' | 'number';
}

export interface ExecuteSqlInput {
  sql: string;
  visualizationHint?: 'table' | 'bar' | 'line' | 'pie' | 'number';
}
