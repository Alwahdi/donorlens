import { z } from 'zod';
import type { AITool } from '../providers/anthropic.js';
import type { ToolContext, ToolModule } from './types.js';

const uuidSchema = z.string().uuid('Invalid UUID format');

const SCHEMAS: Record<string, z.ZodSchema> = {
  search_campaigns: z.object({
    query: z.string().optional(),
    status: z.enum(['active', 'completed', 'draft', 'all']).optional(),
  }),
  analyze_campaign: z.object({ campaignId: uuidSchema }),
  create_segment: z.object({
    name: z.string().min(1, 'Segment name is required'),
    description: z.string().optional(),
    rules: z.object({
      combinator: z.enum(['and', 'or']),
      rules: z.array(
        z.object({
          field: z.string(),
          operator: z.string(),
          value: z.unknown(),
        })
      ),
    }),
  }),
};

const TOOL_NAMES = Object.keys(SCHEMAS);

const TOOLS: AITool[] = [
  {
    name: 'search_campaigns',
    description: 'Search fundraising campaigns by name. Use status filter to narrow results.',
    input_schema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search query' },
        status: { type: 'string', enum: ['active', 'completed', 'draft', 'all'] },
      },
      required: ['query'],
    },
  },
  {
    name: 'analyze_campaign',
    description:
      'Get comprehensive campaign analysis including pace, donors, risks, and projections.',
    input_schema: {
      type: 'object',
      properties: { campaignId: { type: 'string', description: 'Campaign UUID' } },
      required: ['campaignId'],
    },
  },
  {
    name: 'create_segment',
    description:
      'Save a smart segment permanently with filter rules. Use segment_contacts first to preview.',
    input_schema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Segment name' },
        description: { type: 'string', description: 'What this segment represents' },
        rules: {
          type: 'object',
          description: 'Rule group with combinator (and/or) and rules array',
          properties: {
            combinator: { type: 'string', enum: ['and', 'or'] },
            rules: {
              type: 'array',
              items: {
                type: 'object',
                properties: { field: { type: 'string' }, operator: { type: 'string' }, value: {} },
              },
            },
          },
        },
      },
      required: ['name', 'rules'],
    },
  },
];

async function execute(
  toolName: string,
  params: Record<string, unknown>,
  context: ToolContext
): Promise<unknown> {
  const { campaignRepository } =
    await import('../../../modules/campaigns/repositories/campaign.repository.js');

  switch (toolName) {
    case 'search_campaigns': {
      const { query, status } = params as { query?: string; status?: string };
      let campaigns = await campaignRepository.findByOrganization(context.organizationId);
      if (status && status !== 'all') {
        campaigns = campaigns.filter((c) => c.status === status);
      }
      if (query) {
        const q = query.toLowerCase();
        let filtered = campaigns.filter((c) => c.name.toLowerCase().includes(q));
        if (filtered.length === 0) {
          const words = q.split(/\s+/).filter((w) => w.length >= 2);
          filtered = campaigns.filter((c) => {
            const name = c.name.toLowerCase();
            return words.some((w) => name.includes(w));
          });
        }
        campaigns = filtered;
      }
      return campaigns.slice(0, 10);
    }

    case 'analyze_campaign': {
      const { campaignId } = params as { campaignId: string };
      const campaign = await campaignRepository.findById(campaignId);
      if (!campaign || campaign.organizationId !== context.organizationId) {
        throw new Error('Campaign not found');
      }

      const { donationRepository } =
        await import('../../../modules/donations/repositories/donation.repository.js');
      const { data: campaignDonations } = await donationRepository.findPaginated(
        context.organizationId,
        { campaignId, page: 1, limit: 500 } as any
      );

      const { analyzeCampaign } = await import('../../../modules/ai/campaign-nlp.js');
      const analysis = analyzeCampaign(
        {
          name: campaign.name,
          status: campaign.status,
          goalAmount: Number(campaign.goalAmount ?? 0),
          raisedAmount: Number(campaign.raisedAmount ?? campaign.currentAmount ?? 0),
          donorCount: Number(campaign.donorCount ?? 0),
          startDate: campaign.startDate,
          endDate: campaign.endDate,
          type: campaign.type,
        },
        campaignDonations.map((d: any) => ({
          id: d.id,
          amount: Number(d.amount ?? 0),
          donorName:
            [d.firstName ?? d.first_name, d.lastName ?? d.last_name].filter(Boolean).join(' ') ||
            d.donorName ||
            'Anonymous',
          date: d.date ?? d.createdAt ?? d.created_at,
        }))
      );

      return { campaignId, campaignName: campaign.name, ...analysis };
    }

    case 'create_segment': {
      const p = params as {
        name: string;
        description?: string;
        rules: { combinator: string; rules: any[] };
      };
      const { segmentService } = await import('../../../modules/segments/service.js');
      const segment = await segmentService.createSegment(
        context.organizationId,
        { name: p.name, description: p.description, rules: p.rules as any, isDynamic: true },
        context.userId,
        'ai'
      );
      return {
        created: true,
        segmentId: segment.id,
        name: segment.name,
        contactCount: segment.contactCount,
      };
    }

    default:
      throw new Error(`Unknown campaign tool: ${toolName}`);
  }
}

export const campaignTools: ToolModule = {
  tools: TOOLS,
  execute,
  handles: (name: string) => TOOL_NAMES.includes(name),
};
