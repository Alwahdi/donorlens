/**
 * Generate OpenAPI specification from the running Fastify server.
 *
 * Usage: pnpm --filter @dl/api-server generate:openapi
 *
 * Boots the Fastify app without listening, extracts the OpenAPI spec
 * from @fastify/swagger, and writes it to docs/api/openapi.json.
 */

import { writeFileSync, mkdirSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

async function generate() {
  // Set minimal env so the server can boot without a live DB
  process.env.NODE_ENV = 'development';
  process.env.DATABASE_URL ||= 'postgresql://localhost:5432/donorlens';
  process.env.JWT_SECRET ||= 'a'.repeat(32);
  process.env.STRIPE_SECRET_KEY ||= 'sk_test_placeholder';
  process.env.STRIPE_WEBHOOK_SECRET ||= 'whsec_placeholder';

  // Dynamically import to let env vars settle before Zod validation
  const { default: Fastify } = await import('fastify');
  const swagger = (await import('@fastify/swagger')).default;

  // We import the server module's swagger config by re-reading env
  const { env } = await import('../apps/api/src/infrastructure/env.js');

  const server = Fastify({ logger: false });

  // Register swagger with the same config as the real server
  await server.register(swagger, {
    openapi: {
      info: {
        title: 'DonorLens API',
        description:
          'DonorLens is an enterprise nonprofit CRM and fundraising platform. ' +
          'This API provides programmatic access to contacts, donations, campaigns, events, ' +
          'payments, reports, and administrative functions.',
        version: env.APP_VERSION || '2.0.0',
        contact: {
          name: 'DonorLens Engineering',
          email: 'engineering@donorlens.com',
          url: 'https://donorlens.com/docs',
        },
        license: {
          name: 'Proprietary',
          url: 'https://donorlens.com/terms',
        },
      },
      servers: [
        { url: 'http://localhost:3001', description: 'Local development' },
        { url: 'https://api.donorlens.com', description: 'Production' },
      ],
      tags: [
        { name: 'Auth', description: 'Authentication, registration, and session management' },
        { name: 'Contacts', description: 'Contact and donor management' },
        { name: 'Donations', description: 'Donation records and reporting' },
        { name: 'Campaigns', description: 'Fundraising campaigns' },
        { name: 'Events', description: 'Event management with tickets and attendees' },
        { name: 'Payments', description: 'Stripe Connect, payment intents, and billing' },
        { name: 'Organizations', description: 'Organization profile and settings' },
        { name: 'Onboarding', description: 'Organization onboarding and verification' },
        { name: 'Dashboard', description: 'Dashboard statistics and layout management' },
        { name: 'Reports', description: 'Financial and donor analytics reports' },
        { name: 'AI & Search', description: 'AI analytics, content assist, and search' },
        { name: 'Segments', description: 'Donor segmentation' },
        { name: 'Communications', description: 'Email campaigns and tracking' },
        { name: 'Tasks', description: 'Task management' },
        { name: 'Workflows', description: 'Automated workflows' },
        { name: 'Notifications', description: 'In-app notifications' },
        { name: 'Webhooks', description: 'Outbound webhook management' },
        { name: 'Admin', description: 'Platform administration' },
        { name: 'Health', description: 'Health check endpoints' },
      ],
      components: {
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
            description: 'Supabase-issued JWT. Pass via Authorization header or httpOnly cookie.',
          },
          cookieAuth: {
            type: 'apiKey',
            in: 'cookie',
            name: 'dl-access-token',
            description: 'httpOnly cookie set on login/refresh.',
          },
        },
      },
      security: [{ bearerAuth: [] }],
    },
  });

  // Import and register all route modules
  // We wrap in try/catch because some routes depend on DB/Redis at registration time
  const routeModules = [
    '../apps/api/src/modules/auth/routes.js',
    '../apps/api/src/modules/contacts/routes.js',
    '../apps/api/src/modules/donations/routes.js',
    '../apps/api/src/modules/campaigns/routes.js',
    '../apps/api/src/modules/events/routes.js',
    '../apps/api/src/modules/payments/routes.js',
    '../apps/api/src/modules/organizations/routes.js',
    '../apps/api/src/modules/onboarding/routes.js',
    '../apps/api/src/modules/dashboard/routes.js',
    '../apps/api/src/modules/notifications/routes.js',
    '../apps/api/src/modules/webhooks/routes.js',
  ];

  for (const mod of routeModules) {
    try {
      const { default: routePlugin } = await import(mod);
      if (typeof routePlugin === 'function') {
        await server.register(routePlugin);
      }
    } catch {
      // Route may depend on runtime services — skip silently
    }
  }

  await server.ready();

  const spec = server.swagger();
  const outDir = resolve(__dirname, '..', 'docs', 'api');
  mkdirSync(outDir, { recursive: true });

  const outPath = resolve(outDir, 'openapi.json');
  writeFileSync(outPath, JSON.stringify(spec, null, 2), 'utf-8');

  console.log(`OpenAPI spec written to ${outPath}`);
  console.log(`  Paths: ${Object.keys(spec.paths || {}).length}`);
  console.log(`  Version: ${spec.info?.version}`);

  await server.close();
  process.exit(0);
}

generate().catch((err) => {
  console.error('Failed to generate OpenAPI spec:', err);
  process.exit(1);
});
