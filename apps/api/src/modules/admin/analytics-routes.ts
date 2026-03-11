import { FastifyInstance } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requirePlatformAdmin } from '../../infrastructure/auth/platform-admin.js';
import { pool } from '../../infrastructure/database/client.js';
import { sendSuccess } from '../../infrastructure/http/response.js';

export async function analyticsRoutes(app: FastifyInstance) {
  const adminPreHandler = [requireAuth, requirePlatformAdmin];

  // ── Platform Analytics ─────────────────────────────────────────────────
  app.get('/api/admin/analytics', { preHandler: adminPreHandler }, async (_request, reply) => {
    const [weeklySignups, monthlySignups, weeklyOrgs, monthlyDonations, activeUsers] =
      await Promise.all([
        pool
          .query(
            `
          SELECT date_trunc('week', created_at)::date AS week, COUNT(*) AS count
          FROM users
          WHERE created_at >= NOW() - INTERVAL '12 weeks'
          GROUP BY 1 ORDER BY 1
        `
          )
          .catch(() => ({ rows: [] })),

        pool
          .query(
            `
          SELECT date_trunc('month', created_at)::date AS month, COUNT(*) AS count
          FROM users
          WHERE created_at >= NOW() - INTERVAL '12 months'
          GROUP BY 1 ORDER BY 1
        `
          )
          .catch(() => ({ rows: [] })),

        pool
          .query(
            `
          SELECT date_trunc('week', created_at)::date AS week, COUNT(*) AS count
          FROM organizations
          WHERE created_at >= NOW() - INTERVAL '12 weeks'
          GROUP BY 1 ORDER BY 1
        `
          )
          .catch(() => ({ rows: [] })),

        pool
          .query(
            `
          SELECT date_trunc('month', created_at)::date AS month,
                 COUNT(*) AS count,
                 COALESCE(SUM(amount), 0) AS volume
          FROM donations
          WHERE created_at >= NOW() - INTERVAL '12 months'
          GROUP BY 1 ORDER BY 1
        `
          )
          .catch(() => ({ rows: [] })),

        pool
          .query(
            `
          SELECT
            COUNT(*) FILTER (WHERE last_login_at >= NOW() - INTERVAL '1 day') AS dau,
            COUNT(*) FILTER (WHERE last_login_at >= NOW() - INTERVAL '7 days') AS wau,
            COUNT(*) FILTER (WHERE last_login_at >= NOW() - INTERVAL '30 days') AS mau,
            COUNT(*) AS total_users
          FROM users
        `
          )
          .catch(() => ({ rows: [{ dau: 0, wau: 0, mau: 0, total_users: 0 }] })),
      ]);

    return sendSuccess(reply, {
      weeklySignups: weeklySignups.rows,
      monthlySignups: monthlySignups.rows,
      weeklyOrgs: weeklyOrgs.rows,
      monthlyDonations: monthlyDonations.rows,
      engagement: activeUsers.rows[0],
    });
  });

  // ── Org Benchmarks ─────────────────────────────────────────────────────
  app.get('/api/admin/benchmarks', { preHandler: adminPreHandler }, async (_request, reply) => {
    const result = await pool
      .query(
        `
      SELECT
        o.id,
        o.name,
        o.created_at,
        COALESCE(d.total_donations, 0)::int AS total_donations,
        COALESCE(d.donation_volume, 0)::numeric AS donation_volume,
        COALESCE(d.avg_gift, 0)::numeric AS avg_gift,
        COALESCE(ct.donor_count, 0)::int AS donor_count,
        COALESCE(camp.campaign_count, 0)::int AS campaign_count,
        COALESCE(ev.event_count, 0)::int AS event_count
      FROM organizations o
      LEFT JOIN LATERAL (
        SELECT COUNT(*) AS total_donations, SUM(amount) AS donation_volume, AVG(amount) AS avg_gift
        FROM donations WHERE organization_id = o.id
      ) d ON true
      LEFT JOIN LATERAL (
        SELECT COUNT(*) AS donor_count FROM contacts WHERE organization_id = o.id
      ) ct ON true
      LEFT JOIN LATERAL (
        SELECT COUNT(*) AS campaign_count FROM campaigns WHERE organization_id = o.id
      ) camp ON true
      LEFT JOIN LATERAL (
        SELECT COUNT(*) AS event_count FROM events WHERE organization_id = o.id
      ) ev ON true
      ORDER BY COALESCE(d.donation_volume, 0) DESC
      LIMIT 100
    `
      )
      .catch(() => ({ rows: [] }));

    return sendSuccess(reply, result.rows);
  });

  // ── Background Jobs ────────────────────────────────────────────────────
  app.get('/api/admin/jobs', { preHandler: adminPreHandler }, async (_request, reply) => {
    // Query BullMQ-style jobs from any available job tracking table, fallback to empty
    const result = await pool
      .query(
        `
      SELECT
        id, queue_name, job_name, status, attempts, created_at, started_at, completed_at, failed_at, error
      FROM background_jobs
      ORDER BY created_at DESC
      LIMIT 100
    `
      )
      .catch(() => ({ rows: [] }));

    // Also gather basic counts by status
    const stats = await pool
      .query(
        `
      SELECT
        status,
        COUNT(*) AS count
      FROM background_jobs
      WHERE created_at >= NOW() - INTERVAL '24 hours'
      GROUP BY status
    `
      )
      .catch(() => ({ rows: [] }));

    return sendSuccess(reply, {
      jobs: result.rows,
      stats: stats.rows,
    });
  });
}
