'use client';

import { useCallback, useRef } from 'react';
import { Button } from '@dl/ui/components/ui/button';
import { Input } from '@dl/ui/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui/select';
import { Plus, Trash2, Layers } from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';
import type { Rule, RuleGroup } from '@dl/api';

interface FieldOption {
  value: string;
  label: string;
  type: 'number' | 'string' | 'enum' | 'date' | 'tags';
  operators: { value: string; label: string }[];
  enumValues?: { value: string; label: string }[];
}

const FIELD_OPTIONS: FieldOption[] = [
  {
    value: 'totalGiven',
    label: 'Total Given',
    type: 'number',
    operators: [
      { value: '>', label: 'greater than' },
      { value: '<', label: 'less than' },
      { value: '=', label: 'equals' },
      { value: '>=', label: 'at least' },
      { value: '<=', label: 'at most' },
      { value: 'between', label: 'between' },
    ],
  },
  {
    value: 'totalGifts',
    label: 'Total Gifts',
    type: 'number',
    operators: [
      { value: '>', label: 'greater than' },
      { value: '<', label: 'less than' },
      { value: '=', label: 'equals' },
      { value: '>=', label: 'at least' },
      { value: '<=', label: 'at most' },
      { value: 'between', label: 'between' },
    ],
  },
  {
    value: 'donorStatus',
    label: 'Donor Status',
    type: 'enum',
    operators: [
      { value: '=', label: 'is' },
      { value: '!=', label: 'is not' },
      { value: 'in', label: 'is one of' },
    ],
    enumValues: [
      { value: 'active', label: 'Active' },
      { value: 'lapsed', label: 'Lapsed' },
      { value: 'prospect', label: 'Prospect' },
      { value: 'inactive', label: 'Inactive' },
    ],
  },
  {
    value: 'lastGiftDate',
    label: 'Last Gift Date',
    type: 'date',
    operators: [
      { value: 'before', label: 'before' },
      { value: 'after', label: 'after' },
      { value: 'between', label: 'between' },
      { value: 'isNull', label: 'has no value' },
      { value: 'isNotNull', label: 'has a value' },
    ],
  },
  {
    value: 'firstName',
    label: 'First Name',
    type: 'string',
    operators: [
      { value: '=', label: 'equals' },
      { value: '!=', label: 'not equals' },
      { value: 'contains', label: 'contains' },
      { value: 'startsWith', label: 'starts with' },
      { value: 'endsWith', label: 'ends with' },
    ],
  },
  {
    value: 'lastName',
    label: 'Last Name',
    type: 'string',
    operators: [
      { value: '=', label: 'equals' },
      { value: '!=', label: 'not equals' },
      { value: 'contains', label: 'contains' },
      { value: 'startsWith', label: 'starts with' },
      { value: 'endsWith', label: 'ends with' },
    ],
  },
  {
    value: 'email',
    label: 'Email',
    type: 'string',
    operators: [
      { value: '=', label: 'equals' },
      { value: '!=', label: 'not equals' },
      { value: 'contains', label: 'contains' },
      { value: 'startsWith', label: 'starts with' },
      { value: 'endsWith', label: 'ends with' },
    ],
  },
  {
    value: 'city',
    label: 'City',
    type: 'string',
    operators: [
      { value: '=', label: 'equals' },
      { value: '!=', label: 'not equals' },
      { value: 'contains', label: 'contains' },
    ],
  },
  {
    value: 'state',
    label: 'State',
    type: 'string',
    operators: [
      { value: '=', label: 'equals' },
      { value: '!=', label: 'not equals' },
      { value: 'contains', label: 'contains' },
    ],
  },
  {
    value: 'country',
    label: 'Country',
    type: 'string',
    operators: [
      { value: '=', label: 'equals' },
      { value: '!=', label: 'not equals' },
    ],
  },
  {
    value: 'tags',
    label: 'Tags',
    type: 'tags',
    operators: [
      { value: 'contains', label: 'includes' },
      { value: 'containsAny', label: 'includes any of' },
    ],
  },
  {
    value: 'createdAt',
    label: 'Created At',
    type: 'date',
    operators: [
      { value: 'before', label: 'before' },
      { value: 'after', label: 'after' },
      { value: 'between', label: 'between' },
      { value: 'isNull', label: 'has no value' },
      { value: 'isNotNull', label: 'has a value' },
    ],
  },
];

