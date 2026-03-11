import { FastifyInstance } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requirePlatformAdmin } from '../../infrastructure/auth/platform-admin.js';
import {
  sendSuccess,
  sendPaginated,
  sendBadRequest,
  sendNotFound,
} from '../../infrastructure/http/response.js';
import { adminService, AdminError } from './service.js';
import {
  orgListSchema,
  userListSchema,
  donationListSchema,
  eventListSchema,
  contactListSchema,
  auditLogListSchema,
  verificationListSchema,
  reviewVerificationSchema,
  suspendOrgSchema,
  disableUserSchema,
  updateOrgSchema,
  updateMemberRoleSchema,
  revenueQuerySchema,
  campaignListSchema,
  workflowListSchema,
  formListSchema,
} from './validation.js';

export async function adminRoutes(app: FastifyInstance) {
  const adminPreHandler = [requireAuth, requirePlatformAdmin];

  function handleError(reply: any, error: unknown) {
    if (error instanceof AdminError) {
      return reply.status(error.statusCode).send({
        error: { message: error.message, code: error.code },
      });
    }
    throw error;
  }

  // ── Platform Stats ──────────────────────────────────────────────────────
  app.get('/api/admin/stats', { preHandler: adminPreHandler }, async (_request, reply) => {
    const stats = await adminService.getPlatformStats();
    return sendSuccess(reply, stats);
  });

  // ── List Organizations ──────────────────────────────────────────────────
  app.get('/api/admin/organizations', { preHandler: adminPreHandler }, async (request, reply) => {
    const dto = orgListSchema.parse(request.query);
    const { data, total } = await adminService.listOrganizations(dto);
    return sendPaginated(reply, data, {
      page: dto.page,
      limit: dto.limit,
      total,
      totalPages: Math.ceil(total / dto.limit),
    });
  });

  // ── Get Organization Detail ─────────────────────────────────────────────
  app.get(
    '/api/admin/organizations/:id',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const org = await adminService.getOrganizationDetail(id);
      if (!org) return sendNotFound(reply, 'Organization not found');
      return sendSuccess(reply, org);
    }
  );

  // ── Suspend Organization ────────────────────────────────────────────────
  app.post(
    '/api/admin/organizations/:id/suspend',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const { reason } = suspendOrgSchema.parse(request.body ?? {});
      await adminService.suspendOrganization(id, reason, request);
      return sendSuccess(reply, { message: 'Organization suspended' });
    }
  );

  // ── Unsuspend Organization ──────────────────────────────────────────────
  app.post(
    '/api/admin/organizations/:id/unsuspend',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      await adminService.unsuspendOrganization(id, request);
      return sendSuccess(reply, { message: 'Organization unsuspended' });
    }
  );

  // ── Edit Organization ───────────────────────────────────────────────────
  app.put(
    '/api/admin/organizations/:id',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const dto = updateOrgSchema.parse(request.body);
      if (Object.keys(dto).length === 0) return sendBadRequest(reply, 'No valid fields to update');
      const result = await adminService.updateOrganization(id, dto, request);
      if (!result) return sendBadRequest(reply, 'No valid fields to update');
      return sendSuccess(reply, result);
    }
  );

  // ── List Users ──────────────────────────────────────────────────────────
  app.get('/api/admin/users', { preHandler: adminPreHandler }, async (request, reply) => {
    const dto = userListSchema.parse(request.query);
    const { data, total } = await adminService.listUsers(dto);
    return sendPaginated(reply, data, {
      page: dto.page,
      limit: dto.limit,
      total,
      totalPages: Math.ceil(total / dto.limit),
    });
  });

  // ── Disable User ────────────────────────────────────────────────────────
  app.post(
    '/api/admin/users/:id/disable',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const { reason } = disableUserSchema.parse(request.body ?? {});
      await adminService.disableUser(id, reason, request);
      return sendSuccess(reply, { message: 'User disabled' });
    }
  );

  // ── Enable User ─────────────────────────────────────────────────────────
  app.post(
    '/api/admin/users/:id/enable',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      await adminService.enableUser(id, request);
      return sendSuccess(reply, { message: 'User enabled' });
    }
  );

  // ── Grant Platform Admin ────────────────────────────────────────────────
  app.post(
    '/api/admin/users/:id/grant-admin',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      await adminService.grantPlatformAdmin(id, request);
      return sendSuccess(reply, { message: 'Platform admin access granted' });
    }
  );

  // ── Revoke Platform Admin ───────────────────────────────────────────────
  app.post(
    '/api/admin/users/:id/revoke-admin',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      try {
        await adminService.revokePlatformAdmin(id, request);
        return sendSuccess(reply, { message: 'Platform admin access revoked' });
      } catch (error) {
        return handleError(reply, error);
      }
    }
  );

  // ── Revenue Stats ───────────────────────────────────────────────────────
  app.get('/api/admin/revenue', { preHandler: adminPreHandler }, async (request, reply) => {
    revenueQuerySchema.parse(request.query);
    const stats = await adminService.getRevenueStats();
    return sendSuccess(reply, stats);
  });

  // ── Audit Logs ──────────────────────────────────────────────────────────
  app.get('/api/admin/audit-logs', { preHandler: adminPreHandler }, async (request, reply) => {
    const dto = auditLogListSchema.parse(request.query);
    const { data, total } = await adminService.listAuditLogs(dto);
    return sendPaginated(reply, data, {
      page: dto.page,
      limit: dto.limit,
      total,
      totalPages: Math.ceil(total / dto.limit),
    });
  });

  // ── System Health ───────────────────────────────────────────────────────
  app.get('/api/admin/system/health', { preHandler: adminPreHandler }, async (_request, reply) => {
    const health = await adminService.getSystemHealth();
    return sendSuccess(reply, health);
  });

  // ── Verification Queue ──────────────────────────────────────────────────
  app.get('/api/admin/verifications', { preHandler: adminPreHandler }, async (request, reply) => {
    const { status, page, limit } = verificationListSchema.parse(request.query);
    const { data, total } = await adminService.listVerifications(status, page, limit);
    return sendPaginated(reply, data, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    });
  });

  // ── Review Verification ─────────────────────────────────────────────────
  app.post(
    '/api/admin/verifications/:orgId/review',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { orgId } = request.params as { orgId: string };
      const dto = reviewVerificationSchema.parse(request.body);
      const result = await adminService.reviewVerification(orgId, dto, request);
      return sendSuccess(reply, result);
    }
  );

  // ── Update Org Member Role ─────────────────────────────────────────────
  app.put(
    '/api/admin/organizations/:orgId/members/:userId/role',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { orgId, userId } = request.params as { orgId: string; userId: string };
      const { role } = updateMemberRoleSchema.parse(request.body);
      try {
        await adminService.updateMemberRole(orgId, userId, role, request);
        return sendSuccess(reply, { message: `Member role updated to ${role}` });
      } catch (error) {
        return handleError(reply, error);
      }
    }
  );

  // ── Remove Org Member ──────────────────────────────────────────────────
  app.delete(
    '/api/admin/organizations/:orgId/members/:userId',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { orgId, userId } = request.params as { orgId: string; userId: string };
      try {
        await adminService.removeMember(orgId, userId, request);
        return sendSuccess(reply, { message: 'Member removed from organization' });
      } catch (error) {
        return handleError(reply, error);
      }
    }
  );

  // ── List Donations (cross-org) ─────────────────────────────────────────
  app.get('/api/admin/donations', { preHandler: adminPreHandler }, async (request, reply) => {
    const dto = donationListSchema.parse(request.query);
    const { data, total } = await adminService.listDonations(dto);
    return sendPaginated(reply, data, {
      page: dto.page,
      limit: dto.limit,
      total,
      totalPages: Math.ceil(total / dto.limit),
    });
  });

  // ── Get Donation Detail ─────────────────────────────────────────────────
  app.get('/api/admin/donations/:id', { preHandler: adminPreHandler }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const donation = await adminService.getDonationDetail(id);
    if (!donation) return sendNotFound(reply, 'Donation not found');
    return sendSuccess(reply, donation);
  });

  // ── List Events (cross-org) ────────────────────────────────────────────
  app.get('/api/admin/events', { preHandler: adminPreHandler }, async (request, reply) => {
    const dto = eventListSchema.parse(request.query);
    const { data, total } = await adminService.listEvents(dto);
    return sendPaginated(reply, data, {
      page: dto.page,
      limit: dto.limit,
      total,
      totalPages: Math.ceil(total / dto.limit),
    });
  });

  // ── Get Event Detail ───────────────────────────────────────────────────
  app.get('/api/admin/events/:id', { preHandler: adminPreHandler }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const event = await adminService.getEventDetail(id);
    if (!event) return sendNotFound(reply, 'Event not found');
    return sendSuccess(reply, event);
  });

  // ── List Contacts (cross-org) ──────────────────────────────────────────
  app.get('/api/admin/contacts', { preHandler: adminPreHandler }, async (request, reply) => {
    const dto = contactListSchema.parse(request.query);
    const { data, total } = await adminService.listContacts(dto);
    return sendPaginated(reply, data, {
      page: dto.page,
      limit: dto.limit,
      total,
      totalPages: Math.ceil(total / dto.limit),
    });
  });

  // ── List Campaigns (cross-org) ────────────────────────────────────────
  app.get('/api/admin/campaigns', { preHandler: adminPreHandler }, async (request, reply) => {
    const dto = campaignListSchema.parse(request.query);
    const { data, total } = await adminService.listCampaigns(dto);
    return sendPaginated(reply, data, {
      page: dto.page,
      limit: dto.limit,
      total,
      totalPages: Math.ceil(total / dto.limit),
    });
  });

  // ── Get Campaign Detail ──────────────────────────────────────────────
  app.get('/api/admin/campaigns/:id', { preHandler: adminPreHandler }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const campaign = await adminService.getCampaignDetail(id);
    if (!campaign) return sendNotFound(reply, 'Campaign not found');
    return sendSuccess(reply, campaign);
  });

  // ── List Workflows (cross-org) ────────────────────────────────────────
  app.get('/api/admin/workflows', { preHandler: adminPreHandler }, async (request, reply) => {
    const dto = workflowListSchema.parse(request.query);
    const { data, total } = await adminService.listWorkflows(dto);
    return sendPaginated(reply, data, {
      page: dto.page,
      limit: dto.limit,
      total,
      totalPages: Math.ceil(total / dto.limit),
    });
  });

  // ── Get Workflow Detail ──────────────────────────────────────────────
  app.get('/api/admin/workflows/:id', { preHandler: adminPreHandler }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const workflow = await adminService.getWorkflowDetail(id);
    if (!workflow) return sendNotFound(reply, 'Workflow not found');
    return sendSuccess(reply, workflow);
  });

  // ── Disable Workflow ──────────────────────────────────────────────────
  app.post(
    '/api/admin/workflows/:id/disable',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      await adminService.disableWorkflow(id, request);
      return sendSuccess(reply, { message: 'Workflow disabled' });
    }
  );

  // ── Enable Workflow ───────────────────────────────────────────────────
  app.post(
    '/api/admin/workflows/:id/enable',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      await adminService.enableWorkflow(id, request);
      return sendSuccess(reply, { message: 'Workflow enabled' });
    }
  );

  // ── List Forms (cross-org) ────────────────────────────────────────────
  app.get('/api/admin/forms', { preHandler: adminPreHandler }, async (request, reply) => {
    const dto = formListSchema.parse(request.query);
    const { data, total } = await adminService.listForms(dto);
    return sendPaginated(reply, data, {
      page: dto.page,
      limit: dto.limit,
      total,
      totalPages: Math.ceil(total / dto.limit),
    });
  });

  // ── Get Form Detail ──────────────────────────────────────────────────
  app.get('/api/admin/forms/:id', { preHandler: adminPreHandler }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const form = await adminService.getFormDetail(id);
    if (!form) return sendNotFound(reply, 'Form not found');
    return sendSuccess(reply, form);
  });
}
