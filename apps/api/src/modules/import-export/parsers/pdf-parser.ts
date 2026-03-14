import { PDFParse } from 'pdf-parse';
import type { ParsedFileData } from '../types.js';
import { cleanParsedData } from './clean.js';

const LINE_SPLIT = /\r?\n/;

function tableArrayToRecords(table: string[][]): ParsedFileData {
  if (table.length < 2) return { headers: [], rows: [] };

  const headers = table[0]!.map((h) => h.trim()).filter(Boolean);
  if (headers.length === 0) return { headers: [], rows: [] };

  const rows: Record<string, string>[] = [];
  for (let i = 1; i < table.length; i++) {
    const cells = table[i]!;
    const record: Record<string, string> = {};
    let hasValue = false;

    for (let j = 0; j < headers.length; j++) {
      const value = cells[j]?.trim() ?? '';
      record[headers[j]!] = value;
      if (value) hasValue = true;
    }

    if (hasValue) rows.push(record);
  }

  return { headers, rows };
}

function extractTabularData(text: string): ParsedFileData {
  const lines = text.split(LINE_SPLIT).filter((l) => l.trim());
  if (lines.length < 2) return { headers: [], rows: [] };

  const delimiter = detectTableDelimiter(lines);

  let headerIdx = -1;
  let headerCells: string[] = [];

  for (let i = 0; i < Math.min(lines.length, 20); i++) {
    const cells = lines[i]!.split(delimiter)
      .map((c) => c.trim())
      .filter(Boolean);
    if (cells.length >= 2) {
      headerIdx = i;
      headerCells = cells;
      break;
    }
  }

  if (headerIdx === -1 || headerCells.length < 2) {
    return { headers: [], rows: [] };
  }

  const rows: Record<string, string>[] = [];

  for (let i = headerIdx + 1; i < lines.length; i++) {
    const cells = lines[i]!.split(delimiter)
      .map((c) => c.trim())
      .filter(Boolean);
    if (cells.length === 0) continue;
    if (/^page\s+\d+/i.test(cells.join(' '))) continue;

    const record: Record<string, string> = {};
    let hasValue = false;

    for (let j = 0; j < headerCells.length; j++) {
      const value = cells[j]?.trim() ?? '';
      record[headerCells[j]!] = value;
      if (value) hasValue = true;
    }

    if (cells.length > headerCells.length && headerCells.length > 0) {
      const lastHeader = headerCells[headerCells.length - 1]!;
      const overflow = cells.slice(headerCells.length).join(' ');
      record[lastHeader] = ((record[lastHeader] ?? '') + ' ' + overflow).trim();
    }

    if (hasValue) rows.push(record);
  }

  return { headers: headerCells, rows };
}

function detectTableDelimiter(lines: string[]): RegExp {
  let tabCount = 0;
  let multiSpaceCount = 0;

  for (const line of lines.slice(0, 30)) {
    if (line.includes('\t')) tabCount++;
    if (/  {2,}/.test(line)) multiSpaceCount++;
  }

  return tabCount > multiSpaceCount ? /\t/ : /  {2,}/;
}

export async function parsePdf(buffer: Buffer): Promise<ParsedFileData> {
  const parser = new PDFParse({ data: new Uint8Array(buffer) });

  // Try structured table extraction first (pdf-parse v2 feature)
  try {
    const tableResult = await parser.getTable();
    if (tableResult.mergedTables.length > 0) {
      // Use the largest merged table
      let bestTable = tableResult.mergedTables[0]!;
      for (const table of tableResult.mergedTables) {
        if (table.length > bestTable.length) bestTable = table;
      }

      const result = tableArrayToRecords(bestTable);
      if (result.rows.length > 0) {
        await parser.destroy();
        return cleanParsedData(result);
      }
    }
  } catch {
    // Table extraction not available or failed — fall through to text
  }

  // Fallback: extract raw text and parse structure
  try {
    const textResult = await parser.getText();
    const text = textResult.text;
    await parser.destroy();

    if (!text || text.trim().length === 0) {
      return { headers: [], rows: [] };
    }

    const result = extractTabularData(text);
    if (result.rows.length > 0) {
      return cleanParsedData(result);
    }
  } catch {
    try {
      await parser.destroy();
    } catch {
      /* ignore */
    }
    return { headers: [], rows: [] };
  }

  return { headers: [], rows: [] };
}
