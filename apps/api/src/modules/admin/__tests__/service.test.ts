import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../repository.js', () => ({
  adminRepository: {
    getPlatformStats: vi.fn(),
    getRevenueStats: vi.fn(),
    getSystemHealth: vi.fn(),
    listOrganizations: vi.fn(),
    getOrganizationDetail: vi.fn(),
    suspendOrganization: vi.fn(),
    unsuspendOrganization: vi.fn(),
    updateOrganization: vi.fn(),
    listUsers: vi.fn(),
    disableUser: vi.fn(),
    enableUser: vi.fn(),
    grantPlatformAdmin: vi.fn(),
    revokePlatformAdmin: vi.fn(),
    getMemberRole: vi.fn(),
    updateMemberRole: vi.fn(),
    removeMember: vi.fn(),
    listVerifications: vi.fn(),
    reviewVerification: vi.fn(),
    listDonations: vi.fn(),
    getDonationDetail: vi.fn(),
    listEvents: vi.fn(),
    getEventDetail: vi.fn(),
    listContacts: vi.fn(),
    listAuditLogs: vi.fn(),
  },
}));

vi.mock('../../../infrastructure/audit/admin-audit.js', () => ({
  logAdminAction: vi.fn(),
}));

import { adminService, AdminError } from '../service.js';
import { adminRepository } from '../repository.js';
import { logAdminAction } from '../../../infrastructure/audit/admin-audit.js';

const mockRepo = adminRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockAudit = logAdminAction as unknown as ReturnType<typeof vi.fn>;

const ADMIN_ID = 'admin-1';
const mockRequest = { user: { id: ADMIN_ID }, ip: '127.0.0.1' } as any;

