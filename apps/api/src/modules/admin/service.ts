import { logAdminAction } from '../../infrastructure/audit/admin-audit.js';
import { adminRepository } from './repository.js';
import type { FastifyRequest } from 'fastify';
import type {
  OrgListDto,
  UserListDto,
  DonationListDto,
  EventListDto,
  ContactListDto,
  AuditLogListDto,
  UpdateOrgDto,
  ReviewVerificationDto,
  CampaignListDto,
  WorkflowListDto,
  FormListDto,
} from './validation.js';

function getAdminId(request: FastifyRequest): string {
  return (request.user as any).id;
}

export const adminService = {
  // ── Stats ────────────────────────────────────────────────────────────────

  async getPlatformStats() {
    return adminRepository.getPlatformStats();
  },

  async getRevenueStats() {
    return adminRepository.getRevenueStats();
  },

  async getSystemHealth() {
    return adminRepository.getSystemHealth();
  },

  // ── Organizations ────────────────────────────────────────────────────────

  async listOrganizations(dto: OrgListDto) {
    return adminRepository.listOrganizations(dto);
  },

  async getOrganizationDetail(id: string) {
    return adminRepository.getOrganizationDetail(id);
  },

  async suspendOrganization(id: string, reason: string | undefined, request: FastifyRequest) {
    const adminId = getAdminId(request);
    await adminRepository.suspendOrganization(id);
    await logAdminAction({
      adminUserId: adminId,
      action: 'suspend_organization',
      targetType: 'organization',
      targetId: id,
      details: { reason },
      request,
    });
  },

  async unsuspendOrganization(id: string, request: FastifyRequest) {
    const adminId = getAdminId(request);
    await adminRepository.unsuspendOrganization(id);
    await logAdminAction({
      adminUserId: adminId,
      action: 'unsuspend_organization',
      targetType: 'organization',
      targetId: id,
      request,
    });
  },

  async updateOrganization(id: string, dto: UpdateOrgDto, request: FastifyRequest) {
    const adminId = getAdminId(request);
    const result = await adminRepository.updateOrganization(id, dto);
    if (result) {
      await logAdminAction({
        adminUserId: adminId,
        action: 'update_organization',
        targetType: 'organization',
        targetId: id,
        details: { updatedFields: Object.keys(dto) },
        request,
      });
    }
    return result;
  },

  // ── Users ────────────────────────────────────────────────────────────────

  async listUsers(dto: UserListDto) {
    return adminRepository.listUsers(dto);
  },

  async disableUser(id: string, reason: string | undefined, request: FastifyRequest) {
    const adminId = getAdminId(request);
    await adminRepository.disableUser(id);
    await logAdminAction({
      adminUserId: adminId,
      action: 'disable_user',
      targetType: 'user',
      targetId: id,
      details: { reason },
      request,
    });
  },

  async enableUser(id: string, request: FastifyRequest) {
    const adminId = getAdminId(request);
    await adminRepository.enableUser(id);
    await logAdminAction({
      adminUserId: adminId,
      action: 'enable_user',
      targetType: 'user',
      targetId: id,
      request,
    });
  },

  async grantPlatformAdmin(userId: string, request: FastifyRequest) {
    const adminId = getAdminId(request);
    await adminRepository.grantPlatformAdmin(userId, adminId);
    await logAdminAction({
      adminUserId: adminId,
      action: 'grant_platform_admin',
      targetType: 'user',
      targetId: userId,
      request,
    });
  },

  async revokePlatformAdmin(userId: string, request: FastifyRequest) {
    const adminId = getAdminId(request);
    if (userId === adminId) {
      throw new AdminError('Cannot revoke your own admin access', 'SELF_REVOKE');
    }
    await adminRepository.revokePlatformAdmin(userId);
    await logAdminAction({
      adminUserId: adminId,
      action: 'revoke_platform_admin',
      targetType: 'user',
      targetId: userId,
      request,
    });
  },

  // ── Members ──────────────────────────────────────────────────────────────

  async updateMemberRole(orgId: string, userId: string, role: string, request: FastifyRequest) {
    const adminId = getAdminId(request);
    const currentRole = await adminRepository.getMemberRole(orgId, userId);
    if (!currentRole) throw new AdminError('Member not found', 'NOT_FOUND', 404);
    if (currentRole === 'owner')
      throw new AdminError('Cannot change the owner role', 'OWNER_PROTECTED');

    await adminRepository.updateMemberRole(orgId, userId, role);
    await logAdminAction({
      adminUserId: adminId,
      action: 'update_member_role',
      targetType: 'user',
      targetId: userId,
      details: { organizationId: orgId, newRole: role },
      request,
    });
  },

  async removeMember(orgId: string, userId: string, request: FastifyRequest) {
    const adminId = getAdminId(request);
    const currentRole = await adminRepository.getMemberRole(orgId, userId);
    if (!currentRole) throw new AdminError('Member not found', 'NOT_FOUND', 404);
    if (currentRole === 'owner')
      throw new AdminError('Cannot remove the organization owner', 'OWNER_PROTECTED');

    await adminRepository.removeMember(orgId, userId);
    await logAdminAction({
      adminUserId: adminId,
      action: 'remove_member',
      targetType: 'user',
      targetId: userId,
      details: { organizationId: orgId },
      request,
    });
  },

  // ── Verifications ────────────────────────────────────────────────────────

  async listVerifications(status: string, page: number, limit: number) {
    const { data, total } = await adminRepository.listVerifications(status, page, limit);

    const verifications = data.map((row: any) => {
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

    return { data: verifications, total };
  },

  async reviewVerification(orgId: string, dto: ReviewVerificationDto, request: FastifyRequest) {
    const adminId = getAdminId(request);

    const statusMap: Record<string, string> = {
      approve: 'verified',
      reject: 'rejected',
      request_info: 'info_requested',
    };

    const orgStatusMap: Record<string, string> = {
      approve: 'verified',
      reject: 'rejected',
      request_info: 'pending',
    };

    await adminRepository.reviewVerification(
      orgId,
      adminId,
      statusMap[dto.action],
      orgStatusMap[dto.action],
      dto.rejectionReason,
      dto.notes
    );

    await logAdminAction({
      adminUserId: adminId,
      action: `verification_${dto.action}`,
      targetType: 'verification',
      targetId: orgId,
      details: { rejectionReason: dto.rejectionReason, notes: dto.notes },
      request,
    });

    const pastTense =
      dto.action === 'approve'
        ? 'approved'
        : dto.action === 'reject'
          ? 'rejected'
          : 'request_info sent';
    return { message: `Verification ${pastTense} successfully` };
  },

  // ── Cross-Org Data ───────────────────────────────────────────────────────

  async listDonations(dto: DonationListDto) {
    return adminRepository.listDonations(dto);
  },

  async getDonationDetail(id: string) {
    return adminRepository.getDonationDetail(id);
  },

  async listEvents(dto: EventListDto) {
    return adminRepository.listEvents(dto);
  },

  async getEventDetail(id: string) {
    return adminRepository.getEventDetail(id);
  },

  async listContacts(dto: ContactListDto) {
    return adminRepository.listContacts(dto);
  },

  async listAuditLogs(dto: AuditLogListDto) {
    return adminRepository.listAuditLogs(dto);
  },

  // ── Campaigns ─────────────────────────────────────────────────────────────

  async listCampaigns(dto: CampaignListDto) {
    return adminRepository.listCampaigns(dto);
  },

  async getCampaignDetail(id: string) {
    return adminRepository.getCampaignDetail(id);
  },

  // ── Workflows ─────────────────────────────────────────────────────────────

  async listWorkflows(dto: WorkflowListDto) {
    return adminRepository.listWorkflows(dto);
  },

  async getWorkflowDetail(id: string) {
    return adminRepository.getWorkflowDetail(id);
  },

  async disableWorkflow(id: string, request: FastifyRequest) {
    const adminId = getAdminId(request);
    await adminRepository.disableWorkflow(id);
    await logAdminAction({
      adminUserId: adminId,
      action: 'disable_workflow',
      targetType: 'system',
      targetId: id,
      request,
    });
  },

  async enableWorkflow(id: string, request: FastifyRequest) {
    const adminId = getAdminId(request);
    await adminRepository.enableWorkflow(id);
    await logAdminAction({
      adminUserId: adminId,
      action: 'enable_workflow',
      targetType: 'system',
      targetId: id,
      request,
    });
  },

  // ── Forms ─────────────────────────────────────────────────────────────────

  async listForms(dto: FormListDto) {
    return adminRepository.listForms(dto);
  },

  async getFormDetail(id: string) {
    return adminRepository.getFormDetail(id);
  },
};

export class AdminError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode: number = 400
  ) {
    super(message);
    this.name = 'AdminError';
  }
}
