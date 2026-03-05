/**
 * AI Agent Tools
 *
 * Function definitions for Claude to call
 */

import type { AITool } from './providers/anthropic.js';
import { anthropic } from './providers/anthropic.js';
import { env } from '../env.js';
import { logger } from '../observability/logger.js';

const hasAnthropicKey = () =>
  Boolean(env.ANTHROPIC_API_KEY) && !env.ANTHROPIC_API_KEY!.includes('your-');

// =============================================================================
// CRM Tools for AI Agent
// =============================================================================

export const CRM_TOOLS: AITool[] = [
  {
    name: 'search_contacts',
    description:
      'Search for contacts in the CRM by name, email, or tags. Returns contact details including donation history.',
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
      'Get full details for a specific contact including donation history, engagement score, and communication preferences.',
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
    description: 'Create a new contact in the CRM.',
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
    description: 'Get donation statistics for an organization, campaign, or contact.',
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
    description: 'Search active or past fundraising campaigns.',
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
      'Get AI-powered insights about a donor including giving patterns, engagement trends, and predicted next donation.',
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
      'Create a smart segment of contacts based on criteria like donation amount, frequency, engagement, or custom filters.',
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
      'Generate a personalized email draft for a contact based on their donation history and engagement.',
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
      'Draft an email to a contact for human review. Returns a preview — the email is NOT sent. Use confirm_send_email to actually send after approval.',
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
      'Actually send a previously drafted email. Only call this after the user has reviewed and approved the draft.',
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
      'Create a follow-up task for a team member. Use this to schedule reminders, follow-ups, or action items related to donors.',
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
      'Create a saved smart segment from filter rules. Segments can be used for email campaigns and targeted outreach.',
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
      'Log a call, meeting, note, or other interaction on a contact record.',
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
      'Update a donor\'s tags, notes, status, or phone number.',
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
    name: 'create_donation',
    description:
      'Record a manual or offline donation for a contact.',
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
  const { contactRepository } =
    await import('../../modules/contacts/repositories/contact.repository.js');
  const { campaignRepository } =
    await import('../../modules/campaigns/repositories/campaign.repository.js');
  const { donationRepository } =
    await import('../../modules/donations/repositories/donation.repository.js');

  switch (toolName) {
    case 'search_contacts': {
      const { query, limit = 10 } = parameters as { query: string; limit?: number };
      const { data } = await contactRepository.findPaginated(context.organizationId, {
        search: query,
        limit: Math.min(limit, 20),
        page: 1,
      });
      return data;
    }

    case 'get_contact_details': {
      const { contactId } = parameters as { contactId: string };
      const contact = await contactRepository.findById(contactId);
      if (!contact || contact.organizationId !== context.organizationId) {
        throw new Error('Contact not found');
      }
      return contact;
    }

    case 'create_contact': {
      const data = parameters as any;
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
      const stats = await donationRepository.findByOrganization(context.organizationId);
      const total = stats.reduce((sum, d) => sum + Number(d.amount), 0);
      return { total, count: stats.length, donations: stats.slice(0, 10) };
    }

    case 'search_campaigns': {
      const { query } = parameters as { query?: string };
      let campaigns = await campaignRepository.findByOrganization(context.organizationId);
      if (query) {
        campaigns = campaigns.filter((c) => c.name.toLowerCase().includes(query.toLowerCase()));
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
            recommendations: ['Configure ANTHROPIC_API_KEY in .env to enable AI-powered insights'],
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
        logger.warn({ textLength: insightsText.length }, 'Failed to parse insights JSON, using raw text');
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
        logger.warn({ err, textLength: emailText.length }, 'Failed to parse email JSON, using raw text');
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

      const { interactionService } = await import('../../modules/contacts/interaction.service.js');
      await interactionService.createInteraction(
        context.organizationId,
        contactId,
        {
          type: 'email',
          subject: `AI sent: ${subject}`,
          description: body.substring(0, 500),
          occurredAt: new Date().toISOString(),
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
          priority: (params.priority as any) ?? 'medium',
          dueDate: params.dueDate,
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

      return { created: true, segmentId: segment.id, name: segment.name, contactCount: segment.contactCount };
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

      const { interactionService } = await import('../../modules/contacts/interaction.service.js');
      const interaction = await interactionService.createInteraction(
        context.organizationId,
        params.contactId,
        {
          type: params.type,
          subject: params.subject,
          description: params.description ?? null,
          occurredAt: new Date().toISOString(),
        },
        context.userId
      );

      return { logged: true, interactionId: interaction.id, type: params.type, subject: params.subject };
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

      const donorName = [contact.firstName, contact.lastName].filter(Boolean).join(' ') || 'Unknown';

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

    default:
      throw new Error(`Unknown tool: ${toolName}`);
  }
}
