/**
 * AI Agent Tools
 *
 * Function definitions for Claude to call
 */

import type { AITool } from './providers/anthropic.js';
import { anthropic } from './providers/anthropic.js';
import { env } from '../env.js';
import { logger } from '../observability/logger.js';
import { z } from 'zod';

const hasAnthropicKey = () =>
  Boolean(env.ANTHROPIC_API_KEY) && !env.ANTHROPIC_API_KEY!.includes('your-');

// =============================================================================
// Zod Validation Schemas for Tool Inputs
// =============================================================================

const uuidSchema = z.string().uuid('Invalid UUID format');

const dateRangeSchema = z
  .object({
    start: z.string().datetime().optional(),
    end: z.string().datetime().optional(),
  })
  .optional();

const contactIdSchema = z.object({
  contactId: uuidSchema,
});

const campaignIdSchema = z.object({
  campaignId: uuidSchema,
});

const baseSearchParams = z.object({
  query: z.string().min(1, 'Search query is required'),
  limit: z.number().int().min(1).max(100).default(10).optional(),
});

const donationStatsSchema = z.object({
  entityType: z.enum(['organization', 'campaign', 'contact']),
  entityId: uuidSchema.optional(),
  dateRange: dateRangeSchema,
});

const createContactSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Invalid email format'),
  phone: z.string().optional(),
  tags: z.array(z.string()).default([]),
});

const draftEmailSchema = z.object({
  contactId: uuidSchema,
  subject: z.string().min(1, 'Subject is required'),
  body: z.string().min(1, 'Body is required'),
});

const draftPersonalizedEmailSchema = z.object({
  contactId: uuidSchema,
  purpose: z.enum(['thank_you', 'follow_up', 'campaign_invite', 're_engagement']),
  campaignId: uuidSchema.optional(),
});

const confirmSendEmailSchema = z.object({
  contactId: uuidSchema,
  subject: z.string().min(1, 'Subject is required'),
  body: z.string().min(1, 'Body is required'),
});

const createTaskSchema = z.object({
  title: z.string().min(1, 'Task title is required'),
  description: z.string().optional(),
  contactId: uuidSchema.optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  dueDate: z.string().datetime().optional(),
});

const createSegmentSchema = z.object({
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
});

const logInteractionSchema = z.object({
  contactId: uuidSchema,
  type: z.enum(['call', 'meeting', 'email', 'note', 'other']),
  subject: z.string().min(1, 'Subject is required'),
  description: z.string().optional(),
});

const updateContactSchema = z.object({
  contactId: uuidSchema,
  donorStatus: z.enum(['active', 'lapsed', 'prospect', 'inactive']).optional(),
  tags: z.array(z.string()).optional(),
  notes: z.string().optional(),
  phone: z.string().optional(),
});

const createDonationSchema = z.object({
  contactId: uuidSchema,
  amount: z.number().positive('Amount must be positive'),
  campaignId: uuidSchema.optional(),
  notes: z.string().optional(),
});

const segmentContactsSchema = z.object({
  criteria: z.object({
    minDonationAmount: z.number().positive().optional(),
    maxDonationAmount: z.number().positive().optional(),
    donationFrequency: z.enum(['one-time', 'recurring', 'any']).optional(),
    lastDonationDays: z.number().int().positive().optional(),
    tags: z.array(z.string()).optional(),
  }),
});

const getDonorInsightsSchema = contactIdSchema;

const searchCampaignsSchema = z.object({
  query: z.string().optional(),
  status: z.enum(['active', 'completed', 'draft', 'all']).optional(),
});

const searchEventsSchema = z.object({
  query: z.string().optional(),
  status: z.enum(['draft', 'published', 'cancelled', 'completed', 'all']).optional(),
});

const eventIdSchema = z.object({
  eventId: uuidSchema,
});

