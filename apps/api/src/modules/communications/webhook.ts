import type { FastifyRequest, FastifyReply } from 'fastify';
import crypto from 'node:crypto';
import { env } from '../../infrastructure/env.js';
import { campaignSendRepository } from './repositories/campaign-send.repository.js';
import { emailCampaignRepository } from './repositories/email-campaign.repository.js';
import { communicationPrefsRepository } from './repositories/communication-prefs.repository.js';
import { suppressionRepository } from './repositories/suppression.repository.js';
import { logger } from '../../infrastructure/observability/index.js';
import type { CampaignSendStatus } from './types.js';

interface SendGridEvent {
  event: string;
  sg_message_id?: string;
  email?: string;
  timestamp?: number;
  reason?: string;
  type?: string;
  url?: string;
  [key: string]: unknown;
}

function verifySendGridSignature(
  publicKey: string,
  payload: string,
  signature: string,
  timestamp: string
): boolean {
  try {
    const timestampedPayload = timestamp + payload;
    const decodedKey = Buffer.from(publicKey, 'base64');
    const verifier = crypto.createVerify('sha256');
    verifier.update(timestampedPayload);
    return verifier.verify(
      { key: decodedKey, format: 'der', type: 'spki' },
      Buffer.from(signature, 'base64')
    );
  } catch {
    return false;
  }
}

export async function handleSendGridWebhook(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const verificationKey = env.SENDGRID_WEBHOOK_VERIFICATION_KEY;

  if (!verificationKey) {
    logger.error('SENDGRID_WEBHOOK_VERIFICATION_KEY not configured — rejecting webhook');
    return reply.status(503).send({ error: 'Webhook verification not configured' });
  }

  {
    const signature = request.headers['x-twilio-email-event-webhook-signature'] as string;
    const timestamp = request.headers['x-twilio-email-event-webhook-timestamp'] as string;

    if (!signature || !timestamp) {
      return reply.status(401).send({ error: 'Missing signature headers' });
    }

    const rawBody = (request as any).rawBody as Buffer | string;
    const bodyString = typeof rawBody === 'string' ? rawBody : rawBody.toString('utf-8');

    if (!verifySendGridSignature(verificationKey, bodyString, signature, timestamp)) {
      logger.warn('SendGrid webhook signature verification failed');
      return reply.status(401).send({ error: 'Invalid signature' });
    }
  }

  const events = request.body as SendGridEvent[];
  if (!Array.isArray(events)) {
    return reply.status(400).send({ error: 'Expected array of events' });
  }

  for (const event of events) {
    try {
      await processEvent(event);
    } catch (err) {
      logger.error({ err, event: event.event, messageId: event.sg_message_id }, 'Error processing SendGrid event');
    }
  }

  return reply.status(200).send({ received: true });
}

async function processEvent(event: SendGridEvent): Promise<void> {
  const messageId = event.sg_message_id?.split('.')[0];
  if (!messageId) return;

  const send = await campaignSendRepository.findBySendGridId(messageId);
  if (!send) {
    logger.debug({ messageId, event: event.event }, 'No campaign send found for SendGrid message');
    return;
  }

  const campaignId = send.campaignId ?? send.campaign_id;
  const contactId = send.contactId ?? send.contact_id;

  switch (event.event) {
    case 'delivered': {
      await campaignSendRepository.updateStatus(send.id, 'delivered');
      await incrementCampaignStat(campaignId, 'sent_count');
      break;
    }

    case 'open': {
      await campaignSendRepository.updateStatus(send.id, 'opened', {
        opened_at: event.timestamp ? new Date(event.timestamp * 1000) : new Date(),
      });
      await incrementCampaignStat(campaignId, 'open_count');
      break;
    }

    case 'click': {
      await campaignSendRepository.updateStatus(send.id, 'clicked', {
        clicked_at: event.timestamp ? new Date(event.timestamp * 1000) : new Date(),
      });
      await incrementCampaignStat(campaignId, 'click_count');
      break;
    }

    case 'bounce':
    case 'dropped': {
      await campaignSendRepository.updateStatus(send.id, 'bounced', {
        bounced_at: event.timestamp ? new Date(event.timestamp * 1000) : new Date(),
      });
      await incrementCampaignStat(campaignId, 'bounce_count');

      if (event.email) {
        const campaign = await emailCampaignRepository.findById(campaignId);
        const orgId = campaign?.organizationId ?? campaign?.organization_id;
        if (orgId) {
          const isHardBounce =
            event.event === 'dropped' ||
            (event.type === 'bounce' && String(event.reason ?? '').toLowerCase().includes('invalid'));

          if (isHardBounce) {
            await suppressionRepository.suppress(orgId, {
              email: event.email,
              reason: 'hard_bounce',
              source: `sendgrid:${event.event}`,
            });
          } else {
            const existing = await suppressionRepository.findByEmail(orgId, event.email);
            if (existing) {
              const newCount = (existing.bounceCount ?? (existing as any).bounce_count ?? 0) + 1;
              await suppressionRepository.suppress(orgId, {
                email: event.email,
                reason: newCount >= 3 ? 'soft_bounce' : existing.reason,
                source: `sendgrid:${event.event}`,
              });
            } else {
              await suppressionRepository.suppress(orgId, {
                email: event.email,
                reason: 'soft_bounce',
                source: `sendgrid:${event.event}`,
              });
              // First soft bounce: only track, don't suppress yet.
              // suppress() creates the record with bounce_count=1.
              // On 3rd bounce the upsert increments to 3 and reason stays soft_bounce.
            }
          }
        }
      }
      break;
    }

    case 'spamreport': {
      await campaignSendRepository.updateStatus(send.id, 'unsubscribed');
      await incrementCampaignStat(campaignId, 'unsubscribe_count');

      const campaign = await emailCampaignRepository.findById(campaignId);
      const orgId = campaign?.organizationId ?? campaign?.organization_id;
      if (orgId) {
        if (contactId) {
          await communicationPrefsRepository.upsertOptOut(orgId, contactId, true);
        }
        if (event.email) {
          await suppressionRepository.suppress(orgId, {
            email: event.email,
            reason: 'spam_complaint',
            source: 'sendgrid:spamreport',
          });
        }
      }
      break;
    }

    case 'unsubscribe':
    case 'group_unsubscribe': {
      await campaignSendRepository.updateStatus(send.id, 'unsubscribed');
      await incrementCampaignStat(campaignId, 'unsubscribe_count');

      const campaign = await emailCampaignRepository.findById(campaignId);
      const orgId = campaign?.organizationId ?? campaign?.organization_id;
      if (orgId) {
        if (contactId) {
          await communicationPrefsRepository.upsertOptOut(orgId, contactId, true);
        }
        if (event.email) {
          await suppressionRepository.suppress(orgId, {
            email: event.email,
            reason: 'unsubscribe',
            source: `sendgrid:${event.event}`,
          });
        }
      }
      break;
    }

    default:
      logger.debug({ event: event.event, messageId }, 'Unhandled SendGrid event type');
  }
}

async function incrementCampaignStat(
  campaignId: string,
  field: 'sent_count' | 'open_count' | 'click_count' | 'bounce_count' | 'unsubscribe_count'
): Promise<void> {
  const { db } = await import('../../infrastructure/database/kysely.js');
  await db
    .updateTable('email_campaigns' as any)
    .set((eb: any) => ({ [field]: eb(field, '+', 1) }))
    .where('id', '=', campaignId)
    .execute();
}
