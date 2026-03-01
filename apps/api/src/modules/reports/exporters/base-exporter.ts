import type { ReportResult, ExportFormat } from '../types.js';

export interface Exporter {
  export(result: ReportResult, title?: string): Promise<Buffer>;
}

export async function getExporter(format: ExportFormat): Promise<Exporter> {
  switch (format) {
    case 'pdf': {
      const { PdfExporter } = await import('./pdf-exporter.js');
      return new PdfExporter();
    }
    case 'csv': {
      const { CsvExporter } = await import('./csv-exporter.js');
      return new CsvExporter();
    }
    case 'xlsx': {
      const { XlsxExporter } = await import('./xlsx-exporter.js');
      return new XlsxExporter();
    }
    default:
      throw new Error(`Unknown export format: ${format}`);
  }
}
