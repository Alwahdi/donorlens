/**
 * Onboarding Service
 *
 * Business logic layer for the org onboarding & verification flow.
 * Enforces state machine rules — steps must be completed in order for submission.
 */

import { onboardingRepository, OnboardingRepository } from './repository.js';
import { eventBus } from '../../infrastructure/events/bus.js';
import { NotFoundError, ValidationError } from '../../infrastructure/errors/index.js';
import {
  verifyOrganizationEIN,
  type EINVerificationResult,
} from '../../infrastructure/verification/ein-verification.service.js';
import {
  searchNonprofit,
  type ProPublicaSearchResult,
} from '../../infrastructure/verification/propublica.js';
import type { OnboardingStatus, OrganizationVerification } from './types.js';
import type {
  SaveOrgProfileDto,
  SaveNonprofitDetailsDto,
  SaveAddressDto,
  SaveLeadershipDto,
  AdminVerifyDto,
} from './validation.js';

export class OnboardingService {
  constructor(private readonly repository: OnboardingRepository = onboardingRepository) {}

  // ---------------------------------------------------------------------------
  // Progress & Status
  // ---------------------------------------------------------------------------

  async getStatus(organizationId: string): Promise<OnboardingStatus> {
    // Ensure rows exist (idempotent bootstrap)
    const status = await this.repository.getOnboardingStatus(organizationId);
    if (!status) {
      throw new NotFoundError('Onboarding record not found', 'ONBOARDING_NOT_FOUND');
    }
    return status;
  }

  async bootstrapOnboarding(organizationId: string, userId: string): Promise<void> {
    await this.repository.ensureOnboardingRow(organizationId, userId);
  }

  // ---------------------------------------------------------------------------
  // Step Handlers
  // ---------------------------------------------------------------------------

  async saveOrgProfile(organizationId: string, data: SaveOrgProfileDto): Promise<OnboardingStatus> {
    await this.repository.saveOrgProfile(organizationId, data);
    const status = await this.repository.getOnboardingStatus(organizationId);
    return status!;
  }

  async saveNonprofitDetails(
    organizationId: string,
    data: SaveNonprofitDetailsDto
  ): Promise<OnboardingStatus> {
    await this.repository.saveNonprofitDetails(organizationId, data);

    // If an EIN was provided, run async auto-verification and store the result.
    // This does not block the step save — we fire and persist in the background.
    if (data.einNumber) {
      const orgStatus = await this.repository.getOnboardingStatus(organizationId);
      const orgName = (orgStatus?.draftData as any)?.orgProfile?.name ?? '';
      this.runEINAutoVerification(organizationId, data.einNumber, orgName).catch(() => {
        // Non-fatal — manual admin review always remains the final authority
      });
    }

    const status = await this.repository.getOnboardingStatus(organizationId);
    return status!;
  }

  // ---------------------------------------------------------------------------
  // EIN Verification
  // ---------------------------------------------------------------------------

  /**
   * Quick-check endpoint — verifies an EIN against ProPublica and returns result.
   * Does NOT persist anything; purely informational.
   */
  async checkEIN(ein: string, orgName?: string): Promise<EINVerificationResult> {
    return verifyOrganizationEIN(ein, orgName ?? '');
  }

  /**
   * Search ProPublica for nonprofits matching a query string.
   */
  async searchNonprofits(query: string): Promise<ProPublicaSearchResult[]> {
    return searchNonprofit(query);
  }

  /**
   * Background EIN auto-verification — runs after step 2 is saved.
   * Persists the result so admin reviewers can see it.
   */
  private async runEINAutoVerification(
    organizationId: string,
    ein: string,
    orgName: string
  ): Promise<void> {
    const result = await verifyOrganizationEIN(ein, orgName);
    await this.repository.storeEINVerificationResult(organizationId, result);
  }

  async saveAddress(organizationId: string, data: SaveAddressDto): Promise<OnboardingStatus> {
    await this.repository.saveAddress(organizationId, data);
    const status = await this.repository.getOnboardingStatus(organizationId);
    return status!;
  }

