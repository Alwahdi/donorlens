import { describe, it, expect, vi, beforeEach } from 'vitest';
import { OnboardingService } from '../service.js';
import { NotFoundError, ValidationError } from '../../../infrastructure/errors/index.js';

vi.mock('../repository.js', () => ({
  onboardingRepository: {
    getOnboardingStatus: vi.fn(),
    ensureOnboardingRow: vi.fn(),
    saveOrgProfile: vi.fn(),
    saveNonprofitDetails: vi.fn(),
    saveAddress: vi.fn(),
    saveLeadership: vi.fn(),
    submitForVerification: vi.fn(),
    getVerification: vi.fn(),
    getVerificationQueue: vi.fn(),
    approveVerification: vi.fn(),
    rejectVerification: vi.fn(),
    requestInfo: vi.fn(),
  },
  OnboardingRepository: class {},
}));

vi.mock('../../../infrastructure/events/bus.js', () => ({
  eventBus: { publish: vi.fn() },
}));

import { onboardingRepository } from '../repository.js';
import { eventBus } from '../../../infrastructure/events/bus.js';

const mockRepo = onboardingRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockBus = eventBus as unknown as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'org-test-123';
const USER_ID = 'user-test-456';
const REVIEWER_ID = 'admin-test-789';

const allStepsComplete = {
  orgProfile: true,
  nonprofitDetails: true,
  address: true,
  leadership: true,
};

const baseStatus = {
  organizationId: ORG_ID,
  verificationStatus: 'not_started',
  steps: allStepsComplete,
  onboardingCompleted: false,
};

