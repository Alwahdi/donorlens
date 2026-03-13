import { FastifyInstance } from 'fastify';
import crypto from 'node:crypto';
import { z } from 'zod';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { sendSuccess, sendNotFound } from '../../infrastructure/http/response.js';
import { env } from '../../infrastructure/env.js';
import { logger } from '../../infrastructure/observability/index.js';
import * as service from './service.js';

const emailPreferencesSchema = z.object({
  donationReceipts: z.boolean().optional(),
  campaignUpdates: z.boolean().optional(),
  eventInvites: z.boolean().optional(),
  newsletters: z.boolean().optional(),
  frequency: z.string().max(50).optional(),
});

const publicEmailPreferencesSchema = emailPreferencesSchema.extend({
  unsubscribeAll: z.boolean().optional(),
});

export async function emailPreferenceRoutes(app: FastifyInstance) {
  // ── Authenticated routes ─────────────────────────────────────────────────

  app.get(
    '/api/email-preferences/suppressions',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const suppressions = await service.listSuppressions(organizationId);
      return sendSuccess(reply, suppressions);
    }
  );

  app.delete(
    '/api/email-preferences/suppressions/:email',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { email } = request.params as { email: string };
      const removed = await service.removeSuppression(organizationId, email);
      if (!removed) return sendNotFound(reply, 'Suppression not found');
      return sendSuccess(reply, { removed: true });
    }
  );

  app.get(
    '/api/email-preferences/:email',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { email } = request.params as { email: string };
      const prefs = await service.getPreferences(organizationId, email);
      const token = service.generatePreferenceToken(organizationId, email);
      return sendSuccess(reply, { ...prefs, token });
    }
  );

  app.put(
    '/api/email-preferences/:email',
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { email } = request.params as { email: string };
      const body = emailPreferencesSchema.parse(request.body);
      const prefs = await service.updatePreferences(organizationId, email, body);
      return sendSuccess(reply, prefs);
    }
  );

  // ── Public routes (token-based, no auth) ─────────────────────────────────

  app.get('/api/public/email-preferences/:token', async (request, reply) => {
    const { token } = request.params as { token: string };
    const payload = service.verifyPreferenceToken(token);
    if (!payload) {
      return reply.status(401).send({ error: 'Invalid or expired token' });
    }
    const prefs = await service.getPreferences(payload.orgId, payload.email);
    const suppressed = await service.isEmailSuppressed(payload.orgId, payload.email);
    return sendSuccess(reply, { ...prefs, suppressed });
  });

  app.put('/api/public/email-preferences/:token', async (request, reply) => {
    const { token } = request.params as { token: string };
    const payload = service.verifyPreferenceToken(token);
    if (!payload) {
      return reply.status(401).send({ error: 'Invalid or expired token' });
    }
    const body = publicEmailPreferencesSchema.parse(request.body);

    if (body.unsubscribeAll) {
      await service.suppressEmail(payload.orgId, payload.email, 'unsubscribe', 'preference_center');
      return sendSuccess(reply, { unsubscribed: true });
    }

    const prefs = await service.updatePreferences(payload.orgId, payload.email, body);
    return sendSuccess(reply, prefs);
  });

  // ── SendGrid webhook (raw body, no auth, no CSRF) ───────────────────────

  await app.register(async function sendgridBounceWebhookScope(scope) {
    scope.addContentTypeParser('application/json', { parseAs: 'buffer' }, (req, body, done) => {
      (req as any).rawBody = body;
      try {
        done(null, JSON.parse((body as Buffer).toString()));
      } catch (err: any) {
        done(err, undefined);
      }
    });

    scope.post('/api/webhooks/sendgrid', async (request, reply) => {
      const verificationKey = env.SENDGRID_WEBHOOK_VERIFICATION_KEY;

      if (verificationKey) {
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

      const events = request.body as SendGridWebhookEvent[];
      if (!Array.isArray(events)) {
        return reply.status(400).send({ error: 'Expected array of events' });
      }

      for (const event of events) {
        try {
          await processWebhookEvent(event);
        } catch (err) {
          logger.error(
            { err, event: event.event, email: event.email },
            'Error processing SendGrid bounce/complaint event'
          );
        }
      }

      return reply.status(200).send({ received: true });
    });
  });
}

// ── SendGrid Webhook Types & Helpers ─────────────────────────────────────────

interface SendGridWebhookEvent {
  event: string;
  email?: string;
  sg_message_id?: string;
  reason?: string;
  type?: string;
  timestamp?: number;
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

async function processWebhookEvent(event: SendGridWebhookEvent): Promise<void> {
  const email = event.email;
  if (!email) return;

  // Look up org from custom args or fall back to processing without org context
  const orgId = resolveOrgId(event);
  if (!orgId) {
    logger.debug({ email, event: event.event }, 'No org ID resolved for SendGrid event — skipping');
    return;
  }

  switch (event.event) {
    case 'bounce': {
      const isHard =
        event.type === 'bounce' &&
        (String(event.reason ?? '')
          .toLowerCase()
          .includes('invalid') ||
          String(event.reason ?? '')
            .toLowerCase()
            .includes('does not exist'));
      const reason = isHard ? 'hard_bounce' : 'soft_bounce';
      await service.suppressEmail(orgId, email, reason, 'sendgrid_webhook');
      break;
    }

    case 'dropped': {
      await service.suppressEmail(orgId, email, 'hard_bounce', 'sendgrid_webhook');
      break;
    }

    case 'spamreport': {
      await service.suppressEmail(orgId, email, 'complaint', 'sendgrid_webhook');
      break;
    }

    case 'unsubscribe':
    case 'group_unsubscribe': {
      await service.suppressEmail(orgId, email, 'unsubscribe', 'sendgrid_webhook');
      break;
    }

    default:
      logger.debug(
        { event: event.event, email },
        'Unhandled SendGrid event type in email-preferences'
      );
  }
}

function resolveOrgId(event: SendGridWebhookEvent): string | null {
  // SendGrid custom args can carry org_id
  const customArgs = (event as any).org_id || (event as any).organization_id;
  if (typeof customArgs === 'string' && customArgs.length > 0) return customArgs;

  // Check unique_args (SendGrid v3 custom args field)
  const uniqueArgs = (event as any).unique_args;
  if (uniqueArgs && typeof uniqueArgs === 'object') {
    const id = uniqueArgs.org_id || uniqueArgs.organization_id;
    if (typeof id === 'string' && id.length > 0) return id;
  }

  return null;
}
