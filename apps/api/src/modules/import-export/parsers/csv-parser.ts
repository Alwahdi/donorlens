import { parse } from 'csv-parse/sync';
import type { ParsedFileData } from '../types.js';
import { cleanParsedData } from './clean.js';

export function parseCsv(buffer: Buffer): ParsedFileData {
  const records = parse(buffer, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
    relax_column_count: true,
    bom: true,
  }) as Record<string, string>[];

  if (records.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = Object.keys(records[0]!);
  return cleanParsedData({ headers, rows: records });
}
