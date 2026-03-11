import { pool } from '../../infrastructure/database/client.js';
import type {
  OrgListDto,
  UserListDto,
  DonationListDto,
  EventListDto,
  ContactListDto,
  AuditLogListDto,
  CampaignListDto,
  WorkflowListDto,
  FormListDto,
} from './validation.js';

// ── Helpers ──────────────────────────────────────────────────────────────────

interface PaginatedResult<T = any> {
  data: T[];
  total: number;
}

function buildWhere(initial: string, filters: Array<[boolean, string, any]>) {
  let clause = initial;
  const params: any[] = [];
  let idx = 1;
  for (const [apply, sql, value] of filters) {
    if (apply) {
      // Replace all $? occurrences with the SAME param index (for multi-column search)
      const paramRef = `$${idx}`;
      clause += ` AND ${sql.replace(/\$\?/g, paramRef)}`;
      params.push(value);
      idx++;
    }
  }
  return { clause, params, idx };
}

// ── Platform Stats ───────────────────────────────────────────────────────────

async function getPlatformStats() {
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
    pool.query(`SELECT COUNT(*) as total FROM organization_verifications WHERE status = 'pending'`),
    pool.query(`
      SELECT COALESCE(SUM(amount), 0) as total_platform_fees
      FROM payment_records
      WHERE status = 'succeeded' AND created_at >= date_trunc('month', CURRENT_DATE)
    `),
  ]);

  const o = orgs.rows[0] as any;
  const u = users.rows[0] as any;
  const d = donations.rows[0] as any;
  const v = pendingVerifications.rows[0] as any;
  const r = revenue.rows[0] as any;

  return {
    organizations: {
      total: Number(o.total),
      verified: Number(o.verified),
      pending: Number(o.pending),
      suspended: Number(o.suspended),
    },
    users: { total: Number(u.total) },
    donations: {
      totalCount: Number(d.total_count),
      totalVolume: Number(d.total_volume),
      mtdCount: Number(d.mtd_count),
      mtdVolume: Number(d.mtd_volume),
    },
    pendingVerifications: Number(v.total),
    platformFees: { mtd: Number(r.total_platform_fees) },
  };
}

// ── Organizations ────────────────────────────────────────────────────────────

