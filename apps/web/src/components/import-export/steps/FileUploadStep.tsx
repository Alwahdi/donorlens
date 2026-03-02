'use client';

import { useCallback, useState } from 'react';
import { Upload, FileSpreadsheet, X, Loader2 } from 'lucide-react';
import { Button } from '@dl/ui/components/ui/button';

interface Props {
  onFileSelect: (file: File) => void;
  isUploading: boolean;
  selectedFile: File | null;
}

export function FileUploadStep({ onFileSelect, isUploading, selectedFile }: Props) {
  const [dragOver, setDragOver] = useState(false);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files[0];
      if (file && isValidFile(file)) onFileSelect(file);
    },
    [onFileSelect]
  );

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && isValidFile(file)) onFileSelect(file);
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold">Upload your file</h3>
        <p className="text-sm text-muted-foreground mt-1">Supports CSV and Excel (XLSX) files up to 10MB</p>
      </div>

      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        className={`border-2 border-dashed rounded-lg p-10 text-center transition-colors cursor-pointer ${
          dragOver ? 'border-primary bg-primary/5' : 'border-muted-foreground/25 hover:border-muted-foreground/50'
        }`}
        onClick={() => document.getElementById('import-file-input')?.click()}
      >
        <input
          id="import-file-input"
          type="file"
          accept=".csv,.xlsx,.xls"
          onChange={handleChange}
          className="hidden"
        />
        {isUploading ? (
          <>
            <Loader2 className="h-10 w-10 mx-auto mb-4 text-primary animate-spin" />
            <p className="font-medium">Uploading and analyzing...</p>
          </>
        ) : (
          <>
            <Upload className="h-10 w-10 mx-auto mb-4 text-muted-foreground" />
            <p className="font-medium">Click to upload or drag and drop</p>
            <p className="text-sm text-muted-foreground mt-1">CSV or XLSX, max 50,000 rows</p>
          </>
        )}
      </div>

      {selectedFile && !isUploading && (
        <div className="flex items-center gap-2 text-sm p-3 bg-muted/50 rounded-lg">
          <FileSpreadsheet className="h-4 w-4 text-green-500 shrink-0" />
          <span className="truncate">{selectedFile.name}</span>
          <span className="text-muted-foreground">({formatSize(selectedFile.size)})</span>
        </div>
      )}
    </div>
  );
}

function isValidFile(file: File): boolean {
  const ext = file.name.split('.').pop()?.toLowerCase();
  return ext === 'csv' || ext === 'xlsx' || ext === 'xls';
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
}
