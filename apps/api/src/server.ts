import {
  shutdownTracing,
  startSpan,
  endSpan,
  type Span,
} from './infrastructure/observability/tracing.js';
import {
  registerMetricsHooks,
  startPoolMetricsCollection,
  metricsHandler,
} from './infrastructure/observability/metrics.js';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import compress from '@fastify/compress';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { checkDatabaseHealth, getDatabaseStats } from './infrastructure/database/utils.js';
import { pool, closeDatabase, getPoolStats, warmPool } from './infrastructure/database/client.js';
import { createAuthMiddleware, initOrgValidation } from './infrastructure/auth/middleware.js';
import { initBlocklist } from './infrastructure/auth/blocklist.js';
import {
  initPlatformAdminCache,
  seedPlatformAdmins,
} from './infrastructure/auth/platform-admin.js';
import { authRoutes } from './modules/auth/routes.js';
import { mfaRoutes } from './modules/auth/mfa/routes.js';
import { sessionRoutes } from './modules/auth/sessions/routes.js';
import { createCsrfMiddleware } from './infrastructure/http/csrf.js';
import { globalRateLimitConfig, createOrgRateLimiter } from './infrastructure/http/rate-limit.js';
import { DomainError, fromZodError } from './infrastructure/errors/index.js';
import { ZodError } from 'zod';
import {
  logger,
  createContext,
  runWithContext,
  extractCorrelationId,
} from './infrastructure/observability/index.js';
import { env } from './infrastructure/env.js';
import { initializeEventHandlers, initializeJobWorkers } from './infrastructure/startup.js';
import { aiRoutes } from './modules/ai/routes.js';
import { contentAssistRoutes } from './modules/ai/content-assist/index.js';
import { semanticSearchRoutes } from './modules/search/semantic.js';
import { fullTextSearchRoutes } from './modules/search/routes.js';
import { contactRoutes } from './modules/contacts/routes.js';
import { donationRoutes } from './modules/donations/routes.js';
import { campaignRoutes } from './modules/campaigns/routes.js';
import { publicCampaignRoutes } from './modules/campaigns/public-routes.js';
import { organizationRoutes } from './modules/organizations/routes.js';
import { onboardingRoutes } from './modules/onboarding/routes.js';
import { eventRoutes } from './modules/events/routes.js';
import { publicEventRoutes } from './modules/events/public-routes.js';
import { paymentRoutes } from './modules/payments/routes.js';
import { reportRoutes } from './modules/reports/index.js';
import { appUpdatesRoutes } from './modules/updates/routes.js';
import { dashboardRoutes } from './modules/dashboard/routes.js';
import { dashboardLayoutRoutes } from './modules/dashboard-layout/routes.js';
import { notificationRoutes } from './modules/notifications/routes.js';
import { adminRoutes } from './modules/admin/routes.js';
import { backupRoutes } from './modules/admin/backup-routes.js';
import { settingsRoutes } from './modules/admin/settings-routes.js';
import { supportRoutes } from './modules/support/routes.js';
import { adminSupportRoutes } from './modules/support/admin-routes.js';
import { kbRoutes } from './modules/knowledge-base/routes.js';
import { adminKbRoutes } from './modules/knowledge-base/admin-routes.js';
import { initSentry, Sentry } from './infrastructure/observability/sentry.js';
import { initSocketIO } from './infrastructure/socket.js';
import { bullBoardRoutes } from './modules/admin/bull-board.js';
import { segmentRoutes } from './modules/segments/routes.js';
import { taskRoutes } from './modules/tasks/routes.js';
import { insightRoutes } from './modules/insights/routes.js';
import { workflowRoutes } from './modules/workflows/routes.js';
import { communicationRoutes } from './modules/communications/routes.js';
import { ontologyRoutes } from './infrastructure/ontology/routes.js';
import { importExportRoutes } from './modules/import-export/routes.js';
import { uploadRoutes } from './modules/uploads/routes.js';
import { offlinePaymentRoutes } from './modules/offline-payments/routes.js';
import { activityRoutes } from './modules/activity/routes.js';
import { brandingRoutes } from './modules/branding/routes.js';
import { recurringDonationRoutes } from './modules/recurring-donations/routes.js';
import { publicDonorPortalRoutes } from './modules/recurring-donations/public-routes.js';
import { formRoutes } from './modules/forms/routes.js';
import { publicFormRoutes } from './modules/forms/public-routes.js';
import { taxReceiptRoutes } from './modules/tax-receipts/routes.js';
import { pledgeRoutes } from './modules/pledges/routes.js';
import { publicPledgePortalRoutes } from './modules/pledges/public-routes.js';
import { matchingGiftRoutes } from './modules/matching-gifts/routes.js';
import { publicMatchingGiftRoutes } from './modules/matching-gifts/public-routes.js';
import { savedViewRoutes } from './modules/saved-views/routes.js';
import { aiAnalyticsRoutes } from './modules/ai-analytics/routes.js';
import { aiIntelligenceRoutes } from './modules/ai-intelligence/routes.js';
import { scoringRoutes } from './modules/ai-intelligence/scoring/routes.js';
import { alertRoutes } from './modules/ai-intelligence/alert-routes.js';
import { dataExplorerRoutes } from './modules/ai-intelligence/data-explorer/routes.js';
// playbook routes removed — merged into workflow routes
import { goalRoutes } from './modules/ai-intelligence/goals/routes.js';
import { tourRoutes } from './modules/tour/routes.js';
import { earlyAccessRoutes } from './modules/early-access/routes.js';
import { complianceRoutes } from './modules/compliance/routes.js';
import { webhookRoutes } from './modules/webhooks/routes.js';
import { startWebhookWorker, stopWebhookWorker } from './modules/webhooks/worker.js';
import {
  startMVRefreshScheduler,
  stopMVRefreshScheduler,
} from './infrastructure/scheduler/mv-refresh.js';
import { featureFlagRoutes } from './modules/admin/feature-flags-routes.js';
import { financeRoutes } from './modules/admin/finance-routes.js';
import { monitoringRoutes } from './modules/admin/monitoring-routes.js';
import { userManagementRoutes } from './modules/admin/user-management-routes.js';
import { emailTemplateRoutes } from './modules/admin/email-template-routes.js';
import { announcementRoutes } from './modules/admin/announcement-routes.js';
import { securityRoutes } from './modules/admin/security-routes.js';
import { analyticsRoutes } from './modules/admin/analytics-routes.js';
import { quotaRoutes } from './modules/admin/quota-routes.js';
import { migrationRoutes } from './modules/admin/migration-routes.js';
import { adminNotificationRoutes } from './modules/admin/notification-routes.js';
import { dlqRoutes } from './modules/admin/dlq-routes.js';
import { bulkOperationRoutes } from './modules/bulk-operations/routes.js';
import { emailPreferenceRoutes } from './modules/email-preferences/routes.js';
import { auditLogRoutes } from './modules/audit/routes.js';
import { activeSessionRoutes } from './modules/sessions/routes.js';
import { ssoRoutes } from './modules/sso/routes.js';
import { apiKeyRoutes } from './modules/api-keys/routes.js';
import { addressRoutes } from './modules/address/routes.js';

