import { z } from 'zod';

const stepSchema: z.ZodType<any> = z.lazy(() =>
  z.object({
    id: z.string().min(1),
    type: z.enum([
      'send_email',
      'create_task',
      'delay',
      'condition',
      'update_contact',
      'log_interaction',
    ]),
    label: z.string().min(1).max(255),
    config: z.record(z.any()).default({}),
    trueBranch: z.array(stepSchema).optional(),
    falseBranch: z.array(stepSchema).optional(),
  })
);

export const createWorkflowSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().max(1000).optional(),
  trigger_type: z.enum(['event', 'schedule', 'segment_enter', 'manual']),
  trigger_config: z.record(z.any()).default({}),
  steps: z.array(stepSchema).default([]),
  template_id: z.string().optional(),
  approval_required: z.boolean().optional(),
  category: z.string().max(50).optional(),
  success_metric: z.string().max(200).optional(),
});

export const updateWorkflowSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  description: z.string().max(1000).optional(),
  trigger_type: z.enum(['event', 'schedule', 'segment_enter', 'manual']).optional(),
  trigger_config: z.record(z.any()).optional(),
  steps: z.array(stepSchema).optional(),
  approval_required: z.boolean().optional(),
  category: z.string().max(50).optional(),
  success_metric: z.string().max(200).optional(),
});

export const workflowFiltersSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['draft', 'active', 'paused', 'archived']).optional(),
  trigger_type: z.enum(['event', 'schedule', 'segment_enter', 'manual']).optional(),
  search: z.string().optional(),
});

export type CreateWorkflowDto = z.infer<typeof createWorkflowSchema>;
export type UpdateWorkflowDto = z.infer<typeof updateWorkflowSchema>;
export type WorkflowFiltersDto = z.infer<typeof workflowFiltersSchema>;
