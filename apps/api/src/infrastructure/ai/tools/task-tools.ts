import { z } from 'zod';
import type { AITool } from '../providers/anthropic.js';
import type { ToolContext, ToolModule } from './types.js';

const uuidSchema = z.string().uuid('Invalid UUID format');

const SCHEMAS: Record<string, z.ZodSchema> = {
  create_task: z.object({
    title: z.string().min(1, 'Task title is required'),
    description: z.string().optional(),
    contactId: uuidSchema.optional(),
    priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
    dueDate: z.string().datetime().optional(),
  }),
};

const TOOL_NAMES = Object.keys(SCHEMAS);

const TOOLS: AITool[] = [
  {
    name: 'create_task',
    description: 'Create a follow-up task. Confirm the task title and details with the user first.',
    input_schema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Task title' },
        description: { type: 'string', description: 'Task details' },
        contactId: { type: 'string', description: 'Related contact UUID' },
        priority: { type: 'string', enum: ['low', 'medium', 'high', 'urgent'] },
        dueDate: { type: 'string', description: 'ISO date for when the task is due' },
      },
      required: ['title'],
    },
  },
];

async function execute(
  toolName: string,
  params: Record<string, unknown>,
  context: ToolContext
): Promise<unknown> {
  switch (toolName) {
    case 'create_task': {
      const p = params as {
        title: string;
        description?: string;
        contactId?: string;
        priority?: string;
        dueDate?: string;
      };

      const { taskService } = await import('../../../modules/tasks/service.js');
      const task = await taskService.createTask(
        context.organizationId,
        {
          title: p.title,
          description: p.description,
          contactId: p.contactId,
          priority: (p.priority ?? 'medium') as 'low' | 'medium' | 'high' | 'urgent',
          dueDate: p.dueDate,
          metadata: {},
          tags: [],
        },
        context.userId,
        'ai',
        `ai:${context.userId}`
      );

      return { created: true, taskId: task.id, title: task.title };
    }

    default:
      throw new Error(`Unknown task tool: ${toolName}`);
  }
}

export const taskTools: ToolModule = {
  tools: TOOLS,
  execute,
  handles: (name: string) => TOOL_NAMES.includes(name),
};
