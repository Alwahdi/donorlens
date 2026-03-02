'use client';

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@dl/ui/components/ui/select';
import { Badge } from '@dl/ui/components/ui/badge';
import { Label } from '@dl/ui/components/ui/label';
import { ArrowRight, CheckCircle2, MinusCircle } from 'lucide-react';
import type { ImportFieldDef, DuplicateStrategy } from '@dl/api';

interface Props {
  headers: string[];
  mapping: Record<string, string>;
  onMappingChange: (mapping: Record<string, string>) => void;
  availableFields: ImportFieldDef[];
  duplicateStrategy: DuplicateStrategy;
  onDuplicateStrategyChange: (strategy: DuplicateStrategy) => void;
}

export function ColumnMappingStep({
  headers,
  mapping,
  onMappingChange,
  availableFields,
  duplicateStrategy,
  onDuplicateStrategyChange,
}: Props) {
  const mappedFields = new Set(Object.values(mapping));
  const requiredFields = availableFields.filter((f) => f.required);
  const missingRequired = requiredFields.filter((f) => !mappedFields.has(f.key));

  const handleFieldChange = (header: string, value: string) => {
    const updated = { ...mapping };
    if (value === '__skip__') {
      delete updated[header];
    } else {
      updated[header] = value;
    }
    onMappingChange(updated);
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold">Map your columns</h3>
        <p className="text-sm text-muted-foreground mt-1">
          Match each column from your file to a field. Unmatched columns will be skipped.
        </p>
      </div>

      {missingRequired.length > 0 && (
        <div className="rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-sm">
          <p className="font-medium text-amber-600">Missing required fields:</p>
          <div className="flex flex-wrap gap-1 mt-1">
            {missingRequired.map((f) => (
              <Badge key={f.key} variant="outline" className="text-amber-600 border-amber-500/50">
                {f.label}
              </Badge>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2">
        {headers.map((header) => {
          const isMapped = !!mapping[header];
          return (
            <div key={header} className="flex items-center gap-3 p-2 rounded-md bg-muted/30">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-mono truncate">{header}</p>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />
              <div className="flex-1 min-w-0">
                <Select
                  value={mapping[header] || '__skip__'}
                  onValueChange={(val) => handleFieldChange(header, val)}
                >
                  <SelectTrigger className="h-8 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__skip__">
                      <span className="text-muted-foreground">-- Skip --</span>
                    </SelectItem>
                    {availableFields.map((field) => (
                      <SelectItem
                        key={field.key}
                        value={field.key}
                        disabled={mappedFields.has(field.key) && mapping[header] !== field.key}
                      >
                        {field.label}
                        {field.required && ' *'}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="w-5 shrink-0">
                {isMapped ? (
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                ) : (
                  <MinusCircle className="h-4 w-4 text-muted-foreground/40" />
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="pt-4 border-t space-y-2">
        <Label className="text-sm font-medium">When a duplicate is found:</Label>
        <div className="flex gap-2">
          {(['skip', 'update', 'create'] as DuplicateStrategy[]).map((s) => (
            <button
              key={s}
              onClick={() => onDuplicateStrategyChange(s)}
              className={`px-3 py-1.5 text-sm rounded-md border transition-colors ${
                duplicateStrategy === s
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border hover:bg-accent/50'
              }`}
            >
              {s === 'skip' && 'Skip'}
              {s === 'update' && 'Update existing'}
              {s === 'create' && 'Create new'}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          {duplicateStrategy === 'skip' && 'Duplicate records will be skipped during import.'}
          {duplicateStrategy === 'update' && 'Existing records will be updated with new data.'}
          {duplicateStrategy === 'create' && 'A new record will be created even if a duplicate exists.'}
        </p>
      </div>
    </div>
  );
}
