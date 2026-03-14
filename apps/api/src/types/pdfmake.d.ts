declare module 'pdfkit' {
  import { Readable } from 'stream';

  interface PDFDocumentOptions {
    size?: string;
    layout?: 'portrait' | 'landscape';
    margins?: { top: number; bottom: number; left: number; right: number };
    bufferPages?: boolean;
  }

  interface PDFPage {
    width: number;
    height: number;
    margins: { top: number; bottom: number; left: number; right: number };
  }

  class PDFDocument extends Readable {
    constructor(options?: PDFDocumentOptions);
    page: PDFPage;
    y: number;
    fontSize(size: number): this;
    fillColor(color: string): this;
    strokeColor(color: string): this;
    lineWidth(width: number): this;
    font(name: string): this;
    text(text: string, x?: number, y?: number, options?: any): this;
    moveDown(lines?: number): this;
    rect(x: number, y: number, w: number, h: number): this;
    fill(color: string): this;
    stroke(): this;
    addPage(options?: any): this;
    switchToPage(pageNumber: number): this;
    bufferedPageRange(): { start: number; count: number };
    end(): void;
    on(event: string, listener: (...args: any[]) => void): this;
  }

  export default PDFDocument;
}
