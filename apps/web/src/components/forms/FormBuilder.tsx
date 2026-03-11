'use client';

import { useState, useCallback } from 'react';
import { Button } from '@dl/ui/components/ui/button';
import { Input } from '@dl/ui/components/ui/input';
import { Label } from '@dl/ui/components/ui/label';
import { Switch } from '@dl/ui/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui/select';
import {
  Plus,
  GripVertical,
  Trash2,
  ChevronDown,
  ChevronUp,
  Type,
  Mail,
  Phone,
  Hash,
  List,
  AlignLeft,
  CheckSquare,
  CalendarDays,
} from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';
import type { FormField, FormFieldType } from '@dl/api';

const FIELD_TYPES: { value: FormFieldType; label: string; icon: React.ElementType }[] = [
  { value: 'text', label: 'Text', icon: Type },
  { value: 'email', label: 'Email', icon: Mail },
  { value: 'phone', label: 'Phone', icon: Phone },
  { value: 'number', label: 'Number', icon: Hash },
  { value: 'textarea', label: 'Long Text', icon: AlignLeft },
  { value: 'select', label: 'Dropdown', icon: List },
  { value: 'checkbox', label: 'Checkbox', icon: CheckSquare },
  { value: 'date', label: 'Date', icon: CalendarDays },
];

function generateId(): string {
  return `field_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

interface FormBuilderProps {
  fields: FormField[];
  onChange: (fields: FormField[]) => void;
}

export function FormBuilder({ fields, onChange }: FormBuilderProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const addField = useCallback(
    (type: FormFieldType) => {
      const typeLabel = FIELD_TYPES.find((t) => t.value === type)?.label ?? type;
      const newField: FormField = {
        id: generateId(),
        type,
        label: `New ${typeLabel} Field`,
        required: false,
        placeholder: '',
        options: type === 'select' ? ['Option 1', 'Option 2'] : undefined,
      };
      onChange([...fields, newField]);
      setExpandedId(newField.id);
    },
    [fields, onChange]
  );

  const updateField = useCallback(
    (id: string, updates: Partial<FormField>) => {
      onChange(fields.map((f) => (f.id === id ? { ...f, ...updates } : f)));
    },
    [fields, onChange]
  );

  const removeField = useCallback(
    (id: string) => {
      onChange(fields.filter((f) => f.id !== id));
      if (expandedId === id) setExpandedId(null);
    },
    [fields, onChange, expandedId]
  );

  const moveField = useCallback(
    (index: number, direction: -1 | 1) => {
      const newIndex = index + direction;
      if (newIndex < 0 || newIndex >= fields.length) return;
      const updated = [...fields];
      [updated[index], updated[newIndex]] = [updated[newIndex]!, updated[index]!];
      onChange(updated);
    },
    [fields, onChange]
  );

  return (
    <div className="space-y-3">
      {fields.length === 0 && (
        <div className="rounded-lg border-2 border-dashed border-border/60 py-8 text-center">
          <p className="text-sm text-muted-foreground mb-1">No fields yet</p>
          <p className="text-xs text-muted-foreground/70">Add fields using the buttons below</p>
        </div>
      )}

      {fields.map((field, index) => {
        const typeCfg = FIELD_TYPES.find((t) => t.value === field.type);
        const Icon = typeCfg?.icon ?? Type;
        const isExpanded = expandedId === field.id;

        return (
          <div
            key={field.id}
            className={cn(
              'rounded-lg border bg-card transition-colors',
              isExpanded ? 'border-primary/30 shadow-sm' : 'border-border/60'
            )}
          >
            {/* Field header */}
            <div
              className="flex items-center gap-2 px-3 py-2.5 cursor-pointer"
              onClick={() => setExpandedId(isExpanded ? null : field.id)}
            >
              <GripVertical className="h-3.5 w-3.5 text-muted-foreground/40 shrink-0" />
              <Icon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              <span className="text-sm font-medium flex-1 truncate">{field.label}</span>
              <span className="text-[10px] text-muted-foreground uppercase tracking-wider">
                {typeCfg?.label ?? field.type}
              </span>
              {field.required && (
                <span className="text-[10px] text-red-500 font-medium">Required</span>
              )}
              <div className="flex items-center gap-0.5 ml-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    moveField(index, -1);
                  }}
                  disabled={index === 0}
                  className="p-0.5 rounded hover:bg-muted disabled:opacity-30"
                >
                  <ChevronUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    moveField(index, 1);
                  }}
                  disabled={index === fields.length - 1}
                  className="p-0.5 rounded hover:bg-muted disabled:opacity-30"
                >
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeField(field.id);
                  }}
                  className="p-0.5 rounded hover:bg-red-50 dark:hover:bg-red-950/30 text-muted-foreground hover:text-red-500 ml-1"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Expanded editor */}
            {isExpanded && (
              <div className="border-t border-border/40 px-3 py-3 space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Label</Label>
                    <Input
                      value={field.label}
                      onChange={(e) => updateField(field.id, { label: e.target.value })}
                      className="h-8 text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Placeholder</Label>
                    <Input
                      value={field.placeholder ?? ''}
                      onChange={(e) => updateField(field.id, { placeholder: e.target.value })}
                      className="h-8 text-sm"
                      placeholder="Enter placeholder text..."
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Field Type</Label>
                    <Select
                      value={field.type}
                      onValueChange={(v) => updateField(field.id, { type: v as FormFieldType })}
                    >
                      <SelectTrigger className="h-8 text-sm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {FIELD_TYPES.map((t) => (
                          <SelectItem key={t.value} value={t.value}>
                            {t.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-center justify-between pt-5">
                    <Label className="text-xs">Required</Label>
                    <Switch
                      checked={field.required}
                      onCheckedChange={(v) => updateField(field.id, { required: v })}
                    />
                  </div>
                </div>

                {field.type === 'select' && (
                  <div className="space-y-1.5">
                    <Label className="text-xs">Options (one per line)</Label>
                    <textarea
                      className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm resize-none min-h-[60px]"
                      value={(field.options ?? []).join('\n')}
                      onChange={(e) =>
                        updateField(field.id, {
                          options: e.target.value.split('\n').filter(Boolean),
                        })
                      }
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}

      {/* Add field buttons */}
      <div className="pt-2">
        <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider mb-2">
          Add Field
        </p>
        <div className="flex flex-wrap gap-1.5">
          {FIELD_TYPES.map((t) => {
            const Icon = t.icon;
            return (
              <Button
                key={t.value}
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-xs gap-1.5"
                onClick={() => addField(t.value)}
              >
                <Icon className="h-3 w-3" />
                {t.label}
              </Button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
