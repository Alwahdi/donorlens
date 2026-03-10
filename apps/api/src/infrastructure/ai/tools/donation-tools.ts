import { z } from 'zod';
import type { AITool } from '../providers/anthropic.js';
import type { ToolContext, ToolModule } from './types.js';

const uuidSchema = z.string().uuid('Invalid UUID format');

const SCHEMAS: Record<string, z.ZodSchema> = {
  get_donation_stats: z.object({
    entityType: z.enum(['organization', 'campaign', 'contact']),
    entityId: uuidSchema.optional(),
    dateRange: z
      .object({
        start: z.string().datetime().optional(),
        end: z.string().datetime().optional(),
      })
      .optional(),
  }),
  create_donation: z.object({
    contactId: uuidSchema,
    amount: z.number().positive('Amount must be positive'),
    campaignId: uuidSchema.optional(),
    notes: z.string().optional(),
  }),
};

const TOOL_NAMES = Object.keys(SCHEMAS);

const TOOLS: AITool[] = [
  {
    name: 'get_donation_stats',
    description:
      "Get aggregate donation statistics. Set entityType to 'organization' for org-wide, 'campaign' for a campaign, or 'contact' for a donor.",
    input_schema: {
      type: 'object',
      properties: {
        entityType: { type: 'string', enum: ['organization', 'campaign', 'contact'] },
        entityId: { type: 'string', description: 'UUID of the entity' },
        dateRange: {
          type: 'object',
          properties: {
            start: { type: 'string', description: 'ISO date' },
            end: { type: 'string', description: 'ISO date' },
          },
        },
      },
      required: ['entityType', 'entityId'],
    },
  },
  {
    name: 'create_donation',
    description:
      'Record a manual/offline donation. IMPORTANT: Confirm donor, amount, and campaign with user first.',
    input_schema: {
      type: 'object',
      properties: {
        contactId: { type: 'string', description: 'Donor contact UUID' },
        amount: { type: 'number', description: 'Donation amount in dollars' },
        campaignId: { type: 'string', description: 'Optional campaign UUID' },
        notes: { type: 'string', description: 'Notes about this donation' },
      },
      required: ['contactId', 'amount'],
    },
  },
];

async function execute(
  toolName: string,
  params: Record<string, unknown>,
  context: ToolContext
): Promise<unknown> {
  const { donationRepository } =
    await import('../../../modules/donations/repositories/donation.repository.js');
  const { contactRepository } =
    await import('../../../modules/contacts/repositories/contact.repository.js');

  switch (toolName) {
    case 'get_donation_stats': {
      const { entityType, entityId, dateRange } = params as {
        entityType: 'organization' | 'campaign' | 'contact';
        entityId?: string;
        dateRange?: { start?: string; end?: string };
      };

      const filters: Record<string, unknown> = { page: 1, limit: 100 };
      if (dateRange?.start) filters.startDate = dateRange.start;
      if (dateRange?.end) filters.endDate = dateRange.end;

      if (entityType === 'campaign' && entityId) filters.campaignId = entityId;
      else if (entityType === 'contact' && entityId) filters.contactId = entityId;

      const { data: donations } = await donationRepository.findPaginated(
        context.organizationId,
        filters as any
      );

      const totalDonations = donations.reduce(
        (sum: number, d: any) => sum + Number(d.amount ?? 0),
        0
      );
      const donationCount = donations.length;
      const donorIds = new Set(
        donations.map((d: any) => d.contactId ?? d.contact_id).filter(Boolean)
      );
      const averageDonation = donationCount > 0 ? Math.round(totalDonations / donationCount) : 0;

      return {
        entityType,
        entityId,
        totalDonations,
        donationCount,
        donorCount: donorIds.size,
        averageDonation,
        recentDonations: donations.slice(0, 5).map((d: any) => ({
          amount: d.amount,
          date: d.date,
          donor: [d.firstName ?? d.first_name, d.lastName ?? d.last_name].filter(Boolean).join(' '),
          campaign: d.campaignName ?? d.campaign_name ?? null,
        })),
      };
    }

    case 'create_donation': {
      const p = params as {
        contactId: string;
        amount: number;
        campaignId?: string;
        notes?: string;
      };

      const contact = await contactRepository.findById(p.contactId);
      if (!contact || contact.organizationId !== context.organizationId) {
        throw new Error('Contact not found');
      }

      const donorName =
        [contact.firstName, contact.lastName].filter(Boolean).join(' ') || 'Unknown';
      const { donationService } = await import('../../../modules/donations/service.js');
      const donation = await donationService.createDonation(
        context.organizationId,
        {
          donorName,
          amount: p.amount,
          date: new Date().toISOString(),
          paymentMethod: 'cash',
          campaign: p.campaignId,
          notes: p.notes,
        } as any,
        context.userId
      );

      return { created: true, donationId: donation.id, amount: p.amount, donorName };
    }

    default:
      throw new Error(`Unknown donation tool: ${toolName}`);
  }
}

export const donationTools: ToolModule = {
  tools: TOOLS,
  execute,
  handles: (name: string) => TOOL_NAMES.includes(name),
};
