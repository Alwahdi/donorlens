import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requirePlatformAdmin } from '../../infrastructure/auth/platform-admin.js';
import { pool } from '../../infrastructure/database/client.js';
import { sendSuccess, sendPaginated, sendNotFound } from '../../infrastructure/http/response.js';
import { logAdminAction } from '../../infrastructure/audit/admin-audit.js';

const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export async function financeRoutes(app: FastifyInstance) {
  const adminPreHandler = [requireAuth, requirePlatformAdmin];

  // ── Stripe Connect Accounts ─────────────────────────────────────────────
  app.get('/api/admin/stripe/accounts', { preHandler: adminPreHandler }, async (request, reply) => {
    const { page, limit } = paginationSchema.parse(request.query);
    const offset = (page - 1) * limit;

    const [countRes, dataRes] = await Promise.all([
      pool.query('SELECT COUNT(*) as total FROM stripe_accounts'),
      pool.query(
        `SELECT
          sa.id, sa.organization_id, sa.stripe_account_id,
          sa.onboarding_complete, sa.charges_enabled, sa.payouts_enabled,
          sa.created_at,
          o.name AS org_name, o.verification_status
        FROM stripe_accounts sa
        JOIN organizations o ON o.id = sa.organization_id
        ORDER BY sa.created_at DESC
        LIMIT $1 OFFSET $2`,
        [limit, offset]
      ),
    ]);

    return sendPaginated(reply, dataRes.rows, {
      page,
      limit,
      total: Number((countRes.rows[0] as any).total),
      totalPages: Math.ceil(Number((countRes.rows[0] as any).total) / limit),
    });
  });

  // ── Stripe Account Stats ────────────────────────────────────────────────
  app.get('/api/admin/stripe/stats', { preHandler: adminPreHandler }, async (_request, reply) => {
    const result = await pool.query(`
      SELECT
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE onboarding_complete = true AND charges_enabled = true) as active,
        COUNT(*) FILTER (WHERE onboarding_complete = false) as pending_onboarding,
        COUNT(*) FILTER (WHERE onboarding_complete = true AND charges_enabled = false) as restricted
      FROM stripe_accounts
    `);

    const row = result.rows[0] as any;
    return sendSuccess(reply, {
      total: Number(row.total),
      active: Number(row.active),
      pendingOnboarding: Number(row.pending_onboarding),
      restricted: Number(row.restricted),
    });
  });

  // ── Platform Fee Summary ────────────────────────────────────────────────
  app.get('/api/admin/finance/fees', { preHandler: adminPreHandler }, async (_request, reply) => {
    const [monthlyRes, totalRes] = await Promise.all([
      pool.query(`
        SELECT
          date_trunc('month', created_at) AS month,
          COALESCE(SUM(amount), 0) AS total_volume,
          COALESCE(SUM(amount * 0.029), 0) AS platform_fees,
          COUNT(*) AS transaction_count
        FROM payment_records
        WHERE status = 'succeeded' AND created_at >= NOW() - INTERVAL '12 months'
        GROUP BY date_trunc('month', created_at)
        ORDER BY month DESC
      `),
      pool.query(`
        SELECT
          COALESCE(SUM(amount), 0) AS total_volume,
          COALESCE(SUM(amount * 0.029), 0) AS total_fees,
          COUNT(*) AS total_transactions,
          COALESCE(AVG(amount), 0) AS avg_transaction,
          COALESCE(SUM(amount) FILTER (WHERE created_at >= date_trunc('month', CURRENT_DATE)), 0) AS mtd_volume,
          COALESCE(SUM(amount * 0.029) FILTER (WHERE created_at >= date_trunc('month', CURRENT_DATE)), 0) AS mtd_fees
        FROM payment_records
        WHERE status = 'succeeded'
      `),
    ]);

    return sendSuccess(reply, {
      monthly: monthlyRes.rows,
      totals: totalRes.rows[0],
    });
  });

  // ── Top Orgs by Volume ──────────────────────────────────────────────────
  app.get(
    '/api/admin/finance/top-orgs',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { limit } = z
        .object({ limit: z.coerce.number().int().min(1).max(50).default(10) })
        .parse(request.query);

      const result = await pool.query(
        `SELECT
        o.id, o.name,
        COALESCE(SUM(pr.amount), 0) AS total_volume,
        COALESCE(SUM(pr.amount * 0.029), 0) AS total_fees,
        COUNT(pr.id) AS transaction_count
      FROM organizations o
      LEFT JOIN payment_records pr ON pr.organization_id = o.id AND pr.status = 'succeeded'
      WHERE o.deleted_at IS NULL
      GROUP BY o.id, o.name
      HAVING SUM(pr.amount) > 0
      ORDER BY total_volume DESC
      LIMIT $1`,
        [limit]
      );

      return sendSuccess(reply, result.rows);
    }
  );

  // ── Refund (admin-initiated) ────────────────────────────────────────────
  app.post(
    '/api/admin/donations/:id/refund',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const { amount, reason } = z
        .object({
          amount: z.number().positive().optional(),
          reason: z.string().max(500).optional(),
        })
        .parse(request.body ?? {});

      const adminId = (request.user as any).id;

      const donation = await pool.query(
        'SELECT * FROM donations WHERE id = $1 AND deleted_at IS NULL',
        [id]
      );

      if (donation.rows.length === 0) return sendNotFound(reply, 'Donation not found');

      const d = donation.rows[0] as any;
      const refundAmount = amount ?? d.amount;

      await pool.query(
        `UPDATE donations SET status = 'refunded', updated_at = NOW() WHERE id = $1`,
        [id]
      );

      await logAdminAction({
        adminUserId: adminId,
        action: 'admin_refund',
        targetType: 'organization',
        targetId: d.organization_id,
        details: { donationId: id, amount: refundAmount, reason },
        request,
      });

      return sendSuccess(reply, { message: 'Refund processed', refundAmount });
    }
  );

  // ── Subscriptions Overview ──────────────────────────────────────────────
  app.get('/api/admin/subscriptions', { preHandler: adminPreHandler }, async (request, reply) => {
    const { page, limit } = paginationSchema.parse(request.query);
    const offset = (page - 1) * limit;

    const [countRes, dataRes] = await Promise.all([
      pool.query('SELECT COUNT(*) as total FROM subscriptions'),
      pool.query(
        `SELECT
          s.*,
          o.name AS org_name
        FROM subscriptions s
        JOIN organizations o ON o.id = s.organization_id
        ORDER BY s.created_at DESC
        LIMIT $1 OFFSET $2`,
        [limit, offset]
      ),
    ]);

    return sendPaginated(reply, dataRes.rows, {
      page,
      limit,
      total: Number((countRes.rows[0] as any).total),
      totalPages: Math.ceil(Number((countRes.rows[0] as any).total) / limit),
    });
  });
}
