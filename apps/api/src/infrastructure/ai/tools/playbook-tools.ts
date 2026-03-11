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
    description: 'Suggest a playbook for a given situation. Returns matching playbook templates.',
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
    description: 'Start a playbook run. Creates a run that may require approval before executing.',
    input_schema: {
      type: 'object',
      properties: {
        playbookId: { type: 'string', description: 'UUID of the playbook to run' },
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
    description: 'List playbook runs awaiting approval.',
    input_schema: {
      type: 'object',
      properties: {},
      required: [],
    },
  },
  {
    name: 'approve_playbook',
    description: 'Approve a pending playbook run so it can begin executing.',
    input_schema: {
      type: 'object',
      properties: {
        runId: { type: 'string', description: 'UUID of the playbook run to approve' },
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
  const { listPlaybooks, startPlaybookRun, listPendingRuns, approveRun } =
    await import('../../../modules/ai-intelligence/playbook-service.js');

  switch (toolName) {
    case 'suggest_playbook': {
      const situation = (params.situation as string).toLowerCase();
      const playbooks = await listPlaybooks(context.organizationId, {
        includeTemplates: true,
      });

      const keywords: Record<string, string[]> = {
        retention: ['lapsed', 'retain', 'reengage', 're-engage', 'lost', 'inactive'],
        acquisition: ['new', 'welcome', 'onboard', 'first'],
        campaign: ['campaign', 'close', 'deadline', 'push', 'ending'],
        event: ['event', 'follow-up', 'followup', 'attendee', 'post-event'],
        engagement: ['engage', 'nurture', 'steward'],
      };

      const matches = playbooks.filter((p: any) => {
        const cats = Object.entries(keywords);
        for (const [cat, words] of cats) {
          if (words.some((w) => situation.includes(w)) && p.category === cat) return true;
        }
        return (
          p.name.toLowerCase().includes(situation) ||
          (p.description && p.description.toLowerCase().includes(situation))
        );
      });

      return {
        suggestions: matches.length > 0 ? matches : playbooks.slice(0, 3),
        matchedCount: matches.length,
        total: playbooks.length,
      };
    }

    case 'run_playbook': {
      const playbookId = params.playbookId as string;
      const contactIds = params.contactIds as string[] | undefined;
      const run = await startPlaybookRun(context.organizationId, playbookId, {
        contactIds,
        triggeredBy: context.userId,
      });
      return {
        runId: run.id,
        status: run.status,
        message:
          run.status === 'pending_approval'
            ? 'Playbook run created and awaiting approval.'
            : 'Playbook run started.',
      };
    }

    case 'list_pending_playbooks': {
      const pending = await listPendingRuns(context.organizationId);
      return { pendingRuns: pending, count: pending.length };
    }

    case 'approve_playbook': {
      const runId = params.runId as string;
      const run = await approveRun(context.organizationId, runId);
      return {
        runId: run.id,
        status: run.status,
        message: 'Playbook run approved and queued for execution.',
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
