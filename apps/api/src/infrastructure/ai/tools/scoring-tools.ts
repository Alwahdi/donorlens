import type { AITool } from '../providers/anthropic.js';
import type { ToolContext, ToolModule } from './types.js';
import { db } from '../../database/kysely.js';

const TOOL_NAMES = ['get_donor_score', 'get_campaign_prediction'];

const TOOLS: AITool[] = [
  {
    name: 'get_donor_score',
    description:
      'Get predictive scores for a donor including churn risk, giving capacity, upgrade likelihood, and optimal contact timing.',
    input_schema: {
      type: 'object',
      properties: {
        contactId: { type: 'string', description: 'The UUID of the contact/donor' },
      },
      required: ['contactId'],
    },
  },
  {
    name: 'get_campaign_prediction',
    description:
      'Get campaign prediction including projected total, success probability, pace score, and risk factors.',
    input_schema: {
      type: 'object',
      properties: {
        campaignId: { type: 'string', description: 'The UUID of the campaign' },
      },
      required: ['campaignId'],
    },
  },
];

async function execute(
  toolName: string,
  params: Record<string, unknown>,
  context: ToolContext
): Promise<unknown> {
  switch (toolName) {
    case 'get_donor_score': {
      const { contactId } = params as { contactId: string };
      const score = await (db.selectFrom('donor_scores' as any) as any)
        .where('organization_id', '=', context.organizationId)
        .where('contact_id', '=', contactId)
        .selectAll()
        .executeTakeFirst();

      if (!score) {
        return { error: 'No scores computed for this donor yet. Scores are computed nightly.' };
      }
      return score;
    }

    case 'get_campaign_prediction': {
      const { campaignId } = params as { campaignId: string };
      const prediction = await (db.selectFrom('campaign_predictions' as any) as any)
        .where('organization_id', '=', context.organizationId)
        .where('campaign_id', '=', campaignId)
        .selectAll()
        .executeTakeFirst();

      if (!prediction) {
        return {
          error: 'No prediction computed for this campaign yet. Predictions are computed nightly.',
        };
      }
      return prediction;
    }

    default:
      throw new Error(`Unknown scoring tool: ${toolName}`);
  }
}

export const scoringTools: ToolModule = {
  tools: TOOLS,
  execute,
  handles: (name: string) => TOOL_NAMES.includes(name),
};