async function listOrganizations(dto: OrgListDto): Promise<PaginatedResult> {
  const { clause, params, idx } = buildWhere('WHERE o.deleted_at IS NULL', [
    [!!dto.status, `o.verification_status = $?`, dto.status],
    [!!dto.search, `o.name ILIKE $?`, `%${dto.search}%`],
  ]);

  const offset = (dto.page - 1) * dto.limit;

  const [countRes, dataRes] = await Promise.all([
    pool.query(`SELECT COUNT(*) as total FROM organizations o ${clause}`, params),
    pool.query(
      `SELECT
        o.id, o.name,
        o.verification_status AS "verificationStatus",
        o.created_at AS "createdAt",
        (SELECT COUNT(*) FROM organization_members WHERE organization_id = o.id) AS "memberCount",
        (SELECT COUNT(*) FROM donations WHERE organization_id = o.id AND deleted_at IS NULL) AS "totalDonations",
        (SELECT COALESCE(SUM(amount), 0) FROM donations WHERE organization_id = o.id AND deleted_at IS NULL AND status = 'completed') AS "donationVolume",
        (SELECT COUNT(*) > 0 FROM stripe_accounts WHERE organization_id = o.id AND onboarding_complete = true) AS "stripeConnected"
      FROM organizations o
      ${clause}
      ORDER BY o.created_at DESC
      LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, dto.limit, offset]
    ),
  ]);

  return { data: dataRes.rows, total: Number((countRes.rows[0] as any).total) };
}

async function getOrganizationDetail(id: string) {
  const [orgRes, membersRes, stripeRes] = await Promise.all([
    pool.query(
      `SELECT
        o.id, o.name, o.slug, o.email, o.phone, o.website,
        o.verification_status AS "verificationStatus",
        o.created_at AS "createdAt", o.updated_at AS "updatedAt",
        (SELECT COUNT(*) FROM organization_members WHERE organization_id = o.id) AS "memberCount",
        (SELECT COUNT(*) FROM donations WHERE organization_id = o.id AND deleted_at IS NULL) AS "totalDonations",
        (SELECT COALESCE(SUM(amount), 0) FROM donations WHERE organization_id = o.id AND deleted_at IS NULL AND status = 'completed') AS "donationVolume",
        (SELECT COUNT(*) FROM contacts WHERE organization_id = o.id AND deleted_at IS NULL) AS "contactCount",
        (SELECT COUNT(*) FROM campaigns WHERE organization_id = o.id AND deleted_at IS NULL) AS "campaignCount",
        (SELECT COUNT(*) FROM events WHERE organization_id = o.id AND deleted_at IS NULL) AS "eventCount",
        (SELECT COUNT(*) > 0 FROM stripe_accounts WHERE organization_id = o.id AND onboarding_complete = true) AS "stripeConnected"
      FROM organizations o WHERE o.id = $1`,
      [id]
    ),
    pool.query(
      `SELECT om.user_id AS "userId", om.role, om.joined_at AS "joinedAt", u.email,
              u.first_name AS "firstName", u.last_name AS "lastName", u.created_at AS "createdAt"
       FROM organization_members om
       JOIN users u ON u.id = om.user_id
       WHERE om.organization_id = $1
       ORDER BY om.joined_at ASC`,
      [id]
    ),
    pool.query(
      `SELECT stripe_account_id AS "stripeAccountId",
              onboarding_complete AS "onboardingComplete",
              charges_enabled AS "chargesEnabled",
              payouts_enabled AS "payoutsEnabled"
       FROM stripe_accounts WHERE organization_id = $1 LIMIT 1`,
      [id]
    ),
  ]);

  if (orgRes.rows.length === 0) return null;

  return {
    ...orgRes.rows[0],
    members: membersRes.rows,
    stripe: stripeRes.rows[0] || null,
  };
}

async function suspendOrganization(id: string) {
  await pool.query(
    `UPDATE organizations SET verification_status = 'suspended', updated_at = NOW() WHERE id = $1`,
    [id]
  );
}

async function unsuspendOrganization(id: string) {
  await pool.query(
    `UPDATE organizations SET verification_status = 'verified', updated_at = NOW() WHERE id = $1`,
    [id]
  );
}

async function updateOrganization(id: string, fields: Record<string, any>) {
  const allowedFields = ['name', 'email', 'phone', 'website', 'mission_statement', 'ein_number'];
  const updates: string[] = [];
  const params: any[] = [];
  let idx = 1;

  // Map camelCase to snake_case
  const fieldMap: Record<string, string> = {
    name: 'name',
    email: 'email',
    phone: 'phone',
    website: 'website',
    missionStatement: 'mission_statement',
    einNumber: 'ein_number',
  };

  for (const [key, dbCol] of Object.entries(fieldMap)) {
    if (fields[key] !== undefined && allowedFields.includes(dbCol)) {
      updates.push(`${dbCol} = $${idx++}`);
      params.push(fields[key]);
    }
  }

  if (updates.length === 0) return null;

  updates.push(`updated_at = NOW()`);
  params.push(id);

  const result = await pool.query(
    `UPDATE organizations SET ${updates.join(', ')} WHERE id = $${idx} RETURNING *`,
    params
  );

  return result.rows[0] || null;
}

// ── Users ────────────────────────────────────────────────────────────────────

async function listUsers(dto: UserListDto): Promise<PaginatedResult> {
  const { clause, params, idx } = buildWhere('WHERE 1=1', [
    [!!dto.search, `u.email ILIKE $?`, `%${dto.search}%`],
  ]);

  const offset = (dto.page - 1) * dto.limit;

  const [countRes, dataRes] = await Promise.all([
    pool.query(`SELECT COUNT(*) as total FROM users u ${clause}`, params),
    pool.query(
      `SELECT
        u.id, u.email, u.created_at, u.last_login_at,
        (SELECT EXISTS(SELECT 1 FROM platform_admins WHERE user_id = u.id)) as is_platform_admin,
        COALESCE(
          (SELECT json_agg(json_build_object('id', o.id, 'name', o.name, 'role', om.role))
           FROM organization_members om
           JOIN organizations o ON o.id = om.organization_id
           WHERE om.user_id = u.id),
          '[]'::json
        ) as organizations
      FROM users u
      ${clause}
      ORDER BY u.created_at DESC
      LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, dto.limit, offset]
    ),
  ]);

  return { data: dataRes.rows, total: Number((countRes.rows[0] as any).total) };
}

