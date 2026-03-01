import Papa from 'papaparse';
import { saveAs } from 'file-saver';

export interface CSVParseResult<T> {
  data: T[];
  errors: Papa.ParseError[];
  meta: Papa.ParseMeta;
}

export function parseCSV<T>(file: File): Promise<CSVParseResult<T>> {
  return new Promise((resolve) => {
    Papa.parse<T>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        resolve({
          data: results.data,
          errors: results.errors,
          meta: results.meta,
        });
      },
    });
  });
}

export function exportToCSV<T>(data: T[], filename: string, columns?: (keyof T)[]) {
  const exportData = columns ? data.map(row => columns.reduce((acc, col) => ({ ...acc, [col]: row[col] }), {} as T)) : data;
  const csv = Papa.unparse(exportData);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  saveAs(blob, filename);
}
