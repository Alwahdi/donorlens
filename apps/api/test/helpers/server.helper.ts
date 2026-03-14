/**
 * Test Server Helper
 *
 * Builds isolated Fastify apps for inject()-based integration tests.
 *
 * buildTestApp()     — mocked services, no real DB/Redis (fast, for route contract tests)
 * buildRealTestApp() — real services hitting real test DB/Redis (for real integration tests)
 */

import Fastify, { FastifyInstance } from 'fastify';
import {
  createAuthMiddleware,
  initOrgValidation,
} from '../../src/infrastructure/auth/middleware.js';
import { DomainError } from '../../src/infrastructure/errors/index.js';
import { contactRoutes } from '../../src/modules/contacts/routes.js';
import { donationRoutes } from '../../src/modules/donations/routes.js';
import { campaignRoutes } from '../../src/modules/campaigns/routes.js';
import { organizationRoutes } from '../../src/modules/organizations/routes.js';
import { onboardingRoutes } from '../../src/modules/onboarding/routes.js';
import { eventRoutes } from '../../src/modules/events/routes.js';
import { paymentRoutes } from '../../src/modules/payments/routes.js';
import { taskRoutes } from '../../src/modules/tasks/routes.js';
import { segmentRoutes } from '../../src/modules/segments/routes.js';
import { insightRoutes } from '../../src/modules/insights/routes.js';
import { workflowRoutes } from '../../src/modules/workflows/routes.js';
import { communicationRoutes } from '../../src/modules/communications/routes.js';
import { dashboardLayoutRoutes } from '../../src/modules/dashboard-layout/routes.js';
import { offlinePaymentRoutes } from '../../src/modules/offline-payments/routes.js';
import { publicFormRoutes } from '../../src/modules/forms/public-routes.js';
import { TEST_JWT_SECRET, TEST_JWT_ISSUER } from './auth.helper.js';

const PUBLIC_PATHS = [
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/refresh',
  '/api/payments/webhook',
  '/api/communications/webhook/sendgrid',
  '/public/campaigns/*',
  '/public/events/*',
  '/public/forms/*',
  '/public/donor-portal/*',
  '/public/pledge-portal/*',
  '/public/matching-gifts/*',
  '/api/early-access',
  '/api/public/email-preferences/*',
  '/api/webhooks/sendgrid',
  '/api/sso/login',
  '/api/sso/callback',
  '/api/sso/saml/login',
  '/api/sso/saml/acs',
  '/api/sso/saml/metadata',
  '/api/sso/metadata',
  '/api/sso/oidc/login',
  '/api/sso/oidc/callback',
  '/health/live',
  '/health/ready',
];

function setErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler((error, _request, reply) => {
    if (DomainError.isDomainError(error)) {
      const de = error as DomainError;
      return reply.status(de.statusCode).send(de.toResponse());
    }
    if (error.name === 'ZodError' || (error as any).issues) {
      return reply.status(422).send({
        error: {
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
          issues: (error as any).issues,
        },
      });
    }
    const statusCode = (error as any).statusCode;
    if (statusCode && statusCode >= 400 && statusCode < 500) {
      return reply
        .status(statusCode)
        .send({ error: { message: error.message, code: 'HTTP_ERROR' } });
    }
    return reply.status(500).send({ error: { message: error.message, code: 'INTERNAL_ERROR' } });
  });
}

/**
 * Build test app with MOCKED services (no real DB).
 * Used by existing *.routes.test.ts files via vi.mock().
 */
export async function buildTestApp(): Promise<FastifyInstance> {
  const app = Fastify({ logger: false });

  app.addHook(
    'onRequest',
    createAuthMiddleware({
      secret: TEST_JWT_SECRET,
      issuer: TEST_JWT_ISSUER,
      publicPaths: PUBLIC_PATHS,
    })
  );

  setErrorHandler(app);

  await app.register(contactRoutes);
  await app.register(donationRoutes);
  await app.register(campaignRoutes);
  await app.register(organizationRoutes);
  await app.register(onboardingRoutes);
  await app.register(eventRoutes);
  await app.register(paymentRoutes);
  await app.register(taskRoutes);
  await app.register(segmentRoutes);
  await app.register(insightRoutes);
  await app.register(workflowRoutes);
  await app.register(communicationRoutes);
  await app.register(dashboardLayoutRoutes);
  await app.register(offlinePaymentRoutes);
  await app.register(publicFormRoutes);

  await app.ready();
  return app;
}

/**
 * Build test app with REAL services hitting the test Docker DB/Redis.
 * No vi.mock() — routes use real module-level service singletons, real tenant context, real audit.
 *
 * Auth still uses HS256 test tokens (not Supabase) for controllability.
 * Requires: seeded org + user + membership in the test DB before making requests.
 */