async function disableUser(id: string) {
  await pool.query(`UPDATE users SET is_active = false, updated_at = NOW() WHERE id = $1`, [id]);
}

async function enableUser(id: string) {
  await pool.query(`UPDATE users SET is_active = true, updated_at = NOW() WHERE id = $1`, [id]);
}

async function grantPlatformAdmin(userId: string, grantedBy: string) {
  await pool.query(
    `INSERT INTO platform_admins (user_id, granted_by) VALUES ($1, $2) ON CONFLICT (user_id) DO NOTHING`,
    [userId, grantedBy]
  );
}

async function revokePlatformAdmin(userId: string) {
  await pool.query('DELETE FROM platform_admins WHERE user_id = $1', [userId]);
}

// ── Members ──────────────────────────────────────────────────────────────────

async function getMemberRole(orgId: string, userId: string): Promise<string | null> {
  const result = await pool.query(
    'SELECT role FROM organization_members WHERE organization_id = $1 AND user_id = $2',
    [orgId, userId]
  );
  return result.rows.length > 0 ? (result.rows[0] as any).role : null;
}

async function updateMemberRole(orgId: string, userId: string, role: string) {
  await pool.query(
    'UPDATE organization_members SET role = $1 WHERE organization_id = $2 AND user_id = $3',
    [role, orgId, userId]
  );
}

async function removeMember(orgId: string, userId: string) {
  await pool.query('DELETE FROM organization_members WHERE organization_id = $1 AND user_id = $2', [
    orgId,
    userId,
  ]);
}

// ── Revenue ──────────────────────────────────────────────────────────────────

async function getRevenueStats() {
  const [monthlyRes, subsRes, topOrgsRes] = await Promise.all([
    pool.query(`
      SELECT
        date_trunc('month', date) as month,
        COUNT(*) as donation_count,
        COALESCE(SUM(amount), 0) as donation_volume,
        COALESCE(SUM(amount), 0) * 0.029 as platform_fees
      FROM donations
      WHERE deleted_at IS NULL AND status = 'completed' AND date >= NOW() - INTERVAL '12 months'
      GROUP BY date_trunc('month', date)
      ORDER BY month DESC
    `),
    pool.query(`SELECT status, COUNT(*) as count FROM subscriptions GROUP BY status`),
    pool.query(`
      SELECT
        o.id, o.name,
        COUNT(d.id) as donation_count,
        COALESCE(SUM(d.amount), 0) as donation_volume
      FROM organizations o
      LEFT JOIN donations d ON d.organization_id = o.id
        AND d.deleted_at IS NULL AND d.status = 'completed'
        AND d.date >= date_trunc('month', CURRENT_DATE)
      WHERE o.deleted_at IS NULL
      GROUP BY o.id, o.name
      ORDER BY donation_volume DESC
      LIMIT 10
    `),
  ]);

  return {
    monthlyRevenue: monthlyRes.rows,
    subscriptions: subsRes.rows,
    topOrganizations: topOrgsRes.rows,
  };
}

// ── Audit Logs ───────────────────────────────────────────────────────────────

