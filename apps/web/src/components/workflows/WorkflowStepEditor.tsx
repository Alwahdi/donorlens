'use client';

import { useState } from 'react';
import {
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui';
import { cn } from '@dl/ui/lib/utils';
import {
  Mail,
  ListChecks,
  Clock,
  GitBranch,
  UserCog,
  FileText,
  Plus,
  Trash2,
  GripVertical,
  Timer,
  Layers,
  Workflow,
} from 'lucide-react';
import type { WorkflowStep, StepType } from '@dl/api';

const STEP_TYPE_CONFIG: Record<
  StepType,
  { label: string; icon: React.ElementType; color: string }
> = {
  send_email: { label: 'Send Email', icon: Mail, color: 'text-blue-500 bg-blue-500/10' },
  create_task: {
    label: 'Create Task',
    icon: ListChecks,
    color: 'text-emerald-500 bg-emerald-500/10',
  },
  delay: { label: 'Delay', icon: Clock, color: 'text-amber-500 bg-amber-500/10' },
  condition: { label: 'Condition', icon: GitBranch, color: 'text-violet-500 bg-violet-500/10' },
  update_contact: { label: 'Update Contact', icon: UserCog, color: 'text-sky-500 bg-sky-500/10' },
  log_interaction: {
    label: 'Log Interaction',
    icon: FileText,
    color: 'text-rose-500 bg-rose-500/10',
  },
  wait_until: { label: 'Wait Until', icon: Timer, color: 'text-orange-500 bg-orange-500/10' },
  parallel: { label: 'Parallel', icon: Layers, color: 'text-indigo-500 bg-indigo-500/10' },
  run_workflow: { label: 'Run Workflow', icon: Workflow, color: 'text-teal-500 bg-teal-500/10' },
};

const STEP_TYPES: StepType[] = [
  'send_email',
  'create_task',
  'delay',
  'condition',
  'update_contact',
  'log_interaction',
  'wait_until',
  'parallel',
  'run_workflow',
];

interface WorkflowStepEditorProps {
  steps: WorkflowStep[];
  onChange: (steps: WorkflowStep[]) => void;
  readOnly?: boolean;
}

function StepConfigFields({
  step,
  onChange,
  readOnly,
}: {
  step: WorkflowStep;
  onChange: (config: Record<string, any>) => void;
  readOnly?: boolean;
}) {
  const config = step.config;

  switch (step.type) {
    case 'send_email':
      return (
        <div className="space-y-2">
          <Input
            placeholder="Email subject"
            value={config.subject || ''}
            onChange={(e) => onChange({ ...config, subject: e.target.value })}
            disabled={readOnly}
            className="h-8 text-[12px]"
          />
          <Input
            placeholder="Template key (optional)"
            value={config.templateKey || ''}
            onChange={(e) => onChange({ ...config, templateKey: e.target.value })}
            disabled={readOnly}
            className="h-8 text-[12px]"
          />
        </div>
      );

    case 'create_task':
      return (
        <div className="space-y-2">
          <Input
            placeholder="Task title"
            value={config.title || ''}
            onChange={(e) => onChange({ ...config, title: e.target.value })}
            disabled={readOnly}
            className="h-8 text-[12px]"
          />
          <Input
            placeholder="Due in days"
            type="number"
            value={config.dueInDays || ''}
            onChange={(e) => onChange({ ...config, dueInDays: Number(e.target.value) })}
            disabled={readOnly}
            className="h-8 text-[12px]"
          />
        </div>
      );

    case 'delay':
      return (
        <div className="flex items-center gap-2">
          <Input
            type="number"
            min={1}
            value={config.duration || 1}
            onChange={(e) => onChange({ ...config, duration: Number(e.target.value) })}
            disabled={readOnly}
            className="h-8 w-20 text-[12px]"
          />
          <Select
            value={config.unit || 'days'}
            onValueChange={(v) => onChange({ ...config, unit: v })}
            disabled={readOnly}
          >
            <SelectTrigger className="h-8 w-28 text-[12px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="minutes">Minutes</SelectItem>
              <SelectItem value="hours">Hours</SelectItem>
              <SelectItem value="days">Days</SelectItem>
            </SelectContent>
          </Select>
        </div>
      );

    case 'condition':
      return (
        <div className="space-y-2">
          <Input
            placeholder="Field name"
            value={config.field || ''}
            onChange={(e) => onChange({ ...config, field: e.target.value })}
            disabled={readOnly}
            className="h-8 text-[12px]"
          />
          <div className="flex gap-2">
            <Select
              value={config.operator || 'eq'}
              onValueChange={(v) => onChange({ ...config, operator: v })}
              disabled={readOnly}
            >
              <SelectTrigger className="h-8 w-28 text-[12px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="eq">Equals</SelectItem>
                <SelectItem value="neq">Not Equals</SelectItem>
                <SelectItem value="gt">Greater Than</SelectItem>
                <SelectItem value="lt">Less Than</SelectItem>
                <SelectItem value="contains">Contains</SelectItem>
                <SelectItem value="exists">Exists</SelectItem>
              </SelectContent>
            </Select>
            <Input
              placeholder="Value"
              value={config.value ?? ''}
              onChange={(e) => onChange({ ...config, value: e.target.value })}
              disabled={readOnly}
              className="h-8 text-[12px]"
            />
          </div>
        </div>
      );

    case 'update_contact':
      return (
        <div className="space-y-2">
          <Input
            placeholder="Field to update (e.g. donor_status)"
            value={Object.keys(config.fields || {})[0] || ''}
            onChange={(e) => {
              const val = Object.values(config.fields || {})[0] || '';
              onChange({ ...config, fields: { [e.target.value]: val } });
            }}
            disabled={readOnly}
            className="h-8 text-[12px]"
          />
          <Input
            placeholder="New value"
            value={(Object.values(config.fields || {})[0] as string) || ''}
            onChange={(e) => {
              const key = Object.keys(config.fields || {})[0] || 'field';
              onChange({ ...config, fields: { [key]: e.target.value } });
            }}
            disabled={readOnly}
            className="h-8 text-[12px]"
          />
        </div>
      );

    case 'log_interaction':
      return (
        <div className="space-y-2">
          <Input
            placeholder="Subject"
            value={config.subject || ''}
            onChange={(e) => onChange({ ...config, subject: e.target.value })}
            disabled={readOnly}
            className="h-8 text-[12px]"
          />
          <Input
            placeholder="Notes"
            value={config.notes || ''}
            onChange={(e) => onChange({ ...config, notes: e.target.value })}
            disabled={readOnly}
            className="h-8 text-[12px]"
          />
        </div>
      );

    default:
      return null;
  }
}

export function WorkflowStepEditor({ steps, onChange, readOnly }: WorkflowStepEditorProps) {
  const [addingAtIndex, setAddingAtIndex] = useState<number | null>(null);

  const addStep = (index: number, type: StepType) => {
    const newStep: WorkflowStep = {
      id: crypto.randomUUID(),
      type,
      label: STEP_TYPE_CONFIG[type].label,
      config: {},
    };
    const updated = [...steps];
    updated.splice(index, 0, newStep);
    onChange(updated);
    setAddingAtIndex(null);
  };

  const removeStep = (index: number) => {
    onChange(steps.filter((_, i) => i !== index));
  };

  const updateStepLabel = (index: number, label: string) => {
    const updated = [...steps];
    updated[index] = { ...updated[index]!, label };
    onChange(updated);
  };

  const updateStepConfig = (index: number, config: Record<string, any>) => {
    const updated = [...steps];
    updated[index] = { ...updated[index]!, config };
    onChange(updated);
  };

  return (
    <div className="space-y-0">
      {!readOnly && (
        <div className="flex justify-center py-2">
          {addingAtIndex === 0 ? (
            <StepTypePicker
              onSelect={(type) => addStep(0, type)}
              onCancel={() => setAddingAtIndex(null)}
            />
          ) : (
            <button
              className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              onClick={() => setAddingAtIndex(0)}
            >
              <Plus className="h-3 w-3" /> Add step
            </button>
          )}
        </div>
      )}

      {steps.map((step, index) => {
        const cfg = STEP_TYPE_CONFIG[step.type] ?? STEP_TYPE_CONFIG.send_email;
        const Icon = cfg.icon;

        return (
          <div key={step.id}>
            {/* Connector line */}
            {index > 0 && (
              <div className="flex justify-center">
                <div className="h-6 w-px bg-border" />
              </div>
            )}

            {/* Step card */}
            <div className="relative rounded-lg border border-border/60 bg-card p-3 transition-all hover:border-border">
              <div className="flex items-start gap-3">
                <div className="flex items-center gap-2 mt-0.5">
                  {!readOnly && (
                    <GripVertical className="h-3.5 w-3.5 text-muted-foreground/50 cursor-grab" />
                  )}
                  <div
                    className={cn('flex h-7 w-7 items-center justify-center rounded-md', cfg.color)}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                </div>

                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex items-center justify-between">
                    {readOnly ? (
                      <span className="text-[13px] font-semibold text-foreground">
                        {step.label}
                      </span>
                    ) : (
                      <Input
                        value={step.label}
                        onChange={(e) => updateStepLabel(index, e.target.value)}
                        className="h-7 text-[13px] font-semibold border-none p-0 shadow-none focus-visible:ring-0"
                      />
                    )}
                    {!readOnly && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive"
                        onClick={() => removeStep(index)}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    )}
                  </div>

                  <div className="text-[11px] text-muted-foreground mb-1">{cfg.label}</div>

                  <StepConfigFields
                    step={step}
                    onChange={(config) => updateStepConfig(index, config)}
                    readOnly={readOnly}
                  />
                </div>
              </div>
            </div>

            {/* Add step between */}
            {!readOnly && (
              <div className="flex justify-center py-1">
                {addingAtIndex === index + 1 ? (
                  <StepTypePicker
                    onSelect={(type) => addStep(index + 1, type)}
                    onCancel={() => setAddingAtIndex(null)}
                  />
                ) : (
                  <button
                    className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors opacity-0 group-hover:opacity-100 hover:opacity-100 focus:opacity-100"
                    onClick={() => setAddingAtIndex(index + 1)}
                    style={{ opacity: 1 }}
                  >
                    <Plus className="h-3 w-3" /> Add step
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}

      {steps.length === 0 && readOnly && (
        <p className="text-center text-[13px] text-muted-foreground py-8">No steps configured</p>
      )}
    </div>
  );
}

function StepTypePicker({
  onSelect,
  onCancel,
}: {
  onSelect: (type: StepType) => void;
  onCancel: () => void;
}) {
  return (
    <div className="rounded-lg border border-border bg-card p-2 shadow-md">
      <div className="grid grid-cols-3 gap-1">
        {STEP_TYPES.map((type) => {
          const cfg = STEP_TYPE_CONFIG[type];
          const Icon = cfg.icon;
          return (
            <button
              key={type}
              className="flex flex-col items-center gap-1 rounded-md p-2 text-[10px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
              onClick={() => onSelect(type)}
            >
              <Icon className="h-4 w-4" />
              {cfg.label}
            </button>
          );
        })}
      </div>
      <button
        className="mt-1 w-full text-center text-[10px] text-muted-foreground hover:text-foreground"
        onClick={onCancel}
      >
        Cancel
      </button>
    </div>
  );
}