  async saveLeadership(
    organizationId: string,
    userId: string,
    data: SaveLeadershipDto
  ): Promise<OnboardingStatus> {
    await this.repository.saveLeadership(organizationId, userId, data);
    const status = await this.repository.getOnboardingStatus(organizationId);
    return status!;
  }

  /**
   * Final submission — validates all required steps are complete before allowing.
   */
  async submitForVerification(organizationId: string): Promise<OnboardingStatus> {
    const current = await this.repository.getOnboardingStatus(organizationId);
    if (!current) {
      throw new NotFoundError('Onboarding record not found', 'ONBOARDING_NOT_FOUND');
    }

    if (current.verificationStatus === 'pending' || current.verificationStatus === 'verified') {
      throw new ValidationError('Verification already submitted or approved', []);
    }

    if (current.verificationStatus === 'rejected') {
      throw new ValidationError(
        'Verification was rejected. Please update the flagged information before resubmitting.',
        []
      );
    }

    // Enforce step completion — all 4 data steps must be done
    const { steps } = current;
    const missingSteps: string[] = [];
    if (!steps.orgProfile) missingSteps.push('Organization profile');
    if (!steps.nonprofitDetails) missingSteps.push('Nonprofit details');
    if (!steps.address) missingSteps.push('Address');
    if (!steps.leadership) missingSteps.push('Leadership information');

    if (missingSteps.length > 0) {
      throw new ValidationError(
        `Please complete all required steps before submitting: ${missingSteps.join(', ')}`,
        []
      );
    }

    await this.repository.submitForVerification(organizationId);

    // Publish event for notification pipeline (email to admin, etc.)
    await eventBus.publish('organization.verification_submitted', {
      organizationId,
      submittedAt: new Date().toISOString(),
    });

    const updated = await this.repository.getOnboardingStatus(organizationId);
    return updated!;
  }

  // ---------------------------------------------------------------------------
  // Verification record
  // ---------------------------------------------------------------------------

  async getVerification(organizationId: string): Promise<OrganizationVerification> {
    const verification = await this.repository.getVerification(organizationId);
    if (!verification) {
      throw new NotFoundError('Verification record not found', 'VERIFICATION_NOT_FOUND');
    }
    return verification;
  }

  // ---------------------------------------------------------------------------
  // Admin operations
  // ---------------------------------------------------------------------------

  async getVerificationQueue(status: string, page: number, limit: number) {
    return this.repository.getVerificationQueue(status, page, limit);
  }

  async reviewVerification(
    organizationId: string,
    reviewedBy: string,
    dto: AdminVerifyDto
  ): Promise<void> {
    const verification = await this.repository.getVerification(organizationId);
    if (!verification) {
      throw new NotFoundError('Verification record not found', 'VERIFICATION_NOT_FOUND');
    }

    if (dto.action === 'approve') {
      await this.repository.approveVerification(organizationId, reviewedBy, dto.notes);

      await eventBus.publish('organization.verification_approved', {
        organizationId,
        reviewedBy,
        approvedAt: new Date().toISOString(),
      });
    } else if (dto.action === 'reject') {
      if (!dto.rejectionReason) {
        throw new ValidationError('Rejection reason is required', []);
      }

      await this.repository.rejectVerification(
        organizationId,
        reviewedBy,
        dto.rejectionReason,
        dto.rejectionCode,
        dto.notes
      );

      await eventBus.publish('organization.verification_rejected', {
        organizationId,
        reviewedBy,
        rejectionReason: dto.rejectionReason,
        rejectionCode: dto.rejectionCode,
        rejectedAt: new Date().toISOString(),
      });
    } else if (dto.action === 'request_info') {
      if (!dto.notes) {
        throw new ValidationError('Notes are required when requesting additional info', []);
      }

      await this.repository.requestInfo(organizationId, reviewedBy, dto.notes);

      await eventBus.publish('organization.verification_info_requested', {
        organizationId,
        reviewedBy,
        notes: dto.notes,
        requestedAt: new Date().toISOString(),
      });
    }
  }
}

export const onboardingService = new OnboardingService();