async function listAuditLogs(dto: AuditLogListDto): Promise<PaginatedResult> {
  const { clause, params, idx } = buildWhere('WHERE 1=1', [
    [!!dto.action, `al.action = $?`, dto.action],
    [!!dto.targetType, `al.target_type = $?`, dto.targetType],
  ]);

  const offset = (dto.page - 1) * dto.limit;

  const [countRes, dataRes] = await Promise.all([
    pool.query(`SELECT COUNT(*) as total FROM admin_audit_logs al ${clause}`, params),
    pool.query(
      `SELECT al.*, u.email as admin_email
       FROM admin_audit_logs al
       JOIN users u ON u.id = al.admin_user_id
       ${clause}
       ORDER BY al.created_at DESC
       LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, dto.limit, offset]
    ),
  ]);

  return { data: dataRes.rows, total: Number((countRes.rows[0] as any).total) };
}

// ── System Health ────────────────────────────────────────────────────────────

async function getSystemHealth() {
  const dbStart = Date.now();
  await pool.query('SELECT 1');
  const dbLatency = Date.now() - dbStart;

  const tableStats = await pool.query(`
    SELECT relname as table_name, n_live_tup as row_count
    FROM pg_stat_user_tables
    WHERE schemaname = 'public'
    ORDER BY n_live_tup DESC
    LIMIT 20
  `);

  return {
    database: {
      healthy: dbLatency < 1000,
      latencyMs: dbLatency,
      pool: {
        totalCount: pool.totalCount,
        idleCount: pool.idleCount,
        waitingCount: pool.waitingCount,
      },
    },
    tables: tableStats.rows,
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    nodeVersion: process.version,
  };
}

// ── Verifications ────────────────────────────────────────────────────────────

async function listVerifications(
  status: string,
  page: number,
  limit: number
): Promise<PaginatedResult> {
  const offset = (page - 1) * limit;

  const [countRes, dataRes] = await Promise.all([
    pool.query(`SELECT COUNT(*) as total FROM organization_verifications WHERE status = $1`, [
      status,
    ]),
    pool.query(
      `SELECT
        ov.id, ov.organization_id, ov.status, ov.submitted_at, ov.reviewed_at,
        ov.rejection_reason, ov.notes, ov.documents_submitted, ov.irs_verified, ov.created_at,
        o.name as org_name, o.verification_status,
        ob.draft_data as onboarding_data, ob.completed_at as onboarding_completed_at,
        ol.title as leader_title, ol.first_name as leader_first_name,
        ol.last_name as leader_last_name, ol.email as leader_email, ol.phone as leader_phone
       FROM organization_verifications ov
       JOIN organizations o ON o.id = ov.organization_id
       LEFT JOIN organization_onboarding ob ON ob.organization_id = ov.organization_id
       LEFT JOIN organization_leadership ol ON ol.organization_id = ov.organization_id AND ol.is_primary = true
       WHERE ov.status = $1
       ORDER BY ov.submitted_at DESC NULLS LAST
       LIMIT $2 OFFSET $3`,
      [status, limit, offset]
    ),
  ]);

  return { data: dataRes.rows, total: Number((countRes.rows[0] as any).total) };
}

async function reviewVerification(
  orgId: string,
  reviewerId: string,
  verificationStatus: string,
  orgStatus: string,
  rejectionReason?: string | null,
  notes?: string | null
) {
  await Promise.all([
    pool.query(
      `UPDATE organization_verifications
       SET status = $1, reviewed_by = $2, reviewed_at = NOW(), rejection_reason = $3, notes = $4
       WHERE organization_id = $5 AND status = 'pending'`,
      [verificationStatus, reviewerId, rejectionReason ?? null, notes ?? null, orgId]
    ),
    pool.query(
      `UPDATE organizations SET verification_status = $1, updated_at = NOW() WHERE id = $2`,
      [orgStatus, orgId]
    ),
  ]);
}

// ── Donations (cross-org) ────────────────────────────────────────────────────

async function listDonations(dto: DonationListDto): Promise<PaginatedResult> {
  const { clause, params, idx } = buildWhere('WHERE d.deleted_at IS NULL', [
    [!!dto.organizationId, `d.organization_id = $?`, dto.organizationId],
    [!!dto.status, `d.status = $?`, dto.status],
    [dto.minAmount != null, `d.amount >= $?`, dto.minAmount],
    [dto.maxAmount != null, `d.amount <= $?`, dto.maxAmount],
    [!!dto.startDate, `d.date >= $?`, dto.startDate],
    [!!dto.endDate, `d.date <= $?`, dto.endDate],
  ]);

  const offset = (dto.page - 1) * dto.limit;

  const [countRes, dataRes] = await Promise.all([
    pool.query(`SELECT COUNT(*) as total FROM donations d ${clause}`, params),
    pool.query(
      `SELECT
        d.id, d.amount, d.status, d.payment_method, d.date, d.created_at,
        COALESCE(c.first_name || ' ' || c.last_name, 'Anonymous') AS donor_name,
        c.email AS donor_email,
        o.name AS org_name
      FROM donations d
      LEFT JOIN contacts c ON c.id = d.contact_id
      LEFT JOIN organizations o ON o.id = d.organization_id
      ${clause}
      ORDER BY d.created_at DESC
      LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, dto.limit, offset]
    ),
  ]);

  return { data: dataRes.rows, total: Number((countRes.rows[0] as any).total) };
}

