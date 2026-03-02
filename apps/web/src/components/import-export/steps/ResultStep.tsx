'use client';

import { CheckCircle2, XCircle, SkipForward, RefreshCw, ArrowRight } from 'lucide-react';
import { Button } from '@dl/ui/components/ui/button';
import type { ImportResult } from '@dl/api';

interface Props {
  result: ImportResult;
  entityType: string;
  onReset: () => void;
}

export function ResultStep({ result, entityType, onReset }: Props) {
  const hasErrors = result.errorRows > 0;

  return (
    <div className="space-y-6">
      <div className="text-center py-4">
        {result.status === 'completed' ? (
          <CheckCircle2 className="h-12 w-12 mx-auto text-green-500 mb-3" />
        ) : (
          <XCircle className="h-12 w-12 mx-auto text-red-500 mb-3" />
        )}
        <h3 className="text-lg font-semibold">
          {result.status === 'completed' ? 'Import Complete' : 'Import Failed'}
        </h3>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard label="Imported" value={result.importedRows} color="text-green-600" />
        <StatCard label="Updated" value={result.updatedRows} color="text-blue-600" />
        <StatCard label="Skipped" value={result.skippedRows} color="text-amber-600" />
        <StatCard label="Errors" value={result.errorRows} color="text-red-500" />
      </div>

      {hasErrors && result.errors.length > 0 && (
        <div className="border rounded-lg p-4 space-y-2 max-h-[200px] overflow-y-auto">
          <p className="text-sm font-medium text-red-600">Errors:</p>
          {result.errors.slice(0, 20).map((err, i) => (
            <p key={i} className="text-xs text-muted-foreground">
              Row {err.row}: {err.message}
              {err.field && ` (${err.field})`}
            </p>
          ))}
          {result.errors.length > 20 && (
            <p className="text-xs text-muted-foreground">
              ...and {result.errors.length - 20} more errors
            </p>
          )}
        </div>
      )}

      <div className="flex gap-3">
        <Button onClick={onReset} variant="outline" className="flex-1">
          <RefreshCw className="h-4 w-4 mr-2" />
          Import More
        </Button>
        <Button asChild className="flex-1">
          <a href={`/dashboard/${entityType === 'contacts' ? 'donors' : entityType}`}>
            View {entityType}
            <ArrowRight className="h-4 w-4 ml-2" />
          </a>
        </Button>
      </div>
    </div>
  );
}

function StatCard({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="text-center p-3 bg-muted/50 rounded-lg">
      <p className={`text-2xl font-bold ${color}`}>{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}
