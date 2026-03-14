/**
 * Generate OpenAPI specification from the Fastify server.
 *
 * Usage: pnpm --filter @dl/api-server generate:openapi
 *
 * Boots Fastify with swagger + all route plugins (without listening),
 * calls server.swagger(), and writes the spec to docs/api/openapi.json.
 */

import { writeFileSync, mkdirSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

async function generate() {
  // Set minimal env so the server can boot without live services
  process.env.NODE_ENV = 'development';
  process.env.DATABASE_URL ||= 'postgresql://localhost:5432/donorlens';
  process.env.JWT_SECRET ||= 'openapi_generation_placeholder_key_32c';
  process.env.STRIPE_SECRET_KEY ||= 'sk_test_placeholder';
  process.env.STRIPE_WEBHOOK_SECRET ||= 'whsec_placeholder';

  const { default: Fastify } = await import('fastify');
  const swagger = (await import('@fastify/swagger')).default;

  const server = Fastify({ logger: false });

  // Register swagger with the same config as the real server
  await server.register(swagger, {
    openapi: {
      info: {
        title: 'DonorLens API',
        description:
          'DonorLens is an enterprise nonprofit CRM and fundraising platform. ' +
          'This API provides programmatic access to contacts, donations, campaigns, events, ' +
          'payments, reports, and administrative functions. All endpoints require JWT authentication ' +
          'unless explicitly marked as public. Multi-tenant isolation is enforced via organization context.',
        version: process.env.APP_VERSION || '2.0.0',
        contact: {
          name: 'DonorLens Engineering',
          email: 'engineering@donorlens.ai',
          url: 'https://donorlens.ai/docs',
        },
        license: {
          name: 'Proprietary',
          url: 'https://donorlens.ai/terms',
        },
      },
      externalDocs: {
        description: 'DonorLens Developer Guide',
        url: 'https://donorlens.ai/docs/api',
      },
      servers: [
        { url: 'http://localhost:3001', description: 'Local development' },
        { url: 'https://api.donorlens.ai', description: 'Production' },
      ],
      tags: [
        {
          name: 'Auth',
          description: 'Authentication, registration, password management, and session control',
        },
        {
          name: 'Contacts',
          description: 'Contact and donor management — CRUD, interactions, and follow-ups',
        },
        {
          name: 'Donations',
          description: 'Donation records — create, update, receipts, and reporting',
        },
        {
          name: 'Campaigns',
          description: 'Fundraising campaigns — CRUD, templates, cloning, and activity logs',
        },
        {
          name: 'Events',
          description: 'Event management — CRUD, tickets, attendees, invitations, and waitlists',
        },
        {
          name: 'Payments',
          description: 'Stripe Connect onboarding, payment intents, and billing',
        },
        { name: 'Organizations', description: 'Organization profile and settings management' },
        {
          name: 'Onboarding',
          description: 'Organization onboarding wizard and verification workflow',
        },
        {
          name: 'Dashboard',
          description: 'Dashboard statistics and customizable layout management',
        },
        { name: 'Reports', description: 'Financial and donor analytics reports' },
        {
          name: 'AI & Search',
          description: 'AI analytics, content assist, semantic search, and intelligence features',
        },
        { name: 'Segments', description: 'Donor segmentation and saved segment management' },
        {
          name: 'Communications',
          description: 'Email campaigns, templates, and communication tracking',
        },
        { name: 'Tasks', description: 'Task management and assignment' },
        { name: 'Workflows', description: 'Automated workflow definitions and execution' },
        { name: 'Notifications', description: 'In-app notification management' },
        { name: 'Webhooks', description: 'Outbound webhook management' },
        { name: 'Forms', description: 'Custom form builder and public form submissions' },
        { name: 'Pledges', description: 'Pledge management and donor portal' },
        { name: 'Matching Gifts', description: 'Corporate matching gift programs' },
        { name: 'Tax Receipts', description: 'Tax receipt generation and management' },
        { name: 'Recurring Donations', description: 'Subscription-based recurring giving' },
        {
          name: 'Bulk Operations',
          description: 'Batch processing for contacts, donations, and communications',
        },
        { name: 'Compliance', description: 'Data compliance, GDPR, and audit trail' },
        { name: 'SSO', description: 'Single sign-on (SAML, OIDC) configuration and flows' },
        {
          name: 'Admin',
          description: 'Platform administration — users, settings, feature flags, and monitoring',
        },
        { name: 'Health', description: 'Liveness, readiness, and deep health check endpoints' },
      ],
      components: {
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
            description:
              'Supabase-issued JWT token. Pass via Authorization header or httpOnly cookie.',
          },
          cookieAuth: {
            type: 'apiKey',
            in: 'cookie',
            name: 'dl-access-token',
            description: 'httpOnly cookie set automatically on login/refresh.',
          },
        },
      },
      security: [{ bearerAuth: [] }],
    },
  });

  // All route modules from server.ts — import each and register if it exports a Fastify plugin
  const routeModules = [
    '../apps/api/src/modules/auth/routes.js',
    '../apps/api/src/modules/auth/mfa/routes.js',
    '../apps/api/src/modules/auth/sessions/routes.js',
    '../apps/api/src/modules/ai/routes.js',
    '../apps/api/src/modules/ai/content-assist/index.js',
    '../apps/api/src/modules/search/semantic.js',
    '../apps/api/src/modules/search/routes.js',
    '../apps/api/src/modules/contacts/routes.js',
    '../apps/api/src/modules/donations/routes.js',
    '../apps/api/src/modules/campaigns/routes.js',
    '../apps/api/src/modules/campaigns/public-routes.js',
    '../apps/api/src/modules/organizations/routes.js',
    '../apps/api/src/modules/onboarding/routes.js',
    '../apps/api/src/modules/events/routes.js',
    '../apps/api/src/modules/events/public-routes.js',
    '../apps/api/src/modules/payments/routes.js',
    '../apps/api/src/modules/reports/index.js',
    '../apps/api/src/modules/updates/routes.js',
    '../apps/api/src/modules/dashboard/routes.js',
    '../apps/api/src/modules/dashboard-layout/routes.js',
    '../apps/api/src/modules/notifications/routes.js',
    '../apps/api/src/modules/admin/routes.js',
    '../apps/api/src/modules/admin/backup-routes.js',
    '../apps/api/src/modules/admin/settings-routes.js',
    '../apps/api/src/modules/admin/feature-flags-routes.js',
    '../apps/api/src/modules/admin/finance-routes.js',
    '../apps/api/src/modules/admin/email-template-routes.js',
    '../apps/api/src/modules/admin/announcement-routes.js',
    '../apps/api/src/modules/admin/security-routes.js',
    '../apps/api/src/modules/admin/analytics-routes.js',
    '../apps/api/src/modules/admin/quota-routes.js',
    '../apps/api/src/modules/admin/migration-routes.js',
    '../apps/api/src/modules/admin/notification-routes.js',
    '../apps/api/src/modules/admin/dlq-routes.js',
    '../apps/api/src/modules/admin/monitoring-routes.js',
    '../apps/api/src/modules/admin/user-management-routes.js',
    '../apps/api/src/modules/admin/bull-board.js',
    '../apps/api/src/modules/support/routes.js',
    '../apps/api/src/modules/support/admin-routes.js',
    '../apps/api/src/modules/knowledge-base/routes.js',
    '../apps/api/src/modules/knowledge-base/admin-routes.js',
    '../apps/api/src/modules/segments/routes.js',
    '../apps/api/src/modules/tasks/routes.js',
    '../apps/api/src/modules/insights/routes.js',
    '../apps/api/src/modules/workflows/routes.js',
    '../apps/api/src/modules/communications/routes.js',
    '../apps/api/src/infrastructure/ontology/routes.js',
    '../apps/api/src/modules/import-export/routes.js',
    '../apps/api/src/modules/uploads/routes.js',
    '../apps/api/src/modules/offline-payments/routes.js',
    '../apps/api/src/modules/activity/routes.js',
    '../apps/api/src/modules/branding/routes.js',
    '../apps/api/src/modules/recurring-donations/routes.js',
    '../apps/api/src/modules/recurring-donations/public-routes.js',
    '../apps/api/src/modules/forms/routes.js',
    '../apps/api/src/modules/forms/public-routes.js',
    '../apps/api/src/modules/tax-receipts/routes.js',
    '../apps/api/src/modules/pledges/routes.js',
    '../apps/api/src/modules/pledges/public-routes.js',
    '../apps/api/src/modules/matching-gifts/routes.js',
    '../apps/api/src/modules/matching-gifts/public-routes.js',
    '../apps/api/src/modules/saved-views/routes.js',
    '../apps/api/src/modules/ai-analytics/routes.js',
    '../apps/api/src/modules/ai-intelligence/routes.js',
    '../apps/api/src/modules/ai-intelligence/scoring/routes.js',
    '../apps/api/src/modules/ai-intelligence/alert-routes.js',
    '../apps/api/src/modules/ai-intelligence/data-explorer/routes.js',
    '../apps/api/src/modules/ai-intelligence/goals/routes.js',
    '../apps/api/src/modules/tour/routes.js',
    '../apps/api/src/modules/early-access/routes.js',
    '../apps/api/src/modules/compliance/routes.js',
    '../apps/api/src/modules/webhooks/routes.js',
    '../apps/api/src/modules/bulk-operations/routes.js',
    '../apps/api/src/modules/email-preferences/routes.js',
    '../apps/api/src/modules/audit/routes.js',
    '../apps/api/src/modules/sessions/routes.js',
    '../apps/api/src/modules/sso/routes.js',
    '../apps/api/src/modules/api-keys/routes.js',
    '../apps/api/src/modules/address/routes.js',
  ];

  let registered = 0;
  let skipped = 0;

  for (const mod of routeModules) {
    try {
      const imported = await import(mod);
      // Route modules export either a default or a named export that is a Fastify plugin
      const plugin =
        imported.default ||
        Object.values(imported).find((v: any) => typeof v === 'function' && v.length >= 2);
      if (typeof plugin === 'function') {
        await server.register(plugin);
        registered++;
      } else {
        skipped++;
      }
    } catch {
      skipped++;
    }
  }

  await server.ready();

  const spec = server.swagger();
  const pathCount = Object.keys(spec.paths || {}).length;

  const outDir = resolve(__dirname, '..', 'docs', 'api');
  mkdirSync(outDir, { recursive: true });

  const outPath = resolve(outDir, 'openapi.json');
  writeFileSync(outPath, JSON.stringify(spec, null, 2), 'utf-8');

  console.log(`OpenAPI spec written to ${outPath}`);
  console.log(`  Paths:      ${pathCount}`);
  console.log(`  Registered: ${registered} route modules`);
  console.log(`  Skipped:    ${skipped} route modules (runtime deps unavailable)`);
  console.log(`  Version:    ${spec.info?.version}`);

  await server.close();
  process.exit(0);
}

generate().catch((err) => {
  console.error('Failed to generate OpenAPI spec:', err);
  process.exit(1);
});
