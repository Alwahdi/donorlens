'use client';

import { useState, useCallback } from 'react';
import { toast } from 'sonner';
import { Card, CardContent } from '@dl/ui/components/ui/card';
import { Button } from '@dl/ui/components/ui/button';
import { Badge } from '@dl/ui/components/ui/badge';
import { Input } from '@dl/ui/components/ui/input';
import { Label } from '@dl/ui/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui/select';
import { Plus, Trash2, Eye, ArrowLeft, ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';
import { AgentDots } from '@/components/ui/agent-loader';
import { importExportApi } from '@dl/api';
import type {
  ImportEntityType,
  TransformRule,
  TransformRuleType,
  TransformPreviewResult,
  PreviewRow,
} from '@dl/api';

interface TransformRulesStepProps {
  jobId: string;
  mappedFields: string[];
  entityType: ImportEntityType;
  transformRules: TransformRule[];
  onRulesChange: (rules: TransformRule[]) => void;
  onNext: () => void;
  onBack: () => void;
}

const RULE_TYPE_META: Record<TransformRuleType, { label: string; description: string }> = {
  value_map: { label: 'Value Map', description: 'Map specific values to new values' },
  case_transform: { label: 'Case Transform', description: 'Change text casing' },
  date_normalize: { label: 'Date Normalize', description: 'Normalize dates to ISO format' },
  currency_clean: {
    label: 'Currency Clean',
    description: 'Strip currency symbols, handle EU formats',
  },
  phone_normalize: { label: 'Phone Normalize', description: 'Normalize phone numbers' },
  split: { label: 'Split', description: 'Split a field into multiple fields' },
  concatenate: { label: 'Concatenate', description: 'Combine multiple fields into one' },
  trim_whitespace: { label: 'Trim Whitespace', description: 'Remove leading/trailing whitespace' },
  default_value: { label: 'Default Value', description: 'Set a default for empty values' },
  regex_replace: { label: 'Regex Replace', description: 'Find and replace with regex patterns' },
  conditional_set: { label: 'Conditional Set', description: 'Set a value based on a condition' },
  address_parse: { label: 'Address Parse', description: 'Parse address into components' },
};

const RULE_TYPES = Object.keys(RULE_TYPE_META) as TransformRuleType[];

const CASE_OPTIONS = [
  { value: 'uppercase', label: 'UPPERCASE' },
  { value: 'lowercase', label: 'lowercase' },
  { value: 'titlecase', label: 'Title Case' },
];

const OPERATORS = [
  { value: 'equals', label: 'Equals' },
  { value: 'not_equals', label: 'Not Equals' },
  { value: 'contains', label: 'Contains' },
  { value: 'starts_with', label: 'Starts With' },
  { value: 'is_empty', label: 'Is Empty' },
  { value: 'is_not_empty', label: 'Is Not Empty' },
];

const ADDRESS_PARTS = ['street', 'city', 'state', 'zip', 'country'] as const;

const COUNTRY_CODES = [
  { value: 'US', label: 'US (+1)' },
  { value: 'GB', label: 'UK (+44)' },
  { value: 'CA', label: 'CA (+1)' },
  { value: 'AU', label: 'AU (+61)' },
  { value: 'DE', label: 'DE (+49)' },
  { value: 'FR', label: 'FR (+33)' },
];

function buildDefaultConfig(type: TransformRuleType): Record<string, any> {
  switch (type) {
    case 'value_map':
      return { mappings: [{ from: '', to: '' }] };
    case 'case_transform':
      return { caseType: 'titlecase' };
    case 'date_normalize':
      return { enabled: true };
    case 'currency_clean':
      return { enabled: true };
    case 'phone_normalize':
      return { countryCode: 'US' };
    case 'split':
      return { delimiter: ' ', targetFields: ['', ''] };
    case 'concatenate':
      return { sourceFields: ['', ''], separator: ' ' };
    case 'trim_whitespace':
      return { enabled: true };
    case 'default_value':
      return { value: '' };
    case 'regex_replace':
      return { pattern: '', replacement: '' };
    case 'conditional_set':
      return { field: '', operator: 'equals', value: '', setField: '', setValue: '' };
    case 'address_parse':
      return { targetMapping: { street: '', city: '', state: '', zip: '', country: '' } };
  }
}

export function TransformRulesStep({
  jobId,
  mappedFields,
  transformRules,
  onRulesChange,
  onNext,
  onBack,
}: TransformRulesStepProps) {
  const [previewing, setPreviewing] = useState(false);
  const [previewResult, setPreviewResult] = useState<TransformPreviewResult | null>(null);
  const [expandedRules, setExpandedRules] = useState<Set<string>>(new Set());

  const addRule = useCallback(
    (type: TransformRuleType) => {
      const rule: TransformRule = {
        id: crypto.randomUUID(),
        type,
        sourceField: mappedFields[0] ?? '',
        config: buildDefaultConfig(type),
        order: transformRules.length + 1,
      };
      onRulesChange([...transformRules, rule]);
      setExpandedRules((prev) => new Set(prev).add(rule.id));
    },
    [transformRules, mappedFields, onRulesChange]
  );

  const removeRule = useCallback(
    (id: string) => {
      const updated = transformRules
        .filter((r) => r.id !== id)
        .map((r, i) => ({ ...r, order: i + 1 }));
      onRulesChange(updated);
      setExpandedRules((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    },
    [transformRules, onRulesChange]
  );

  const updateRule = useCallback(
    (id: string, patch: Partial<TransformRule>) => {
      onRulesChange(transformRules.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    },
    [transformRules, onRulesChange]
  );

  const updateConfig = useCallback(
    (id: string, configPatch: Record<string, any>) => {
      onRulesChange(
        transformRules.map((r) =>
          r.id === id ? { ...r, config: { ...r.config, ...configPatch } } : r
        )
      );
    },
    [transformRules, onRulesChange]
  );

  const toggleExpanded = (id: string) => {
    setExpandedRules((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handlePreview = async () => {
    if (transformRules.length === 0) return;
    setPreviewing(true);
    try {
      const result = await importExportApi.previewTransforms(jobId, transformRules);
      setPreviewResult(result);
    } catch (err: any) {
      toast.error(err.message || 'Preview failed');
    } finally {
      setPreviewing(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold">Transform Rules</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Configure data transformations before import
          </p>
        </div>
        <Badge variant="secondary" className="text-xs">
          {transformRules.length} {transformRules.length === 1 ? 'rule' : 'rules'}
        </Badge>
      </div>

      {/* Add rule dropdown */}
      <div className="flex items-center gap-2">
        <Select onValueChange={(v) => addRule(v as TransformRuleType)}>
          <SelectTrigger className="h-9 flex-1">
            <SelectValue placeholder="Add a transform rule..." />
          </SelectTrigger>
          <SelectContent>
            {RULE_TYPES.map((type) => (
              <SelectItem key={type} value={type}>
                <div className="flex flex-col">
                  <span>{RULE_TYPE_META[type].label}</span>
                  <span className="text-xs text-muted-foreground">
                    {RULE_TYPE_META[type].description}
                  </span>
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Rules list */}
      {transformRules.length === 0 && (
        <div className="text-center py-8 text-sm text-muted-foreground border border-dashed rounded-lg">
          No transform rules configured. Add one above or skip this step.
        </div>
      )}

      <div className="space-y-3">
        {transformRules.map((rule) => {
          const isExpanded = expandedRules.has(rule.id);
          return (
            <Card key={rule.id}>
              <div
                className="flex items-center justify-between p-3 cursor-pointer hover:bg-muted/30 transition-colors"
                onClick={() => toggleExpanded(rule.id)}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Badge variant="outline" className="text-xs shrink-0">
                    {rule.order}
                  </Badge>
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{RULE_TYPE_META[rule.type].label}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {rule.sourceField || 'No field selected'}
                      {rule.targetField ? ` → ${rule.targetField}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0 text-muted-foreground hover:text-red-500"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeRule(rule.id);
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                  {isExpanded ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </div>
              </div>

              {isExpanded && (
                <CardContent className="pt-0 pb-4 space-y-3 border-t">
                  {/* Source / target fields — skip for concatenate (uses multiple sources) */}
                  {rule.type !== 'concatenate' && (
                    <div className="grid grid-cols-2 gap-3 pt-3">
                      <div className="space-y-1">
                        <Label className="text-xs">Source Field</Label>
                        <Select
                          value={rule.sourceField}
                          onValueChange={(v) => updateRule(rule.id, { sourceField: v })}
                        >
                          <SelectTrigger className="h-8 text-sm">
                            <SelectValue placeholder="Select field" />
                          </SelectTrigger>
                          <SelectContent>
                            {mappedFields.map((f) => (
                              <SelectItem key={f} value={f}>
                                {f}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      {![
                        'date_normalize',
                        'currency_clean',
                        'trim_whitespace',
                        'case_transform',
                        'phone_normalize',
                        'default_value',
                        'regex_replace',
                      ].includes(rule.type) && (
                        <div className="space-y-1">
                          <Label className="text-xs">Target Field (optional)</Label>
                          <Select
                            value={rule.targetField ?? '__same__'}
                            onValueChange={(v) =>
                              updateRule(rule.id, { targetField: v === '__same__' ? undefined : v })
                            }
                          >
                            <SelectTrigger className="h-8 text-sm">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="__same__">Same as source</SelectItem>
                              {mappedFields.map((f) => (
                                <SelectItem key={f} value={f}>
                                  {f}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Type-specific config */}
                  <RuleConfigEditor
                    rule={rule}
                    mappedFields={mappedFields}
                    onConfigChange={(patch) => updateConfig(rule.id, patch)}
                    onRuleChange={(patch) => updateRule(rule.id, patch)}
                  />
                </CardContent>
              )}
            </Card>
          );
        })}
      </div>

      {/* Preview */}
      {transformRules.length > 0 && (
        <Button
          variant="outline"
          size="sm"
          onClick={handlePreview}
          disabled={previewing}
          className="gap-2"
        >
          {previewing ? <AgentDots size="sm" /> : <Eye className="h-4 w-4" />}
          Preview Transforms
        </Button>
      )}

      {previewResult && (
        <div className="rounded-lg border overflow-hidden">
          <div className="p-3 bg-muted text-sm font-medium flex items-center justify-between">
            <span>Transform Preview</span>
            {previewResult.transformLog.length > 0 && (
              <Badge variant="secondary" className="text-xs">
                {previewResult.transformLog.reduce((sum, l) => sum + l.rowsAffected, 0)} rows
                affected
              </Badge>
            )}
          </div>
          <div className="max-h-[250px] overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 sticky top-0">
                <tr>
                  <th className="text-left p-2 font-medium w-12">Row</th>
                  <th className="text-left p-2 font-medium">Transformed Data</th>
                </tr>
              </thead>
              <tbody>
                {previewResult.preview.slice(0, 5).map((row: PreviewRow) => (
                  <tr key={row.row} className="border-t">
                    <td className="p-2 tabular-nums text-muted-foreground">{row.row}</td>
                    <td className="p-2">
                      <div className="flex flex-wrap gap-1">
                        {Object.entries(row.data)
                          .filter(([, v]) => v)
                          .slice(0, 5)
                          .map(([k, v]) => (
                            <Badge key={k} variant="secondary" className="text-xs font-normal">
                              {k}: {String(v).slice(0, 30)}
                            </Badge>
                          ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Navigation */}
      <div className="flex justify-between gap-3 pt-2">
        <Button variant="outline" onClick={onBack} className="gap-2">
          <ArrowLeft className="h-4 w-4" /> Back
        </Button>
        <Button onClick={onNext} className="gap-2">
          Continue <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

// ─── Type-Specific Config Editors ────────────────────────────────────────────

function RuleConfigEditor({
  rule,
  mappedFields,
  onConfigChange,
  onRuleChange,
}: {
  rule: TransformRule;
  mappedFields: string[];
  onConfigChange: (patch: Record<string, any>) => void;
  onRuleChange: (patch: Partial<TransformRule>) => void;
}) {
  switch (rule.type) {
    case 'value_map': {
      const mappings: { from: string; to: string }[] = rule.config.mappings ?? [];
      const updateMapping = (idx: number, key: 'from' | 'to', val: string) => {
        const updated = mappings.map((m, i) => (i === idx ? { ...m, [key]: val } : m));
        onConfigChange({ mappings: updated });
      };
      const addMapping = () => onConfigChange({ mappings: [...mappings, { from: '', to: '' }] });
      const removeMapping = (idx: number) =>
        onConfigChange({ mappings: mappings.filter((_, i) => i !== idx) });

      return (
        <div className="space-y-2">
          <Label className="text-xs">Value Mappings</Label>
          {mappings.map((m, i) => (
            <div key={i} className="flex items-center gap-2">
              <Input
                className="h-8 text-sm flex-1"
                placeholder="From"
                value={m.from}
                onChange={(e) => updateMapping(i, 'from', e.target.value)}
              />
              <span className="text-xs text-muted-foreground shrink-0">→</span>
              <Input
                className="h-8 text-sm flex-1"
                placeholder="To"
                value={m.to}
                onChange={(e) => updateMapping(i, 'to', e.target.value)}
              />
              {mappings.length > 1 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 w-7 p-0"
                  onClick={() => removeMapping(i)}
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              )}
            </div>
          ))}
          <Button variant="outline" size="sm" onClick={addMapping} className="gap-1 h-7 text-xs">
            <Plus className="h-3 w-3" /> Add Mapping
          </Button>
        </div>
      );
    }

    case 'case_transform':
      return (
        <div className="space-y-1">
          <Label className="text-xs">Case Type</Label>
          <div className="flex gap-2">
            {CASE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => onConfigChange({ caseType: opt.value })}
                className={`px-3 py-1.5 text-sm rounded-md border transition-colors ${
                  rule.config.caseType === opt.value
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border hover:bg-accent/50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      );

    case 'date_normalize':
      return (
        <p className="text-xs text-muted-foreground pt-1">
          Automatically normalizes all date formats to ISO 8601 (YYYY-MM-DD).
        </p>
      );

    case 'currency_clean':
      return (
        <p className="text-xs text-muted-foreground pt-1">
          Strips currency symbols ($, EUR, etc.), handles European comma decimals, and normalizes to
          plain numbers.
        </p>
      );

    case 'trim_whitespace':
      return (
        <p className="text-xs text-muted-foreground pt-1">
          Removes leading and trailing whitespace from all values in the selected field.
        </p>
      );

    case 'phone_normalize':
      return (
        <div className="space-y-1">
          <Label className="text-xs">Country Code</Label>
          <Select
            value={rule.config.countryCode ?? 'US'}
            onValueChange={(v) => onConfigChange({ countryCode: v })}
          >
            <SelectTrigger className="h-8 text-sm w-[140px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {COUNTRY_CODES.map((c) => (
                <SelectItem key={c.value} value={c.value}>
                  {c.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      );

    case 'default_value':
      return (
        <div className="space-y-1">
          <Label className="text-xs">Default Value</Label>
          <Input
            className="h-8 text-sm"
            placeholder="Value to use when field is empty"
            value={rule.config.value ?? ''}
            onChange={(e) => onConfigChange({ value: e.target.value })}
          />
        </div>
      );

    case 'regex_replace':
      return (
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Pattern (regex)</Label>
            <Input
              className="h-8 text-sm font-mono"
              placeholder="e.g. \d{3}-\d{4}"
              value={rule.config.pattern ?? ''}
              onChange={(e) => onConfigChange({ pattern: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Replacement</Label>
            <Input
              className="h-8 text-sm"
              placeholder="Replacement string"
              value={rule.config.replacement ?? ''}
              onChange={(e) => onConfigChange({ replacement: e.target.value })}
            />
          </div>
        </div>
      );

    case 'split': {
      const targetFields: string[] = rule.config.targetFields ?? ['', ''];
      const updateTarget = (idx: number, val: string) => {
        const updated = targetFields.map((f, i) => (i === idx ? val : f));
        onConfigChange({ targetFields: updated });
      };
      return (
        <div className="space-y-3">
          <div className="space-y-1">
            <Label className="text-xs">Delimiter</Label>
            <Input
              className="h-8 text-sm w-[120px]"
              value={rule.config.delimiter ?? ' '}
              onChange={(e) => onConfigChange({ delimiter: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Target Fields</Label>
            {targetFields.map((tf, i) => (
              <div key={i} className="flex items-center gap-2">
                <Select
                  value={tf || '__empty__'}
                  onValueChange={(v) => updateTarget(i, v === '__empty__' ? '' : v)}
                >
                  <SelectTrigger className="h-8 text-sm">
                    <SelectValue placeholder="Select field" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__empty__">Select field...</SelectItem>
                    {mappedFields.map((f) => (
                      <SelectItem key={f} value={f}>
                        {f}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {targetFields.length > 2 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0"
                    onClick={() =>
                      onConfigChange({ targetFields: targetFields.filter((_, j) => j !== i) })
                    }
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                )}
              </div>
            ))}
            <Button
              variant="outline"
              size="sm"
              className="gap-1 h-7 text-xs"
              onClick={() => onConfigChange({ targetFields: [...targetFields, ''] })}
            >
              <Plus className="h-3 w-3" /> Add Target
            </Button>
          </div>
        </div>
      );
    }

    case 'concatenate': {
      const sourceFields: string[] = rule.config.sourceFields ?? ['', ''];
      const updateSource = (idx: number, val: string) => {
        const updated = sourceFields.map((f, i) => (i === idx ? val : f));
        onConfigChange({ sourceFields: updated });
      };
      return (
        <div className="space-y-3">
          <div className="space-y-1">
            <Label className="text-xs">Source Fields</Label>
            {sourceFields.map((sf, i) => (
              <div key={i} className="flex items-center gap-2">
                <Select
                  value={sf || '__empty__'}
                  onValueChange={(v) => updateSource(i, v === '__empty__' ? '' : v)}
                >
                  <SelectTrigger className="h-8 text-sm">
                    <SelectValue placeholder="Select field" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__empty__">Select field...</SelectItem>
                    {mappedFields.map((f) => (
                      <SelectItem key={f} value={f}>
                        {f}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {sourceFields.length > 2 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0"
                    onClick={() =>
                      onConfigChange({ sourceFields: sourceFields.filter((_, j) => j !== i) })
                    }
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                )}
              </div>
            ))}
            <Button
              variant="outline"
              size="sm"
              className="gap-1 h-7 text-xs"
              onClick={() => onConfigChange({ sourceFields: [...sourceFields, ''] })}
            >
              <Plus className="h-3 w-3" /> Add Source
            </Button>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Separator</Label>
            <Input
              className="h-8 text-sm w-[120px]"
              value={rule.config.separator ?? ' '}
              onChange={(e) => onConfigChange({ separator: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Target Field</Label>
            <Select
              value={rule.targetField ?? '__same__'}
              onValueChange={(v) => onRuleChange({ targetField: v === '__same__' ? undefined : v })}
            >
              <SelectTrigger className="h-8 text-sm">
                <SelectValue placeholder="Select target" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__same__">Select field...</SelectItem>
                {mappedFields.map((f) => (
                  <SelectItem key={f} value={f}>
                    {f}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      );
    }

    case 'conditional_set':
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1">
              <Label className="text-xs">If Field</Label>
              <Select
                value={rule.config.field || '__empty__'}
                onValueChange={(v) => onConfigChange({ field: v === '__empty__' ? '' : v })}
              >
                <SelectTrigger className="h-8 text-sm">
                  <SelectValue placeholder="Field" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__empty__">Select...</SelectItem>
                  {mappedFields.map((f) => (
                    <SelectItem key={f} value={f}>
                      {f}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Operator</Label>
              <Select
                value={rule.config.operator ?? 'equals'}
                onValueChange={(v) => onConfigChange({ operator: v })}
              >
                <SelectTrigger className="h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {OPERATORS.map((op) => (
                    <SelectItem key={op.value} value={op.value}>
                      {op.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Value</Label>
              <Input
                className="h-8 text-sm"
                placeholder="Compare value"
                value={rule.config.value ?? ''}
                onChange={(e) => onConfigChange({ value: e.target.value })}
                disabled={
                  rule.config.operator === 'is_empty' || rule.config.operator === 'is_not_empty'
                }
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-xs">Then Set Field</Label>
              <Select
                value={rule.config.setField || '__empty__'}
                onValueChange={(v) => onConfigChange({ setField: v === '__empty__' ? '' : v })}
              >
                <SelectTrigger className="h-8 text-sm">
                  <SelectValue placeholder="Target field" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__empty__">Select...</SelectItem>
                  {mappedFields.map((f) => (
                    <SelectItem key={f} value={f}>
                      {f}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">To Value</Label>
              <Input
                className="h-8 text-sm"
                placeholder="Set value"
                value={rule.config.setValue ?? ''}
                onChange={(e) => onConfigChange({ setValue: e.target.value })}
              />
            </div>
          </div>
        </div>
      );

    case 'address_parse': {
      const targetMapping: Record<string, string> = rule.config.targetMapping ?? {};
      return (
        <div className="space-y-2">
          <Label className="text-xs">Map Address Parts to Fields</Label>
          {ADDRESS_PARTS.map((part) => (
            <div key={part} className="flex items-center gap-3">
              <span className="text-xs text-muted-foreground w-16 capitalize">{part}</span>
              <Select
                value={targetMapping[part] || '__empty__'}
                onValueChange={(v) =>
                  onConfigChange({
                    targetMapping: { ...targetMapping, [part]: v === '__empty__' ? '' : v },
                  })
                }
              >
                <SelectTrigger className="h-8 text-sm flex-1">
                  <SelectValue placeholder="Select field" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__empty__">Skip</SelectItem>
                  {mappedFields.map((f) => (
                    <SelectItem key={f} value={f}>
                      {f}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ))}
        </div>
      );
    }

    default:
      return null;
  }
}