export async function buildRealTestApp(): Promise<FastifyInstance> {
  const { pool } = await import('../../src/infrastructure/database/client.js');

  // Initialize org membership validation with real DB pool (no Redis in tests)
  initOrgValidation(null, pool);

  const app = Fastify({ logger: false });

  app.addHook(
    'onRequest',
    createAuthMiddleware({
      secret: TEST_JWT_SECRET,
      issuer: TEST_JWT_ISSUER,
      publicPaths: PUBLIC_PATHS,
    })
  );

  setErrorHandler(app);

  // Register all domain routes — these use real module-level service singletons
  // that connect to the test DB via DATABASE_URL from .env.test
  await app.register(contactRoutes);
  await app.register(donationRoutes);
  await app.register(campaignRoutes);
  await app.register(organizationRoutes);
  await app.register(onboardingRoutes);
  await app.register(eventRoutes);
  await app.register(paymentRoutes);
  await app.register(taskRoutes);
  await app.register(segmentRoutes);
  await app.register(insightRoutes);
  await app.register(workflowRoutes);
  await app.register(communicationRoutes);
  await app.register(dashboardLayoutRoutes);
  await app.register(offlinePaymentRoutes);

  // New modules
  const tryRegister = async (importer: () => Promise<any>, prop: string) => {
    try {
      const mod = await importer();
      await app.register(mod[prop]);
    } catch {
      // Module may have unavailable dependencies in test
    }
  };

  await tryRegister(() => import('../../src/modules/api-keys/routes.js'), 'apiKeyRoutes');
  await tryRegister(() => import('../../src/modules/webhooks/routes.js'), 'webhookRoutes');
  await tryRegister(() => import('../../src/modules/sso/routes.js'), 'ssoRoutes');
  await tryRegister(() => import('../../src/modules/sessions/routes.js'), 'activeSessionRoutes');
  await tryRegister(() => import('../../src/modules/audit/routes.js'), 'auditLogRoutes');
  await tryRegister(() => import('../../src/modules/forms/routes.js'), 'formRoutes');
  await tryRegister(() => import('../../src/modules/forms/public-routes.js'), 'publicFormRoutes');
  await tryRegister(() => import('../../src/modules/pledges/routes.js'), 'pledgeRoutes');
  await tryRegister(
    () => import('../../src/modules/pledges/public-routes.js'),
    'publicPledgePortalRoutes'
  );
  await tryRegister(
    () => import('../../src/modules/recurring-donations/routes.js'),
    'recurringDonationRoutes'
  );
  await tryRegister(
    () => import('../../src/modules/recurring-donations/public-routes.js'),
    'publicDonorPortalRoutes'
  );
  await tryRegister(
    () => import('../../src/modules/matching-gifts/routes.js'),
    'matchingGiftRoutes'
  );
  await tryRegister(
    () => import('../../src/modules/matching-gifts/public-routes.js'),
    'publicMatchingGiftRoutes'
  );
  await tryRegister(() => import('../../src/modules/tax-receipts/routes.js'), 'taxReceiptRoutes');
  await tryRegister(
    () => import('../../src/modules/notifications/routes.js'),
    'notificationRoutes'
  );
  await tryRegister(() => import('../../src/modules/saved-views/routes.js'), 'savedViewRoutes');
  await tryRegister(() => import('../../src/modules/branding/routes.js'), 'brandingRoutes');
  await tryRegister(() => import('../../src/modules/compliance/routes.js'), 'complianceRoutes');
  await tryRegister(
    () => import('../../src/modules/email-preferences/routes.js'),
    'emailPreferenceRoutes'
  );
  await tryRegister(() => import('../../src/modules/tour/routes.js'), 'tourRoutes');
  await tryRegister(
    () => import('../../src/modules/bulk-operations/routes.js'),
    'bulkOperationRoutes'
  );
  await tryRegister(() => import('../../src/modules/activity/routes.js'), 'activityRoutes');
  await tryRegister(() => import('../../src/modules/early-access/routes.js'), 'earlyAccessRoutes');
  await tryRegister(() => import('../../src/modules/address/routes.js'), 'addressRoutes');
  await tryRegister(() => import('../../src/modules/uploads/routes.js'), 'uploadRoutes');
  await tryRegister(
    () => import('../../src/modules/campaigns/public-routes.js'),
    'publicCampaignRoutes'
  );
  await tryRegister(() => import('../../src/modules/events/public-routes.js'), 'publicEventRoutes');

  // Lazily import optional routes that may fail if dependencies aren't available
  await tryRegister(() => import('../../src/modules/dashboard/routes.js'), 'dashboardRoutes');
  await tryRegister(() => import('../../src/modules/reports/index.js'), 'reportRoutes');

  await app.ready();
  return app;
}
