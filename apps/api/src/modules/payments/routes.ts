import type { FastifyInstance } from 'fastify';
import { requireAuth, requirePermission } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { requireVerifiedOrg } from '../../infrastructure/auth/verified-org.middleware.js';
import { Permission } from '../../infrastructure/auth/permissions.js';
import {
  sendSuccess,
  sendCreated,
  sendPaginated,
  calculatePaginationMeta,
} from '../../infrastructure/http/response.js';
import { auditLog } from '../../infrastructure/audit/middleware.js';
import { requireIdempotencyKey } from '../../infrastructure/http/idempotency.js';
import { paymentService } from './service.js';
import { handleStripeWebhook } from './webhook.js';
import {
  createDonationPaymentIntentSchema,
  createTicketPaymentIntentSchema,
  refundSchema,
  connectOnboardingSchema,
  subscriptionSchema,
  createSetupIntentSchema,
  savePaymentMethodSchema,
  setDefaultPaymentMethodSchema,
  billingPortalSchema,
} from './validation.js';

export async function paymentRoutes(app: FastifyInstance) {
  // ── Stripe Webhook (raw body, no auth, no CSRF) ───────────────────────────
  // Scoped plugin so content-type parser only affects this route
  await app.register(async function webhookScope(scope) {
    scope.addContentTypeParser('application/json', { parseAs: 'buffer' }, (req, body, done) => {
      (req as any).rawBody = body;
      try {
        done(null, JSON.parse((body as Buffer).toString()));
      } catch (err: any) {
        done(err, undefined);
      }
    });

    scope.post('/api/payments/webhook', handleStripeWebhook);
  });

  // ── Stripe Connect Onboarding ─────────────────────────────────────────────

  app.get(
    '/api/payments/connect/status',
    {
      preHandler: [requireAuth, requireTenantContext()],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const status = await paymentService.getConnectAccountStatus(organizationId);
      return sendSuccess(reply, status);
    }
  );

  app.post(
    '/api/payments/connect/onboard',
    {
      preHandler: [requireAuth, requireTenantContext(), auditLog('stripe_connect', 'create')],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const body = connectOnboardingSchema.parse(request.body);
      const url = await paymentService.createConnectOnboardingLink(
        organizationId,
        body.returnUrl,
        body.refreshUrl
      );
      return sendSuccess(reply, { url });
    }
  );

  // ── Donation Payment Intents ───────────────────────────────────────────────

  app.post(
    '/api/payments/donation-intent',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requireVerifiedOrg,
        requirePermission(Permission.DONATION_CREATE),
        requireIdempotencyKey(),
        auditLog('payment_intent', 'create'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const body = createDonationPaymentIntentSchema.parse(request.body);

      const result = await paymentService.createDonationPaymentIntent({
        organizationId,
        donationId: body.donationId,
        amountCents: body.amountCents,
        donorEmail: body.donorEmail,
        donorName: body.donorName,
        campaignId: body.campaignId,
        isRecurring: body.isRecurring,
        recurringFrequency: body.recurringFrequency,
        paymentMethodTypes: body.paymentMethodTypes,
      });

      return sendCreated(reply, result);
    }
  );

  // ── Ticket Payment Intents ─────────────────────────────────────────────────

  app.post(
    '/api/payments/ticket-intent',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requireVerifiedOrg,
        requireIdempotencyKey(),
        auditLog('event_ticket', 'create'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const body = createTicketPaymentIntentSchema.parse(request.body);

      const result = await paymentService.createTicketPaymentIntent({
        organizationId,
        ...body,
      });

      return sendCreated(reply, result);
    }
  );

  // ── Refunds ────────────────────────────────────────────────────────────────

  app.post(
    '/api/payments/refund',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requireVerifiedOrg,
        requirePermission(Permission.DONATION_REFUND),
        auditLog('payment_record', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const body = refundSchema.parse(request.body);
      const record = await paymentService.refundPayment({ ...body, organizationId });
      return sendSuccess(reply, record);
    }
  );

  // ── Payment History ────────────────────────────────────────────────────────

  app.get(
    '/api/payments',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.DONATION_READ),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { page = 1, limit = 20 } = request.query as any;

      const { data, total } = await paymentService.listPayments(
        organizationId,
        Number(page),
        Number(limit)
      );

      return sendPaginated(
        reply,
        data,
        calculatePaginationMeta(Number(page), Number(limit), total)
      );
    }
  );

  app.get(
    '/api/payments/:id',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.DONATION_READ),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const record = await paymentService.getPayment(id, organizationId);
      return sendSuccess(reply, record);
    }
  );

  // ── Cancel Recurring Donation ─────────────────────────────────────────────

  app.delete(
    '/api/payments/recurring/:subscriptionId',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requireVerifiedOrg,
        requirePermission(Permission.DONATION_DELETE),
        auditLog('donation_subscription', 'delete'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { subscriptionId } = request.params as { subscriptionId: string };
      await paymentService.cancelRecurringDonation(organizationId, subscriptionId);
      return reply.code(204).send();
    }
  );

  // ── Saved Payment Methods ──────────────────────────────────────────────────

  app.post(
    '/api/payment-methods/setup-intent',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.DONATION_CREATE),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const body = createSetupIntentSchema.parse(request.body);
      const result = await paymentService.createSetupIntent(
        organizationId,
        body.contactId,
        body.contactEmail,
        body.contactName
      );
      return sendSuccess(reply, result);
    }
  );

  app.post(
    '/api/payment-methods',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.DONATION_CREATE),
        auditLog('payment_method', 'create'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const body = savePaymentMethodSchema.parse(request.body);
      const saved = await paymentService.savePaymentMethodFromStripe(
        organizationId,
        body.contactId,
        body.stripePaymentMethodId
      );
      return sendCreated(reply, saved);
    }
  );

  app.get(
    '/api/payment-methods/:contactId',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.DONATION_READ),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { contactId } = request.params as { contactId: string };
      const methods = await paymentService.listSavedPaymentMethods(organizationId, contactId);
      return sendSuccess(reply, methods);
    }
  );

  app.delete(
    '/api/payment-methods/:id',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.DONATION_DELETE),
        auditLog('payment_method', 'delete'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      await paymentService.deleteSavedPaymentMethod(id, organizationId);
      return reply.code(204).send();
    }
  );

  app.patch(
    '/api/payment-methods/:id/set-default',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.DONATION_CREATE),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const body = setDefaultPaymentMethodSchema.parse(request.body);
      await paymentService.setDefaultPaymentMethod(id, organizationId, body.contactId);
      return sendSuccess(reply, { ok: true });
    }
  );

  // ── Subscriptions / Billing ────────────────────────────────────────────────

  app.get(
    '/api/billing/subscription',
    {
      preHandler: [requireAuth, requireTenantContext()],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const user = (request as any).user;
      const sub = await paymentService.getOrCreateSubscription(organizationId, user?.email ?? '');
      return sendSuccess(reply, sub);
    }
  );

  app.post(
    '/api/billing/checkout',
    {
      preHandler: [requireAuth, requireTenantContext(), auditLog('subscription', 'create')],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const user = (request as any).user;
      const body = subscriptionSchema.parse(request.body);

      const url = await paymentService.createSubscriptionCheckout(
        organizationId,
        user?.email ?? '',
        body.plan,
        body.successUrl,
        body.cancelUrl
      );

      return sendSuccess(reply, { url });
    }
  );

  app.post(
    '/api/billing/portal',
    {
      preHandler: [requireAuth, requireTenantContext()],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { returnUrl } = billingPortalSchema.parse(request.body);
      const url = await paymentService.createCustomerPortalSession(organizationId, returnUrl);
      return sendSuccess(reply, { url });
    }
  );
}