async function getDonationDetail(id: string) {
  const result = await pool.query(
    `SELECT
      d.*,
      c.first_name AS donor_first_name, c.last_name AS donor_last_name, c.email AS donor_email,
      o.name AS org_name,
      pr.stripe_payment_intent_id AS stripe_payment_id
    FROM donations d
    LEFT JOIN contacts c ON c.id = d.contact_id
    LEFT JOIN organizations o ON o.id = d.organization_id
    LEFT JOIN payment_records pr ON pr.reference_id = d.id
    WHERE d.id = $1`,
    [id]
  );

  return result.rows[0] || null;
}

// ── Events (cross-org) ──────────────────────────────────────────────────────

async function listEvents(dto: EventListDto): Promise<PaginatedResult> {
  const { clause, params, idx } = buildWhere('WHERE e.deleted_at IS NULL', [
    [!!dto.organizationId, `e.organization_id = $?`, dto.organizationId],
    [!!dto.status, `e.status = $?`, dto.status],
    [!!dto.startDate, `e.start_date >= $?`, dto.startDate],
    [!!dto.endDate, `e.start_date <= $?`, dto.endDate],
  ]);

  const offset = (dto.page - 1) * dto.limit;

  const [countRes, dataRes] = await Promise.all([
    pool.query(`SELECT COUNT(*) as total FROM events e ${clause}`, params),
    pool.query(
      `SELECT
        e.id, e.name, e.start_date, e.end_date, e.venue_name, e.is_virtual, e.status,
        o.name AS org_name,
        (SELECT COUNT(*) FROM event_attendees ea WHERE ea.event_id = e.id AND ea.status != 'cancelled') AS attendee_count
      FROM events e
      LEFT JOIN organizations o ON o.id = e.organization_id
      ${clause}
      ORDER BY e.start_date DESC
      LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, dto.limit, offset]
    ),
  ]);

  return { data: dataRes.rows, total: Number((countRes.rows[0] as any).total) };
}

async function getEventDetail(id: string) {
  const result = await pool.query(
    `SELECT
      e.*,
      o.name AS org_name,
      (SELECT COUNT(*) FROM event_attendees ea WHERE ea.event_id = e.id AND ea.status != 'cancelled') AS attendee_count
    FROM events e
    LEFT JOIN organizations o ON o.id = e.organization_id
    WHERE e.id = $1 AND e.deleted_at IS NULL`,
    [id]
  );

  return result.rows[0] || null;
}

// ── Contacts (cross-org) ────────────────────────────────────────────────────

async function listContacts(dto: ContactListDto): Promise<PaginatedResult> {
  const { clause, params, idx } = buildWhere('WHERE c.deleted_at IS NULL', [
    [!!dto.organizationId, `c.organization_id = $?`, dto.organizationId],
    [!!dto.donorStatus, `c.donor_status = $?`, dto.donorStatus],
    [
      !!dto.search,
      `(c.first_name ILIKE $? OR c.last_name ILIKE $? OR c.email ILIKE $?)`,
      `%${dto.search}%`,
    ],
  ]);

  const offset = (dto.page - 1) * dto.limit;

  const [countRes, dataRes] = await Promise.all([
    pool.query(`SELECT COUNT(*) as total FROM contacts c ${clause}`, params),
    pool.query(
      `SELECT
        c.id, c.first_name, c.last_name, c.email, c.donor_status, c.total_given, c.total_gifts,
        o.name AS org_name
      FROM contacts c
      LEFT JOIN organizations o ON o.id = c.organization_id
      ${clause}
      ORDER BY c.created_at DESC
      LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, dto.limit, offset]
    ),
  ]);

  return { data: dataRes.rows, total: Number((countRes.rows[0] as any).total) };
}

