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
export type RunStatus =
  | 'pending_approval'
  | 'approved'
  | 'running'
  | 'paused'
  | 'completed'
  | 'failed'
  | 'canceled'
  | 'rejected';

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
  snapshotSteps?: WorkflowStep[];
  snapshotConfig?: Record<string, any>;
  retryCount?: number;
  lastHeartbeatAt?: string;
  batchId?: string;
  parallelState?: Record<string, any>;
  errorHistory?: any[];
  parentRunId?: string;
}

export interface WorkflowTemplate {
  id: string;
  name: string;
  description: string;
  triggerType: TriggerType;
  triggerConfig: Record<string, any>;
  steps: WorkflowStep[];
  category: string;
  approvalRequired?: boolean;
  successMetric?: string;
}
