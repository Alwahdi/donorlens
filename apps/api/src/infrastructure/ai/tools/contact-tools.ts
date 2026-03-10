import { z } from 'zod';
import type { AITool } from '../providers/anthropic.js';
import { anthropic } from '../providers/anthropic.js';
import { env } from '../../env.js';
import { logger } from '../../observability/logger.js';
import type { ToolContext, ToolModule } from './types.js';

const hasAnthropicKey = () =>
  Boolean(env.ANTHROPIC_API_KEY) && !env.ANTHROPIC_API_KEY!.includes('your-');

const uuidSchema = z.string().uuid('Invalid UUID format');

const SCHEMAS: Record<string, z.ZodSchema> = {
  search_contacts: z.object({
    query: z.string().min(1, 'Search query is required'),
    limit: z.number().int().min(1).max(100).default(10).optional(),
  }),
  get_contact_details: z.object({ contactId: uuidSchema }),
  create_contact: z.object({
    firstName: z.string().min(1, 'First name is required'),
    lastName: z.string().min(1, 'Last name is required'),
    email: z.string().email('Invalid email format'),
    phone: z.string().optional(),
    tags: z.array(z.string()).default([]),
  }),
  get_donor_insights: z.object({ contactId: uuidSchema }),
  segment_contacts: z.object({
    criteria: z.object({
      minDonationAmount: z.number().positive().optional(),
      maxDonationAmount: z.number().positive().optional(),
      donationFrequency: z.enum(['one-time', 'recurring', 'any']).optional(),
      lastDonationDays: z.number().int().positive().optional(),
      tags: z.array(z.string()).optional(),
    }),
  }),
  update_contact: z.object({
    contactId: uuidSchema,
    donorStatus: z.enum(['active', 'lapsed', 'prospect', 'inactive']).optional(),
    tags: z.array(z.string()).optional(),
    notes: z.string().optional(),
    phone: z.string().optional(),
  }),
  log_interaction: z.object({
    contactId: uuidSchema,
    type: z.enum(['call', 'meeting', 'email', 'note', 'other']),
    subject: z.string().min(1, 'Subject is required'),
    description: z.string().optional(),
  }),
};

const TOOL_NAMES = Object.keys(SCHEMAS);

const TOOLS: AITool[] = [
  {
    name: 'search_contacts',
    description:
      'Search for contacts by name, email, or tags. Returns a list of matching contacts with basic info.',
    input_schema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search query (name, email, or keywords)' },
        limit: { type: 'number', description: 'Maximum number of results (default: 10)' },
      },
      required: ['query'],
    },
  },
  {
    name: 'get_contact_details',
    description: 'Get full details for a specific contact by their UUID.',
    input_schema: {
      type: 'object',
      properties: { contactId: { type: 'string', description: 'The UUID of the contact' } },
      required: ['contactId'],
    },
  },
  {
    name: 'create_contact',
    description: 'Create a new contact record. IMPORTANT: Confirm details with the user first.',
    input_schema: {
      type: 'object',
      properties: {
        firstName: { type: 'string' },
        lastName: { type: 'string' },
        email: { type: 'string' },
        phone: { type: 'string' },
        tags: { type: 'array', items: { type: 'string' } },
      },
      required: ['firstName', 'lastName', 'email'],
    },
  },
  {
    name: 'get_donor_insights',
    description:
      "Analyze a donor's giving patterns, engagement level, and predicted next donation using AI.",
    input_schema: {
      type: 'object',
      properties: { contactId: { type: 'string', description: 'Contact UUID' } },
      required: ['contactId'],
    },
  },
  {
    name: 'segment_contacts',
    description:
      'Filter contacts by criteria to preview a segment. Does NOT save — use create_segment to persist.',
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
    name: 'update_contact',
    description: "Update a contact's donor status, tags, notes, or phone. Confirm changes first.",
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
    name: 'log_interaction',
    description: 'Log a call, meeting, email, note, or other interaction on a contact record.',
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
];

async function execute(
  toolName: string,
  params: Record<string, unknown>,
  context: ToolContext
): Promise<unknown> {
  const { contactRepository } =
    await import('../../../modules/contacts/repositories/contact.repository.js');

  switch (toolName) {
    case 'search_contacts': {
      const { query, limit = 10 } = params as { query: string; limit?: number };
      const { data } = await contactRepository.findPaginated(context.organizationId, {
        search: query,
        limit: Math.min(limit, 20),
        page: 1,
      });
      return data;
    }

    case 'get_contact_details': {
      const { contactId } = params as { contactId: string };
      const contact = await contactRepository.findById(contactId);
      if (!contact || contact.organizationId !== context.organizationId) {
        throw new Error('Contact not found');
      }
      return contact;
    }

    case 'create_contact': {
      const data = params as {
        firstName: string;
        lastName: string;
        email: string;
        phone?: string;
        tags?: string[];
      };
      return contactRepository.create(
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
    }

    case 'get_donor_insights': {
      const { contactId } = params as { contactId: string };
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
            recommendations: ['Configure ANTHROPIC_API_KEY to enable AI-powered insights'],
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
        logger.warn({ textLength: insightsText.length }, 'Failed to parse insights JSON');
        insights = { raw: insightsText };
      }

      return { contact, insights };
    }

    case 'segment_contacts': {
      const { criteria } = params as { criteria: Record<string, unknown> };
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
        contacts = contacts.filter((c) => c.lastGiftDate && new Date(c.lastGiftDate) >= cutoff);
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

    case 'update_contact': {
      const p = params as {
        contactId: string;
        donorStatus?: string;
        tags?: string[];
        notes?: string;
        phone?: string;
      };

      const { contactService } = await import('../../../modules/contacts/service.js');
      const updateData: Record<string, any> = {};
      if (p.donorStatus) updateData.donorStatus = p.donorStatus;
      if (p.tags) updateData.tags = p.tags;
      if (p.notes !== undefined) updateData.notes = p.notes;
      if (p.phone !== undefined) updateData.phone = p.phone;

      const updated = await contactService.updateContact(
        context.organizationId,
        p.contactId,
        updateData,
        context.userId
      );
      return { updated: true, contactId: updated.id, changes: Object.keys(updateData) };
    }

    case 'log_interaction': {
      const p = params as {
        contactId: string;
        type: string;
        subject: string;
        description?: string;
      };

      const contact = await contactRepository.findById(p.contactId);
      if (!contact || contact.organizationId !== context.organizationId) {
        throw new Error('Contact not found');
      }

      const { interactionService } =
        await import('../../../modules/contacts/interaction.service.js');
      const interaction = await interactionService.createInteraction(
        context.organizationId,
        p.contactId,
        {
          type: p.type as 'email' | 'call' | 'meeting' | 'note' | 'task',
          subject: p.subject,
          description: p.description ?? undefined,
          occurredAt: new Date().toISOString(),
          metadata: {},
        },
        context.userId
      );

      return { logged: true, interactionId: interaction.id, type: p.type, subject: p.subject };
    }

    default:
      throw new Error(`Unknown contact tool: ${toolName}`);
  }
}

export const contactTools: ToolModule = {
  tools: TOOLS,
  execute,
  handles: (name: string) => TOOL_NAMES.includes(name),
};