// ── Campaigns (cross-org) ────────────────────────────────────────────────────

async function listCampaigns(dto: CampaignListDto): Promise<PaginatedResult> {
  const { clause, params, idx } = buildWhere('WHERE c.deleted_at IS NULL', [
    [!!dto.organizationId, `c.organization_id = $?`, dto.organizationId],
    [!!dto.status, `c.status = $?`, dto.status],
    [!!dto.search, `c.name ILIKE $?`, `%${dto.search}%`],
  ]);

  const offset = (dto.page - 1) * dto.limit;

  const [countRes, dataRes] = await Promise.all([
    pool.query(`SELECT COUNT(*) as total FROM campaigns c ${clause}`, params),
    pool.query(
      `SELECT
        c.id, c.name, c.status, c.goal_amount, c.start_date, c.end_date, c.created_at,
        COALESCE(c.raised_amount, 0) AS raised_amount,
        o.name AS org_name,
        (SELECT COUNT(*) FROM donations d WHERE d.campaign_id = c.id AND d.deleted_at IS NULL) AS donor_count
      FROM campaigns c
      LEFT JOIN organizations o ON o.id = c.organization_id
      ${clause}
      ORDER BY c.created_at DESC
      LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, dto.limit, offset]
    ),
  ]);

  return { data: dataRes.rows, total: Number((countRes.rows[0] as any).total) };
}

async function getCampaignDetail(id: string) {
  const result = await pool.query(
    `SELECT
      c.*,
      o.name AS org_name,
      COALESCE(c.raised_amount, 0) AS raised_amount,
      (SELECT COUNT(*) FROM donations d WHERE d.campaign_id = c.id AND d.deleted_at IS NULL) AS donor_count
    FROM campaigns c
    LEFT JOIN organizations o ON o.id = c.organization_id
    WHERE c.id = $1 AND c.deleted_at IS NULL`,
    [id]
  );
  return result.rows[0] || null;
}

// ── Workflows (cross-org) ───────────────────────────────────────────────────

async function listWorkflows(dto: WorkflowListDto): Promise<PaginatedResult> {
  const { clause, params, idx } = buildWhere('WHERE w.deleted_at IS NULL', [
    [!!dto.organizationId, `w.organization_id = $?`, dto.organizationId],
    [!!dto.status, `w.status = $?`, dto.status],
    [!!dto.triggerType, `w.trigger_type = $?`, dto.triggerType],
  ]);

  const offset = (dto.page - 1) * dto.limit;

  const [countRes, dataRes] = await Promise.all([
    pool.query(`SELECT COUNT(*) as total FROM workflows w ${clause}`, params),
    pool.query(
      `SELECT
        w.id, w.name, w.status, w.trigger_type, w.run_count, w.last_run_at, w.created_at,
        o.name AS org_name,
        (SELECT COUNT(*) FROM workflow_runs wr WHERE wr.workflow_id = w.id AND wr.status = 'failed') AS error_count
      FROM workflows w
      LEFT JOIN organizations o ON o.id = w.organization_id
      ${clause}
      ORDER BY w.created_at DESC
      LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, dto.limit, offset]
    ),
  ]);

  return { data: dataRes.rows, total: Number((countRes.rows[0] as any).total) };
}

