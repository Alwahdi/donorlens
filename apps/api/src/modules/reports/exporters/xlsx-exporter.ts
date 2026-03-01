import ExcelJS from 'exceljs';
import type { Exporter } from './base-exporter.js';
import type { ReportResult } from '../types.js';

const HEADER_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FF0F172A' },
};
const HEADER_FONT: Partial<ExcelJS.Font> = {
  bold: true,
  color: { argb: 'FFFFFFFF' },
  size: 11,
};
const ALT_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFF8FAFC' },
};

export class XlsxExporter implements Exporter {
  async export(result: ReportResult, title = 'Report'): Promise<Buffer> {
    const wb = new ExcelJS.Workbook();
    wb.creator = 'DonorLens';
    wb.created = new Date();

    // Summary sheet
    const summaryWs = wb.addWorksheet('Summary');
    summaryWs.addRow([title, new Date().toLocaleDateString()]);
    summaryWs.addRow([]);
    Object.entries(result.summary).forEach(([key, val]) => {
      const label = key.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase());
      summaryWs.addRow([label, val]);
    });

    // Data sheet
    const ws = wb.addWorksheet('Data');
    ws.columns = result.columns.map((col) => ({
      header: col.label,
      key: col.key,
      width: col.width ?? 18,
    }));

    const headerRow = ws.getRow(1);
    headerRow.fill = HEADER_FILL;
    headerRow.font = HEADER_FONT;
    headerRow.height = 20;
    headerRow.alignment = { vertical: 'middle' };

    result.rows.forEach((row, rowIdx) => {
      const wsRow = ws.addRow(
        result.columns.reduce((acc, col) => ({ ...acc, [col.key]: row[col.key] }), {})
      );
      if (rowIdx % 2 === 1) wsRow.fill = ALT_FILL;

      result.columns.forEach((col, colIdx) => {
        const cell = wsRow.getCell(colIdx + 1);
        switch (col.type) {
          case 'currency':
            cell.numFmt = '"$"#,##0.00';
            break;
          case 'percent':
            cell.numFmt = '0.00"%"';
            break;
          case 'number':
            cell.numFmt = '#,##0';
            break;
          case 'date':
            if (cell.value) {
              cell.value = cell.value instanceof Date ? cell.value : new Date(cell.value as string);
              cell.numFmt = 'yyyy-mm-dd';
            }
            break;
        }
      });
    });

    ws.views = [{ state: 'frozen', ySplit: 1 }];
    const buffer = await wb.xlsx.writeBuffer();
    return Buffer.from(buffer);
  }
}
