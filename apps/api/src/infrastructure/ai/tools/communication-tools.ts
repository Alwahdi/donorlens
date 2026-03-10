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
  draft_email: z.object({
    contactId: uuidSchema,
    subject: z.string().min(1, 'Subject is required'),
    body: z.string().min(1, 'Body is required'),
  }),
  draft_personalized_email: z.object({
    contactId: uuidSchema,
    purpose: z.enum(['thank_you', 'follow_up', 'campaign_invite', 're_engagement']),
    campaignId: uuidSchema.optional(),
  }),
  confirm_send_email: z.object({
    contactId: uuidSchema,
    subject: z.string().min(1, 'Subject is required'),
    body: z.string().min(1, 'Body is required'),
  }),
};

const TOOL_NAMES = Object.keys(SCHEMAS);

const TOOLS: AITool[] = [
  {
    name: 'draft_personalized_email',
    description:
      'Generate an AI-personalized email draft. Returns subject and body for review — NOT sent.',
    input_schema: {
      type: 'object',
      properties: {
        contactId: { type: 'string', description: 'Contact UUID' },
        purpose: {
          type: 'string',
          enum: ['thank_you', 'follow_up', 'campaign_invite', 're_engagement'],
        },
        campaignId: { type: 'string', description: 'Optional campaign UUID if related' },
      },
      required: ['contactId', 'purpose'],
    },
  },
  {
    name: 'draft_email',
    description:
      'Create an email draft with specific subject and body. Returns a preview — NOT sent.',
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
    description: 'Send a previously drafted email. CRITICAL: ONLY after user explicitly confirms.',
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
];

async function execute(
  toolName: string,
  params: Record<string, unknown>,
  context: ToolContext
): Promise<unknown> {
  const { contactRepository } =
    await import('../../../modules/contacts/repositories/contact.repository.js');

  switch (toolName) {
    case 'draft_personalized_email': {
      const { contactId, purpose, campaignId } = params as {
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
          thank_you: 'Thank you for your generous support!',
          follow_up: 'We wanted to follow up on your recent engagement.',
          campaign_invite: "We have an exciting campaign we'd love you to be part of.",
          re_engagement: 'We miss you and would love to reconnect!',
        };
        return {
          to: contact.email,
          subject: purpose.replace(/_/g, ' '),
          body: `Dear ${firstName},\n\n${purposeMap[purpose] ?? 'Thank you for your support.'}\n\nBest regards`,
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
        logger.warn({ err, textLength: emailText.length }, 'Failed to parse email JSON');
      }

      return { to: contact.email, subject, body };
    }

    case 'draft_email': {
      const { contactId, subject, body } = params as {
        contactId: string;
        subject: string;
        body: string;
      };
      const contact = await contactRepository.findById(contactId);
      if (!contact || contact.organizationId !== context.organizationId) {
        throw new Error('Contact not found');
      }
      if (!contact.email) throw new Error('Contact has no email address');

      return {
        draft: true,
        to: contact.email,
        subject,
        body,
        message: 'Email drafted for review. Call confirm_send_email to send.',
      };
    }

    case 'confirm_send_email': {
      const { contactId, subject, body } = params as {
        contactId: string;
        subject: string;
        body: string;
      };
      const contact = await contactRepository.findById(contactId);
      if (!contact || contact.organizationId !== context.organizationId) {
        throw new Error('Contact not found');
      }
      if (!contact.email) throw new Error('Contact has no email address');

      const { emailService } = await import('../../email/sendgrid.js');
      await emailService.send({ to: contact.email, subject, html: body });

      const { interactionService } =
        await import('../../../modules/contacts/interaction.service.js');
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

      const { eventBus } = await import('../../events/bus.js');
      await eventBus.publish('ai.action_executed', {
        action: 'send_email',
        organizationId: context.organizationId,
        userId: context.userId,
        entityId: contactId,
      });

      return { sent: true, to: contact.email, subject };
    }

    default:
      throw new Error(`Unknown communication tool: ${toolName}`);
  }
}

export const communicationTools: ToolModule = {
  tools: TOOLS,
  execute,
  handles: (name: string) => TOOL_NAMES.includes(name),
};
