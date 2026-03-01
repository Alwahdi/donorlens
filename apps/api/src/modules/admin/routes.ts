import { FastifyInstance } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requirePlatformAdmin } from '../../infrastructure/auth/platform-admin.js';
import { logAdminAction } from '../../infrastructure/audit/admin-audit.js';
import { sendSuccess, sendPaginated, sendBadRequest, sendNotFound } from '../../infrastructure/http/response.js';
import { pool } from '../../infrastructure/database/client.js';

export async function adminRoutes(app: FastifyInstance) {
  const adminPreHandler = [requireAuth, requirePlatformAdmin];

  // ── Platform Stats ──────────────────────────────────────────────────────
  app.get('/api/admin/stats', { preHandler: adminPreHandler }, async (request, reply) => {
    const [orgs, users, donations, pendingVerifications, revenue] = await Promise.all([
      pool.query(`
        SELECT
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE verification_status = 'verified') as verified,
          COUNT(*) FILTER (WHERE verification_status = 'pending') as pending,
          COUNT(*) FILTER (WHERE verification_status = 'suspended') as suspended
        FROM organizations WHERE deleted_at IS NULL
      `),
      pool.query('SELECT COUNT(*) as total FROM users'),
      pool.query(`
        SELECT
          COUNT(*) as total_count,
          COALESCE(SUM(amount), 0) as total_volume,
          COUNT(*) FILTER (WHERE date >= date_trunc('month', CURRENT_DATE)) as mtd_count,
          COALESCE(SUM(amount) FILTER (WHERE date >= date_trunc('month', CURRENT_DATE)), 0) as mtd_volume
        FROM donations WHERE deleted_at IS NULL AND status = 'completed'
      `),
      pool.query(`
        SELECT COUNT(*) as total
        FROM organization_verifications
        WHERE status = 'pending'
      `),
      pool.query(`
        SELECT
          COALESCE(SUM(amount), 0) as total_platform_fees
        FROM payment_records
        WHERE status = 'succeeded'
          AND created_at >= date_trunc('month', CURRENT_DATE)
      `),
    ]);

    const orgRow = orgs.rows[0] as any;
    const userRow = users.rows[0] as any;
    const donationRow = donations.rows[0] as any;
    const verificationRow = pendingVerifications.rows[0] as any;
    const revenueRow = revenue.rows[0] as any;

    return sendSuccess(reply, {
      organizations: {
        total: Number(orgRow.total),
        verified: Number(orgRow.verified),
        pending: Number(orgRow.pending),
        suspended: Number(orgRow.suspended),
      },
      users: { total: Number(userRow.total) },
      donations: {
        totalCount: Number(donationRow.total_count),
        totalVolume: Number(donationRow.total_volume),
        mtdCount: Number(donationRow.mtd_count),
        mtdVolume: Number(donationRow.mtd_volume),
      },
      pendingVerifications: Number(verificationRow.total),
      platformFees: {
        mtd: Number(revenueRow.total_platform_fees),
      },
    });
  });

  // ── List Organizations ──────────────────────────────────────────────────
  app.get('/api/admin/organizations', { preHandler: adminPreHandler }, async (request, reply) => {
    const { page = 1, limit = 20, status, search } = request.query as any;
    const offset = (Number(page) - 1) * Number(limit);

    let whereClause = 'WHERE o.deleted_at IS NULL';
    const params: any[] = [];
    let paramIdx = 1;

    if (status) {
      whereClause += ` AND o.verification_status = $${paramIdx++}`;
      params.push(status);
    }
    if (search) {
      whereClause += ` AND o.name ILIKE $${paramIdx++}`;
      params.push(`%${search}%`);
    }

    const countQuery = await pool.query(
      `SELECT COUNT(*) as total FROM organizations o ${whereClause}`,
      params
    );
    const total = Number((countQuery.rows[0] as any).total);

    const dataQuery = await pool.query(
      `SELECT
        o.id, o.name,
        o.verification_status AS "verificationStatus",
        o.created_at AS "createdAt",
        (SELECT COUNT(*) FROM organization_members WHERE organization_id = o.id) AS "memberCount",
        (SELECT COUNT(*) FROM donations WHERE organization_id = o.id AND deleted_at IS NULL) AS "totalDonations",
        (SELECT COALESCE(SUM(amount), 0) FROM donations WHERE organization_id = o.id AND deleted_at IS NULL AND status = 'completed') AS "donationVolume",
        (SELECT COUNT(*) > 0 FROM stripe_accounts WHERE organization_id = o.id AND onboarding_complete = true) AS "stripeConnected"
      FROM organizations o
      ${whereClause}
      ORDER BY o.created_at DESC
      LIMIT $${paramIdx++} OFFSET $${paramIdx++}`,
      [...params, Number(limit), offset]
    );

    const totalPages = Math.ceil(total / Number(limit));
    return sendPaginated(reply, dataQuery.rows, {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages,
    });
  });

  // ── Get Organization Detail ─────────────────────────────────────────────
  app.get('/api/admin/organizations/:id', { preHandler: adminPreHandler }, async (request, reply) => {
    const { id } = request.params as { id: string };

    const orgQuery = await pool.query(
      `SELECT
        o.id, o.name, o.slug, o.email, o.phone, o.website,
        o.verification_status AS "verificationStatus",
        o.created_at AS "createdAt",
        o.updated_at AS "updatedAt",
        (SELECT COUNT(*) FROM organization_members WHERE organization_id = o.id) AS "memberCount",
        (SELECT COUNT(*) FROM donations WHERE organization_id = o.id AND deleted_at IS NULL) AS "totalDonations",
        (SELECT COALESCE(SUM(amount), 0) FROM donations WHERE organization_id = o.id AND deleted_at IS NULL AND status = 'completed') AS "donationVolume",
        (SELECT COUNT(*) FROM contacts WHERE organization_id = o.id AND deleted_at IS NULL) AS "contactCount",
        (SELECT COUNT(*) FROM campaigns WHERE organization_id = o.id AND deleted_at IS NULL) AS "campaignCount",
        (SELECT COUNT(*) FROM events WHERE organization_id = o.id AND deleted_at IS NULL) AS "eventCount",
        (SELECT COUNT(*) > 0 FROM stripe_accounts WHERE organization_id = o.id AND onboarding_complete = true) AS "stripeConnected"
      FROM organizations o WHERE o.id = $1`,
      [id]
    );

    if (orgQuery.rows.length === 0) {
      return reply.status(404).send({ error: { message: 'Organization not found', code: 'NOT_FOUND' } });
    }

    const membersQuery = await pool.query(
      `SELECT om.user_id AS "userId", om.role, om.joined_at AS "joinedAt", u.email,
              u.first_name AS "firstName", u.last_name AS "lastName", u.created_at AS "createdAt"
       FROM organization_members om
       JOIN users u ON u.id = om.user_id
       WHERE om.organization_id = $1
       ORDER BY om.joined_at ASC`,
      [id]
    );

    const stripeQuery = await pool.query(
      `SELECT stripe_account_id AS "stripeAccountId",
              onboarding_complete AS "onboardingComplete",
              charges_enabled AS "chargesEnabled",
              payouts_enabled AS "payoutsEnabled"
       FROM stripe_accounts WHERE organization_id = $1 LIMIT 1`,
      [id]
    );

    return sendSuccess(reply, {
      ...orgQuery.rows[0],
      members: membersQuery.rows,
      stripe: stripeQuery.rows[0] || null,
    });
  });

  // ── Suspend Organization ────────────────────────────────────────────────
  app.post('/api/admin/organizations/:id/suspend', { preHandler: adminPreHandler }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const { reason } = request.body as { reason?: string };
    const adminId = (request.user as any).id;

    await pool.query(
      `UPDATE organizations SET verification_status = 'suspended', updated_at = NOW() WHERE id = $1`,
      [id]
    );

    await logAdminAction({
      adminUserId: adminId,
      action: 'suspend_organization',
      targetType: 'organization',
      targetId: id,
      details: { reason },
      request,
    });

    return sendSuccess(reply, { message: 'Organization suspended' });
  });

  // ── Unsuspend Organization ──────────────────────────────────────────────
  app.post('/api/admin/organizations/:id/unsuspend', { preHandler: adminPreHandler }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const adminId = (request.user as any).id;

    await pool.query(
      `UPDATE organizations SET verification_status = 'verified', updated_at = NOW() WHERE id = $1`,
      [id]
    );

    await logAdminAction({
      adminUserId: adminId,
      action: 'unsuspend_organization',
      targetType: 'organization',
      targetId: id,
      request,
    });

    return sendSuccess(reply, { message: 'Organization unsuspended' });
  });

  // ── List Users ──────────────────────────────────────────────────────────
  app.get('/api/admin/users', { preHandler: adminPreHandler }, async (request, reply) => {
    const { page = 1, limit = 20, search } = request.query as any;
    const offset = (Number(page) - 1) * Number(limit);

    let whereClause = 'WHERE 1=1';
    const params: any[] = [];
    let paramIdx = 1;

    if (search) {
      whereClause += ` AND u.email ILIKE $${paramIdx++}`;
      params.push(`%${search}%`);
    }

    const countQuery = await pool.query(
      `SELECT COUNT(*) as total FROM users u ${whereClause}`,
      params
    );
    const total = Number((countQuery.rows[0] as any).total);

    const dataQuery = await pool.query(
      `SELECT
        u.id, u.email, u.created_at, u.last_login_at,
        (SELECT EXISTS(SELECT 1 FROM platform_admins WHERE user_id = u.id)) as is_platform_admin,
        COALESCE(
          (SELECT json_agg(json_build_object(
            'id', o.id, 'name', o.name, 'role', om.role
          ))
          FROM organization_members om
          JOIN organizations o ON o.id = om.organization_id
          WHERE om.user_id = u.id),
          '[]'::json
        ) as organizations
      FROM users u
      ${whereClause}
      ORDER BY u.created_at DESC
      LIMIT $${paramIdx++} OFFSET $${paramIdx++}`,
      [...params, Number(limit), offset]
    );

    const totalPages = Math.ceil(total / Number(limit));
    return sendPaginated(reply, dataQuery.rows, {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages,
    });
  });

  // ── Disable User ────────────────────────────────────────────────────────
  app.post('/api/admin/users/:id/disable', { preHandler: adminPreHandler }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const { reason } = request.body as { reason?: string };
    const adminId = (request.user as any).id;

    await pool.query(
      `UPDATE users SET is_active = false, updated_at = NOW() WHERE id = $1`,
      [id]
    );

    await logAdminAction({
      adminUserId: adminId,
      action: 'disable_user',
      targetType: 'user',
      targetId: id,
      details: { reason },
      request,
    });

    return sendSuccess(reply, { message: 'User disabled' });
  });

  // ── Enable User ─────────────────────────────────────────────────────────
  app.post('/api/admin/users/:id/enable', { preHandler: adminPreHandler }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const adminId = (request.user as any).id;

    await pool.query(
      `UPDATE users SET is_active = true, updated_at = NOW() WHERE id = $1`,
      [id]
    );

    await logAdminAction({
      adminUserId: adminId,
      action: 'enable_user',
      targetType: 'user',
      targetId: id,
      request,
    });

    return sendSuccess(reply, { message: 'User enabled' });
  });

  // ── Grant Platform Admin ────────────────────────────────────────────────
  app.post('/api/admin/users/:id/grant-admin', { preHandler: adminPreHandler }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const adminId = (request.user as any).id;

    await pool.query(
      `INSERT INTO platform_admins (user_id, granted_by) VALUES ($1, $2) ON CONFLICT (user_id) DO NOTHING`,
      [id, adminId]
    );

    await logAdminAction({
      adminUserId: adminId,
      action: 'grant_platform_admin',
      targetType: 'user',
      targetId: id,
      request,
    });

    return sendSuccess(reply, { message: 'Platform admin access granted' });
  });

  // ── Revoke Platform Admin ───────────────────────────────────────────────
  app.post('/api/admin/users/:id/revoke-admin', { preHandler: adminPreHandler }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const adminId = (request.user as any).id;

    if (id === adminId) {
      return reply.status(400).send({
        error: { message: 'Cannot revoke your own admin access', code: 'SELF_REVOKE' },
      });
    }

    await pool.query('DELETE FROM platform_admins WHERE user_id = $1', [id]);

    await logAdminAction({
      adminUserId: adminId,
      action: 'revoke_platform_admin',
      targetType: 'user',
      targetId: id,
      request,
    });

    return sendSuccess(reply, { message: 'Platform admin access revoked' });
  });

  // ── Revenue Stats ───────────────────────────────────────────────────────
  app.get('/api/admin/revenue', { preHandler: adminPreHandler }, async (request, reply) => {
    const { period = '12m' } = request.query as any;

    const monthlyRevenue = await pool.query(`
      SELECT
        date_trunc('month', date) as month,
        COUNT(*) as donation_count,
        COALESCE(SUM(amount), 0) as donation_volume,
        COALESCE(SUM(amount), 0) * 0.029 as platform_fees
      FROM donations
      WHERE deleted_at IS NULL
        AND status = 'completed'
        AND date >= NOW() - INTERVAL '12 months'
      GROUP BY date_trunc('month', date)
      ORDER BY month DESC
    `);

    const subscriptions = await pool.query(`
      SELECT
        status,
        COUNT(*) as count
      FROM subscriptions
      GROUP BY status
    `);

    const topOrgs = await pool.query(`
      SELECT
        o.id, o.name,
        COUNT(d.id) as donation_count,
        COALESCE(SUM(d.amount), 0) as donation_volume
      FROM organizations o
      LEFT JOIN donations d ON d.organization_id = o.id
        AND d.deleted_at IS NULL
        AND d.status = 'completed'
        AND d.date >= date_trunc('month', CURRENT_DATE)
      WHERE o.deleted_at IS NULL
      GROUP BY o.id, o.name
      ORDER BY donation_volume DESC
      LIMIT 10
    `);

    return sendSuccess(reply, {
      monthlyRevenue: monthlyRevenue.rows,
      subscriptions: subscriptions.rows,
      topOrganizations: topOrgs.rows,
    });
  });

  // ── Audit Logs ──────────────────────────────────────────────────────────
  app.get('/api/admin/audit-logs', { preHandler: adminPreHandler }, async (request, reply) => {
    const { page = 1, limit = 50, action, targetType } = request.query as any;
    const offset = (Number(page) - 1) * Number(limit);

    let whereClause = 'WHERE 1=1';
    const params: any[] = [];
    let paramIdx = 1;

    if (action) {
      whereClause += ` AND al.action = $${paramIdx++}`;
      params.push(action);
    }
    if (targetType) {
      whereClause += ` AND al.target_type = $${paramIdx++}`;
      params.push(targetType);
    }

    const countQuery = await pool.query(
      `SELECT COUNT(*) as total FROM admin_audit_logs al ${whereClause}`,
      params
    );
    const total = Number((countQuery.rows[0] as any).total);

    const dataQuery = await pool.query(
      `SELECT al.*, u.email as admin_email
       FROM admin_audit_logs al
       JOIN users u ON u.id = al.admin_user_id
       ${whereClause}
       ORDER BY al.created_at DESC
       LIMIT $${paramIdx++} OFFSET $${paramIdx++}`,
      [...params, Number(limit), offset]
    );

    const totalPages = Math.ceil(total / Number(limit));
    return sendPaginated(reply, dataQuery.rows, {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages,
    });
  });

  // ── System Health ───────────────────────────────────────────────────────
  app.get('/api/admin/system/health', { preHandler: adminPreHandler }, async (request, reply) => {
    const dbStart = Date.now();
    await pool.query('SELECT 1');
    const dbLatency = Date.now() - dbStart;

    const poolStats = {
      totalCount: pool.totalCount,
      idleCount: pool.idleCount,
      waitingCount: pool.waitingCount,
    };

    const tableStats = await pool.query(`
      SELECT
        relname as table_name,
        n_live_tup as row_count
      FROM pg_stat_user_tables
      WHERE schemaname = 'public'
      ORDER BY n_live_tup DESC
      LIMIT 20
    `);

    return sendSuccess(reply, {
      database: {
        healthy: dbLatency < 1000,
        latencyMs: dbLatency,
        pool: poolStats,
      },
      tables: tableStats.rows,
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      nodeVersion: process.version,
    });
  });

  // ── Verification Queue ──────────────────────────────────────────────────
  app.get('/api/admin/verifications', { preHandler: adminPreHandler }, async (request, reply) => {
    const { status = 'pending', page = 1, limit = 20 } = request.query as any;
    const offset = (Number(page) - 1) * Number(limit);

    const countQuery = await pool.query(
      `SELECT COUNT(*) as total FROM organization_verifications WHERE status = $1`,
      [status]
    );
    const total = Number((countQuery.rows[0] as any).total);

    const dataQuery = await pool.query(
      `SELECT
        ov.id,
        ov.organization_id,
        ov.status,
        ov.submitted_at,
        ov.reviewed_at,
        ov.rejection_reason,
        ov.notes,
        ov.documents_submitted,
        ov.irs_verified,
        ov.created_at,
        o.name as org_name,
        o.verification_status,
        ob.draft_data as onboarding_data,
        ob.completed_at as onboarding_completed_at,
        ol.title as leader_title,
        ol.first_name as leader_first_name,
        ol.last_name as leader_last_name,
        ol.email as leader_email,
        ol.phone as leader_phone
       FROM organization_verifications ov
       JOIN organizations o ON o.id = ov.organization_id
       LEFT JOIN organization_onboarding ob ON ob.organization_id = ov.organization_id
       LEFT JOIN organization_leadership ol ON ol.organization_id = ov.organization_id AND ol.is_primary = true
       WHERE ov.status = $1
       ORDER BY ov.submitted_at DESC NULLS LAST
       LIMIT $2 OFFSET $3`,
      [status, Number(limit), offset]
    );

    // Reshape rows for the frontend
    const verifications = dataQuery.rows.map((row: any) => {
      const onboarding = row.onboarding_data || {};
      return {
        id: row.id,
        organizationId: row.organization_id,
        status: row.status,
        submittedAt: row.submitted_at,
        reviewedAt: row.reviewed_at,
        rejectionReason: row.rejection_reason,
        notes: row.notes,
        createdAt: row.created_at,
        organizationName: row.org_name,
        verificationStatus: row.verification_status,
        orgProfile: onboarding.orgProfile || {},
        nonprofitDetails: onboarding.nonprofitDetails || {},
        address: onboarding.address || {},
        leadership: {
          title: row.leader_title,
          firstName: row.leader_first_name,
          lastName: row.leader_last_name,
          email: row.leader_email,
          phone: row.leader_phone,
        },
        onboardingCompletedAt: row.onboarding_completed_at,
      };
    });

    const totalPages = Math.ceil(total / Number(limit));
    return sendPaginated(reply, verifications, {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages,
    });
  });

  // ── Review Verification ─────────────────────────────────────────────────
  app.post('/api/admin/verifications/:orgId/review', { preHandler: adminPreHandler }, async (request, reply) => {
    const { orgId } = request.params as { orgId: string };
    const adminId = (request.user as any).id;
    const { action: reviewAction, rejectionReason, notes } = request.body as {
      action: 'approve' | 'reject' | 'request_info';
      rejectionReason?: string;
      notes?: string;
    };

    // Maps action → organization_verifications.status (constraint: not_submitted|pending|verified|rejected|info_requested)
    const statusMap: Record<string, string> = {
      approve: 'verified',
      reject: 'rejected',
      request_info: 'info_requested',
    };

    // Maps action → organizations.verification_status
    const verificationStatus = reviewAction === 'approve' ? 'verified' :
                                reviewAction === 'reject' ? 'rejected' : 'pending';

    await pool.query(
      `UPDATE organization_verifications
       SET status = $1, reviewed_by = $2, reviewed_at = NOW(),
           rejection_reason = $3, notes = $4
       WHERE organization_id = $5 AND status = 'pending'`,
      [statusMap[reviewAction], adminId, rejectionReason || null, notes || null, orgId]
    );

    await pool.query(
      `UPDATE organizations SET verification_status = $1, updated_at = NOW() WHERE id = $2`,
      [verificationStatus, orgId]
    );

    await logAdminAction({
      adminUserId: adminId,
      action: `verification_${reviewAction}`,
      targetType: 'verification',
      targetId: orgId,
      details: { rejectionReason, notes },
      request,
    });

    const pastTense = reviewAction === 'approve' ? 'approved' : reviewAction === 'reject' ? 'rejected' : 'request_info sent';
    return sendSuccess(reply, { message: `Verification ${pastTense} successfully` });
  });

  // ── Edit Organization ─────────────────────────────────────────────────
  app.put('/api/admin/organizations/:id', { preHandler: adminPreHandler }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const adminId = (request.user as any).id;
    const body = request.body as Record<string, any>;

    const allowedFields = ['name', 'email', 'phone', 'website', 'mission_statement', 'ein_number'];
    const updates: string[] = [];
    const params: any[] = [];
    let paramIdx = 1;

    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        updates.push(`${field} = $${paramIdx++}`);
        params.push(body[field]);
      }
    }

    if (updates.length === 0) {
      return sendBadRequest(reply, 'No valid fields to update');
    }

    updates.push(`updated_at = NOW()`);
    params.push(id);

    const result = await pool.query(
      `UPDATE organizations SET ${updates.join(', ')} WHERE id = $${paramIdx} RETURNING *`,
      params
    );

    await logAdminAction({
      adminUserId: adminId,
      action: 'update_organization',
      targetType: 'organization',
      targetId: id,
      details: { updatedFields: Object.keys(body).filter(k => allowedFields.includes(k)) },
      request,
    });

    return sendSuccess(reply, result.rows[0]);
  });

  // ── List Donations (cross-org) ────────────────────────────────────────
  app.get('/api/admin/donations', { preHandler: adminPreHandler }, async (request, reply) => {
    const { page = 1, limit = 20, organizationId, status, minAmount, maxAmount, startDate, endDate } = request.query as any;
    const offset = (Number(page) - 1) * Number(limit);

    let whereClause = 'WHERE d.deleted_at IS NULL';
    const params: any[] = [];
    let paramIdx = 1;

    if (organizationId) {
      whereClause += ` AND d.organization_id = $${paramIdx++}`;
      params.push(organizationId);
    }
    if (status) {
      whereClause += ` AND d.status = $${paramIdx++}`;
      params.push(status);
    }
    if (minAmount) {
      whereClause += ` AND d.amount >= $${paramIdx++}`;
      params.push(Number(minAmount));
    }
    if (maxAmount) {
      whereClause += ` AND d.amount <= $${paramIdx++}`;
      params.push(Number(maxAmount));
    }
    if (startDate) {
      whereClause += ` AND d.date >= $${paramIdx++}`;
      params.push(startDate);
    }
    if (endDate) {
      whereClause += ` AND d.date <= $${paramIdx++}`;
      params.push(endDate);
    }

    const countQuery = await pool.query(
      `SELECT COUNT(*) as total FROM donations d ${whereClause}`,
      params
    );
    const total = Number((countQuery.rows[0] as any).total);

    const dataQuery = await pool.query(
      `SELECT
        d.id, d.amount, d.status, d.payment_method, d.date, d.created_at,
        COALESCE(c.first_name || ' ' || c.last_name, 'Anonymous') AS donor_name,
        c.email AS donor_email,
        o.name AS org_name
      FROM donations d
      LEFT JOIN contacts c ON c.id = d.contact_id
      LEFT JOIN organizations o ON o.id = d.organization_id
      ${whereClause}
      ORDER BY d.created_at DESC
      LIMIT $${paramIdx++} OFFSET $${paramIdx++}`,
      [...params, Number(limit), offset]
    );

    const totalPages = Math.ceil(total / Number(limit));
    return sendPaginated(reply, dataQuery.rows, {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages,
    });
  });

  // ── Get Donation Detail ───────────────────────────────────────────────
  app.get('/api/admin/donations/:id', { preHandler: adminPreHandler }, async (request, reply) => {
    const { id } = request.params as { id: string };

    const result = await pool.query(
      `SELECT
        d.*,
        c.first_name AS donor_first_name, c.last_name AS donor_last_name, c.email AS donor_email,
        o.name AS org_name,
        pr.stripe_payment_intent_id AS stripe_payment_id
      FROM donations d
      LEFT JOIN contacts c ON c.id = d.contact_id
      LEFT JOIN organizations o ON o.id = d.organization_id
      LEFT JOIN payment_records pr ON pr.donation_id = d.id
      WHERE d.id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return reply.status(404).send({ error: { message: 'Donation not found', code: 'NOT_FOUND' } });
    }

    return sendSuccess(reply, result.rows[0]);
  });

  // ── List Events (cross-org) ───────────────────────────────────────────
  app.get('/api/admin/events', { preHandler: adminPreHandler }, async (request, reply) => {
    const { page = 1, limit = 20, organizationId, status, startDate, endDate } = request.query as any;
    const offset = (Number(page) - 1) * Number(limit);

    let whereClause = 'WHERE e.deleted_at IS NULL';
    const params: any[] = [];
    let paramIdx = 1;

    if (organizationId) {
      whereClause += ` AND e.organization_id = $${paramIdx++}`;
      params.push(organizationId);
    }
    if (status) {
      whereClause += ` AND e.status = $${paramIdx++}`;
      params.push(status);
    }
    if (startDate) {
      whereClause += ` AND e.start_date >= $${paramIdx++}`;
      params.push(startDate);
    }
    if (endDate) {
      whereClause += ` AND e.start_date <= $${paramIdx++}`;
      params.push(endDate);
    }

    const countQuery = await pool.query(
      `SELECT COUNT(*) as total FROM events e ${whereClause}`,
      params
    );
    const total = Number((countQuery.rows[0] as any).total);

    const dataQuery = await pool.query(
      `SELECT
        e.id, e.name, e.start_date, e.end_date, e.venue_name, e.is_virtual, e.status,
        o.name AS org_name,
        (SELECT COUNT(*) FROM event_attendees ea WHERE ea.event_id = e.id AND ea.status != 'cancelled') AS attendee_count,
        (SELECT COALESCE(SUM(ea2.quantity), 0) FROM event_attendees ea2 WHERE ea2.event_id = e.id AND ea2.status != 'cancelled') AS tickets_sold
      FROM events e
      LEFT JOIN organizations o ON o.id = e.organization_id
      ${whereClause}
      ORDER BY e.start_date DESC
      LIMIT $${paramIdx++} OFFSET $${paramIdx++}`,
      [...params, Number(limit), offset]
    );

    const totalPages = Math.ceil(total / Number(limit));
    return sendPaginated(reply, dataQuery.rows, {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages,
    });
  });

  // ── Get Event Detail ──────────────────────────────────────────────────
  app.get('/api/admin/events/:id', { preHandler: adminPreHandler }, async (request, reply) => {
    const { id } = request.params as { id: string };

    const result = await pool.query(
      `SELECT
        e.*,
        o.name AS org_name,
        (SELECT COUNT(*) FROM event_attendees ea WHERE ea.event_id = e.id AND ea.status != 'cancelled') AS attendee_count,
        (SELECT COALESCE(SUM(ea2.quantity), 0) FROM event_attendees ea2 WHERE ea2.event_id = e.id AND ea2.status != 'cancelled') AS tickets_sold,
        (SELECT json_agg(json_build_object('id', et.id, 'name', et.name, 'price', et.price, 'quantity', et.quantity, 'sold', et.sold))
         FROM event_tickets et WHERE et.event_id = e.id) AS tickets
      FROM events e
      LEFT JOIN organizations o ON o.id = e.organization_id
      WHERE e.id = $1 AND e.deleted_at IS NULL`,
      [id]
    );

    if (result.rows.length === 0) {
      return reply.status(404).send({ error: { message: 'Event not found', code: 'NOT_FOUND' } });
    }

    return sendSuccess(reply, result.rows[0]);
  });

  // ── Update Org Member Role ───────────────────────────────────────────
  app.put('/api/admin/organizations/:orgId/members/:userId/role', { preHandler: adminPreHandler }, async (request, reply) => {
    const { orgId, userId } = request.params as { orgId: string; userId: string };
    const { role } = request.body as { role: string };
    const adminId = (request.user as any).id;

    const validRoles = ['admin', 'member', 'viewer'];
    if (!validRoles.includes(role)) {
      return sendBadRequest(reply, `Invalid role. Must be one of: ${validRoles.join(', ')}`);
    }

    const memberQuery = await pool.query(
      'SELECT role FROM organization_members WHERE organization_id = $1 AND user_id = $2',
      [orgId, userId]
    );

    if (memberQuery.rows.length === 0) {
      return sendNotFound(reply, 'Member not found');
    }

    if ((memberQuery.rows[0] as any).role === 'owner') {
      return sendBadRequest(reply, 'Cannot change the owner role');
    }

    await pool.query(
      'UPDATE organization_members SET role = $1 WHERE organization_id = $2 AND user_id = $3',
      [role, orgId, userId]
    );

    await logAdminAction({
      adminUserId: adminId,
      action: 'update_member_role',
      targetType: 'user',
      targetId: userId,
      details: { organizationId: orgId, newRole: role },
      request,
    });

    return sendSuccess(reply, { message: `Member role updated to ${role}` });
  });

  // ── Remove Org Member ───────────────────────────────────────────────
  app.delete('/api/admin/organizations/:orgId/members/:userId', { preHandler: adminPreHandler }, async (request, reply) => {
    const { orgId, userId } = request.params as { orgId: string; userId: string };
    const adminId = (request.user as any).id;

    const memberQuery = await pool.query(
      'SELECT role FROM organization_members WHERE organization_id = $1 AND user_id = $2',
      [orgId, userId]
    );

    if (memberQuery.rows.length === 0) {
      return sendNotFound(reply, 'Member not found');
    }

    if ((memberQuery.rows[0] as any).role === 'owner') {
      return sendBadRequest(reply, 'Cannot remove the organization owner');
    }

    await pool.query(
      'DELETE FROM organization_members WHERE organization_id = $1 AND user_id = $2',
      [orgId, userId]
    );

    await logAdminAction({
      adminUserId: adminId,
      action: 'remove_member',
      targetType: 'user',
      targetId: userId,
      details: { organizationId: orgId },
      request,
    });

    return sendSuccess(reply, { message: 'Member removed from organization' });
  });

  // ── List Contacts (cross-org) ─────────────────────────────────────────
  app.get('/api/admin/contacts', { preHandler: adminPreHandler }, async (request, reply) => {
    const { page = 1, limit = 20, organizationId, donorStatus, search } = request.query as any;
    const offset = (Number(page) - 1) * Number(limit);

    let whereClause = 'WHERE c.deleted_at IS NULL';
    const params: any[] = [];
    let paramIdx = 1;

    if (organizationId) {
      whereClause += ` AND c.organization_id = $${paramIdx++}`;
      params.push(organizationId);
    }
    if (donorStatus) {
      whereClause += ` AND c.donor_status = $${paramIdx++}`;
      params.push(donorStatus);
    }
    if (search) {
      whereClause += ` AND (c.first_name ILIKE $${paramIdx} OR c.last_name ILIKE $${paramIdx} OR c.email ILIKE $${paramIdx})`;
      params.push(`%${search}%`);
      paramIdx++;
    }

    const countQuery = await pool.query(
      `SELECT COUNT(*) as total FROM contacts c ${whereClause}`,
      params
    );
    const total = Number((countQuery.rows[0] as any).total);

    const dataQuery = await pool.query(
      `SELECT
        c.id, c.first_name, c.last_name, c.email, c.donor_status, c.total_given, c.total_gifts,
        o.name AS org_name
      FROM contacts c
      LEFT JOIN organizations o ON o.id = c.organization_id
      ${whereClause}
      ORDER BY c.created_at DESC
      LIMIT $${paramIdx++} OFFSET $${paramIdx++}`,
      [...params, Number(limit), offset]
    );

    const totalPages = Math.ceil(total / Number(limit));
    return sendPaginated(reply, dataQuery.rows, {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages,
    });
  });
}