describe('adminService', () => {
  beforeEach(() => vi.clearAllMocks());

  describe('stats', () => {
    it('getPlatformStats delegates', async () => {
      const stats = { orgs: 10, users: 50 };
      mockRepo.getPlatformStats.mockResolvedValue(stats);
      expect(await adminService.getPlatformStats()).toEqual(stats);
    });

    it('getRevenueStats delegates', async () => {
      mockRepo.getRevenueStats.mockResolvedValue({ total: 1000 });
      expect(await adminService.getRevenueStats()).toEqual({ total: 1000 });
    });

    it('getSystemHealth delegates', async () => {
      mockRepo.getSystemHealth.mockResolvedValue({ healthy: true });
      expect(await adminService.getSystemHealth()).toEqual({ healthy: true });
    });
  });

  describe('organizations', () => {
    it('listOrganizations delegates', async () => {
      const dto = { page: 1, limit: 20 };
      mockRepo.listOrganizations.mockResolvedValue({ data: [], total: 0 });
      await adminService.listOrganizations(dto as any);
      expect(mockRepo.listOrganizations).toHaveBeenCalledWith(dto);
    });

    it('getOrganizationDetail delegates', async () => {
      mockRepo.getOrganizationDetail.mockResolvedValue({ id: 'org-1' });
      expect(await adminService.getOrganizationDetail('org-1')).toEqual({ id: 'org-1' });
    });

    it('suspendOrganization suspends and logs', async () => {
      mockRepo.suspendOrganization.mockResolvedValue(undefined);
      mockAudit.mockResolvedValue(undefined);
      await adminService.suspendOrganization('org-1', 'TOS violation', mockRequest);
      expect(mockRepo.suspendOrganization).toHaveBeenCalledWith('org-1');
      expect(mockAudit).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'suspend_organization', targetId: 'org-1' })
      );
    });

    it('unsuspendOrganization unsuspends and logs', async () => {
      mockRepo.unsuspendOrganization.mockResolvedValue(undefined);
      mockAudit.mockResolvedValue(undefined);
      await adminService.unsuspendOrganization('org-1', mockRequest);
      expect(mockRepo.unsuspendOrganization).toHaveBeenCalledWith('org-1');
    });

    it('updateOrganization updates and logs when result truthy', async () => {
      mockRepo.updateOrganization.mockResolvedValue({ id: 'org-1' });
      mockAudit.mockResolvedValue(undefined);
      await adminService.updateOrganization('org-1', { name: 'New' } as any, mockRequest);
      expect(mockAudit).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'update_organization' })
      );
    });

    it('updateOrganization skips audit log when result falsy', async () => {
      mockRepo.updateOrganization.mockResolvedValue(null);
      await adminService.updateOrganization('org-1', { name: 'New' } as any, mockRequest);
      expect(mockAudit).not.toHaveBeenCalled();
    });
  });

  describe('users', () => {
    it('listUsers delegates', async () => {
      mockRepo.listUsers.mockResolvedValue({ data: [] });
      await adminService.listUsers({ page: 1 } as any);
      expect(mockRepo.listUsers).toHaveBeenCalled();
    });

    it('disableUser disables and logs', async () => {
      mockRepo.disableUser.mockResolvedValue(undefined);
      mockAudit.mockResolvedValue(undefined);
      await adminService.disableUser('user-1', 'spam', mockRequest);
      expect(mockRepo.disableUser).toHaveBeenCalledWith('user-1');
      expect(mockAudit).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'disable_user', details: { reason: 'spam' } })
      );
    });

    it('enableUser enables and logs', async () => {
      mockRepo.enableUser.mockResolvedValue(undefined);
      mockAudit.mockResolvedValue(undefined);
      await adminService.enableUser('user-1', mockRequest);
      expect(mockRepo.enableUser).toHaveBeenCalledWith('user-1');
    });

    it('grantPlatformAdmin grants and logs', async () => {
      mockRepo.grantPlatformAdmin.mockResolvedValue(undefined);
      mockAudit.mockResolvedValue(undefined);
      await adminService.grantPlatformAdmin('user-1', mockRequest);
      expect(mockRepo.grantPlatformAdmin).toHaveBeenCalledWith('user-1', ADMIN_ID);
    });

    it('revokePlatformAdmin revokes and logs', async () => {
      mockRepo.revokePlatformAdmin.mockResolvedValue(undefined);
      mockAudit.mockResolvedValue(undefined);
      await adminService.revokePlatformAdmin('user-1', mockRequest);
      expect(mockRepo.revokePlatformAdmin).toHaveBeenCalledWith('user-1');
    });

    it('revokePlatformAdmin throws on self-revoke', async () => {
      await expect(adminService.revokePlatformAdmin(ADMIN_ID, mockRequest)).rejects.toThrow(
        AdminError
      );
      await expect(adminService.revokePlatformAdmin(ADMIN_ID, mockRequest)).rejects.toMatchObject({
        code: 'SELF_REVOKE',
      });
    });
  });

  describe('members', () => {
    it('updateMemberRole updates and logs', async () => {
      mockRepo.getMemberRole.mockResolvedValue('member');
      mockRepo.updateMemberRole.mockResolvedValue(undefined);
      mockAudit.mockResolvedValue(undefined);
      await adminService.updateMemberRole('org-1', 'user-1', 'admin', mockRequest);
      expect(mockRepo.updateMemberRole).toHaveBeenCalledWith('org-1', 'user-1', 'admin');
    });

    it('updateMemberRole throws when member not found', async () => {
      mockRepo.getMemberRole.mockResolvedValue(null);
      await expect(
        adminService.updateMemberRole('org-1', 'user-1', 'admin', mockRequest)
      ).rejects.toMatchObject({ code: 'NOT_FOUND', statusCode: 404 });
    });

    it('updateMemberRole throws when targeting owner', async () => {
      mockRepo.getMemberRole.mockResolvedValue('owner');
      await expect(
        adminService.updateMemberRole('org-1', 'user-1', 'admin', mockRequest)
      ).rejects.toMatchObject({ code: 'OWNER_PROTECTED' });
    });

    it('removeMember removes and logs', async () => {
      mockRepo.getMemberRole.mockResolvedValue('member');
      mockRepo.removeMember.mockResolvedValue(undefined);
      mockAudit.mockResolvedValue(undefined);
      await adminService.removeMember('org-1', 'user-1', mockRequest);
      expect(mockRepo.removeMember).toHaveBeenCalledWith('org-1', 'user-1');
    });

    it('removeMember throws when targeting owner', async () => {
      mockRepo.getMemberRole.mockResolvedValue('owner');
      await expect(adminService.removeMember('org-1', 'user-1', mockRequest)).rejects.toMatchObject(
        { code: 'OWNER_PROTECTED' }
      );
    });
  });

  describe('verifications', () => {
    it('listVerifications maps rows', async () => {
      mockRepo.listVerifications.mockResolvedValue({
        data: [
          {
            id: 'v1',
            organization_id: 'org-1',
            status: 'pending',
            submitted_at: '2026-01-01',
            org_name: 'Test Org',
            verification_status: 'pending',
            onboarding_data: { orgProfile: { name: 'X' } },
            leader_title: 'CEO',
            leader_first_name: 'Jane',
            leader_last_name: 'Doe',
            leader_email: 'jane@ex.com',
          },
        ],
        total: 1,
      });
      const result = await adminService.listVerifications('pending', 1, 20);
      expect(result.data[0].organizationName).toBe('Test Org');
      expect(result.data[0].leadership.title).toBe('CEO');
      expect(result.data[0].orgProfile).toEqual({ name: 'X' });
    });

    it('handles missing onboarding_data', async () => {
      mockRepo.listVerifications.mockResolvedValue({
        data: [{ id: 'v1', organization_id: 'org-1', status: 'pending', onboarding_data: null }],
        total: 1,
      });
      const result = await adminService.listVerifications('pending', 1, 20);
      expect(result.data[0].orgProfile).toEqual({});
    });

    it('reviewVerification maps approve action', async () => {
      mockRepo.reviewVerification.mockResolvedValue(undefined);
      mockAudit.mockResolvedValue(undefined);
      const result = await adminService.reviewVerification(
        'org-1',
        { action: 'approve' } as any,
        mockRequest
      );
      expect(mockRepo.reviewVerification).toHaveBeenCalledWith(
        'org-1',
        ADMIN_ID,
        'verified',
        'verified',
        undefined,
        undefined
      );
      expect(result.message).toContain('approved');
    });

    it('reviewVerification maps reject action', async () => {
      mockRepo.reviewVerification.mockResolvedValue(undefined);
      mockAudit.mockResolvedValue(undefined);
      const result = await adminService.reviewVerification(
        'org-1',
        { action: 'reject', rejectionReason: 'bad' } as any,
        mockRequest
      );
      expect(mockRepo.reviewVerification).toHaveBeenCalledWith(
        'org-1',
        ADMIN_ID,
        'rejected',
        'rejected',
        'bad',
        undefined
      );
      expect(result.message).toContain('rejected');
    });

    it('reviewVerification maps request_info action', async () => {
      mockRepo.reviewVerification.mockResolvedValue(undefined);
      mockAudit.mockResolvedValue(undefined);
      const result = await adminService.reviewVerification(
        'org-1',
        { action: 'request_info', notes: 'Need docs' } as any,
        mockRequest
      );
      expect(mockRepo.reviewVerification).toHaveBeenCalledWith(
        'org-1',
        ADMIN_ID,
        'info_requested',
        'pending',
        undefined,
        'Need docs'
      );
    });
  });

  describe('cross-org data', () => {
    it('listDonations delegates', async () => {
      mockRepo.listDonations.mockResolvedValue({ data: [] });
      await adminService.listDonations({ page: 1 } as any);
      expect(mockRepo.listDonations).toHaveBeenCalled();
    });

    it('getDonationDetail delegates', async () => {
      mockRepo.getDonationDetail.mockResolvedValue({ id: 'd1' });
      expect(await adminService.getDonationDetail('d1')).toEqual({ id: 'd1' });
    });

    it('listEvents delegates', async () => {
      mockRepo.listEvents.mockResolvedValue({ data: [] });
      await adminService.listEvents({ page: 1 } as any);
    });

    it('getEventDetail delegates', async () => {
      mockRepo.getEventDetail.mockResolvedValue({ id: 'e1' });
      expect(await adminService.getEventDetail('e1')).toEqual({ id: 'e1' });
    });

    it('listContacts delegates', async () => {
      mockRepo.listContacts.mockResolvedValue({ data: [] });
      await adminService.listContacts({ page: 1 } as any);
    });

    it('listAuditLogs delegates', async () => {
      mockRepo.listAuditLogs.mockResolvedValue({ data: [] });
      await adminService.listAuditLogs({ page: 1 } as any);
    });
  });
});

describe('AdminError', () => {
  it('has correct properties', () => {
    const err = new AdminError('test', 'TEST_CODE', 404);
    expect(err.message).toBe('test');
    expect(err.code).toBe('TEST_CODE');
    expect(err.statusCode).toBe(404);
    expect(err.name).toBe('AdminError');
  });

  it('defaults to 400', () => {
    const err = new AdminError('test', 'CODE');
    expect(err.statusCode).toBe(400);
  });
});
