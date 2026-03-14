import { describe, it, expect } from 'vitest';
import { CsvExporter } from '../exporters/csv-exporter.js';
import { PdfExporter } from '../exporters/pdf-exporter.js';
import { getExporter } from '../exporters/base-exporter.js';
import type { ReportResult } from '../types.js';

const sampleResult: ReportResult = {
  columns: [
    { key: 'name', label: 'Name', type: 'string' },
    { key: 'amount', label: 'Amount', type: 'currency', width: 15 },
    { key: 'count', label: 'Count', type: 'number', width: 12 },
    { key: 'rate', label: 'Rate', type: 'percent', width: 12 },
    { key: 'date', label: 'Date', type: 'date', width: 14 },
  ],
  rows: [
    { name: 'Alice', amount: 1500.5, count: 3, rate: 85.2, date: '2025-06-15' },
    { name: 'Bob', amount: 750, count: 1, rate: 42, date: new Date('2025-03-01') },
    { name: null, amount: null, count: null, rate: null, date: null },
  ],
  summary: { totalDonors: 2, totalRevenue: 2250.5 },
};

// ── CSV Exporter ─────────────────────────────────────────────────────────────

describe('CsvExporter', () => {
  const exporter = new CsvExporter();

  it('exports to a Buffer', async () => {
    const buf = await exporter.export(sampleResult, 'Test Report');
    expect(buf).toBeInstanceOf(Buffer);
  });

  it('contains header row from column labels', async () => {
    const csv = (await exporter.export(sampleResult)).toString('utf-8');
    expect(csv).toContain('"Name"');
    expect(csv).toContain('"Amount"');
    expect(csv).toContain('"Count"');
    expect(csv).toContain('"Rate"');
    expect(csv).toContain('"Date"');
  });

  it('formats currency values with 2 decimals', async () => {
    const csv = (await exporter.export(sampleResult)).toString('utf-8');
    expect(csv).toContain('1500.50');
    expect(csv).toContain('750.00');
  });

  it('formats percent values with % suffix', async () => {
    const csv = (await exporter.export(sampleResult)).toString('utf-8');
    expect(csv).toContain('85.2%');
    expect(csv).toContain('42%');
  });

  it('formats date values as YYYY-MM-DD', async () => {
    const csv = (await exporter.export(sampleResult)).toString('utf-8');
    expect(csv).toContain('2025-06-15');
    expect(csv).toContain('2025-03-01');
  });

  it('handles null values gracefully', async () => {
    const csv = (await exporter.export(sampleResult)).toString('utf-8');
    const lines = csv.trim().split('\n');
    expect(lines).toHaveLength(4); // null row included
  });

  it('generates correct number of rows (header + data)', async () => {
    const csv = (await exporter.export(sampleResult)).toString('utf-8');
    const lines = csv.trim().split('\n');
    expect(lines).toHaveLength(4); // header + 3 data rows
  });
});

// ── PDF Exporter ─────────────────────────────────────────────────────────────

describe('PdfExporter', () => {
  const exporter = new PdfExporter();

  it('exports to a Buffer', async () => {
    const buf = await exporter.export(sampleResult, 'Top Donors');
    expect(buf).toBeInstanceOf(Buffer);
    expect(buf.length).toBeGreaterThan(100);
  });

  it('generates a valid PDF header', async () => {
    const buf = await exporter.export(sampleResult, 'Top Donors');
    const header = buf.subarray(0, 5).toString('ascii');
    expect(header).toBe('%PDF-');
  });

  it('embeds text content in PDF binary', async () => {
    const buf = await exporter.export(sampleResult, 'Report');
    const content = buf.toString('latin1');
    // PDFKit embeds text as PDF stream objects — check for Helvetica font reference
    expect(content).toContain('Helvetica');
  });

  it('generates larger output for more data rows', async () => {
    const smallResult: ReportResult = {
      ...sampleResult,
      rows: sampleResult.rows.slice(0, 1),
    };
    const smallBuf = await exporter.export(smallResult);
    const largeBuf = await exporter.export(sampleResult);
    expect(largeBuf.length).toBeGreaterThan(smallBuf.length);
  });
});

// ── getExporter factory ──────────────────────────────────────────────────────

describe('getExporter', () => {
  it('returns CsvExporter for csv format', async () => {
    const exporter = await getExporter('csv');
    expect(exporter).toBeDefined();
    const buf = await exporter.export(sampleResult);
    expect(buf).toBeInstanceOf(Buffer);
  });

  it('returns PdfExporter for pdf format', async () => {
    const exporter = await getExporter('pdf');
    expect(exporter).toBeDefined();
    const buf = await exporter.export(sampleResult);
    expect(buf).toBeInstanceOf(Buffer);
  });

  it('returns XlsxExporter for xlsx format', async () => {
    const exporter = await getExporter('xlsx');
    expect(exporter).toBeDefined();
    const buf = await exporter.export(sampleResult);
    expect(buf).toBeInstanceOf(Buffer);
  });

  it('throws for unknown format', async () => {
    await expect(getExporter('docx' as any)).rejects.toThrow('Unknown export format');
  });
});
