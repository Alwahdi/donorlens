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

export interface WorkflowTemplate {
  id: string;
  name: string;
  description: string;
  triggerType: TriggerType;
  triggerConfig: Record<string, any>;
  steps: WorkflowStep[];
  category: string;
}
