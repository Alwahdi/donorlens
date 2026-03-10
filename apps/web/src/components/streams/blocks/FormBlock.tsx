'use client';

import { useState, useCallback } from 'react';
import { Button } from '@dl/ui/components/ui/button';
import { Input } from '@dl/ui/components/ui/input';
import { Label } from '@dl/ui/components/ui/label';
import { Textarea } from '@dl/ui/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui/select';

export interface FormField {
  name: string;
  label: string;
  type: 'text' | 'email' | 'number' | 'date' | 'select' | 'textarea';
  placeholder?: string;
  required?: boolean;
  options?: { label: string; value: string }[];
}

interface FormBlockProps {
  entityType: 'donor' | 'campaign' | 'event' | 'donation' | 'message';
  fields: FormField[];
  values: Record<string, any>;
  onSubmit: (values: Record<string, any>) => void; // eslint-disable-line no-unused-vars
  onCancel: () => void;
  submitLabel?: string;
  description?: string;
}

export function FormBlock({
  fields,
  values: initialValues,
  onSubmit,
  onCancel,
  submitLabel = 'Create',
  description,
}: FormBlockProps) {
  const [formValues, setFormValues] = useState<Record<string, any>>(initialValues);

  const handleChange = useCallback((name: string, value: any) => {
    setFormValues((prev) => ({ ...prev, [name]: value }));
  }, []);

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      onSubmit(formValues);
    },
    [formValues, onSubmit]
  );

  return (
    <form onSubmit={handleSubmit} className="rounded-md border border-border/60 bg-card p-4">
      {description && (
        <p className="mb-3 text-[12px] italic text-muted-foreground">{description}</p>
      )}
      <div className="space-y-3">
        {fields.map((field) => {
          const fieldId = `stream-form-${field.name}`;
          return (
            <div key={field.name} className="space-y-1">
              <Label htmlFor={fieldId} className="text-[12px]">
                {field.label}
                {field.required && (
                  <span className="text-destructive" aria-hidden="true">
                    {' '}
                    *
                  </span>
                )}
              </Label>
              {field.type === 'textarea' ? (
                <Textarea
                  id={fieldId}
                  value={formValues[field.name] ?? ''}
                  onChange={(e) => handleChange(field.name, e.target.value)}
                  placeholder={field.placeholder}
                  required={field.required}
                  aria-required={field.required}
                  rows={3}
                  className="text-[13px]"
                />
              ) : field.type === 'select' ? (
                <Select
                  value={formValues[field.name] ?? ''}
                  onValueChange={(v) => handleChange(field.name, v)}
                >
                  <SelectTrigger id={fieldId} className="text-[13px]" aria-label={field.label}>
                    <SelectValue placeholder={field.placeholder ?? 'Select...'} />
                  </SelectTrigger>
                  <SelectContent>
                    {field.options?.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  id={fieldId}
                  type={field.type}
                  value={formValues[field.name] ?? ''}
                  onChange={(e) =>
                    handleChange(
                      field.name,
                      field.type === 'number' ? Number(e.target.value) : e.target.value
                    )
                  }
                  placeholder={field.placeholder}
                  required={field.required}
                  aria-required={field.required}
                  className="text-[13px]"
                />
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex items-center justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" size="sm">
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
