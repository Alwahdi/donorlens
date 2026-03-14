import ExcelJS from 'exceljs';
import type { ParsedFileData } from '../types.js';
import { cleanParsedData } from './clean.js';

export async function getXlsxSheetNames(buffer: Buffer): Promise<string[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as any);
  return wb.worksheets.map((ws) => ws.name);
}

function parseWorksheet(ws: ExcelJS.Worksheet): {
  headers: string[];
  rows: Record<string, string>[];
} {
  if (!ws || ws.rowCount < 2) {
    return { headers: [], rows: [] };
  }

  const headerRow = ws.getRow(1);
  const headers: string[] = [];
  headerRow.eachCell({ includeEmpty: false }, (cell, colIdx) => {
    headers[colIdx - 1] = String(cell.value ?? '').trim();
  });

  const rows: Record<string, string>[] = [];
  for (let i = 2; i <= ws.rowCount; i++) {
    const row = ws.getRow(i);
    const record: Record<string, string> = {};
    let hasValue = false;

    headers.forEach((header, idx) => {
      if (!header) return;
      const cell = row.getCell(idx + 1);
      const val = cell.value;
      if (val !== null && val !== undefined && val !== '') {
        hasValue = true;
        if (val instanceof Date) {
          record[header] = val.toISOString().split('T')[0]!;
        } else if (typeof val === 'object' && 'text' in val) {
          record[header] = String(val.text).trim();
        } else {
          record[header] = String(val).trim();
        }
      } else {
        record[header] = '';
      }
    });

    if (hasValue) rows.push(record);
  }

  return { headers: headers.filter(Boolean), rows };
}

export async function parseXlsx(buffer: Buffer, sheetName?: string): Promise<ParsedFileData> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as any);

  const sheetNames = wb.worksheets.map((ws) => ws.name);
  let ws: ExcelJS.Worksheet | undefined;

  if (sheetName) {
    ws = wb.worksheets.find((s) => s.name === sheetName);
    if (!ws) {
      ws = wb.worksheets[0];
    }
  } else {
    // Pick the sheet with the most data rows
    ws = wb.worksheets[0];
    if (wb.worksheets.length > 1) {
      let bestRowCount = 0;
      for (const sheet of wb.worksheets) {
        if (sheet.rowCount > bestRowCount) {
          bestRowCount = sheet.rowCount;
          ws = sheet;
        }
      }
    }
  }

  if (!ws || ws.rowCount < 2) {
    return { headers: [], rows: [], sheetNames, selectedSheet: ws?.name };
  }

  const { headers, rows } = parseWorksheet(ws);
  const result = cleanParsedData({ headers, rows });

  return {
    ...result,
    sheetNames,
    selectedSheet: ws.name,
  };
}
