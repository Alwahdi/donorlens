'use client';

import { cn } from '../../../lib/utils';
import { Button } from '../../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../ui/card';
import { Pencil } from 'lucide-react';
import type { FormSummaryProps, SummarySection, SummaryItem } from './types';

/**
 * Default value formatter for common types
 */
function formatValue(value: unknown): string {
  if (value === null || value === undefined || value === '') {
    return '—';
  }

  if (typeof value === 'boolean') {
    return value ? 'Yes' : 'No';
  }

  if (value instanceof Date) {
    return value.toLocaleDateString();
  }

  if (typeof value === 'number') {
    return value.toLocaleString();
  }

  if (Array.isArray(value)) {
    return value.length ? value.join(', ') : '—';
  }

  if (typeof value === 'object') {
    return JSON.stringify(value);
  }

  return String(value);
}

/**
 * SummaryField - Single field display in summary
 */
function SummaryField({ item, value }: { item: SummaryItem; value: unknown }) {
  const isEmpty = value === null || value === undefined || value === '';

  if (item.hideWhenEmpty && isEmpty) {
    return null;
  }

  const displayValue = item.render ? item.render(value) : formatValue(value);

  return (
    <div className="flex flex-col space-y-1 py-2">
      <dt className="text-sm text-muted-foreground">{item.label}</dt>
      <dd className="text-sm font-medium">{displayValue}</dd>
    </div>
  );
}

/**
 * SummarySectionCard - Section card with edit button
 */
function SummarySectionCard({
  section,
  getValue,
  onEdit,
}: {
  section: SummarySection;
  getValue: (field: string) => unknown; // Internal prop: receives pre-bound getter
  onEdit?: (stepId: string) => void;
}) {
  return (
    <Card className="relative">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">{section.title}</CardTitle>
          {onEdit && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onEdit(section.stepId)}
              className="h-8 px-2"
            >
              <Pencil className="h-3.5 w-3.5 mr-1" />
              Edit
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 divide-y sm:divide-y-0">
          {section.items.map((item) => (
            <SummaryField key={item.field} item={item} value={getValue(item.field)} />
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}

/**
 * FormSummary - Review all entered values before submission
 */
export function FormSummary({
  sections,
  onEdit,
  className,
  getValue = () => undefined,
}: FormSummaryProps) {
  return (
    <div className={cn('space-y-4', className)}>
      <div className="mb-6">
        <h3 className="text-lg font-semibold">Review Your Information</h3>
        <p className="text-sm text-muted-foreground mt-1">
          Please review your information below before submitting.
        </p>
      </div>
      {sections.map((section) => (
        <SummarySectionCard
          key={section.stepId}
          section={section}
          getValue={getValue}
          onEdit={onEdit}
        />
      ))}
    </div>
  );
}

export { formatValue };
