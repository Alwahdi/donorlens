'use client';

import { CheckCircle2, XCircle, AlertTriangle, Loader2 } from 'lucide-react';
import { Button } from '@dl/ui/components/ui/button';
import { Badge } from '@dl/ui/components/ui/badge';
import type { PreviewRow } from '@dl/api';

interface Props {
  preview: PreviewRow[];
  totalRows: number;
  validRows: number;
  invalidRows: number;
  isExecuting: boolean;
  onExecute: () => void;
}

export function PreviewStep({ preview, totalRows, validRows, invalidRows, isExecuting, onExecute }: Props) {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold">Review & Import</h3>
        <p className="text-sm text-muted-foreground mt-1">
          Preview your data before importing. Only valid rows will be processed.
        </p>
      </div>

      <div className="flex gap-4 p-4 bg-muted/50 rounded-lg">
        <div className="text-center">
          <p className="text-2xl font-bold">{totalRows}</p>
          <p className="text-xs text-muted-foreground">Total</p>
        </div>
        <div className="text-center">
          <p className="text-2xl font-bold text-green-600">{validRows}</p>
          <p className="text-xs text-muted-foreground">Valid</p>
        </div>
        {invalidRows > 0 && (
          <div className="text-center">
            <p className="text-2xl font-bold text-red-500">{invalidRows}</p>
            <p className="text-xs text-muted-foreground">Invalid</p>
          </div>
        )}
      </div>

      <div className="border rounded-lg overflow-hidden">
        <div className="max-h-[350px] overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted sticky top-0">
              <tr>
                <th className="text-left p-2 font-medium w-12">Row</th>
                <th className="text-left p-2 font-medium w-16">Status</th>
                <th className="text-left p-2 font-medium">Data</th>
                <th className="text-left p-2 font-medium">Issues</th>
              </tr>
            </thead>
            <tbody>
              {preview.map((row) => (
                <tr key={row.row} className="border-t">
                  <td className="p-2 tabular-nums text-muted-foreground">{row.row}</td>
                  <td className="p-2">
                    {row.valid ? (
                      <CheckCircle2 className="h-4 w-4 text-green-500" />
                    ) : (
                      <XCircle className="h-4 w-4 text-red-500" />
                    )}
                  </td>
                  <td className="p-2">
                    <div className="flex flex-wrap gap-1">
                      {Object.entries(row.data)
                        .filter(([, v]) => v)
                        .slice(0, 4)
                        .map(([k, v]) => (
                          <Badge key={k} variant="secondary" className="text-xs font-normal">
                            {k}: {String(v).slice(0, 30)}
                          </Badge>
                        ))}
                      {Object.keys(row.data).filter((k) => row.data[k]).length > 4 && (
                        <Badge variant="outline" className="text-xs">
                          +{Object.keys(row.data).filter((k) => row.data[k]).length - 4} more
                        </Badge>
                      )}
                    </div>
                  </td>
                  <td className="p-2">
                    {row.errors.length > 0 && (
                      <div className="flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3 text-amber-500 shrink-0" />
                        <span className="text-xs text-amber-600 truncate max-w-[200px]">
                          {row.errors.map((e) => e.message).join(', ')}
                        </span>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Button onClick={onExecute} disabled={isExecuting || validRows === 0} className="w-full">
        {isExecuting ? (
          <>
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            Importing...
          </>
        ) : (
          <>Import {validRows} rows</>
        )}
      </Button>
    </div>
  );
}