const TOOL_INPUT_SCHEMAS: Record<string, z.ZodSchema> = {
  search_contacts: baseSearchParams,
  get_contact_details: contactIdSchema,
  create_contact: createContactSchema,
  get_donation_stats: donationStatsSchema,
  search_campaigns: searchCampaignsSchema,
  get_donor_insights: getDonorInsightsSchema,
  segment_contacts: segmentContactsSchema,
  draft_personalized_email: draftPersonalizedEmailSchema,
  draft_email: draftEmailSchema,
  confirm_send_email: confirmSendEmailSchema,
  create_task: createTaskSchema,
  create_segment: createSegmentSchema,
  log_interaction: logInteractionSchema,
  update_contact: updateContactSchema,
  create_donation: createDonationSchema,
  analyze_campaign: campaignIdSchema,
  search_events: searchEventsSchema,
  analyze_event: eventIdSchema,
  get_event_details: eventIdSchema,
};

function validateToolInput(
  toolName: string,
  parameters: Record<string, unknown>
): Record<string, unknown> {
  const schema = TOOL_INPUT_SCHEMAS[toolName];
  if (!schema) {
    logger.warn({ toolName }, 'No validation schema found for tool');
    return parameters;
  }

  const result = schema.safeParse(parameters);
  if (!result.success) {
    const errors = result.error.errors.map((e) => `${e.path.join('.')}: ${e.message}`).join('; ');
    throw new Error(`Invalid input for ${toolName}: ${errors}`);
  }

  return result.data;
}

// =============================================================================
// CRM Tools for AI Agent
// =============================================================================

