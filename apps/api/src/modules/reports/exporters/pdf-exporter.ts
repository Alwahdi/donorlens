import type { Exporter } from './base-exporter.js';
import type { ReportResult, ColumnDefinition } from '../types.js';

export class PdfExporter implements Exporter {
  async export(result: ReportResult, title = 'Report'): Promise<Buffer> {
    const lines: string[] = [];
    const now = new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    lines.push(`DonorLens — ${title}`);
    lines.push(`Generated: ${now}`);
    lines.push('='.repeat(80));
    lines.push('');
    lines.push('SUMMARY');
    lines.push('-'.repeat(40));

    Object.entries(result.summary).forEach(([key, val]) => {
      const label = key
        .replace(/([A-Z])/g, ' $1')
        .replace(/^./, (s) => s.toUpperCase())
        .padEnd(30);
      const value = typeof val === 'number' ? val.toLocaleString('en-US') : String(val);
      lines.push(`  ${label} ${value}`);
    });

    lines.push('');
    lines.push('DATA');
    lines.push('-'.repeat(40));

    const colWidths = result.columns.map((c) => Math.max(c.label.length, 14));
    const header = result.columns.map((c, i) => c.label.padEnd(colWidths[i])).join('  ');
    lines.push(header);
    lines.push('-'.repeat(Math.min(header.length, 160)));

    result.rows.slice(0, 500).forEach((row) => {
      const line = result.columns
        .map((col, i) => {
          const val = row[col.key];
          let display = '';
          if (val === null || val === undefined) {
            display = '';
          } else if (col.type === 'currency') {
            display = `$${Number(val).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
          } else if (col.type === 'percent') {
            display = `${Number(val).toFixed(2)}%`;
          } else if (col.type === 'date') {
            const d = val instanceof Date ? val : new Date(val as string);
            display = isNaN(d.getTime()) ? String(val) : d.toISOString().split('T')[0];
          } else {
            display = String(val);
          }
          return display.padEnd(colWidths[i]).slice(0, colWidths[i] + 2);
        })
        .join('  ');
      lines.push(line);
    });

    if (result.rows.length > 500) {
      lines.push('');
      lines.push(
        `... and ${result.rows.length - 500} more rows. Download XLSX for the full dataset.`
      );
    }

    lines.push('');
    lines.push(`Total Rows: ${result.rows.length}`);

    return Buffer.from(lines.join('\n'), 'utf-8');
  }
}