function getFieldOption(field: string): FieldOption | undefined {
  return FIELD_OPTIONS.find((f) => f.value === field);
}

function isRuleGroup(item: Rule | RuleGroup): item is RuleGroup {
  return 'combinator' in item && 'rules' in item;
}

interface RuleRowProps {
  rule: Rule;
  onChange: (rule: Rule) => void;
  onRemove: () => void;
}

function RuleRow({ rule, onChange, onRemove }: RuleRowProps) {
  const fieldOpt = getFieldOption(rule.field);
  const operators = fieldOpt?.operators ?? [];
  const needsNoValue = rule.operator === 'isNull' || rule.operator === 'isNotNull';
  const isBetween = rule.operator === 'between';

  return (
    <div className="flex items-center gap-2">
      <Select
        value={rule.field}
        onValueChange={(field) =>
          onChange({
            field,
            operator: getFieldOption(field)?.operators[0]?.value ?? '=',
            value: '',
          })
        }
      >
        <SelectTrigger className="w-[140px] h-8 text-[13px]">
          <SelectValue placeholder="Field" />
        </SelectTrigger>
        <SelectContent>
          {FIELD_OPTIONS.map((f) => (
            <SelectItem key={f.value} value={f.value} className="text-[13px]">
              {f.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={rule.operator} onValueChange={(operator) => onChange({ ...rule, operator })}>
        <SelectTrigger className="w-[130px] h-8 text-[13px]">
          <SelectValue placeholder="Operator" />
        </SelectTrigger>
        <SelectContent>
          {operators.map((op) => (
            <SelectItem key={op.value} value={op.value} className="text-[13px]">
              {op.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {!needsNoValue && (
        <>
          {fieldOpt?.type === 'enum' && rule.operator !== 'in' ? (
            <Select
              value={String(rule.value)}
              onValueChange={(value) => onChange({ ...rule, value })}
            >
              <SelectTrigger className="w-[130px] h-8 text-[13px]">
                <SelectValue placeholder="Value" />
              </SelectTrigger>
              <SelectContent>
                {fieldOpt.enumValues?.map((ev) => (
                  <SelectItem key={ev.value} value={ev.value} className="text-[13px]">
                    {ev.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : isBetween ? (
            <div className="flex items-center gap-1">
              <Input
                type={fieldOpt?.type === 'date' ? 'date' : 'number'}
                className="w-[100px] h-8 text-[13px]"
                placeholder="From"
                value={Array.isArray(rule.value) ? (rule.value[0] ?? '') : ''}
                onChange={(e) =>
                  onChange({
                    ...rule,
                    value: [e.target.value, Array.isArray(rule.value) ? (rule.value[1] ?? '') : ''],
                  })
                }
              />
              <span className="text-[12px] text-muted-foreground">and</span>
              <Input
                type={fieldOpt?.type === 'date' ? 'date' : 'number'}
                className="w-[100px] h-8 text-[13px]"
                placeholder="To"
                value={Array.isArray(rule.value) ? (rule.value[1] ?? '') : ''}
                onChange={(e) =>
                  onChange({
                    ...rule,
                    value: [Array.isArray(rule.value) ? (rule.value[0] ?? '') : '', e.target.value],
                  })
                }
              />
            </div>
          ) : (
            <Input
              type={
                fieldOpt?.type === 'number' ? 'number' : fieldOpt?.type === 'date' ? 'date' : 'text'
              }
              className="w-[160px] h-8 text-[13px]"
              placeholder="Value"
              value={String(rule.value ?? '')}
              onChange={(e) =>
                onChange({
                  ...rule,
                  value: fieldOpt?.type === 'number' ? Number(e.target.value) : e.target.value,
                })
              }
            />
          )}
        </>
      )}

      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
        onClick={onRemove}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}

interface RuleGroupEditorProps {
  group: RuleGroup;
  onChange: (group: RuleGroup) => void;
  depth?: number;
}

function RuleGroupEditor({ group, onChange, depth = 0 }: RuleGroupEditorProps) {
  const keyMapRef = useRef(new WeakMap<object, string>());

  function getStableKey(item: Rule | RuleGroup, index: number): string {
    let key = keyMapRef.current.get(item);
    if (!key) {
      key = crypto.randomUUID();
      keyMapRef.current.set(item, key);
    }
    return key;
  }

  const updateRule = useCallback(
    (index: number, updated: Rule | RuleGroup) => {
      const newRules = [...group.rules];
      newRules[index] = updated;
      onChange({ ...group, rules: newRules });
    },
    [group, onChange]
  );

  const removeRule = useCallback(
    (index: number) => {
      const newRules = group.rules.filter((_, i) => i !== index);
      onChange({ ...group, rules: newRules });
    },
    [group, onChange]
  );

  const addRule = useCallback(() => {
    onChange({
      ...group,
      rules: [...group.rules, { field: 'totalGiven', operator: '>', value: '' }],
    });
  }, [group, onChange]);

  const addGroup = useCallback(() => {
    onChange({
      ...group,
      rules: [
        ...group.rules,
        { combinator: 'and' as const, rules: [{ field: 'totalGiven', operator: '>', value: '' }] },
      ],
    });
  }, [group, onChange]);

  const toggleCombinator = useCallback(() => {
    onChange({ ...group, combinator: group.combinator === 'and' ? 'or' : 'and' });
  }, [group, onChange]);

  return (
    <div
      className={cn('rounded-lg border border-border/60 p-3 space-y-2', depth > 0 && 'bg-muted/30')}
    >
      <div className="flex items-center gap-2 mb-2">
        <button
          type="button"
          onClick={toggleCombinator}
          className={cn(
            'inline-flex items-center rounded-md px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider transition-colors',
            group.combinator === 'and'
              ? 'bg-blue-500/10 text-blue-700 dark:text-blue-400'
              : 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
          )}
        >
          {group.combinator === 'and' ? 'AND' : 'OR'}
        </button>
        <span className="text-[12px] text-muted-foreground">
          Match {group.combinator === 'and' ? 'all' : 'any'} of these conditions
        </span>
      </div>

      <div className="space-y-2">
        {group.rules.map((item, index) => (
          <div key={getStableKey(item, index)}>
            {isRuleGroup(item) ? (
              <RuleGroupEditor
                group={item}
                onChange={(updated) => updateRule(index, updated)}
                depth={depth + 1}
              />
            ) : (
              <RuleRow
                rule={item}
                onChange={(updated) => updateRule(index, updated)}
                onRemove={() => removeRule(index)}
              />
            )}
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2 pt-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 text-[12px]"
          onClick={addRule}
        >
          <Plus className="mr-1 h-3 w-3" />
          Add Rule
        </Button>
        {depth < 2 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 text-[12px]"
            onClick={addGroup}
          >
            <Layers className="mr-1 h-3 w-3" />
            Add Group
          </Button>
        )}
      </div>
    </div>
  );
}

interface SegmentBuilderProps {
  rules: RuleGroup;
  onChange: (rules: RuleGroup) => void;
}

export function SegmentBuilder({ rules, onChange }: SegmentBuilderProps) {
  return <RuleGroupEditor group={rules} onChange={onChange} />;
}
