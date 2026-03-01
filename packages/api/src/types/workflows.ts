export type WorkflowStatus = 'draft' | 'active' | 'paused' | 'archived';
export type TriggerType = 'event' | 'schedule' | 'segment_enter' | 'manual';
export type StepType = 'send_email' | 'create_task' | 'delay' | 'condition' | 'update_contact' | 'log_interaction';

export interface WorkflowStep {
  id: string;
  type: StepType;
  label: string;
  config: Record<string, any>;
  trueBranch?: WorkflowStep[];
  falseBranch?: WorkflowStep[];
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
  runCount: number;
  lastRunAt?: string;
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
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export function mapWorkflow(r: WorkflowRecord): Workflow {
  return {
    id: r.id,
    organizationId: r.organization_id,
    name: r.name,
    description: r.description,
    status: r.status,
    triggerType: r.trigger_type,
    triggerConfig: typeof r.trigger_config === 'string' ? JSON.parse(r.trigger_config) : (r.trigger_config ?? {}),
    steps: typeof r.steps === 'string' ? JSON.parse(r.steps) : (r.steps ?? []),
    templateId: r.template_id,
    runCount: r.run_count ?? 0,
    lastRunAt: r.last_run_at,
    createdBy: r.created_by,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export interface WorkflowRun {
  id: string;
  workflowId: string;
  contactId?: string;
  status: 'running' | 'completed' | 'failed' | 'canceled';
  currentStep: number;
  stepResults: Record<string, any>[];
  startedAt: string;
  completedAt?: string;
  nextStepAt?: string;
  errorMessage?: string;
}

export interface WorkflowRunRecord {
  id: string;
  workflow_id: string;
  contact_id?: string;
  status: 'running' | 'completed' | 'failed' | 'canceled';
  current_step: number;
  step_results: any;
  started_at: string;
  completed_at?: string;
  next_step_at?: string;
  error_message?: string;
}

export function mapWorkflowRun(r: WorkflowRunRecord): WorkflowRun {
  return {
    id: r.id,
    workflowId: r.workflow_id,
    contactId: r.contact_id,
    status: r.status,
    currentStep: r.current_step ?? 0,
    stepResults: typeof r.step_results === 'string' ? JSON.parse(r.step_results) : (r.step_results ?? []),
    startedAt: r.started_at,
    completedAt: r.completed_at,
    nextStepAt: r.next_step_at,
    errorMessage: r.error_message,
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

export interface CreateWorkflowInput {
  name: string;
  description?: string;
  trigger_type: TriggerType;
  trigger_config?: Record<string, any>;
  steps?: WorkflowStep[];
  template_id?: string;
}

export interface UpdateWorkflowInput {
  name?: string;
  description?: string;
  trigger_type?: TriggerType;
  trigger_config?: Record<string, any>;
  steps?: WorkflowStep[];
}

export interface WorkflowListFilters {
  page?: number;
  limit?: number;
  status?: WorkflowStatus;
  trigger_type?: TriggerType;
  search?: string;
}
