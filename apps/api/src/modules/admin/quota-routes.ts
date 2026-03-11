import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requirePlatformAdmin } from '../../infrastructure/auth/platform-admin.js';
import { pool } from '../../infrastructure/database/client.js';
import { sendSuccess } from '../../infrastructure/http/response.js';
import { logAdminAction } from '../../infrastructure/audit/admin-audit.js';

const updateQuotaSchema = z.object({
  maxDonors: z.number().int().min(0).optional(),
  maxCampaigns: z.number().int().min(0).optional(),
  maxEvents: z.number().int().min(0).optional(),
  maxMembers: z.number().int().min(0).optional(),
  maxStorageMb: z.number().int().min(0).optional(),
  maxEmailsPerMonth: z.number().int().min(0).optional(),
});

export async function quotaRoutes(app: FastifyInstance) {
  const adminPreHandler = [requireAuth, requirePlatformAdmin];

  app.get('/api/admin/quotas', { preHandler: adminPreHandler }, async (request, reply) => {
    const {
      page = '1',
      limit = '25',
      search,
    } = request.query as { page?: string; limit?: string; search?: string };
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 25));
    const offset = (pageNum - 1) * limitNum;

    const searchClause = search ? `WHERE o.name ILIKE $3` : '';
    const params: any[] = [limitNum, offset];
    if (search) params.push(`%${search}%`);

    const [orgs, countResult] = await Promise.all([
      pool
        .query(
          `
        SELECT o.id, o.name, o.verification_status, o.created_at,
               COALESCE(o.max_donors, 0) as max_donors,
               COALESCE(o.max_campaigns, 0) as max_campaigns,
               COALESCE(o.max_events, 0) as max_events,
               COALESCE(o.max_members, 0) as max_members,
               COALESCE(o.max_storage_mb, 0) as max_storage_mb,
               COALESCE(o.max_emails_per_month, 0) as max_emails_per_month,
               (SELECT COUNT(*) FROM contacts c WHERE c.organization_id = o.id) as donor_count,
               (SELECT COUNT(*) FROM campaigns camp WHERE camp.organization_id = o.id) as campaign_count,
               (SELECT COUNT(*) FROM events e WHERE e.organization_id = o.id) as event_count,
               (SELECT COUNT(*) FROM organization_members om WHERE om.organization_id = o.id) as member_count
        FROM organizations o
        ${searchClause}
        ORDER BY o.name ASC
        LIMIT $1 OFFSET $2
      `,
          params
        )
        .catch(() => ({ rows: [] })),
      pool
        .query(
          `SELECT COUNT(*) as total FROM organizations o ${searchClause}`,
          search ? [`%${search}%`] : []
        )
        .catch(() => ({ rows: [{ total: 0 }] })),
    ]);

    const total = Number((countResult.rows[0] as any)?.total ?? 0);
    return sendSuccess(reply, {
      organizations: orgs.rows,
      meta: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) },
    });
  });

  app.put('/api/admin/quotas/:orgId', { preHandler: adminPreHandler }, async (request, reply) => {
    const { orgId } = request.params as { orgId: string };
    const updates = updateQuotaSchema.parse(request.body);
    const adminId = (request.user as any).id;

    const setClauses: string[] = [];
    const values: any[] = [];
    let idx = 1;

    if (updates.maxDonors !== undefined) {
      setClauses.push(`max_donors = $${idx++}`);
      values.push(updates.maxDonors);
    }
    if (updates.maxCampaigns !== undefined) {
      setClauses.push(`max_campaigns = $${idx++}`);
      values.push(updates.maxCampaigns);
    }
    if (updates.maxEvents !== undefined) {
      setClauses.push(`max_events = $${idx++}`);
      values.push(updates.maxEvents);
    }
    if (updates.maxMembers !== undefined) {
      setClauses.push(`max_members = $${idx++}`);
      values.push(updates.maxMembers);
    }
    if (updates.maxStorageMb !== undefined) {
      setClauses.push(`max_storage_mb = $${idx++}`);
      values.push(updates.maxStorageMb);
    }
    if (updates.maxEmailsPerMonth !== undefined) {
      setClauses.push(`max_emails_per_month = $${idx++}`);
      values.push(updates.maxEmailsPerMonth);
    }

    if (setClauses.length === 0) {
      return sendSuccess(reply, { message: 'No updates provided' });
    }

    values.push(orgId);
    await pool.query(
      `UPDATE organizations SET ${setClauses.join(', ')}, updated_at = NOW() WHERE id = $${idx}`,
      values
    );

    await logAdminAction({
      adminUserId: adminId,
      action: 'update_org_quotas',
      targetType: 'organization',
      targetId: orgId,
      details: updates,
      request,
    });

    return sendSuccess(reply, { message: 'Quotas updated' });
  });
}
