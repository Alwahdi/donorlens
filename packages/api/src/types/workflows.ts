export type WorkflowStatus = 'draft' | 'active' | 'paused' | 'archived';
export type TriggerType = 'event' | 'schedule' | 'segment_enter' | 'manual';
export type StepType =
  | 'send_email'
  | 'create_task'
  | 'delay'
  | 'condition'
  | 'update_contact'
  | 'log_interaction'
  | 'wait_until'
  | 'parallel'
  | 'run_workflow';

export interface RetryPolicy {
  maxAttempts: number;
  backoff: 'exponential' | 'linear';
  initialDelayMs: number;
}

export interface WorkflowStep {
  id: string;
  type: StepType;
  label: string;
  config: Record<string, any>;
  trueBranch?: WorkflowStep[];
  falseBranch?: WorkflowStep[];
  branches?: WorkflowStep[][];
  retry?: Partial<RetryPolicy>;
}

export interface Workflow {
  id: string;
  organizationId: string;
  name: string;
  description?: string;
  status: WorkflowStatus;
  triggerType: TriggerType;
  triggerConfig: Record<string, any>;
  steps: WorkflowStep[];
  templateId?: string;
  approvalRequired?: boolean;
  isTemplate?: boolean;
  category?: string;
  successMetric?: string;
  runCount: number;
  successCount?: number;
  lastRunAt?: string;
  maxRunsPerDay?: number | null;
  maxConcurrentRuns?: number | null;
  maxSteps?: number | null;
  stepTimeoutSeconds?: number | null;
  retryPolicy?: RetryPolicy;
  onFailureSteps?: WorkflowStep[];
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkflowRecord {
  id: string;
  organization_id: string;
  name: string;
  description?: string;
  status: WorkflowStatus;
  trigger_type: TriggerType;
  trigger_config: any;
  steps: any;
  template_id?: string;
  run_count: number;
  last_run_at?: string;
  retry_policy?: any;
  on_failure_steps?: any;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export function mapWorkflow(r: WorkflowRecord & Record<string, any>): Workflow {
  const rawTriggerConfig = r.triggerConfig ?? r.trigger_config;
  const rawSteps = r.steps;
  const rawRetryPolicy = r.retryPolicy ?? r.retry_policy;
  const rawOnFailureSteps = r.onFailureSteps ?? r.on_failure_steps;
  return {
    id: r.id,
    organizationId: r.organizationId ?? r.organization_id,
    name: r.name,
    description: r.description,
    status: r.status,
    triggerType: r.triggerType ?? r.trigger_type,
    triggerConfig:
      typeof rawTriggerConfig === 'string'
        ? JSON.parse(rawTriggerConfig)
        : (rawTriggerConfig ?? {}),
    steps: typeof rawSteps === 'string' ? JSON.parse(rawSteps) : (rawSteps ?? []),
    templateId: r.templateId ?? r.template_id,
    approvalRequired: r.approvalRequired ?? r.approval_required ?? false,
    isTemplate: r.isTemplate ?? r.is_template ?? false,
    category: r.category,
    successMetric: r.successMetric ?? r.success_metric,
    runCount: r.runCount ?? r.run_count ?? 0,
    successCount: r.successCount ?? r.success_count ?? 0,
    lastRunAt: r.lastRunAt ?? r.last_run_at,
    maxRunsPerDay: r.maxRunsPerDay ?? r.max_runs_per_day ?? null,
    maxConcurrentRuns: r.maxConcurrentRuns ?? r.max_concurrent_runs ?? null,
    maxSteps: r.maxSteps ?? r.max_steps ?? null,
    stepTimeoutSeconds: r.stepTimeoutSeconds ?? r.step_timeout_seconds ?? null,
    retryPolicy: rawRetryPolicy
      ? typeof rawRetryPolicy === 'string'
        ? JSON.parse(rawRetryPolicy)
        : rawRetryPolicy
      : undefined,
    onFailureSteps: rawOnFailureSteps
      ? typeof rawOnFailureSteps === 'string'
        ? JSON.parse(rawOnFailureSteps)
        : rawOnFailureSteps
      : undefined,
    createdBy: r.createdBy ?? r.created_by,
    createdAt: r.createdAt ?? r.created_at,
    updatedAt: r.updatedAt ?? r.updated_at,
  };
}

export type RunStatus =
  | 'pending_approval'
  | 'approved'
  | 'running'
  | 'paused'
  | 'completed'
  | 'failed'
  | 'canceled'
  | 'rejected';

export interface WorkflowRun {
  id: string;
  workflowId: string;
  organizationId?: string;
  contactId?: string;
  contactIds?: string[];
  triggeredBy?: string;
  status: RunStatus;
  currentStep: number;
  stepResults: Record<string, any>[];
  startedAt: string;
  completedAt?: string;
  nextStepAt?: string;
  errorMessage?: string;
  canceledAt?: string;
  canceledBy?: string;
  retryCount?: number;
  batchId?: string;
  errorHistory?: any[];
  parentRunId?: string;
}

export interface WorkflowRunRecord {
  id: string;
  workflow_id: string;
  organization_id?: string;
  contact_id?: string;
  contact_ids?: string[];
  triggered_by?: string;
  status: RunStatus;
  current_step: number;
  step_results: any;
  started_at: string;
  completed_at?: string;
  next_step_at?: string;
  error_message?: string;
  canceled_at?: string;
  canceled_by?: string;
  retry_count?: number;
  batch_id?: string;
  error_history?: any;
  parent_run_id?: string;
}

export function mapWorkflowRun(r: WorkflowRunRecord & Record<string, any>): WorkflowRun {
  const rawStepResults = r.stepResults ?? r.step_results;
  const rawErrorHistory = r.errorHistory ?? r.error_history;
  return {
    id: r.id,
    workflowId: r.workflowId ?? r.workflow_id,
    organizationId: r.organizationId ?? r.organization_id,
    contactId: r.contactId ?? r.contact_id,
    contactIds: r.contactIds ?? r.contact_ids,
    triggeredBy: r.triggeredBy ?? r.triggered_by,
    status: r.status,
    currentStep: r.currentStep ?? r.current_step ?? 0,
    stepResults:
      typeof rawStepResults === 'string' ? JSON.parse(rawStepResults) : (rawStepResults ?? []),
    startedAt: r.startedAt ?? r.started_at,
    completedAt: r.completedAt ?? r.completed_at,
    nextStepAt: r.nextStepAt ?? r.next_step_at,
    errorMessage: r.errorMessage ?? r.error_message,
    canceledAt: r.canceledAt ?? r.canceled_at,
    canceledBy: r.canceledBy ?? r.canceled_by,
    retryCount: r.retryCount ?? r.retry_count ?? 0,
    batchId: r.batchId ?? r.batch_id,
    errorHistory: rawErrorHistory
      ? typeof rawErrorHistory === 'string'
        ? JSON.parse(rawErrorHistory)
        : rawErrorHistory
      : [],
    parentRunId: r.parentRunId ?? r.parent_run_id,
  };
}

export interface WorkflowTemplate {
  id: string;
  name: string;
  description: string;
  triggerType: TriggerType;
  triggerConfig: Record<string, any>;
  steps: WorkflowStep[];
  category: string;
}

export interface WorkflowBatchStatus {
  batchId: string;
  totalRuns: number;
  statusCounts: Record<string, number>;
  runs: WorkflowRun[];
}

export interface CreateWorkflowInput {
  name: string;
  description?: string;
  trigger_type: TriggerType;
  trigger_config?: Record<string, any>;
  steps?: WorkflowStep[];
  template_id?: string;
  approval_required?: boolean;
  category?: string;
  success_metric?: string;
  max_runs_per_day?: number;
  max_concurrent_runs?: number;
  max_steps?: number;
  step_timeout_seconds?: number;
  retry_policy?: RetryPolicy;
  on_failure_steps?: WorkflowStep[];
}

export interface UpdateWorkflowInput {
  name?: string;
  description?: string;
  trigger_type?: TriggerType;
  trigger_config?: Record<string, any>;
  steps?: WorkflowStep[];
  approval_required?: boolean;
  category?: string;
  success_metric?: string;
  max_runs_per_day?: number | null;
  max_concurrent_runs?: number | null;
  max_steps?: number | null;
  step_timeout_seconds?: number | null;
  retry_policy?: RetryPolicy | null;
  on_failure_steps?: WorkflowStep[] | null;
}

export interface WorkflowListFilters {
  page?: number;
  limit?: number;
  status?: WorkflowStatus;
  trigger_type?: TriggerType;
  search?: string;
}
