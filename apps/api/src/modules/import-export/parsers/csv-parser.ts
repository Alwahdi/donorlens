import { parse } from 'csv-parse/sync';
import type { ParsedFileData } from '../types.js';
import { cleanParsedData } from './clean.js';

/**
 * Detect encoding from buffer and convert to UTF-8 string.
 * Handles UTF-8 (with/without BOM), UTF-16 LE/BE, and Windows-1252 (Latin-1).
 */
function decodeBuffer(buffer: Buffer): string {
  // UTF-8 BOM
  if (buffer[0] === 0xEF && buffer[1] === 0xBB && buffer[2] === 0xBF) {
    return buffer.subarray(3).toString('utf-8');
  }
  // UTF-16 LE BOM
  if (buffer[0] === 0xFF && buffer[1] === 0xFE) {
    return buffer.subarray(2).toString('utf16le');
  }
  // UTF-16 BE BOM (swap bytes then decode as LE)
  if (buffer[0] === 0xFE && buffer[1] === 0xFF) {
    const swapped = Buffer.alloc(buffer.length - 2);
    for (let i = 2; i < buffer.length - 1; i += 2) {
      swapped[i - 2] = buffer[i + 1]!;
      swapped[i - 1] = buffer[i]!;
    }
    return swapped.toString('utf16le');
  }

  // Try UTF-8 first — check for invalid sequences indicating Windows-1252
  const text = buffer.toString('utf-8');
  if (!text.includes('\uFFFD')) return text;

  // Fallback: decode as Latin-1 (superset of Windows-1252 for printable chars)
  return buffer.toString('latin1');
}

export function parseCsv(buffer: Buffer): ParsedFileData {
  const content = decodeBuffer(buffer);

  const records = parse(content, {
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