export const CRM_TOOLS: AITool[] = [
  {
    name: 'search_contacts',
    description:
      'Search for contacts by name, email, or tags. Returns a list of matching contacts with basic info. Use get_contact_details to get full details for a specific contact.',
    input_schema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Search query (name, email, or keywords)',
        },
        limit: {
          type: 'number',
          description: 'Maximum number of results (default: 10)',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'get_contact_details',
    description:
      'Get full details for a specific contact by their UUID. Always call search_contacts first to find the contact ID, then use this tool with the returned UUID.',
    input_schema: {
      type: 'object',
      properties: {
        contactId: {
          type: 'string',
          description: 'The UUID of the contact',
        },
      },
      required: ['contactId'],
    },
  },
  {
    name: 'create_contact',
    description:
      'Create a new contact record. IMPORTANT: Confirm the name, email, and any other details with the user before calling this tool. This is a write operation that cannot be undone.',
    input_schema: {
      type: 'object',
      properties: {
        firstName: { type: 'string' },
        lastName: { type: 'string' },
        email: { type: 'string' },
        phone: { type: 'string' },
        tags: {
          type: 'array',
          items: { type: 'string' },
        },
      },
      required: ['firstName', 'lastName', 'email'],
    },
  },
  {
    name: 'get_donation_stats',
    description:
      "Get aggregate donation statistics. Set entityType to 'organization' for org-wide stats, 'campaign' for a specific campaign, or 'contact' for a specific donor. entityId is required for campaign and contact types.",
    input_schema: {
      type: 'object',
      properties: {
        entityType: {
          type: 'string',
          enum: ['organization', 'campaign', 'contact'],
        },
        entityId: {
          type: 'string',
          description: 'UUID of the entity',
        },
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
    name: 'search_campaigns',
    description:
      'Search fundraising campaigns by name. Use status filter to narrow results. Returns campaign name, status, goal amount, and raised amount.',
    input_schema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Search query',
        },
        status: {
          type: 'string',
          enum: ['active', 'completed', 'draft', 'all'],
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'get_donor_insights',
    description:
      "Analyze a donor's giving patterns, engagement level, and predicted next donation using AI. Requires the contact UUID — use search_contacts first if you only have a name.",
    input_schema: {
      type: 'object',
      properties: {
        contactId: {
          type: 'string',
          description: 'Contact UUID',
        },
      },
      required: ['contactId'],
    },
  },
  {
    name: 'segment_contacts',
    description:
      'Filter contacts by criteria to preview a segment. Returns matching contacts and count. This does NOT save the segment — use create_segment to save it permanently if the user wants to keep it.',
    input_schema: {
      type: 'object',
      properties: {
        criteria: {
          type: 'object',
          description: 'Segmentation criteria',
          properties: {
            minDonationAmount: { type: 'number' },
            maxDonationAmount: { type: 'number' },
            donationFrequency: { type: 'string', enum: ['one-time', 'recurring', 'any'] },
            lastDonationDays: { type: 'number', description: 'Days since last donation' },
            tags: { type: 'array', items: { type: 'string' } },
          },
        },
      },
      required: ['criteria'],
    },
  },
  {
    name: 'draft_personalized_email',
    description:
      'Generate an AI-personalized email draft. Returns subject and body for review — the email is NOT sent. Present the draft to the user for approval before using confirm_send_email.',
    input_schema: {
      type: 'object',
      properties: {
        contactId: {
          type: 'string',
          description: 'Contact UUID',
        },
        purpose: {
          type: 'string',
          enum: ['thank_you', 'follow_up', 'campaign_invite', 're_engagement'],
        },
        campaignId: {
          type: 'string',
          description: 'Optional campaign UUID if related to a campaign',
        },
      },
      required: ['contactId', 'purpose'],
    },
  },
  {
    name: 'draft_email',
    description:
      'Create an email draft with specific subject and body. Returns a preview — the email is NOT sent. Always present the draft to the user and wait for explicit approval before calling confirm_send_email.',
    input_schema: {
      type: 'object',
      properties: {
        contactId: { type: 'string', description: 'Contact UUID to send to' },
        subject: { type: 'string', description: 'Email subject line' },
        body: { type: 'string', description: 'Email body (HTML or plain text)' },
      },
      required: ['contactId', 'subject', 'body'],
    },
  },
  {
    name: 'confirm_send_email',
    description:
      "Send a previously drafted email via SendGrid. CRITICAL: ONLY call this after the user has explicitly confirmed with words like 'send it', 'yes', 'go ahead', 'looks good', or 'approve'. NEVER call this without user confirmation. If unsure, ask first.",
    input_schema: {
      type: 'object',
      properties: {
        contactId: { type: 'string', description: 'Contact UUID to send to' },
        subject: { type: 'string', description: 'Email subject line' },
        body: { type: 'string', description: 'Email body (HTML or plain text)' },
      },
      required: ['contactId', 'subject', 'body'],
    },
  },
  {
    name: 'create_task',
    description:
      'Create a follow-up task. Confirm the task title and any details with the user before creating. Returns the created task ID.',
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
  {
    name: 'create_segment',
    description:
      'Save a smart segment permanently with filter rules. Only call this when the user explicitly asks to save/create a segment. Use segment_contacts first to preview the results.',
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
                properties: {
                  field: { type: 'string' },
                  operator: { type: 'string' },
                  value: {},
                },
              },
            },
          },
        },
      },
      required: ['name', 'rules'],
    },
  },
  {
    name: 'log_interaction',
    description:
      'Log a call, meeting, email, note, or other interaction on a contact record. Requires the contact UUID and interaction type.',
    input_schema: {
      type: 'object',
      properties: {
        contactId: { type: 'string', description: 'Contact UUID' },
        type: { type: 'string', enum: ['call', 'meeting', 'email', 'note', 'other'] },
        subject: { type: 'string', description: 'Short summary of the interaction' },
        description: { type: 'string', description: 'Detailed notes' },
      },
      required: ['contactId', 'type', 'subject'],
    },
  },
  {
    name: 'update_contact',
    description:
      "Update a contact's donor status, tags, notes, or phone. IMPORTANT: Confirm the specific changes with the user before calling. This modifies existing data.",
    input_schema: {
      type: 'object',
      properties: {
        contactId: { type: 'string', description: 'Contact UUID' },
        donorStatus: { type: 'string', enum: ['active', 'lapsed', 'prospect', 'inactive'] },
        tags: { type: 'array', items: { type: 'string' }, description: 'Replace all tags' },
        notes: { type: 'string' },
        phone: { type: 'string' },
      },
      required: ['contactId'],
    },
  },
  {
    name: 'analyze_campaign',
    description:
      'Get a comprehensive analysis of a campaign including pace, donors, risks, opportunities, and projections. Returns a detailed natural-language summary with all data computed from real records. Use this for questions like "how is the campaign doing", "analyze this campaign", "campaign performance".',
    input_schema: {
      type: 'object',
      properties: {
        campaignId: { type: 'string', description: 'Campaign UUID' },
      },
      required: ['campaignId'],
    },
  },
  {
    name: 'create_donation',
    description:
      'Record a manual/offline donation. IMPORTANT: Confirm the donor name, exact amount, and any campaign association with the user before calling. This creates a permanent financial record.',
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
  {
    name: 'search_events',
    description:
      'Search events by name. Use status filter to narrow results. Returns event name, status, type, date, venue, and attendee count.',
    input_schema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search query' },
        status: { type: 'string', enum: ['draft', 'published', 'cancelled', 'completed', 'all'] },
      },
    },
  },
  {
    name: 'analyze_event',
    description:
      'Get a comprehensive analysis of an event including registration pace, invitation funnel, attendee metrics, revenue, risks, opportunities, and projections. Returns a detailed natural-language summary computed from real data. Use this for "how is the event going", "event performance", "analyze this event".',
    input_schema: {
      type: 'object',
      properties: {
        eventId: { type: 'string', description: 'Event UUID' },
      },
      required: ['eventId'],
    },
  },
  {
    name: 'get_event_details',
    description:
      'Get full details for a specific event including stats, tickets, and attendee breakdown. Use search_events first to find the event ID.',
    input_schema: {
      type: 'object',
      properties: {
        eventId: { type: 'string', description: 'Event UUID' },
      },
      required: ['eventId'],
    },
  },
];