describe('OnboardingService', () => {
  let service: OnboardingService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new OnboardingService(onboardingRepository as any);
  });

  // ---------------------------------------------------------------------------
  // Status & Bootstrap
  // ---------------------------------------------------------------------------
  describe('getStatus', () => {
    it('returns current onboarding status', async () => {
      mockRepo.getOnboardingStatus.mockResolvedValueOnce(baseStatus);

      const result = await service.getStatus(ORG_ID);

      expect(result).toEqual(baseStatus);
    });

    it('throws NotFoundError when no onboarding record exists', async () => {
      mockRepo.getOnboardingStatus.mockResolvedValueOnce(null);

      await expect(service.getStatus(ORG_ID)).rejects.toMatchObject({
        code: 'ONBOARDING_NOT_FOUND',
      });
    });
  });

  describe('bootstrapOnboarding', () => {
    it('calls ensureOnboardingRow', async () => {
      mockRepo.ensureOnboardingRow.mockResolvedValueOnce(undefined);

      await service.bootstrapOnboarding(ORG_ID, USER_ID);

      expect(mockRepo.ensureOnboardingRow).toHaveBeenCalledWith(ORG_ID, USER_ID);
    });
  });

  // ---------------------------------------------------------------------------
  // Step handlers
  // ---------------------------------------------------------------------------
  describe('saveOrgProfile', () => {
    it('saves profile and returns updated status', async () => {
      const updated = { ...baseStatus, steps: { ...allStepsComplete, orgProfile: true } };
      mockRepo.saveOrgProfile.mockResolvedValueOnce(undefined);
      mockRepo.getOnboardingStatus.mockResolvedValueOnce(updated);

      const result = await service.saveOrgProfile(ORG_ID, { name: 'Org Name' } as any);

      expect(result).toEqual(updated);
    });
  });

  describe('saveNonprofitDetails', () => {
    it('saves nonprofit details and returns status', async () => {
      mockRepo.saveNonprofitDetails.mockResolvedValueOnce(undefined);
      mockRepo.getOnboardingStatus.mockResolvedValueOnce(baseStatus);

      await service.saveNonprofitDetails(ORG_ID, { ein: '12-3456789' } as any);

      expect(mockRepo.saveNonprofitDetails).toHaveBeenCalledWith(ORG_ID, { ein: '12-3456789' });
    });
  });

  describe('saveAddress', () => {
    it('saves address and returns status', async () => {
      mockRepo.saveAddress.mockResolvedValueOnce(undefined);
      mockRepo.getOnboardingStatus.mockResolvedValueOnce(baseStatus);

      await service.saveAddress(ORG_ID, { line1: '123 Main St' } as any);

      expect(mockRepo.saveAddress).toHaveBeenCalledWith(ORG_ID, { line1: '123 Main St' });
    });
  });

  describe('saveLeadership', () => {
    it('saves leadership with userId and returns status', async () => {
      mockRepo.saveLeadership.mockResolvedValueOnce(undefined);
      mockRepo.getOnboardingStatus.mockResolvedValueOnce(baseStatus);

      await service.saveLeadership(ORG_ID, USER_ID, { leaders: [] } as any);

      expect(mockRepo.saveLeadership).toHaveBeenCalledWith(ORG_ID, USER_ID, { leaders: [] });
    });
  });

  // ---------------------------------------------------------------------------
  // Submission state machine
  // ---------------------------------------------------------------------------
  describe('submitForVerification', () => {
    it('allows submission when all 4 steps are complete', async () => {
      mockRepo.getOnboardingStatus
        .mockResolvedValueOnce(baseStatus)
        .mockResolvedValueOnce({ ...baseStatus, verificationStatus: 'pending' });
      mockRepo.submitForVerification.mockResolvedValueOnce(undefined);
      mockBus.publish.mockResolvedValueOnce(undefined);

      const result = await service.submitForVerification(ORG_ID);

      expect(mockRepo.submitForVerification).toHaveBeenCalledWith(ORG_ID);
      expect(mockBus.publish).toHaveBeenCalledWith(
        'organization.verification_submitted',
        expect.any(Object)
      );
      expect(result.verificationStatus).toBe('pending');
    });

    it('blocks submission when steps are incomplete', async () => {
      const incomplete = {
        ...baseStatus,
        steps: { ...allStepsComplete, nonprofitDetails: false, address: false },
      };
      mockRepo.getOnboardingStatus.mockResolvedValueOnce(incomplete);

      await expect(service.submitForVerification(ORG_ID)).rejects.toThrow(ValidationError);
    });

    it('blocks re-submission when already pending', async () => {
      mockRepo.getOnboardingStatus.mockResolvedValueOnce({
        ...baseStatus,
        verificationStatus: 'pending',
      });

      await expect(service.submitForVerification(ORG_ID)).rejects.toThrow(ValidationError);
    });

    it('blocks re-submission when already verified', async () => {
      mockRepo.getOnboardingStatus.mockResolvedValueOnce({
        ...baseStatus,
        verificationStatus: 'verified',
      });

      await expect(service.submitForVerification(ORG_ID)).rejects.toThrow(ValidationError);
    });

    it('throws NotFoundError when no onboarding record', async () => {
      mockRepo.getOnboardingStatus.mockResolvedValueOnce(null);

      await expect(service.submitForVerification(ORG_ID)).rejects.toThrow(NotFoundError);
    });
  });

  // ---------------------------------------------------------------------------
  // Admin verification
  // ---------------------------------------------------------------------------
  describe('reviewVerification', () => {
    const mockVerification = {
      organizationId: ORG_ID,
      status: 'pending',
    };

    it('approves verification and publishes event', async () => {
      mockRepo.getVerification.mockResolvedValueOnce(mockVerification);
      mockRepo.approveVerification.mockResolvedValueOnce(undefined);
      mockBus.publish.mockResolvedValueOnce(undefined);

      await service.reviewVerification(ORG_ID, REVIEWER_ID, { action: 'approve' } as any);

      expect(mockRepo.approveVerification).toHaveBeenCalledWith(ORG_ID, REVIEWER_ID, undefined);
      expect(mockBus.publish).toHaveBeenCalledWith(
        'organization.verification_approved',
        expect.any(Object)
      );
    });

    it('rejects verification with reason and publishes event', async () => {
      mockRepo.getVerification.mockResolvedValueOnce(mockVerification);
      mockRepo.rejectVerification.mockResolvedValueOnce(undefined);
      mockBus.publish.mockResolvedValueOnce(undefined);

      await service.reviewVerification(ORG_ID, REVIEWER_ID, {
        action: 'reject',
        rejectionReason: 'Invalid EIN',
      } as any);

      expect(mockBus.publish).toHaveBeenCalledWith(
        'organization.verification_rejected',
        expect.any(Object)
      );
    });

    it('requires rejectionReason for reject action', async () => {
      mockRepo.getVerification.mockResolvedValueOnce(mockVerification);

      await expect(
        service.reviewVerification(ORG_ID, REVIEWER_ID, { action: 'reject' } as any)
      ).rejects.toThrow(ValidationError);
    });

    it('requests info and publishes event', async () => {
      mockRepo.getVerification.mockResolvedValueOnce(mockVerification);
      mockRepo.requestInfo.mockResolvedValueOnce(undefined);
      mockBus.publish.mockResolvedValueOnce(undefined);

      await service.reviewVerification(ORG_ID, REVIEWER_ID, {
        action: 'request_info',
        notes: 'Need more documentation',
      } as any);

      expect(mockBus.publish).toHaveBeenCalledWith(
        'organization.verification_info_requested',
        expect.any(Object)
      );
    });

    it('requires notes for request_info action', async () => {
      mockRepo.getVerification.mockResolvedValueOnce(mockVerification);

      await expect(
        service.reviewVerification(ORG_ID, REVIEWER_ID, { action: 'request_info' } as any)
      ).rejects.toThrow(ValidationError);
    });

    it('throws NotFoundError when verification not found', async () => {
      mockRepo.getVerification.mockResolvedValueOnce(null);

      await expect(
        service.reviewVerification(ORG_ID, REVIEWER_ID, { action: 'approve' } as any)
      ).rejects.toMatchObject({ code: 'VERIFICATION_NOT_FOUND' });
    });
  });
});