await initSentry();

// Initialize event handlers and job workers
await initializeEventHandlers();
await initializeJobWorkers();

const server = Fastify({
  logger: false,
  disableRequestLogging: true,
  connectionTimeout: 10000,
  requestTimeout: 30000,
  trustProxy: true,
});

const ALLOWED_ORIGINS = new Set(
  [
    'http://localhost:3000',
    'http://localhost:3002',
    'http://localhost:3003',
    env.FRONTEND_URL,
    env.ORG_WEB_URL,
    ...(env.CORS_ORIGINS?.split(',').map((s) => s.trim()) ?? []),
  ].filter(Boolean) as string[]
);

await server.register(cors, {
  origin: (origin, cb) => {
    // Allow requests with no origin (e.g., server-to-server, curl)
    if (!origin) {
      cb(null, true);
      return;
    }
    // Validate origin against allowlist
    if (ALLOWED_ORIGINS.has(origin)) {
      cb(null, true);
      return;
    }
    // Reject unknown origins
    cb(new Error('CORS not allowed'), false);
  },
  methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'x-csrf-token',
    'x-correlation-id',
    'x-trace-id',
    'Idempotency-Key',
  ],
  credentials: true,
});

await server.register(compress, { global: true });

const frontendIsHttps = (process.env.FRONTEND_URL || '').startsWith('https://');

