import { randomUUID } from 'crypto';
import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requirePlatformAdmin } from '../../infrastructure/auth/platform-admin.js';
import { pool } from '../../infrastructure/database/client.js';
import { sendSuccess, sendPaginated, sendNotFound } from '../../infrastructure/http/response.js';
import { logAdminAction } from '../../infrastructure/audit/admin-audit.js';

export async function userManagementRoutes(app: FastifyInstance) {
  const adminPreHandler = [requireAuth, requirePlatformAdmin];

  // ── Impersonation ─────────────────────────────────────────────────────
  app.post(
    '/api/admin/impersonate/:userId',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { userId } = request.params as { userId: string };
      const adminId = (request.user as any).id;

      const user = await pool.query('SELECT id, email FROM users WHERE id = $1', [userId]);
      if (user.rows.length === 0) return sendNotFound(reply, 'User not found');

      await logAdminAction({
        adminUserId: adminId,
        action: 'impersonate_user',
        targetType: 'user',
        targetId: userId,
        request,
      });

      return sendSuccess(reply, {
        message: 'Impersonation started',
        impersonatedUser: user.rows[0],
        impersonatedBy: adminId,
      });
    }
  );

  app.post(
    '/api/admin/impersonate/stop',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const adminId = (request.user as any).id;

      await logAdminAction({
        adminUserId: adminId,
        action: 'stop_impersonation',
        targetType: 'user',
        targetId: undefined,
        request,
      });

      return sendSuccess(reply, { message: 'Impersonation ended' });
    }
  );

  // ── Bulk User Operations ──────────────────────────────────────────────
  app.post(
    '/api/admin/users/bulk-disable',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { userIds, reason } = z
        .object({
          userIds: z.array(z.string().uuid()).min(1).max(100),
          reason: z.string().max(500).optional(),
        })
        .parse(request.body);

      const adminId = (request.user as any).id;

      await pool.query(
        `UPDATE users SET is_active = false, updated_at = NOW() WHERE id = ANY($1)`,
        [userIds]
      );

      await logAdminAction({
        adminUserId: adminId,
        action: 'bulk_disable_users',
        targetType: 'user',
        targetId: undefined,
        details: { count: userIds.length, reason },
        request,
      });

      return sendSuccess(reply, { message: `${userIds.length} users disabled` });
    }
  );

  app.post(
    '/api/admin/users/bulk-enable',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { userIds } = z
        .object({
          userIds: z.array(z.string().uuid()).min(1).max(100),
        })
        .parse(request.body);

      const adminId = (request.user as any).id;

      await pool.query(`UPDATE users SET is_active = true, updated_at = NOW() WHERE id = ANY($1)`, [
        userIds,
      ]);

      await logAdminAction({
        adminUserId: adminId,
        action: 'bulk_enable_users',
        targetType: 'user',
        targetId: undefined,
        details: { count: userIds.length },
        request,
      });

      return sendSuccess(reply, { message: `${userIds.length} users enabled` });
    }
  );

  app.get('/api/admin/users/export', { preHandler: adminPreHandler }, async (_request, reply) => {
    const result = await pool.query(`
      SELECT u.id, u.email, u.first_name, u.last_name, u.created_at, u.last_login_at, u.is_active,
        (SELECT EXISTS(SELECT 1 FROM platform_admins WHERE user_id = u.id)) as is_admin,
        (SELECT COUNT(*) FROM organization_members WHERE user_id = u.id) as org_count
      FROM users u
      ORDER BY u.created_at DESC
    `);

    const headers = [
      'ID',
      'Email',
      'First Name',
      'Last Name',
      'Created At',
      'Last Login',
      'Active',
      'Admin',
      'Org Count',
    ];
    const rows = result.rows.map((r: any) => [
      r.id,
      r.email,
      r.first_name,
      r.last_name,
      r.created_at,
      r.last_login_at,
      r.is_active,
      r.is_admin,
      r.org_count,
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c: any) => `"${c ?? ''}"`).join(','))
      .join('\n');

    reply.header('Content-Type', 'text/csv');
    reply.header(
      'Content-Disposition',
      `attachment; filename="users-export-${new Date().toISOString().split('T')[0]}.csv"`
    );
    return reply.send(csv);
  });

  // ── Invitations ───────────────────────────────────────────────────────
  app.get('/api/admin/invitations', { preHandler: adminPreHandler }, async (request, reply) => {
    const { page, limit, status } = z
      .object({
        page: z.coerce.number().int().min(1).default(1),
        limit: z.coerce.number().int().min(1).max(100).default(20),
        status: z.enum(['pending', 'accepted', 'expired']).optional(),
      })
      .parse(request.query);

    const offset = (page - 1) * limit;

    let whereClause = 'WHERE 1=1';
    const params: any[] = [];
    let idx = 1;

    if (status === 'pending') {
      whereClause += ` AND i.accepted_at IS NULL AND (i.expires_at IS NULL OR i.expires_at > NOW())`;
    } else if (status === 'accepted') {
      whereClause += ` AND i.accepted_at IS NOT NULL`;
    } else if (status === 'expired') {
      whereClause += ` AND i.accepted_at IS NULL AND i.expires_at < NOW()`;
    }

    const [countRes, dataRes] = await Promise.all([
      pool.query(`SELECT COUNT(*) as total FROM organization_invitations i ${whereClause}`, params),
      pool.query(
        `SELECT i.*, o.name as org_name, u.email as invited_by_email
         FROM organization_invitations i
         JOIN organizations o ON o.id = i.organization_id
         LEFT JOIN users u ON u.id = i.invited_by
         ${whereClause}
         ORDER BY i.created_at DESC
         LIMIT $${idx} OFFSET $${idx + 1}`,
        [...params, limit, offset]
      ),
    ]);

    return sendPaginated(reply, dataRes.rows, {
      page,
      limit,
      total: Number((countRes.rows[0] as any).total),
      totalPages: Math.ceil(Number((countRes.rows[0] as any).total) / limit),
    });
  });

  app.post(
    '/api/admin/invitations/:id/revoke',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const adminId = (request.user as any).id;

      await pool.query(
        `UPDATE organization_invitations SET expires_at = NOW() WHERE id = $1 AND accepted_at IS NULL`,
        [id]
      );

      await logAdminAction({
        adminUserId: adminId,
        action: 'revoke_invitation',
        targetType: 'user',
        targetId: id,
        request,
      });

      return sendSuccess(reply, { message: 'Invitation revoked' });
    }
  );

  // ── Admin Org Creation ────────────────────────────────────────────────
  app.post('/api/admin/organizations', { preHandler: adminPreHandler }, async (request, reply) => {
    const { name, ownerEmail, type, skipVerification } = z
      .object({
        name: z.string().min(1).max(255),
        ownerEmail: z.string().email(),
        type: z.string().max(50).optional(),
        skipVerification: z.boolean().default(false),
      })
      .parse(request.body);

    const adminId = (request.user as any).id;

    const owner = await pool.query('SELECT id FROM users WHERE email = $1', [ownerEmail]);
    if (owner.rows.length === 0) {
      return reply.status(400).send({
        error: { message: 'User with this email does not exist. They must register first.' },
      });
    }

    const ownerId = (owner.rows[0] as any).id;
    const orgId = randomUUID();
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    await pool.query(
      `INSERT INTO organizations (id, name, slug, type, verification_status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, NOW(), NOW())`,
      [
        orgId,
        name,
        slug + '-' + orgId.slice(0, 8),
        type ?? 'nonprofit',
        skipVerification ? 'verified' : 'not_submitted',
      ]
    );

    await pool.query(
      `INSERT INTO organization_members (organization_id, user_id, role, joined_at)
       VALUES ($1, $2, 'owner', NOW())`,
      [orgId, ownerId]
    );

    await logAdminAction({
      adminUserId: adminId,
      action: 'create_organization',
      targetType: 'organization',
      targetId: orgId,
      details: { name, ownerEmail, skipVerification },
      request,
    });

    return sendSuccess(reply, { id: orgId, name, message: 'Organization created' });
  });
}
