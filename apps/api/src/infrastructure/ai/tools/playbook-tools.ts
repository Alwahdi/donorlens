import type { AITool } from '../providers/anthropic.js';
import type { ToolContext, ToolModule } from './types.js';

const TOOL_NAMES = [
  'suggest_playbook',
  'run_playbook',
  'list_pending_playbooks',
  'approve_playbook',
];

const TOOLS: AITool[] = [
  {
    name: 'suggest_playbook',
    description:
      'Suggest an automation workflow for a given situation. Returns matching workflow templates.',
    input_schema: {
      type: 'object',
      properties: {
        situation: {
          type: 'string',
          description:
            'Describe the situation (e.g. "lapsed donors", "new donor onboarding", "campaign ending soon")',
        },
      },
      required: ['situation'],
    },
  },
  {
    name: 'run_playbook',
    description: 'Start a workflow run. Creates a run that may require approval before executing.',
    input_schema: {
      type: 'object',
      properties: {
        playbookId: { type: 'string', description: 'UUID of the workflow to run' },
        contactIds: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional list of contact UUIDs to target',
        },
      },
      required: ['playbookId'],
    },
  },
  {
    name: 'list_pending_playbooks',
    description: 'List workflow runs awaiting approval.',
    input_schema: {
      type: 'object',
      properties: {},
      required: [],
    },
  },
  {
    name: 'approve_playbook',
    description: 'Approve a pending workflow run so it can begin executing.',
    input_schema: {
      type: 'object',
      properties: {
        runId: { type: 'string', description: 'UUID of the workflow run to approve' },
      },
      required: ['runId'],
    },
  },
];

async function execute(
  toolName: string,
  params: Record<string, unknown>,
  context: ToolContext
): Promise<unknown> {
  const { workflowService } = await import('../../../modules/workflows/service.js');

  switch (toolName) {
    case 'suggest_playbook': {
      const situation = (params.situation as string).toLowerCase();
      const templates = workflowService.getTemplates();

      const keywords: Record<string, string[]> = {
        retention: ['lapsed', 'retain', 'reengage', 're-engage', 'lost', 'inactive'],
        acquisition: ['new', 'welcome', 'onboard', 'first'],
        campaign: ['campaign', 'close', 'deadline', 'push', 'ending'],
        events: ['event', 'follow-up', 'followup', 'attendee', 'post-event'],
        engagement: ['engage', 'nurture', 'steward'],
        stewardship: ['thank', 'steward', 'major', 'gift'],
      };

      const matches = templates.filter((t) => {
        for (const [cat, words] of Object.entries(keywords)) {
          if (words.some((w) => situation.includes(w)) && t.category === cat) return true;
        }
        return (
          t.name.toLowerCase().includes(situation) ||
          t.description.toLowerCase().includes(situation)
        );
      });

      return {
        suggestions: matches.length > 0 ? matches : templates.slice(0, 3),
        matchedCount: matches.length,
        total: templates.length,
      };
    }

    case 'run_playbook': {
      const workflowId = params.playbookId as string;
      const contactIds = params.contactIds as string[] | undefined;
      const run = await workflowService.triggerWorkflow(
        context.organizationId,
        workflowId,
        contactIds?.[0] ?? '',
        context.userId,
        { contactIds }
      );
      const status = run.status ?? (run as any).status;
      return {
        runId: run.id,
        status,
        message:
          status === 'pending_approval'
            ? 'Workflow run created and awaiting approval.'
            : 'Workflow run started.',
      };
    }

    case 'list_pending_playbooks': {
      const pending = await workflowService.listPendingRuns(context.organizationId);
      return { pendingRuns: pending, count: pending.length };
    }

    case 'approve_playbook': {
      const runId = params.runId as string;
      const run = await workflowService.approveRun(context.organizationId, runId);
      return {
        runId: run.id,
        status: run.status,
        message: 'Workflow run approved and execution started.',
      };
    }

    default:
      throw new Error(`Unknown playbook tool: ${toolName}`);
  }
}

export const playbookTools: ToolModule = {
  tools: TOOLS,
  execute,
  handles: (name: string) => TOOL_NAMES.includes(name),
};
