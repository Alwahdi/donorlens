import { stringify } from 'csv-stringify/sync';
import type { Exporter } from './base-exporter.js';
import type { ReportResult, ColumnDefinition } from '../types.js';

export class CsvExporter implements Exporter {
  async export(result: ReportResult, _title?: string): Promise<Buffer> {
    const header = result.columns.map((c) => c.label);
    const records = result.rows.map((row) =>
      result.columns.map((col) => this.formatCell(row[col.key], col))
    );
    const csv = stringify([header, ...records], { quoted: true });
    return Buffer.from(csv, 'utf-8');
  }

  private formatCell(val: any, col: ColumnDefinition): string {
    if (val === null || val === undefined) return '';
    if (col.type === 'currency' && typeof val === 'number') return val.toFixed(2);
    if (col.type === 'percent' && typeof val === 'number') return `${val}%`;
    if (col.type === 'date') {
      const d = val instanceof Date ? val : new Date(val);
      return isNaN(d.getTime()) ? String(val) : d.toISOString().split('T')[0];
    }
    return String(val);
  }
}