// =============================================================================
// Tool Implementations
// =============================================================================

export interface ToolContext {
  organizationId: string;
  userId: string;
}

export async function executeToolCall(
  toolName: string,
  parameters: Record<string, unknown>,
  context: ToolContext
): Promise<unknown> {
  const validatedParams = validateToolInput(toolName, parameters);
  const startTime = Date.now();

  const { contactRepository } =
    await import('../../modules/contacts/repositories/contact.repository.js');
  const { campaignRepository } =
    await import('../../modules/campaigns/repositories/campaign.repository.js');
  const { donationRepository } =
    await import('../../modules/donations/repositories/donation.repository.js');

  try {
    switch (toolName) {
      case 'search_contacts': {
        const { query, limit = 10 } = validatedParams as { query: string; limit?: number };
        const { data } = await contactRepository.findPaginated(context.organizationId, {
          search: query,
          limit: Math.min(limit, 20),
          page: 1,
        });
        return data;
      }

      case 'get_contact_details': {
        const { contactId } = validatedParams as { contactId: string };
        const contact = await contactRepository.findById(contactId);
        if (!contact || contact.organizationId !== context.organizationId) {
          throw new Error('Contact not found');
        }
        return contact;
      }

      case 'create_contact': {
        const data = validatedParams as {
          firstName: string;
          lastName: string;
          email: string;
          phone?: string;
          tags?: string[];
        };
        const contact = await contactRepository.create(
          {
            organization_id: context.organizationId,
            email: data.email,
            first_name: data.firstName,
            last_name: data.lastName,
            phone: data.phone,
            tags: data.tags || [],
          } as any,
          context.userId
        );
        return contact;
      }

      case 'get_donation_stats': {
        const { entityType, entityId, dateRange } = validatedParams as {
          entityType: 'organization' | 'campaign' | 'contact';
          entityId?: string;
          dateRange?: { start?: string; end?: string };
        };

        const filters: Record<string, unknown> = { page: 1, limit: 100 };
        if (dateRange?.start) filters.startDate = dateRange.start;
        if (dateRange?.end) filters.endDate = dateRange.end;

        if (entityType === 'campaign' && entityId) {
          filters.campaignId = entityId;
        } else if (entityType === 'contact' && entityId) {
          filters.contactId = entityId;
        }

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
        const donorCount = donorIds.size;
        const averageDonation = donationCount > 0 ? Math.round(totalDonations / donationCount) : 0;

        return {
          entityType,
          entityId,
          totalDonations,
          donationCount,
          donorCount,
          averageDonation,
          recentDonations: donations.slice(0, 5).map((d: any) => ({
            amount: d.amount,
            date: d.date,
            donor: [d.firstName ?? d.first_name, d.lastName ?? d.last_name]
              .filter(Boolean)
              .join(' '),
            campaign: d.campaignName ?? d.campaign_name ?? null,
          })),
        };
      }

      case 'analyze_campaign': {
        const { campaignId } = validatedParams as { campaignId: string };
        const campaign = await campaignRepository.findById(campaignId);
        if (!campaign || campaign.organizationId !== context.organizationId) {
          throw new Error('Campaign not found');
        }

        const { data: campaignDonations } = await donationRepository.findPaginated(
          context.organizationId,
          { campaignId, page: 1, limit: 500 } as any
        );

        const { analyzeCampaign } = await import('../../modules/ai/campaign-nlp.js');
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

        return {
          campaignId,
          campaignName: campaign.name,
          ...analysis,
        };
      }

      case 'search_campaigns': {
        const { query, status } = validatedParams as { query?: string; status?: string };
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

      case 'get_donor_insights': {
        const { contactId } = parameters as { contactId: string };
        const contact = await contactRepository.findById(contactId);
        if (!contact || contact.organizationId !== context.organizationId) {
          throw new Error('Contact not found');
        }

        if (!hasAnthropicKey()) {
          return {
            contact,
            insights: {
              giving_pattern: `${contact.donorStatus ?? 'Unknown'} donor`,
              engagement_level: Number(contact.totalGiven ?? 0) > 100000 ? 'high' : 'medium',
              predicted_next_donation: null,
              recommendations: [
                'Configure ANTHROPIC_API_KEY in .env to enable AI-powered insights',
              ],
            },
          };
        }

        const contactSummary = JSON.stringify({
          name: `${contact.firstName} ${contact.lastName}`,
          email: contact.email,
          totalGiven: contact.totalGiven,
          totalGifts: contact.totalGifts,
          lastGiftDate: contact.lastGiftDate,
          donorStatus: contact.donorStatus,
          tags: contact.tags,
        });

        const insightsText = await anthropic.complete({
          messages: [
            {
              role: 'user',
              content: `Analyze this donor and provide structured insights as JSON with keys: giving_pattern (string description), engagement_level (high/medium/low), predicted_next_donation (ISO date or null), recommendations (array of 2-3 action strings).\n\nDonor data: ${contactSummary}`,
            },
          ],
          maxTokens: 512,
          temperature: 0.7,
        });

        let insights: Record<string, unknown>;
        try {
          const jsonMatch = insightsText.match(/\{[\s\S]*\}/);
          insights = jsonMatch ? JSON.parse(jsonMatch[0]) : { raw: insightsText };
        } catch {
          logger.warn(
            { textLength: insightsText.length },
            'Failed to parse insights JSON, using raw text'
          );
          insights = { raw: insightsText };
        }

        return { contact, insights };
      }

      case 'segment_contacts': {
        const { criteria } = parameters as { criteria: Record<string, unknown> };
        let contacts = await contactRepository.findByOrganization(context.organizationId);

        if (criteria.minDonationAmount !== undefined) {
          const min = Number(criteria.minDonationAmount);
          contacts = contacts.filter((c) => Number(c.totalGiven ?? 0) >= min);
        }
        if (criteria.maxDonationAmount !== undefined) {
          const max = Number(criteria.maxDonationAmount);
          contacts = contacts.filter((c) => Number(c.totalGiven ?? 0) <= max);
        }
        if (criteria.lastDonationDays !== undefined) {
          const cutoff = new Date();
          cutoff.setDate(cutoff.getDate() - Number(criteria.lastDonationDays));
          contacts = contacts.filter((c) => {
            return c.lastGiftDate && new Date(c.lastGiftDate) >= cutoff;
          });
        }
        if (criteria.tags && Array.isArray(criteria.tags) && criteria.tags.length > 0) {
          const filterTags = criteria.tags as string[];
          contacts = contacts.filter((c) => {
            const contactTags: string[] = c.tags ?? [];
            return filterTags.some((t) => contactTags.includes(t));
          });
        }
        if (criteria.donationFrequency && criteria.donationFrequency !== 'any') {
          const freq = criteria.donationFrequency as string;
          const statusMap: Record<string, string[]> = {
            'one-time': ['one_time', 'one-time'],
            recurring: ['recurring', 'sustainer'],
          };
          const allowed = statusMap[freq] ?? [freq];
          contacts = contacts.filter((c) => {
            const status = c.donorStatus ?? '';
            return allowed.includes(status);
          });
        }

        return { criteria, count: contacts.length, contacts: contacts.slice(0, 20) };
      }

      case 'draft_personalized_email': {
        const { contactId, purpose, campaignId } = parameters as {
          contactId: string;
          purpose: string;
          campaignId?: string;
        };
        const contact = await contactRepository.findById(contactId);
        if (!contact || contact.organizationId !== context.organizationId) {
          throw new Error('Contact not found');
        }

        const firstName = contact.firstName ?? 'Friend';
        const totalGiven = contact.totalGiven ?? 0;
        const totalGifts = contact.totalGifts ?? 0;

        if (!hasAnthropicKey()) {
          const purposeMap: Record<string, string> = {
            thank_you: `Thank you for your generous support!`,
            follow_up: `We wanted to follow up on your recent engagement.`,
            campaign_invite: `We have an exciting campaign we'd love you to be part of.`,
            re_engagement: `We miss you and would love to reconnect!`,
          };
          return {
            to: contact.email,
            subject: purpose.replace(/_/g, ' '),
            body: `Dear ${firstName},\n\n${purposeMap[purpose] ?? 'Thank you for your support.'}\n\nNote: Configure ANTHROPIC_API_KEY in .env to enable AI-personalized emails.\n\nBest regards`,
          };
        }

        const prompt = `Write a personalized fundraising email for purpose: "${purpose}".
Donor: ${firstName} ${contact.lastName ?? ''}
Total given: $${(Number(totalGiven) / 100).toFixed(2)} across ${totalGifts} gift(s)
${campaignId ? `Campaign ID: ${campaignId}` : ''}

Return JSON with keys: subject (string), body (string with proper paragraphs).`;

        const emailText = await anthropic.complete({
          messages: [{ role: 'user', content: prompt }],
          maxTokens: 1024,
          temperature: 0.8,
        });

        let subject = purpose.replace(/_/g, ' ');
        let body = emailText;
        try {
          const jsonMatch = emailText.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            subject = parsed.subject ?? subject;
            body = parsed.body ?? body;
          }
        } catch (err) {
          logger.warn(
            { err, textLength: emailText.length },
            'Failed to parse email JSON, using raw text'
          );
        }

        return { to: contact.email, subject, body };
      }

      case 'draft_email': {
        const { contactId, subject, body } = parameters as {
          contactId: string;
          subject: string;
          body: string;
        };
        const contact = await contactRepository.findById(contactId);
        if (!contact || contact.organizationId !== context.organizationId) {
          throw new Error('Contact not found');
        }
        if (!contact.email) {
          throw new Error('Contact has no email address');
        }

        return {
          draft: true,
          to: contact.email,
          subject,
          body,
          message: 'Email drafted for review. Call confirm_send_email to send.',
        };
      }

      case 'confirm_send_email': {
        const { contactId, subject, body } = parameters as {
          contactId: string;
          subject: string;
          body: string;
        };
        const contact = await contactRepository.findById(contactId);
        if (!contact || contact.organizationId !== context.organizationId) {
          throw new Error('Contact not found');
        }
        if (!contact.email) {
          throw new Error('Contact has no email address');
        }

        const { emailService } = await import('../email/sendgrid.js');
        await emailService.send({
          to: contact.email,
          subject,
          html: body,
        });

        const { interactionService } =
          await import('../../modules/contacts/interaction.service.js');
        await interactionService.createInteraction(
          context.organizationId,
          contactId,
          {
            type: 'email' as const,
            subject: `AI sent: ${subject}`,
            description: body.substring(0, 500),
            occurredAt: new Date().toISOString(),
            metadata: {},
          },
          context.userId
        );

        const { eventBus } = await import('../events/bus.js');
        await eventBus.publish('ai.action_executed', {
          action: 'send_email',
          organizationId: context.organizationId,
          userId: context.userId,
          entityId: contactId,
        });

        return { sent: true, to: contact.email, subject };
      }

      case 'create_task': {
        const params = parameters as {
          title: string;
          description?: string;
          contactId?: string;
          priority?: string;
          dueDate?: string;
        };

        const { taskService } = await import('../../modules/tasks/service.js');
        const task = await taskService.createTask(
          context.organizationId,
          {
            title: params.title,
            description: params.description,
            contactId: params.contactId,
            priority: (params.priority ?? 'medium') as 'low' | 'medium' | 'high' | 'urgent',
            dueDate: params.dueDate,
            metadata: {},
            tags: [],
          },
          context.userId,
          'ai',
          `ai:${context.userId}`
        );

        return { created: true, taskId: task.id, title: task.title };
      }

      case 'create_segment': {
        const params = parameters as {
          name: string;
          description?: string;
          rules: { combinator: string; rules: any[] };
        };

        const { segmentService } = await import('../../modules/segments/service.js');
        const segment = await segmentService.createSegment(
          context.organizationId,
          {
            name: params.name,
            description: params.description,
            rules: params.rules as any,
            isDynamic: true,
          },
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

      case 'log_interaction': {
        const params = parameters as {
          contactId: string;
          type: string;
          subject: string;
          description?: string;
        };

        const contact = await contactRepository.findById(params.contactId);
        if (!contact || contact.organizationId !== context.organizationId) {
          throw new Error('Contact not found');
        }

        const { interactionService } =
          await import('../../modules/contacts/interaction.service.js');
        const interaction = await interactionService.createInteraction(
          context.organizationId,
          params.contactId,
          {
            type: params.type as 'email' | 'call' | 'meeting' | 'note' | 'task',
            subject: params.subject,
            description: params.description ?? undefined,
            occurredAt: new Date().toISOString(),
            metadata: {},
          },
          context.userId
        );

        return {
          logged: true,
          interactionId: interaction.id,
          type: params.type,
          subject: params.subject,
        };
      }

      case 'update_contact': {
        const params = parameters as {
          contactId: string;
          donorStatus?: string;
          tags?: string[];
          notes?: string;
          phone?: string;
        };

        const { contactService } = await import('../../modules/contacts/service.js');
        const updateData: Record<string, any> = {};
        if (params.donorStatus) updateData.donorStatus = params.donorStatus;
        if (params.tags) updateData.tags = params.tags;
        if (params.notes !== undefined) updateData.notes = params.notes;
        if (params.phone !== undefined) updateData.phone = params.phone;

        const updated = await contactService.updateContact(
          context.organizationId,
          params.contactId,
          updateData,
          context.userId
        );

        return { updated: true, contactId: updated.id, changes: Object.keys(updateData) };
      }

      case 'create_donation': {
        const params = parameters as {
          contactId: string;
          amount: number;
          campaignId?: string;
          notes?: string;
        };

        const contact = await contactRepository.findById(params.contactId);
        if (!contact || contact.organizationId !== context.organizationId) {
          throw new Error('Contact not found');
        }

        const donorName =
          [contact.firstName, contact.lastName].filter(Boolean).join(' ') || 'Unknown';

        const { donationService } = await import('../../modules/donations/service.js');
        const donation = await donationService.createDonation(
          context.organizationId,
          {
            donorName,
            amount: params.amount,
            date: new Date().toISOString(),
            paymentMethod: 'cash',
            campaign: params.campaignId,
            notes: params.notes,
          } as any,
          context.userId
        );

        return { created: true, donationId: donation.id, amount: params.amount, donorName };
      }

      case 'search_events': {
        const { query, status } = validatedParams as { query?: string; status?: string };
        const { eventRepository } =
          await import('../../modules/events/repositories/event.repository.js');
        let events: any[];
        if (query) {
          events = await eventRepository.search(context.organizationId, query);
        } else {
          events = await eventRepository.findWithAttendeeCount(context.organizationId, {
            status: status && status !== 'all' ? status : undefined,
          });
        }
        if (status && status !== 'all' && query) {
          events = events.filter((e: any) => e.status === status);
        }
        return events.slice(0, 10).map((e: any) => ({
          id: e.id,
          name: e.name,
          status: e.status,
          type: e.type,
          startDate: e.startDate ?? e.start_date,
          venueName: e.venueName ?? e.venue_name,
          isVirtual: e.isVirtual ?? e.is_virtual,
          attendeeCount: e.attendeeCount ?? e.attendee_count ?? 0,
          capacity: e.capacity,
        }));
      }

      case 'get_event_details': {
        const { eventId } = validatedParams as { eventId: string };
        const { eventService } = await import('../../modules/events/service.js');
        return eventService.getEventWithStats(context.organizationId, eventId);
      }

      case 'analyze_event': {
        const { eventId } = validatedParams as { eventId: string };
        const { eventService } = await import('../../modules/events/service.js');
        const event = await eventService.getEventWithStats(context.organizationId, eventId);

        const { eventAttendeeRepository } =
          await import('../../modules/events/repositories/event-attendee.repository.js');
        const { eventInvitationRepository } =
          await import('../../modules/events/repositories/event-invitation.repository.js');

        const [attendeesResult, invitationsResult] = await Promise.all([
          eventAttendeeRepository.findByEvent(eventId, { page: 1, limit: 500 }),
          eventInvitationRepository.findByEvent(eventId, { page: 1, limit: 500 }),
        ]);

        const attendees = (attendeesResult.data ?? attendeesResult).map((a: any) => ({
          id: a.id,
          firstName: a.firstName ?? a.first_name ?? '',
          lastName: a.lastName ?? a.last_name ?? '',
          email: a.email ?? '',
          status: a.status,
          registrationDate:
            a.registrationDate ?? a.registration_date ?? a.createdAt ?? a.created_at,
          checkInDate: a.checkInDate ?? a.check_in_date ?? null,
          ticketPrice: Number(a.ticketPrice ?? a.ticket_price ?? 0),
          contactId: a.contactId ?? a.contact_id ?? null,
        }));

        const invitations = (invitationsResult.data ?? invitationsResult).map((inv: any) => ({
          id: inv.id,
          email: inv.email ?? '',
          status: inv.status,
          sentAt: inv.sentAt ?? inv.sent_at ?? null,
          respondedAt: inv.respondedAt ?? inv.responded_at ?? null,
        }));

        const { analyzeEvent } = await import('../../modules/ai/event-nlp.js');

        const stats = event.stats ?? {};
        const analysis = analyzeEvent(
          {
            name: event.name,
            status: event.status,
            type: event.type ?? 'other',
            capacity: event.capacity ?? null,
            startDate: event.startDate ?? event.start_date ?? null,
            endDate: event.endDate ?? event.end_date ?? null,
            createdAt: event.createdAt ?? event.created_at,
            ticketRevenue: Number(stats.ticketRevenue ?? 0),
            ticketsSold: Number(stats.soldCount ?? 0),
            totalTicketCapacity: Number(stats.capacity ?? 0),
          },
          attendees,
          invitations
        );

        return { eventId, eventName: event.name, ...analysis };
      }

      default:
        throw new Error(`Unknown tool: ${toolName}`);
    }
  } catch (err) {
    const duration = Date.now() - startTime;
    logger.error(
      { err, toolName, duration, organizationId: context.organizationId },
      'Tool execution failed'
    );
    throw err;
  }
}