async function getWorkflowDetail(id: string) {
  const result = await pool.query(
    `SELECT
      w.*,
      o.name AS org_name,
      (SELECT COUNT(*) FROM workflow_runs wr WHERE wr.workflow_id = w.id) AS total_runs,
      (SELECT COUNT(*) FROM workflow_runs wr WHERE wr.workflow_id = w.id AND wr.status = 'failed') AS failed_runs
    FROM workflows w
    LEFT JOIN organizations o ON o.id = w.organization_id
    WHERE w.id = $1 AND w.deleted_at IS NULL`,
    [id]
  );
  return result.rows[0] || null;
}

async function disableWorkflow(id: string) {
  await pool.query(`UPDATE workflows SET status = 'paused', updated_at = NOW() WHERE id = $1`, [
    id,
  ]);
}

async function enableWorkflow(id: string) {
  await pool.query(`UPDATE workflows SET status = 'active', updated_at = NOW() WHERE id = $1`, [
    id,
  ]);
}

// ── Forms (cross-org) ───────────────────────────────────────────────────────

async function listForms(dto: FormListDto): Promise<PaginatedResult> {
  const { clause, params, idx } = buildWhere('WHERE f.deleted_at IS NULL', [
    [!!dto.organizationId, `f.organization_id = $?`, dto.organizationId],
    [!!dto.status, `f.status = $?`, dto.status],
    [!!dto.type, `f.type = $?`, dto.type],
    [!!dto.search, `f.name ILIKE $?`, `%${dto.search}%`],
  ]);

  const offset = (dto.page - 1) * dto.limit;

  const [countRes, dataRes] = await Promise.all([
    pool.query(`SELECT COUNT(*) as total FROM forms f ${clause}`, params),
    pool.query(
      `SELECT
        f.id, f.name, f.type, f.status, f.view_count, f.submission_count, f.created_at,
        o.name AS org_name
      FROM forms f
      LEFT JOIN organizations o ON o.id = f.organization_id
      ${clause}
      ORDER BY f.created_at DESC
      LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, dto.limit, offset]
    ),
  ]);

  return { data: dataRes.rows, total: Number((countRes.rows[0] as any).total) };
}

async function getFormDetail(id: string) {
  const result = await pool.query(
    `SELECT
      f.*,
      o.name AS org_name
    FROM forms f
    LEFT JOIN organizations o ON o.id = f.organization_id
    WHERE f.id = $1 AND f.deleted_at IS NULL`,
    [id]
  );
  return result.rows[0] || null;
}

// ── Export ────────────────────────────────────────────────────────────────────

export const adminRepository = {
  getPlatformStats,
  listOrganizations,
  getOrganizationDetail,
  suspendOrganization,
  unsuspendOrganization,
  updateOrganization,
  listUsers,
  disableUser,
  enableUser,
  grantPlatformAdmin,
  revokePlatformAdmin,
  getMemberRole,
  updateMemberRole,
  removeMember,
  getRevenueStats,
  listAuditLogs,
  getSystemHealth,
  listVerifications,
  reviewVerification,
  listDonations,
  getDonationDetail,
  listEvents,
  getEventDetail,
  listContacts,
  listCampaigns,
  getCampaignDetail,
  listWorkflows,
  getWorkflowDetail,
  disableWorkflow,
  enableWorkflow,
  listForms,
  getFormDetail,
};
