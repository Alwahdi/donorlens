import { FastifyInstance } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requirePlatformAdmin } from '../../infrastructure/auth/platform-admin.js';
import { pool } from '../../infrastructure/database/client.js';
import { sendSuccess } from '../../infrastructure/http/response.js';

export async function monitoringRoutes(app: FastifyInstance) {
  const adminPreHandler = [requireAuth, requirePlatformAdmin];

  // ── Request Metrics ───────────────────────────────────────────────────
  app.get(
    '/api/admin/monitoring/requests',
    { preHandler: adminPreHandler },
    async (_request, reply) => {
      const memory = process.memoryUsage();
      const uptime = process.uptime();

      return sendSuccess(reply, {
        uptime,
        memory: {
          heapUsed: memory.heapUsed,
          heapTotal: memory.heapTotal,
          rss: memory.rss,
          external: memory.external,
        },
      });
    }
  );

  // ── Database Stats ────────────────────────────────────────────────────
  app.get(
    '/api/admin/monitoring/database',
    { preHandler: adminPreHandler },
    async (_request, reply) => {
      const [tables, migrations, connections, sizes] = await Promise.all([
        pool.query(`
        SELECT relname as table_name, n_live_tup as row_count, n_dead_tup as dead_rows,
               last_vacuum, last_autovacuum, last_analyze
        FROM pg_stat_user_tables
        WHERE schemaname = 'public'
        ORDER BY n_live_tup DESC
      `),
        pool
          .query(
            `
        SELECT name, executed_at FROM kysely_migration ORDER BY name
      `
          )
          .catch(() => ({ rows: [] })),
        pool.query(`
        SELECT count(*) as total, count(*) FILTER (WHERE state = 'active') as active,
               count(*) FILTER (WHERE state = 'idle') as idle
        FROM pg_stat_activity WHERE datname = current_database()
      `),
        pool.query(`
        SELECT relname as table_name,
               pg_size_pretty(pg_total_relation_size(c.oid)) as total_size,
               pg_size_pretty(pg_relation_size(c.oid)) as data_size,
               pg_size_pretty(pg_indexes_size(c.oid)) as index_size
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind = 'r'
        ORDER BY pg_total_relation_size(c.oid) DESC
        LIMIT 30
      `),
      ]);

      return sendSuccess(reply, {
        tables: tables.rows,
        migrations: migrations.rows,
        connections: connections.rows[0],
        sizes: sizes.rows,
        pool: {
          totalCount: pool.totalCount,
          idleCount: pool.idleCount,
          waitingCount: pool.waitingCount,
        },
      });
    }
  );

  // ── Webhook Delivery Stats ────────────────────────────────────────────
  app.get(
    '/api/admin/monitoring/webhooks',
    { preHandler: adminPreHandler },
    async (_request, reply) => {
      const [endpoints, recentDeliveries, stats] = await Promise.all([
        pool
          .query(
            `
        SELECT we.id, we.organization_id, we.url, we.events, we.is_active, we.created_at,
               o.name as org_name,
               (SELECT COUNT(*) FROM webhook_deliveries wd WHERE wd.endpoint_id = we.id AND wd.status_code >= 200 AND wd.status_code < 300) as success_count,
               (SELECT COUNT(*) FROM webhook_deliveries wd WHERE wd.endpoint_id = we.id AND (wd.status_code < 200 OR wd.status_code >= 300 OR wd.status_code IS NULL)) as failure_count
        FROM webhook_endpoints we
        JOIN organizations o ON o.id = we.organization_id
        ORDER BY we.created_at DESC
        LIMIT 100
      `
          )
          .catch(() => ({ rows: [] })),
        pool
          .query(
            `
        SELECT wd.id, wd.endpoint_id, wd.event_type, wd.status_code, wd.response_time_ms,
               wd.attempt_count, wd.created_at,
               we.url
        FROM webhook_deliveries wd
        JOIN webhook_endpoints we ON we.id = wd.endpoint_id
        ORDER BY wd.created_at DESC
        LIMIT 50
      `
          )
          .catch(() => ({ rows: [] })),
        pool
          .query(
            `
        SELECT
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE status_code >= 200 AND status_code < 300) as successful,
          COUNT(*) FILTER (WHERE status_code < 200 OR status_code >= 300 OR status_code IS NULL) as failed,
          AVG(response_time_ms) as avg_response_time
        FROM webhook_deliveries
        WHERE created_at >= NOW() - INTERVAL '24 hours'
      `
          )
          .catch(() => ({ rows: [{ total: 0, successful: 0, failed: 0, avg_response_time: 0 }] })),
      ]);

      return sendSuccess(reply, {
        endpoints: endpoints.rows,
        recentDeliveries: recentDeliveries.rows,
        stats24h: stats.rows[0],
      });
    }
  );

  // ── Email Delivery Stats ────────────────────────────────────────────────
  app.get(
    '/api/admin/monitoring/email-stats',
    { preHandler: adminPreHandler },
    async (_request, reply) => {
      const [stats, recentEmails] = await Promise.all([
        pool
          .query(
            `
        SELECT
          COUNT(*) as total_sent,
          COUNT(*) FILTER (WHERE status = 'delivered') as delivered,
          COUNT(*) FILTER (WHERE status = 'bounced') as bounced,
          COUNT(*) FILTER (WHERE status = 'opened') as opened,
          COUNT(*) FILTER (WHERE status = 'failed') as failed,
          COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '24 hours') as sent_24h,
          COUNT(*) FILTER (WHERE status = 'delivered' AND created_at >= NOW() - INTERVAL '24 hours') as delivered_24h
        FROM email_logs
      `
          )
          .catch(() => ({
            rows: [
              {
                total_sent: 0,
                delivered: 0,
                bounced: 0,
                opened: 0,
                failed: 0,
                sent_24h: 0,
                delivered_24h: 0,
              },
            ],
          })),
        pool
          .query(
            `
        SELECT id, recipient, subject, status, template_key, created_at, delivered_at, opened_at
        FROM email_logs
        ORDER BY created_at DESC
        LIMIT 50
      `
          )
          .catch(() => ({ rows: [] })),
      ]);

      const s = stats.rows[0] as any;
      const totalSent = Number(s.total_sent) || 0;
      return sendSuccess(reply, {
        stats: {
          totalSent,
          delivered: Number(s.delivered) || 0,
          bounced: Number(s.bounced) || 0,
          opened: Number(s.opened) || 0,
          failed: Number(s.failed) || 0,
          deliveryRate:
            totalSent > 0 ? (((Number(s.delivered) || 0) / totalSent) * 100).toFixed(1) : '0.0',
          openRate:
            totalSent > 0 ? (((Number(s.opened) || 0) / totalSent) * 100).toFixed(1) : '0.0',
          bounceRate:
            totalSent > 0 ? (((Number(s.bounced) || 0) / totalSent) * 100).toFixed(1) : '0.0',
          sent24h: Number(s.sent_24h) || 0,
          delivered24h: Number(s.delivered_24h) || 0,
        },
        recentEmails: recentEmails.rows,
      });
    }
  );

  // ── Rate Limiting Stats ─────────────────────────────────────────────────
  app.get(
    '/api/admin/monitoring/rate-limits',
    { preHandler: adminPreHandler },
    async (_request, reply) => {
      const rateLimitConfig = [
        { endpoint: 'Global (all routes)', limit: '100 req/min', window: '1 minute' },
        { endpoint: 'POST /api/auth/login', limit: '10 req/min', window: '1 minute' },
        { endpoint: 'POST /api/auth/register', limit: '5 req/min', window: '1 minute' },
        { endpoint: 'POST /api/auth/forgot-password', limit: '3 req/min', window: '1 minute' },
        { endpoint: 'POST /api/payments/*', limit: '20 req/min', window: '1 minute' },
        { endpoint: 'POST /api/donations', limit: '30 req/min', window: '1 minute' },
        { endpoint: 'GET /api/admin/*', limit: '60 req/min', window: '1 minute' },
      ];

      const violations = await pool
        .query(
          `
      SELECT path, method, COUNT(*) as violation_count,
             MAX(created_at) as last_violation,
             COUNT(DISTINCT ip_address) as unique_ips
      FROM rate_limit_violations
      WHERE created_at >= NOW() - INTERVAL '24 hours'
      GROUP BY path, method
      ORDER BY violation_count DESC
      LIMIT 50
    `
        )
        .catch(() => ({ rows: [] }));

      const totalViolations = await pool
        .query(
          `
      SELECT
        COUNT(*) as total_24h,
        COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '1 hour') as total_1h,
        COUNT(DISTINCT ip_address) as unique_ips_24h
      FROM rate_limit_violations
      WHERE created_at >= NOW() - INTERVAL '24 hours'
    `
        )
        .catch(() => ({ rows: [{ total_24h: 0, total_1h: 0, unique_ips_24h: 0 }] }));

      return sendSuccess(reply, {
        config: rateLimitConfig,
        violations: violations.rows,
        summary: totalViolations.rows[0],
      });
    }
  );

  // ── Error Tracking ──────────────────────────────────────────────────────
  app.get(
    '/api/admin/monitoring/errors',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { limit = '50' } = request.query as { limit?: string };

      const [errorSummary, recentErrors] = await Promise.all([
        pool
          .query(
            `
        SELECT error_code, error_message, COUNT(*) as occurrence_count,
               MAX(created_at) as last_seen, MIN(created_at) as first_seen,
               CASE
                 WHEN MAX(created_at) >= NOW() - INTERVAL '1 hour' THEN 'active'
                 WHEN MAX(created_at) >= NOW() - INTERVAL '24 hours' THEN 'recent'
                 ELSE 'stale'
               END as status
        FROM application_errors
        WHERE created_at >= NOW() - INTERVAL '7 days'
        GROUP BY error_code, error_message
        ORDER BY occurrence_count DESC
        LIMIT ${Math.min(Number(limit) || 50, 100)}
      `
          )
          .catch(() => ({ rows: [] })),
        pool
          .query(
            `
        SELECT id, error_code, error_message, stack_trace, request_path, request_method,
               user_id, organization_id, created_at
        FROM application_errors
        ORDER BY created_at DESC
        LIMIT 50
      `
          )
          .catch(() => ({ rows: [] })),
      ]);

      const totalStats = await pool
        .query(
          `
      SELECT
        COUNT(*) as total_7d,
        COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '24 hours') as total_24h,
        COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '1 hour') as total_1h,
        COUNT(DISTINCT error_code) as unique_errors
      FROM application_errors
      WHERE created_at >= NOW() - INTERVAL '7 days'
    `
        )
        .catch(() => ({ rows: [{ total_7d: 0, total_24h: 0, total_1h: 0, unique_errors: 0 }] }));

      return sendSuccess(reply, {
        summary: totalStats.rows[0],
        errorGroups: errorSummary.rows,
        recentErrors: recentErrors.rows,
      });
    }
  );

  // ── Job Queue Monitoring ────────────────────────────────────────────────
  app.get(
    '/api/admin/monitoring/jobs',
    { preHandler: adminPreHandler },
    async (_request, reply) => {
      const [jobStats, recentJobs, queueDepth] = await Promise.all([
        pool
          .query(
            `
        SELECT job_type,
               COUNT(*) as total,
               COUNT(*) FILTER (WHERE status = 'completed') as completed,
               COUNT(*) FILTER (WHERE status = 'failed') as failed,
               COUNT(*) FILTER (WHERE status = 'pending') as pending,
               COUNT(*) FILTER (WHERE status = 'running') as running,
               AVG(EXTRACT(EPOCH FROM (completed_at - created_at))) as avg_duration_sec
        FROM worker_jobs
        WHERE created_at >= NOW() - INTERVAL '24 hours'
        GROUP BY job_type
        ORDER BY total DESC
      `
          )
          .catch(() => ({ rows: [] })),
        pool
          .query(
            `
        SELECT id, job_type, status, payload, error_message, attempts,
               created_at, started_at, completed_at,
               EXTRACT(EPOCH FROM (COALESCE(completed_at, NOW()) - created_at)) as duration_sec
        FROM worker_jobs
        ORDER BY created_at DESC
        LIMIT 50
      `
          )
          .catch(() => ({ rows: [] })),
        pool
          .query(
            `
        SELECT
          COUNT(*) FILTER (WHERE status = 'pending') as pending,
          COUNT(*) FILTER (WHERE status = 'running') as running,
          COUNT(*) FILTER (WHERE status = 'completed' AND created_at >= NOW() - INTERVAL '24 hours') as completed_24h,
          COUNT(*) FILTER (WHERE status = 'failed' AND created_at >= NOW() - INTERVAL '24 hours') as failed_24h
        FROM worker_jobs
      `
          )
          .catch(() => ({ rows: [{ pending: 0, running: 0, completed_24h: 0, failed_24h: 0 }] })),
      ]);

      return sendSuccess(reply, {
        stats: jobStats.rows,
        recentJobs: recentJobs.rows,
        queue: queueDepth.rows[0],
      });
    }
  );

  // ── Notification Templates ──────────────────────────────────────────────
  app.get(
    '/api/admin/notification-templates',
    { preHandler: adminPreHandler },
    async (_request, reply) => {
      const templates = await pool
        .query(
          `
      SELECT id, key, name, channel, subject, body_template, variables, is_active, updated_at, created_at
      FROM notification_templates
      ORDER BY channel, name
    `
        )
        .catch(() => ({ rows: [] }));

      return sendSuccess(reply, templates.rows);
    }
  );
}