await server.register(helmet, {
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", 'https://js.stripe.com'], // unsafe-inline required by Stripe.js + Swagger UI
      styleSrc: ["'self'", "'unsafe-inline'"], // unsafe-inline required by Swagger UI
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'", 'https://api.stripe.com', 'https://*.supabase.co', 'wss:'],
      frameSrc: ['https://js.stripe.com', 'https://hooks.stripe.com'],
    },
  },
  hsts: frontendIsHttps
    ? {
        maxAge: 31536000,
        includeSubDomains: true,
        preload: true,
      }
    : false,
});

// HTTP to HTTPS redirect in production — only when frontend is on HTTPS
if (frontendIsHttps) {
  server.addHook('onRequest', async (request, reply) => {
    if (request.url.startsWith('/health/')) return;
    const proto = (request.headers['x-forwarded-proto'] as string) || request.protocol;
    if (proto === 'http') {
      const httpsUrl = `https://${request.hostname}${request.url}`;
      return reply.redirect(httpsUrl, 301);
    }
  });
}

// Global rate limiting
await server.register(rateLimit, globalRateLimitConfig);

// Swagger/OpenAPI documentation
// TODO: When introducing breaking changes, migrate to /api/v1/ prefix for versioned routing
await server.register(swagger, {
  openapi: {
    info: {
      title: 'DonorLens API',
      description:
        'DonorLens is an enterprise nonprofit CRM and fundraising platform. ' +
        'This API provides programmatic access to contacts, donations, campaigns, events, ' +
        'payments, reports, and administrative functions. All endpoints require JWT authentication ' +
        'unless explicitly marked as public. Multi-tenant isolation is enforced via organization context.',
      version: env.APP_VERSION || '2.0.0',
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
      {
        url: env.API_URL || `http://localhost:${env.PORT}`,
        description: env.NODE_ENV === 'production' ? 'Production server' : 'Development server',
      },
      ...(env.NODE_ENV !== 'production'
        ? [{ url: 'http://localhost:3001', description: 'Local development' }]
        : []),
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
      { name: 'Payments', description: 'Stripe Connect onboarding, payment intents, and billing' },
      { name: 'Organizations', description: 'Organization profile and settings management' },
      {
        name: 'Onboarding',
        description: 'Organization onboarding wizard and verification workflow',
      },
      { name: 'Dashboard', description: 'Dashboard statistics and customizable layout management' },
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

await server.register(swaggerUi, {
  routePrefix: '/docs',
  uiConfig: {
    docExpansion: 'list',
    deepLinking: true,
    displayRequestDuration: true,
    filter: true,
    syntaxHighlight: { theme: 'monokai' },
    tryItOutEnabled: true,
  },
  staticCSP: true,
  transformSpecification: (swaggerObject) => swaggerObject,
});

// Request context middleware (for correlation IDs, trace IDs, and structured logging)
server.addHook('onRequest', async (request, reply) => {
  const correlationId = extractCorrelationId(request.headers as any) || undefined;
  const context = createContext({ correlationId });

  const traceId = (request.headers['x-trace-id'] as string) || context.correlationId;
  const span = startSpan(`${request.method} ${request.url.split('?')[0]}`, {
    'http.method': request.method,
    'http.url': request.url,
    'http.route': request.url.split('?')[0],
    'http.user_agent': request.headers['user-agent'],
  });
  span.traceId = traceId;

  (request as any).context = context;
  (request as any).startTime = process.hrtime.bigint();
  (request as any).traceId = traceId;
  (request as any).traceSpan = span;

  reply.header('x-correlation-id', context.correlationId);
  reply.header('x-request-id', context.requestId);
  reply.header('x-trace-id', traceId);
});

// Request latency logging + trace span completion
server.addHook('onResponse', async (request, reply) => {
  const span = (request as any).traceSpan as Span | undefined;
  if (span) {
    span.attributes['http.status_code'] = reply.statusCode;
    const isError = reply.statusCode >= 500;
    endSpan(span, isError ? new Error(`HTTP ${reply.statusCode}`) : undefined);
  }

  const startTime = (request as any).startTime;
  if (!startTime) return;
  const durationMs = Number(process.hrtime.bigint() - startTime) / 1_000_000;
  const level = durationMs > 5000 ? 'warn' : 'debug';
  logger[level](
    {
      method: request.method,
      url: request.url,
      statusCode: reply.statusCode,
      durationMs: Math.round(durationMs * 100) / 100,
      traceId: (request as any).traceId,
    },
    level === 'warn' ? 'Slow request' : 'Request completed'
  );
});

// Initialize Redis (optional - graceful degradation if not available)
let redis: any = null;
if (env.REDIS_URL) {
  try {
    const Redis = (await import('ioredis')).default;
    redis = new Redis(env.REDIS_URL);
    logger.info('Redis connected');

    redis.on('error', (err: Error) => {
      logger.warn({ err }, 'Redis error');
    });
  } catch (error) {
    logger.warn('Redis not available - auth will use PostgreSQL fallback');
  }
}

// Initialize auth services
initBlocklist(redis);
initOrgValidation(redis, pool);
initPlatformAdminCache(redis);

// Register authentication middleware as root-level onRequest hook
// (must use addHook directly — server.register() creates a scoped context
// and hooks would not apply to routes registered at the root level)
server.addHook(
  'onRequest',
  createAuthMiddleware({
    secret: env.JWT_SECRET,
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
    publicPaths: [
      '/health/live',
      '/health/ready',
      '/metrics',
      '/docs',
      '/swagger',
      '/api/auth/register',
      '/api/auth/login',
      '/api/auth/refresh',
      '/api/auth/forgot-password',
      '/api/auth/reset-password',
      '/api/auth/verify-email',
      '/api/auth/resend-verification',
      '/public/campaigns/*',
      '/public/events/*',
      '/api/payments/webhook',
      '/api/communications/webhook/sendgrid',
      '/public/donor-portal/*',
      '/public/forms/*',
      '/public/matching-gifts/*',
      '/public/pledge-portal/*',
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
    ],
  })
);

// Org-level rate limiting (after auth sets request.organizationId)
server.addHook('onRequest', createOrgRateLimiter(redis));

// CSRF protection (double-submit cookie pattern)
// Excluded paths (webhooks, public routes, auth login/register) are handled internally
server.addHook('onRequest', createCsrfMiddleware());

// CDN-friendly cache headers for public routes
server.addHook('onSend', async (request, reply) => {
  if (request.url.startsWith('/public/')) {
    reply.header('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600');
    reply.header('Vary', 'Accept-Encoding');
  }
});

// Prometheus metrics hooks (request duration, active connections, etc.)
registerMetricsHooks(server);

// Register routes
await server.register(authRoutes);
await server.register(mfaRoutes);
await server.register(sessionRoutes);

// AI & Search routes
await server.register(aiRoutes);
await server.register(contentAssistRoutes);
await server.register(semanticSearchRoutes);
await server.register(fullTextSearchRoutes);

// Core domain routes
await server.register(contactRoutes);
await server.register(donationRoutes);
await server.register(campaignRoutes);
await server.register(publicCampaignRoutes);
await server.register(organizationRoutes);
await server.register(onboardingRoutes);
await server.register(eventRoutes);
await server.register(publicEventRoutes);
await server.register(paymentRoutes);
await server.register(reportRoutes);
await server.register(appUpdatesRoutes);
await server.register(dashboardRoutes);
await server.register(dashboardLayoutRoutes);
await server.register(notificationRoutes);
await server.register(bullBoardRoutes);
await server.register(adminRoutes);
await server.register(backupRoutes);
await server.register(settingsRoutes);
await server.register(featureFlagRoutes);
await server.register(financeRoutes);
await server.register(emailTemplateRoutes);
await server.register(announcementRoutes);
await server.register(securityRoutes);
await server.register(supportRoutes);
await server.register(adminSupportRoutes);
await server.register(adminNotificationRoutes);
await server.register(dlqRoutes);
await server.register(segmentRoutes);
await server.register(taskRoutes);
await server.register(insightRoutes);
await server.register(workflowRoutes);
await server.register(communicationRoutes);
await server.register(ontologyRoutes);
await server.register(importExportRoutes);
await server.register(uploadRoutes);
await server.register(offlinePaymentRoutes);
await server.register(activityRoutes);
await server.register(brandingRoutes);
await server.register(recurringDonationRoutes);
await server.register(publicDonorPortalRoutes);
await server.register(formRoutes);
await server.register(publicFormRoutes);
await server.register(taxReceiptRoutes);
await server.register(pledgeRoutes);
await server.register(publicPledgePortalRoutes);
await server.register(matchingGiftRoutes);
await server.register(publicMatchingGiftRoutes);
await server.register(savedViewRoutes);
await server.register(aiAnalyticsRoutes);
await server.register(aiIntelligenceRoutes);
await server.register(scoringRoutes);
await server.register(alertRoutes);
await server.register(dataExplorerRoutes);
// playbook routes removed — merged into workflow routes
await server.register(goalRoutes);
await server.register(tourRoutes);
await server.register(earlyAccessRoutes);
await server.register(complianceRoutes);
await server.register(webhookRoutes);
await server.register(monitoringRoutes);
await server.register(userManagementRoutes);
await server.register(analyticsRoutes);
await server.register(quotaRoutes);
await server.register(migrationRoutes);
await server.register(bulkOperationRoutes);
await server.register(emailPreferenceRoutes);
await server.register(auditLogRoutes);
await server.register(activeSessionRoutes);
await server.register(ssoRoutes);
await server.register(apiKeyRoutes);
await server.register(addressRoutes);
await server.register(kbRoutes);
await server.register(adminKbRoutes);

// Global error handler for DomainError
server.setErrorHandler((error, request, reply) => {
  const requestId = (request as any).context?.requestId as string | undefined;
  const traceId = (request as any).traceId as string | undefined;

  // End trace span with error
  const span = (request as any).traceSpan as Span | undefined;
  if (span && !span.endTime) {
    span.attributes['http.status_code'] = reply.statusCode;
    endSpan(span, error as Error);
  }

  if (DomainError.isDomainError(error)) {
    const domainError = error as DomainError;
    logger.warn(
      {
        error: domainError.message,
        code: domainError.code,
        statusCode: domainError.statusCode,
        requestId,
        traceId,
      },
      'Domain error'
    );
    const response = domainError.toResponse();
    response.error.requestId = requestId;
    (response.error as any).traceId = traceId;
    return reply.status(domainError.statusCode).send(response);
  }

  if (error instanceof ZodError) {
    const domainError = fromZodError(error);
    logger.warn(
      {
        error: domainError.message,
        code: domainError.code,
        statusCode: domainError.statusCode,
        details: domainError.details,
        requestId,
        traceId,
      },
      'Validation error'
    );
    const response = domainError.toResponse();
    response.error.requestId = requestId;
    (response.error as any).traceId = traceId;
    return reply.status(domainError.statusCode).send(response);
  }

  // Log unexpected errors
  Sentry.captureException(error);
  logger.error({ err: error, requestId, traceId }, 'Unhandled error');

  // Don't expose internal errors in production
  if (env.NODE_ENV === 'production') {
    return reply.status(500).send({
      error: {
        message: 'Internal server error',
        code: 'INTERNAL_ERROR',
        requestId,
        traceId,
      },
    });
  }

  return reply.status(500).send({
    error: {
      message: (error as Error).message,
      code: 'INTERNAL_ERROR',
      requestId,
      traceId,
    },
  });
});

// Liveness probe — process alive, no I/O
server.get('/health/live', async () => ({
  status: 'ok',
}));

// Readiness probe — checks DB pool + Redis
server.get('/health/ready', async (request, reply) => {
  if (isShuttingDown) {
    return reply.status(503).send({ status: 'shutting_down' });
  }

  const dbHealth = await checkDatabaseHealth();
  const poolStats = getPoolStats();
  const healthy = dbHealth.healthy && poolStats.healthy;

  return reply.status(healthy ? 200 : 503).send({
    status: healthy ? 'ok' : 'degraded',
  });
});

// Deep health check — comprehensive system status for monitoring dashboards
server.get('/health/deep', async (_request, reply) => {
  const dbHealth = await checkDatabaseHealth();
  const poolStats = getPoolStats();
  const redisConnected = redis ? redis.status === 'ready' : false;
  const memUsage = process.memoryUsage();

  const checks = {
    database: dbHealth.healthy,
    dbPool: poolStats.healthy,
    redis: redis ? redisConnected : true, // true if Redis not configured (optional)
    memory: memUsage.heapUsed < 1.5 * 1024 * 1024 * 1024, // < 1.5GB
  };

  const allHealthy = Object.values(checks).every(Boolean);

  return reply.status(allHealthy ? 200 : 503).send({
    status: allHealthy ? 'healthy' : 'degraded',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    version: env.APP_VERSION || '1.0.0',
    checks,
    details: {
      database: { latency: `${dbHealth.latency}ms`, error: dbHealth.error },
      pool: poolStats,
      redis: { connected: redisConnected, status: redis?.status ?? 'not_configured' },
      memory: {
        heapUsed: `${Math.round(memUsage.heapUsed / 1024 / 1024)}MB`,
        heapTotal: `${Math.round(memUsage.heapTotal / 1024 / 1024)}MB`,
        rss: `${Math.round(memUsage.rss / 1024 / 1024)}MB`,
        external: `${Math.round(memUsage.external / 1024 / 1024)}MB`,
      },
      node: process.version,
    },
  });
});

// Prometheus metrics endpoint
server.get('/metrics', metricsHandler);

// Database stats endpoint (useful for monitoring) — auth-protected
server.get('/stats', async () => {
  const stats = await getDatabaseStats();
  const { getDefaultCacheMetrics } = await import('./infrastructure/cache/redis.js');
  return { stats, cache: getDefaultCacheMetrics() };
});

// Graceful shutdown with timeout
const SHUTDOWN_TIMEOUT_MS = 30000;
let isShuttingDown = false;

const shutdown = async (signal: string) => {
  if (isShuttingDown) return;
  isShuttingDown = true;

  logger.info({ signal }, 'Shutdown signal received, draining in-flight requests...');

  const forceExitTimer = setTimeout(() => {
    logger.fatal('Graceful shutdown timed out, forcing exit');
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  forceExitTimer.unref();

  try {
    stopWebhookWorker();
    stopMVRefreshScheduler();
    await server.close();
    await closeDatabase();
    if (redis) {
      await redis.quit().catch(() => redis.disconnect());
    }
    await shutdownTracing();
    logger.info('Server shutdown complete');
    clearTimeout(forceExitTimer);
    process.exit(0);
  } catch (err) {
    logger.error({ err }, 'Error during shutdown');
    clearTimeout(forceExitTimer);
    process.exit(1);
  }
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

const start = async () => {
  try {
    // Seed platform admins on first run (only if no admins exist yet)
    if (env.SEED_ADMIN_EMAILS) {
      await seedPlatformAdmins(env.SEED_ADMIN_EMAILS);
    }

    await warmPool(5);
    await initSocketIO(server);
    startPoolMetricsCollection(getPoolStats);
    const port = Number(env.PORT);
    await server.listen({ port, host: '0.0.0.0' });
    startWebhookWorker();
    startMVRefreshScheduler();
    logger.info(`API Server running on http://localhost:${port}`);
    logger.info(`Live: http://localhost:${port}/health/live`);
    logger.info(`Ready: http://localhost:${port}/health/ready`);
    logger.info(`Stats: http://localhost:${port}/stats`);
    logger.info(`Auth: http://localhost:${port}/api/auth/*`);
    logger.info(`MFA: http://localhost:${port}/api/auth/mfa/*`);
    logger.info(`Sessions: http://localhost:${port}/api/auth/sessions`);
  } catch (err) {
    logger.fatal({ err }, 'Failed to start server');
    process.exit(1);
  }
};

process.on('unhandledRejection', (reason) => {
  Sentry.captureException(reason);
  logger.fatal({ reason }, 'Unhandled promise rejection');
  shutdown('unhandledRejection');
});

process.on('uncaughtException', (err) => {
  Sentry.captureException(err);
  logger.fatal({ err }, 'Uncaught exception');
  shutdown('uncaughtException');
});

start();
