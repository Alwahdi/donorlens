/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Exporter } from './base-exporter.js';
import type { ReportResult } from '../types.js';

function formatCellValue(val: any, type?: string): string {
  if (val === null || val === undefined || val === '') return '';
  switch (type) {
    case 'currency':
      return `$${Number(val).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    case 'percent':
      return `${Number(val).toFixed(2)}%`;
    case 'date': {
      const d = val instanceof Date ? val : new Date(val as string);
      return isNaN(d.getTime()) ? String(val) : d.toISOString().split('T')[0]!;
    }
    default:
      return String(val);
  }
}

const HEADER_BG = '#2563EB';
const HEADER_FG = '#FFFFFF';
const ALT_ROW_BG = '#F9FAFB';
const BORDER_COLOR = '#E5E7EB';
const TEXT_MUTED = '#888888';
const TEXT_SECONDARY = '#555555';

export class PdfExporter implements Exporter {
  async export(result: ReportResult, title = 'Report'): Promise<Buffer> {
    const pdfkitModule = await import('pdfkit');
    const PDFDocument = (pdfkitModule as any).default ?? pdfkitModule;

    const isLandscape = result.columns.length > 6;
    const doc = new PDFDocument({
      size: 'LETTER',
      layout: isLandscape ? 'landscape' : 'portrait',
      margins: { top: 60, bottom: 50, left: 40, right: 40 },
      bufferPages: true,
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));

    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const now = new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    // Header
    doc
      .fontSize(14)
      .fillColor(HEADER_BG)
      .font('Helvetica-Bold')
      .text(`DonorLens \u2014 ${title}`, doc.page.margins.left, 20);
    doc
      .fontSize(8)
      .fillColor(TEXT_MUTED)
      .font('Helvetica')
      .text(now, doc.page.margins.left, 22, { align: 'right', width: pageWidth });
    doc.moveDown(0.5);

    // Summary section
    doc.fontSize(12).fillColor('#000000').font('Helvetica-Bold').text('Summary');
    doc.moveDown(0.3);
    doc.font('Helvetica').fontSize(9);

    for (const [key, val] of Object.entries(result.summary)) {
      const label = key.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase());
      const value = typeof val === 'number' ? val.toLocaleString('en-US') : String(val);
      const y = doc.y;
      doc
        .fillColor(TEXT_SECONDARY)
        .text(label, doc.page.margins.left, y, { width: 160, continued: false });
      doc
        .fillColor('#000000')
        .font('Helvetica-Bold')
        .text(value, doc.page.margins.left + 165, y);
      doc.font('Helvetica');
    }

    doc.moveDown(1);

    // Data table
    doc.fontSize(12).fillColor('#000000').font('Helvetica-Bold').text('Data');
    doc.moveDown(0.3);

    const colWidth = pageWidth / result.columns.length;
    const rowHeight = 18;
    const headerHeight = 24;
    let y = doc.y;

    // Table header
    doc.rect(doc.page.margins.left, y, pageWidth, headerHeight).fill(HEADER_BG);
    doc.fontSize(8).fillColor(HEADER_FG).font('Helvetica-Bold');
    result.columns.forEach((col, i) => {
      doc.text(col.label, doc.page.margins.left + i * colWidth + 4, y + 6, {
        width: colWidth - 8,
        ellipsis: true,
      });
    });
    y += headerHeight;

    // Data rows (cap at 500)
    const maxRows = Math.min(result.rows.length, 500);
    doc.font('Helvetica').fontSize(7);

    for (let r = 0; r < maxRows; r++) {
      if (y + rowHeight > doc.page.height - doc.page.margins.bottom) {
        doc.addPage();
        y = doc.page.margins.top;
      }

      const row = result.rows[r]!;
      const isEven = r % 2 === 0;

      if (isEven) {
        doc.rect(doc.page.margins.left, y, pageWidth, rowHeight).fill(ALT_ROW_BG);
      }

      // Border
      doc
        .rect(doc.page.margins.left, y, pageWidth, rowHeight)
        .lineWidth(0.5)
        .strokeColor(BORDER_COLOR)
        .stroke();

      doc.fillColor('#000000');
      result.columns.forEach((col, i) => {
        const value = formatCellValue(row[col.key], col.type);
        const align =
          col.type === 'currency' || col.type === 'number' || col.type === 'percent'
            ? 'right'
            : 'left';
        doc.text(value, doc.page.margins.left + i * colWidth + 4, y + 4, {
          width: colWidth - 8,
          align,
          ellipsis: true,
        });
      });

      y += rowHeight;
    }

    if (result.rows.length > 500) {
      doc.moveDown(0.5);
      doc
        .fontSize(8)
        .fillColor(TEXT_MUTED)
        .font('Helvetica-Oblique')
        .text(`Showing 500 of ${result.rows.length} rows. Download XLSX for the full dataset.`);
    }

    // Footer on each page
    const pageCount = doc.bufferedPageRange().count;
    for (let i = 0; i < pageCount; i++) {
      doc.switchToPage(i);
      const footerY = doc.page.height - 30;
      doc.fontSize(7).fillColor(TEXT_MUTED).font('Helvetica');
      doc.text(`Total Rows: ${result.rows.length}`, doc.page.margins.left, footerY);
      doc.text(`Page ${i + 1} of ${pageCount}`, doc.page.margins.left, footerY, {
        align: 'right',
        width: pageWidth,
      });
    }

    doc.end();

    return new Promise<Buffer>((resolve) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)));
    });
  }
}
