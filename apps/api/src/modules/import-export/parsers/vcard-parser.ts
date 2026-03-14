import type { ParsedFileData } from '../types.js';
import { cleanParsedData } from './clean.js';

const LINE_SPLIT = /\r?\n/;

interface VCardEntry {
  [key: string]: string;
}

function parseVCardProperty(line: string): { key: string; value: string } | null {
  const colonIdx = line.indexOf(':');
  if (colonIdx === -1) return null;

  let key = line.slice(0, colonIdx).trim().toUpperCase();
  const value = line.slice(colonIdx + 1).trim();

  // Strip type parameters: "TEL;TYPE=CELL" → "TEL"
  const semicolonIdx = key.indexOf(';');
  if (semicolonIdx !== -1) key = key.slice(0, semicolonIdx);

  return { key, value };
}

function vcardToRecord(lines: string[]): VCardEntry {
  const entry: VCardEntry = {};

  for (const line of lines) {
    const parsed = parseVCardProperty(line);
    if (!parsed) continue;

    switch (parsed.key) {
      case 'FN':
        entry.fullName = parsed.value;
        break;
      case 'N': {
        const parts = parsed.value.split(';');
        entry.lastName = parts[0]?.trim() ?? '';
        entry.firstName = parts[1]?.trim() ?? '';
        entry.middleName = parts[2]?.trim() ?? '';
        entry.prefix = parts[3]?.trim() ?? '';
        entry.suffix = parts[4]?.trim() ?? '';
        break;
      }
      case 'EMAIL':
        if (!entry.email) entry.email = parsed.value;
        else if (!entry.secondaryEmail) entry.secondaryEmail = parsed.value;
        break;
      case 'TEL':
        if (!entry.phone) entry.phone = parsed.value;
        break;
      case 'ADR': {
        const parts = parsed.value.split(';');
        // ADR format: PO Box;Extended;Street;City;State;Postal;Country
        entry.addressLine1 = parts[2]?.trim() ?? '';
        entry.city = parts[3]?.trim() ?? '';
        entry.state = parts[4]?.trim() ?? '';
        entry.postalCode = parts[5]?.trim() ?? '';
        entry.country = parts[6]?.trim() ?? '';
        break;
      }
      case 'ORG':
        entry.organization = parsed.value.split(';')[0]?.trim() ?? '';
        break;
      case 'TITLE':
        entry.jobTitle = parsed.value;
        break;
      case 'BDAY':
        entry.birthdate = parsed.value;
        break;
      case 'NOTE':
        entry.notes = parsed.value;
        break;
      case 'URL':
        entry.website = parsed.value;
        break;
    }
  }

  return entry;
}

export function parseVCard(buffer: Buffer): ParsedFileData {
  const text = buffer.toString('utf-8');
  const lines = text.split(LINE_SPLIT);

  const entries: VCardEntry[] = [];
  let currentLines: string[] = [];
  let inCard = false;

  for (const line of lines) {
    const trimmed = line.trim();

    if (trimmed === 'BEGIN:VCARD') {
      inCard = true;
      currentLines = [];
      continue;
    }

    if (trimmed === 'END:VCARD') {
      if (inCard && currentLines.length > 0) {
        const entry = vcardToRecord(currentLines);
        if (Object.keys(entry).length > 0) {
          entries.push(entry);
        }
      }
      inCard = false;
      continue;
    }

    if (inCard) {
      // Handle line folding (continuation lines start with space/tab)
      if ((line.startsWith(' ') || line.startsWith('\t')) && currentLines.length > 0) {
        currentLines[currentLines.length - 1] += trimmed;
      } else {
        currentLines.push(trimmed);
      }
    }
  }

  if (entries.length === 0) {
    return { headers: [], rows: [] };
  }

  // Collect all unique keys across entries for headers
  const headerSet = new Set<string>();
  for (const entry of entries) {
    for (const key of Object.keys(entry)) {
      if (entry[key]) headerSet.add(key);
    }
  }

  const headers = Array.from(headerSet);
  const rows: Record<string, string>[] = entries.map((entry) => {
    const row: Record<string, string> = {};
    for (const h of headers) {
      row[h] = entry[h] ?? '';
    }
    return row;
  });

  return cleanParsedData({ headers, rows });
}
