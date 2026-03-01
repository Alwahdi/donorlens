import type { Kysely } from 'kysely';
import type { Database } from '../../../infrastructure/database/kysely.js';
import type { ReportResult, ReportParameters, ColumnDefinition } from '../types.js';

export abstract class BaseRunner {
  constructor(protected readonly db: Kysely<Database>) {}

  abstract run(organizationId: string, params: ReportParameters): Promise<ReportResult>;

  protected fiscalYearRange(year: number): { start: string; end: string } {
    return { start: `${year}-01-01`, end: `${year}-12-31` };
  }

  protected col(
    key: string,
    label: string,
    type: ColumnDefinition['type'],
    width?: number
  ): ColumnDefinition {
    return { key, label, type, width };
  }

  protected currencyCol(key: string, label: string): ColumnDefinition {
    return { key, label, type: 'currency', width: 15 };
  }

  protected percentCol(key: string, label: string): ColumnDefinition {
    return { key, label, type: 'percent', width: 12 };
  }

  protected numberCol(key: string, label: string): ColumnDefinition {
    return { key, label, type: 'number', width: 12 };
  }

  protected dateCol(key: string, label: string): ColumnDefinition {
    return { key, label, type: 'date', width: 14 };
  }

  protected currentFiscalYear(): number {
    return new Date().getFullYear();
  }
}
