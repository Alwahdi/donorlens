import { describe, it, expect } from 'vitest';
import { parseVCard } from '../parsers/vcard-parser.js';
import { parseXml } from '../parsers/xml-parser.js';
import { parseXlsx, getXlsxSheetNames } from '../parsers/xlsx-parser.js';
import ExcelJS from 'exceljs';

describe('vcard-parser', () => {
  it('parses a single vCard', () => {
    const vcf = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      'FN:John Doe',
      'N:Doe;John;;;',
      'EMAIL:john@example.com',
      'TEL;TYPE=CELL:+15551234567',
      'ADR:;;123 Main St;Springfield;IL;62701;US',
      'ORG:Acme Corp',
      'TITLE:Engineer',
      'END:VCARD',
    ].join('\n');

    const result = parseVCard(Buffer.from(vcf, 'utf-8'));
    expect(result.rows.length).toBe(1);
    expect(result.rows[0]!.firstName).toBe('John');
    expect(result.rows[0]!.lastName).toBe('Doe');
    expect(result.rows[0]!.email).toBe('john@example.com');
    expect(result.rows[0]!.phone).toBe('+15551234567');
    expect(result.rows[0]!.city).toBe('Springfield');
    expect(result.rows[0]!.organization).toBe('Acme Corp');
  });

  it('parses multiple vCards', () => {
    const vcf = [
      'BEGIN:VCARD',
      'FN:John Doe',
      'EMAIL:john@example.com',
      'END:VCARD',
      'BEGIN:VCARD',
      'FN:Jane Smith',
      'EMAIL:jane@example.com',
      'END:VCARD',
    ].join('\n');

    const result = parseVCard(Buffer.from(vcf, 'utf-8'));
    expect(result.rows.length).toBe(2);
    expect(result.rows[0]!.email).toBe('john@example.com');
    expect(result.rows[1]!.email).toBe('jane@example.com');
  });

  it('handles empty buffer', () => {
    const result = parseVCard(Buffer.from('', 'utf-8'));
    expect(result.rows.length).toBe(0);
    expect(result.headers.length).toBe(0);
  });

  it('handles line folding', () => {
    const vcf = [
      'BEGIN:VCARD',
      'NOTE:This is a very long note that',
      ' continues on the next line',
      'FN:Test User',
      'END:VCARD',
    ].join('\n');

    const result = parseVCard(Buffer.from(vcf, 'utf-8'));
    expect(result.rows[0]!.notes).toBe('This is a very long note thatcontinues on the next line');
  });
});

describe('xml-parser', () => {
  it('parses simple XML with repeating elements', () => {
    const xml = `<?xml version="1.0"?>
<contacts>
  <contact>
    <name>John Doe</name>
    <email>john@example.com</email>
  </contact>
  <contact>
    <name>Jane Smith</name>
    <email>jane@example.com</email>
  </contact>
</contacts>`;

    const result = parseXml(Buffer.from(xml, 'utf-8'));
    expect(result.rows.length).toBe(2);
    expect(result.headers).toContain('name');
    expect(result.headers).toContain('email');
    expect(result.rows[0]!.name).toBe('John Doe');
    expect(result.rows[1]!.email).toBe('jane@example.com');
  });

  it('handles nested elements', () => {
    const xml = `<donors>
  <donor>
    <name>John</name>
    <address>
      <city>Portland</city>
      <state>OR</state>
    </address>
  </donor>
  <donor>
    <name>Jane</name>
    <address>
      <city>Seattle</city>
      <state>WA</state>
    </address>
  </donor>
</donors>`;

    const result = parseXml(Buffer.from(xml, 'utf-8'));
    expect(result.rows.length).toBe(2);
    expect(result.rows[0]!.address_city).toBe('Portland');
    expect(result.rows[1]!.address_state).toBe('WA');
  });

  it('handles empty XML', () => {
    const result = parseXml(Buffer.from('<root></root>', 'utf-8'));
    expect(result.rows.length).toBe(0);
  });

  it('handles XML with attributes', () => {
    const xml = `<items>
  <item id="1"><name>A</name></item>
  <item id="2"><name>B</name></item>
</items>`;

    const result = parseXml(Buffer.from(xml, 'utf-8'));
    expect(result.rows.length).toBe(2);
    expect(result.rows[0]!.id).toBe('1');
    expect(result.rows[0]!.name).toBe('A');
  });
});

describe('xlsx-parser multi-sheet', () => {
  async function createTestWorkbook(sheets: { name: string; data: any[][] }[]): Promise<Buffer> {
    const wb = new ExcelJS.Workbook();
    for (const sheet of sheets) {
      const ws = wb.addWorksheet(sheet.name);
      for (const row of sheet.data) {
        ws.addRow(row);
      }
    }
    const buffer = await wb.xlsx.writeBuffer();
    return Buffer.from(buffer);
  }

  it('returns sheet names', async () => {
    const buffer = await createTestWorkbook([
      { name: 'Contacts', data: [['Name'], ['John']] },
      { name: 'Donations', data: [['Amount'], ['100']] },
    ]);

    const names = await getXlsxSheetNames(buffer);
    expect(names).toEqual(['Contacts', 'Donations']);
  });

  it('selects specific sheet by name', async () => {
    const buffer = await createTestWorkbook([
      { name: 'Contacts', data: [['Name'], ['John']] },
      { name: 'Donations', data: [['Amount'], ['100'], ['200']] },
    ]);

    const result = await parseXlsx(buffer, 'Donations');
    expect(result.selectedSheet).toBe('Donations');
    expect(result.headers).toContain('Amount');
    expect(result.rows.length).toBe(2);
  });

  it('falls back to best sheet if name not found', async () => {
    const buffer = await createTestWorkbook([
      { name: 'Sheet1', data: [['A'], ['1']] },
      { name: 'Sheet2', data: [['B'], ['2'], ['3'], ['4']] },
    ]);

    const result = await parseXlsx(buffer, 'NonExistent');
    expect(result.selectedSheet).toBe('Sheet1');
  });

  it('picks sheet with most rows when no name specified', async () => {
    const buffer = await createTestWorkbook([
      { name: 'Small', data: [['A'], ['1']] },
      { name: 'Large', data: [['B'], ['1'], ['2'], ['3'], ['4']] },
    ]);

    const result = await parseXlsx(buffer);
    expect(result.selectedSheet).toBe('Large');
    expect(result.sheetNames).toEqual(['Small', 'Large']);
  });

  it('includes sheetNames in result', async () => {
    const buffer = await createTestWorkbook([
      { name: 'A', data: [['Name'], ['x']] },
      { name: 'B', data: [['Name'], ['y']] },
      { name: 'C', data: [['Name'], ['z']] },
    ]);

    const result = await parseXlsx(buffer);
    expect(result.sheetNames).toEqual(['A', 'B', 'C']);
  });
});
