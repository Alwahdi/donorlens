import client from 'prom-client';
import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';

const register = new client.Registry();

client.collectDefaultMetrics({ register, prefix: 'donorlens_' });

// ── HTTP metrics ──────────────────────────────────────────────────
export const httpRequestDuration = new client.Histogram({
  name: 'donorlens_http_request_duration_seconds',
  help: 'HTTP request latency in seconds',
  labelNames: ['method', 'route', 'status_code'] as const,
  buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
  registers: [register],
});

export const httpRequestsTotal = new client.Counter({
  name: 'donorlens_http_requests_total',
  help: 'Total HTTP requests',
  labelNames: ['method', 'route', 'status_code'] as const,
  registers: [register],
});

export const httpActiveConnections = new client.Gauge({
  name: 'donorlens_http_active_connections',
  help: 'Number of in-flight HTTP requests',
  registers: [register],
});

// ── Database pool metrics ─────────────────────────────────────────
export const dbPoolTotal = new client.Gauge({
  name: 'donorlens_db_pool_connections_total',
  help: 'Total database pool connections',
  registers: [register],
});

export const dbPoolIdle = new client.Gauge({
  name: 'donorlens_db_pool_connections_idle',
  help: 'Idle database pool connections',
  registers: [register],
});

export const dbPoolWaiting = new client.Gauge({
  name: 'donorlens_db_pool_connections_waiting',
  help: 'Waiting database pool requests',
  registers: [register],
});

// ── Cache metrics ─────────────────────────────────────────────────
export const cacheHits = new client.Counter({
  name: 'donorlens_cache_hits_total',
  help: 'Cache hit count',
  labelNames: ['cache_type'] as const,
  registers: [register],
});

export const cacheMisses = new client.Counter({
  name: 'donorlens_cache_misses_total',
  help: 'Cache miss count',
  labelNames: ['cache_type'] as const,
  registers: [register],
});

// ── Job queue metrics ─────────────────────────────────────────────
export const jobsProcessed = new client.Counter({
  name: 'donorlens_jobs_processed_total',
  help: 'Total background jobs processed',
  labelNames: ['queue', 'status'] as const,
  registers: [register],
});

export const jobsActive = new client.Gauge({
  name: 'donorlens_jobs_active',
  help: 'Currently active background jobs',
  labelNames: ['queue'] as const,
  registers: [register],
});

export const jobsWaiting = new client.Gauge({
  name: 'donorlens_jobs_waiting',
  help: 'Waiting background jobs',
  labelNames: ['queue'] as const,
  registers: [register],
});

// ── Stripe webhook metrics ────────────────────────────────────────
export const stripeWebhookLatency = new client.Histogram({
  name: 'donorlens_stripe_webhook_latency_seconds',
  help: 'Time between Stripe event creation and webhook processing',
  buckets: [0.5, 1, 2, 5, 10, 30, 60],
  registers: [register],
});

export const stripeWebhooksTotal = new client.Counter({
  name: 'donorlens_stripe_webhooks_total',
  help: 'Total Stripe webhook events received',
  labelNames: ['event_type', 'status'] as const,
  registers: [register],
});

// ── AI metrics ────────────────────────────────────────────────────
export const aiTokensUsed = new client.Counter({
  name: 'donorlens_ai_tokens_total',
  help: 'Total AI tokens consumed',
  labelNames: ['provider', 'model', 'direction'] as const,
  registers: [register],
});

export const aiRequestDuration = new client.Histogram({
  name: 'donorlens_ai_request_duration_seconds',
  help: 'AI API request latency',
  labelNames: ['provider', 'model'] as const,
  buckets: [0.5, 1, 2, 5, 10, 30, 60],
  registers: [register],
});

// ── Email metrics ─────────────────────────────────────────────────
export const emailsSent = new client.Counter({
  name: 'donorlens_emails_sent_total',
  help: 'Total emails sent',
  labelNames: ['template', 'status'] as const,
  registers: [register],
});

// ── Helper: normalise route for labels ────────────────────────────
function normalizeRoute(url: string): string {
  return url
    .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '/:id')
    .replace(/\/\d+/g, '/:id')
    .split('?')[0];
}

// ── Fastify plugin ────────────────────────────────────────────────
export function registerMetricsHooks(server: FastifyInstance) {
  server.addHook('onRequest', async (_request: FastifyRequest) => {
    httpActiveConnections.inc();
  });

  server.addHook('onResponse', async (request: FastifyRequest, reply: FastifyReply) => {
    httpActiveConnections.dec();
    const route = normalizeRoute(request.url);
    const labels = {
      method: request.method,
      route,
      status_code: String(reply.statusCode),
    };

    httpRequestsTotal.inc(labels);

    const startTime = (request as any).startTime;
    if (startTime) {
      const durationSec = Number(process.hrtime.bigint() - startTime) / 1e9;
      httpRequestDuration.observe(labels, durationSec);
    }
  });
}

// ── Collect DB pool stats periodically ────────────────────────────
export function startPoolMetricsCollection(
  getPoolStats: () => {
    totalCount: number;
    idleCount: number;
    waitingCount: number;
  }
) {
  const interval = setInterval(() => {
    const stats = getPoolStats();
    dbPoolTotal.set(stats.totalCount);
    dbPoolIdle.set(stats.idleCount);
    dbPoolWaiting.set(stats.waitingCount);
  }, 5000);
  interval.unref();
  return interval;
}

// ── Metrics endpoint handler ──────────────────────────────────────
export async function metricsHandler(_request: FastifyRequest, reply: FastifyReply) {
  reply.header('Content-Type', register.contentType);
  return register.metrics();
}

export { register };
