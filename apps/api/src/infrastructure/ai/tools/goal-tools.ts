import type { AITool } from '../providers/anthropic.js';
import type { ToolContext, ToolModule } from './types.js';
import {
  listGoals,
  createGoal,
  getGoal,
  computeSnapshot,
  whatIfScenario,
} from '../../../modules/ai-intelligence/goals/service.js';

const TOOL_NAMES = ['list_goals', 'create_goal', 'get_goal_progress', 'goal_what_if'];

const TOOLS: AITool[] = [
  {
    name: 'list_goals',
    description: 'List fundraising goals for the organization, optionally filtered by status.',
    input_schema: {
      type: 'object',
      properties: {
        status: {
          type: 'string',
          description: 'Filter by status: active, completed, missed, paused',
        },
      },
    },
  },
  {
    name: 'create_goal',
    description: 'Create a new fundraising goal to track progress toward a target.',
    input_schema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Goal name' },
        goalType: {
          type: 'string',
          description: 'Goal type: annual, quarterly, campaign, custom',
        },
        metric: {
          type: 'string',
          description:
            'Metric to track: total_raised, donor_count, new_donors, recurring_donors, avg_gift',
        },
        targetValue: { type: 'number', description: 'Target value to achieve' },
        startDate: { type: 'string', description: 'Start date (YYYY-MM-DD)' },
        endDate: { type: 'string', description: 'End date (YYYY-MM-DD)' },
        campaignId: { type: 'string', description: 'Optional campaign ID to scope the goal' },
      },
      required: ['name', 'goalType', 'metric', 'targetValue', 'startDate', 'endDate'],
    },
  },
  {
    name: 'get_goal_progress',
    description:
      'Get current progress for a fundraising goal including pace score, projections, and AI commentary.',
    input_schema: {
      type: 'object',
      properties: {
        goalId: { type: 'string', description: 'The UUID of the goal' },
      },
      required: ['goalId'],
    },
  },
  {
    name: 'goal_what_if',
    description:
      'Run a what-if scenario on a goal to see projected outcomes with adjusted daily rate or additional days.',
    input_schema: {
      type: 'object',
      properties: {
        goalId: { type: 'string', description: 'The UUID of the goal' },
        adjustedDailyRate: {
          type: 'number',
          description: 'Adjusted daily rate to project with',
        },
        additionalDays: {
          type: 'number',
          description: 'Additional days beyond end date to project',
        },
      },
      required: ['goalId'],
    },
  },
];

async function execute(
  toolName: string,
  params: Record<string, unknown>,
  context: ToolContext
): Promise<unknown> {
  switch (toolName) {
    case 'list_goals': {
      const { status } = params as { status?: string };
      return listGoals(context.organizationId, { status: status as any });
    }

    case 'create_goal': {
      const data = params as {
        name: string;
        goalType: string;
        metric: string;
        targetValue: number;
        startDate: string;
        endDate: string;
        campaignId?: string;
      };
      return createGoal(context.organizationId, data as any);
    }

    case 'get_goal_progress': {
      const { goalId } = params as { goalId: string };
      const goal = await getGoal(context.organizationId, goalId);
      if (!goal) return { error: 'Goal not found' };

      const snapshot = await computeSnapshot(context.organizationId, goalId);
      return { ...goal, latestSnapshot: snapshot };
    }

    case 'goal_what_if': {
      const { goalId, adjustedDailyRate, additionalDays } = params as {
        goalId: string;
        adjustedDailyRate?: number;
        additionalDays?: number;
      };
      const result = await whatIfScenario(context.organizationId, goalId, {
        adjustedDailyRate,
        additionalDays,
      });
      if (!result) return { error: 'Goal not found' };
      return result;
    }

    default:
      throw new Error(`Unknown goal tool: ${toolName}`);
  }
}

export const goalTools: ToolModule = {
  tools: TOOLS,
  execute,
  handles: (name: string) => TOOL_NAMES.includes(name),
};
