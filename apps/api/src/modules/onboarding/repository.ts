/**
 * Onboarding Repository
 *
 * Direct database access for onboarding and verification tables.
 * Follows the repository pattern established across the codebase.
 */

import { pool } from '../../infrastructure/database/client.js';
import type {
  OnboardingStatus,
  OrganizationVerification,
  VerificationQueueItem,
  VerificationHistoryEntry,
} from './types.js';
import type {
  SaveOrgProfileDto,
  SaveNonprofitDetailsDto,
  SaveAddressDto,
  SaveLeadershipDto,
} from './validation.js';
import type { EINVerificationResult } from '../../infrastructure/verification/ein-verification.service.js';

export class OnboardingRepository {
  // ---------------------------------------------------------------------------
  // Onboarding progress
  // ---------------------------------------------------------------------------

  /**
   * Get the onboarding status for a given org.
   * Returns null if no row exists yet (org not yet provisioned through new flow).
   */
  async getOnboardingStatus(organizationId: string): Promise<OnboardingStatus | null> {
    const result = await pool.query(
      `SELECT
         oo.organization_id,
         oo.is_complete,
         oo.completed_at,
         oo.step_org_profile,
         oo.step_nonprofit_details,
         oo.step_address,
         oo.step_leadership,
         oo.step_review_submit,
         oo.draft_data,
         o.verification_status
       FROM organization_onboarding oo
       JOIN organizations o ON o.id = oo.organization_id
       WHERE oo.organization_id = $1`,
      [organizationId]
    );

    if (result.rows.length === 0) return null;

    const row = result.rows[0];
    return {
      organizationId: row.organization_id,
      isComplete: row.is_complete,
      completedAt: row.completed_at ? row.completed_at.toISOString() : null,
      verificationStatus: row.verification_status,
      steps: {
        orgProfile: row.step_org_profile ? row.step_org_profile.toISOString() : null,
        nonprofitDetails: row.step_nonprofit_details
          ? row.step_nonprofit_details.toISOString()
          : null,
        address: row.step_address ? row.step_address.toISOString() : null,
        leadership: row.step_leadership ? row.step_leadership.toISOString() : null,
        reviewSubmit: row.step_review_submit ? row.step_review_submit.toISOString() : null,
      },
      draftData: row.draft_data || {},
    };
  }

  /**
   * Bootstrap onboarding row for a new org.
   * Safe to call multiple times (ON CONFLICT DO NOTHING).
   */
  async ensureOnboardingRow(organizationId: string, userId: string): Promise<void> {
    await pool.query(
      `INSERT INTO organization_onboarding (organization_id, user_id)
       VALUES ($1, $2)
       ON CONFLICT (organization_id) DO NOTHING`,
      [organizationId, userId]
    );

    // Also ensure verification row exists
    await pool.query(
      `INSERT INTO organization_verifications (organization_id, status)
       VALUES ($1, 'not_submitted')
       ON CONFLICT (organization_id) DO NOTHING`,
      [organizationId]
    );
  }

  /**
   * Save org profile (Step 1) — updates both orgs table and onboarding progress.
   */
  async saveOrgProfile(organizationId: string, data: SaveOrgProfileDto): Promise<void> {
    await pool.query(
      `UPDATE organizations
       SET name = $2, website = COALESCE(NULLIF($3, ''), website),
           phone = COALESCE(NULLIF($4, ''), phone),
           logo_url = COALESCE(NULLIF($5, ''), logo_url),
           updated_at = NOW()
       WHERE id = $1`,
      [organizationId, data.name, data.website, data.phone, data.logoUrl]
    );

    await pool.query(
      `UPDATE organization_onboarding
       SET step_org_profile = NOW(),
           draft_data = jsonb_set(
             COALESCE(draft_data, '{}'),
             '{orgProfile}',
             $2::jsonb
           ),
           updated_at = NOW()
       WHERE organization_id = $1`,
      [organizationId, JSON.stringify(data)]
    );
  }

  /**
   * Save nonprofit details (Step 2).
   */
  async saveNonprofitDetails(organizationId: string, data: SaveNonprofitDetailsDto): Promise<void> {
    await pool.query(
      `UPDATE organizations
       SET ein_number       = COALESCE(NULLIF($2, ''), ein_number),
           nonprofit_type   = $3,
           mission_statement = $4,
           founded_year     = COALESCE($5, founded_year),
           annual_budget_range = COALESCE($6, annual_budget_range),
           updated_at       = NOW()
       WHERE id = $1`,
      [
        organizationId,
        data.einNumber,
        data.nonprofitType,
        data.missionStatement,
        data.foundedYear ?? null,
        data.annualBudgetRange ?? null,
      ]
    );

    await pool.query(
      `UPDATE organization_onboarding
       SET step_nonprofit_details = NOW(),
           draft_data = jsonb_set(
             COALESCE(draft_data, '{}'),
             '{nonprofitDetails}',
             $2::jsonb
           ),
           updated_at = NOW()
       WHERE organization_id = $1`,
      [organizationId, JSON.stringify(data)]
    );
  }

  /**
   * Save address (Step 3).
   */
  async saveAddress(organizationId: string, data: SaveAddressDto): Promise<void> {
    await pool.query(
      `UPDATE organizations
       SET address_line1 = $2,
           address_line2 = COALESCE(NULLIF($3, ''), address_line2),
           city          = $4,
           state         = $5,
           postal_code   = $6,
           country       = COALESCE($7, 'US'),
           updated_at    = NOW()
       WHERE id = $1`,
      [
        organizationId,
        data.addressLine1,
        data.addressLine2,
        data.city,
        data.state,
        data.postalCode,
        data.country,
      ]
    );

    await pool.query(
      `UPDATE organization_onboarding
       SET step_address = NOW(),
           draft_data = jsonb_set(
             COALESCE(draft_data, '{}'),
             '{address}',
             $2::jsonb
           ),
           updated_at = NOW()
       WHERE organization_id = $1`,
      [organizationId, JSON.stringify(data)]
    );
  }

  /**
   * Save leadership / authorized representative (Step 4).
   */
  async saveLeadership(
    organizationId: string,
    userId: string,
    data: SaveLeadershipDto
  ): Promise<void> {
    // Upsert leadership row
    await pool.query(
      `INSERT INTO organization_leadership
         (organization_id, user_id, title, first_name, last_name, email, phone, is_authorized_signer)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (organization_id, email) DO UPDATE
       SET title = EXCLUDED.title,
           first_name = EXCLUDED.first_name,
           last_name = EXCLUDED.last_name,
           phone = EXCLUDED.phone,
           is_authorized_signer = EXCLUDED.is_authorized_signer,
           updated_at = NOW()`,
      [
        organizationId,
        userId,
        data.title,
        data.firstName,
        data.lastName,
        data.email,
        data.phone ?? null,
        data.isAuthorizedSigner,
      ]
    );

    await pool.query(
      `UPDATE organization_onboarding
       SET step_leadership = NOW(),
           draft_data = jsonb_set(
             COALESCE(draft_data, '{}'),
             '{leadership}',
             $2::jsonb
           ),
           updated_at = NOW()
       WHERE organization_id = $1`,
      [organizationId, JSON.stringify(data)]
    );
  }

  /**
   * Store the result of an automated EIN verification run in the org_verifications row.
   * Uses the irs_verified / irs_ein_match columns + a metadata blob in draft_data.
   */
  async storeEINVerificationResult(
    organizationId: string,
    result: EINVerificationResult
  ): Promise<void> {
    const meta = {
      einVerifiedAt: new Date().toISOString(),
      einVerified: result.verified,
      einMatchScore: result.matchScore ?? null,
      einReasons: result.reasons ?? [],
      einOrgData: result.organization ?? null,
    };

    await pool.query(
      `UPDATE organization_verifications
       SET irs_verified  = $2,
           irs_ein_match = $3,
           updated_at    = NOW()
       WHERE organization_id = $1`,
      [organizationId, result.verified, result.verified]
    );

    // Persist the full result in the onboarding draft_data for admin visibility
    await pool.query(
      `UPDATE organization_onboarding
       SET draft_data = jsonb_set(
             COALESCE(draft_data, '{}'),
             '{einVerification}',
             $2::jsonb
           ),
           updated_at = NOW()
       WHERE organization_id = $1`,
      [organizationId, JSON.stringify(meta)]
    );
  }

  /**
   * Mark onboarding as complete and submit for verification (Step 5).
   */
  async submitForVerification(organizationId: string): Promise<void> {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Mark onboarding complete
      await client.query(
        `UPDATE organization_onboarding
         SET step_review_submit = NOW(),
             is_complete        = TRUE,
             completed_at       = NOW(),
             updated_at         = NOW()
         WHERE organization_id = $1`,
        [organizationId]
      );

      // Update org onboarding_completed_at
      await client.query(
        `UPDATE organizations
         SET onboarding_completed_at = NOW(),
             verification_status     = 'pending',
             updated_at              = NOW()
         WHERE id = $1`,
        [organizationId]
      );

      // Update verification record with submission timestamp + history entry
      await client.query(
        `UPDATE organization_verifications
         SET status       = 'pending',
             submitted_at = NOW(),
             history      = history || $2::jsonb,
             updated_at   = NOW()
         WHERE organization_id = $1`,
        [
          organizationId,
          JSON.stringify([
            {
              status: 'pending',
              at: new Date().toISOString(),
            },
          ]),
        ]
      );

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  // ---------------------------------------------------------------------------
  // Verification record
  // ---------------------------------------------------------------------------

  async getVerification(organizationId: string): Promise<OrganizationVerification | null> {
    const result = await pool.query(
      `SELECT * FROM organization_verifications WHERE organization_id = $1`,
      [organizationId]
    );
    if (result.rows.length === 0) return null;
    return this.mapVerification(result.rows[0]);
  }

  // ---------------------------------------------------------------------------
  // Admin operations
  // ---------------------------------------------------------------------------

  /**
   * Get paginated queue of pending verifications for admin review.
   */
  async getVerificationQueue(
    status: string = 'pending',
    page: number = 1,
    limit: number = 20
  ): Promise<{ data: VerificationQueueItem[]; total: number }> {
    const offset = (page - 1) * limit;

    const [dataResult, countResult] = await Promise.all([
      pool.query(
        `SELECT
           o.id AS organization_id,
           o.name AS organization_name,
           o.email AS organization_email,
           o.ein_number,
           o.nonprofit_type,
           ov.submitted_at,
           ov.status,
           ov.irs_verified,
           ov.irs_ein_match,
           oo.draft_data -> 'einVerification' AS ein_verification
         FROM organization_verifications ov
         JOIN organizations o ON o.id = ov.organization_id
         LEFT JOIN organization_onboarding oo ON oo.organization_id = o.id
         WHERE ov.status = $1
           AND o.deleted_at IS NULL
         ORDER BY ov.submitted_at ASC NULLS LAST
         LIMIT $2 OFFSET $3`,
        [status, limit, offset]
      ),
      pool.query(
        `SELECT COUNT(*) AS total
         FROM organization_verifications ov
         JOIN organizations o ON o.id = ov.organization_id
         WHERE ov.status = $1 AND o.deleted_at IS NULL`,
        [status]
      ),
    ]);

    return {
      data: dataResult.rows.map((row) => ({
        organizationId: row.organization_id,
        organizationName: row.organization_name,
        organizationEmail: row.organization_email,
        einNumber: row.ein_number,
        nonprofitType: row.nonprofit_type,
        submittedAt: row.submitted_at?.toISOString() ?? '',
        status: row.status,
        irsVerified: row.irs_verified ?? null,
        irsEinMatch: row.irs_ein_match ?? null,
        einVerification: row.ein_verification ?? null,
      })),
      total: parseInt(countResult.rows[0].total, 10),
    };
  }

  /**
   * Approve an organization's verification — enables payment collection.
   */
  async approveVerification(
    organizationId: string,
    reviewedBy: string,
    notes?: string
  ): Promise<void> {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const historyEntry: VerificationHistoryEntry = {
        status: 'verified',
        reviewedBy,
        at: new Date().toISOString(),
        ...(notes ? { reason: notes } : {}),
      };

      await client.query(
        `UPDATE organization_verifications
         SET status      = 'verified',
             reviewed_at = NOW(),
             reviewed_by = $2,
             notes       = COALESCE($3, notes),
             history     = history || $4::jsonb,
             updated_at  = NOW()
         WHERE organization_id = $1`,
        [organizationId, reviewedBy, notes ?? null, JSON.stringify([historyEntry])]
      );

      await client.query(
        `UPDATE organizations
         SET verification_status = 'verified',
             updated_at          = NOW()
         WHERE id = $1`,
        [organizationId]
      );

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Reject an organization's verification.
   */
  async rejectVerification(
    organizationId: string,
    reviewedBy: string,
    rejectionReason: string,
    rejectionCode?: string,
    notes?: string
  ): Promise<void> {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const historyEntry: VerificationHistoryEntry = {
        status: 'rejected',
        reason: rejectionReason,
        reviewedBy,
        at: new Date().toISOString(),
      };

      await client.query(
        `UPDATE organization_verifications
         SET status           = 'rejected',
             reviewed_at      = NOW(),
             reviewed_by      = $2,
             rejection_reason = $3,
             rejection_code   = COALESCE($4, rejection_code),
             notes            = COALESCE($5, notes),
             history          = history || $6::jsonb,
             updated_at       = NOW()
         WHERE organization_id = $1`,
        [
          organizationId,
          reviewedBy,
          rejectionReason,
          rejectionCode ?? null,
          notes ?? null,
          JSON.stringify([historyEntry]),
        ]
      );

      await client.query(
        `UPDATE organizations
         SET verification_status = 'rejected',
             updated_at          = NOW()
         WHERE id = $1`,
        [organizationId]
      );

      // Reset onboarding completion so user must re-complete steps before resubmitting
      await client.query(
        `UPDATE organization_onboarding
         SET is_complete        = FALSE,
             completed_at       = NULL,
             step_review_submit = NULL,
             updated_at         = NOW()
         WHERE organization_id = $1`,
        [organizationId]
      );

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Request additional info — moves status to info_requested without fully rejecting.
   */
  async requestInfo(organizationId: string, reviewedBy: string, notes: string): Promise<void> {
    const historyEntry: VerificationHistoryEntry = {
      status: 'info_requested',
      reason: notes,
      reviewedBy,
      at: new Date().toISOString(),
    };

    await pool.query(
      `UPDATE organization_verifications
       SET status      = 'unverified',
           reviewed_at = NOW(),
           reviewed_by = $2,
           notes       = $3,
           history     = history || $4::jsonb,
           updated_at  = NOW()
       WHERE organization_id = $1`,
      [organizationId, reviewedBy, notes, JSON.stringify([historyEntry])]
    );

    await pool.query(
      `UPDATE organizations
       SET verification_status = 'unverified',
           updated_at          = NOW()
       WHERE id = $1`,
      [organizationId]
    );
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  private mapVerification(row: any): OrganizationVerification {
    return {
      id: row.id,
      organizationId: row.organization_id,
      submittedAt: row.submitted_at?.toISOString() ?? null,
      reviewedAt: row.reviewed_at?.toISOString() ?? null,
      reviewedBy: row.reviewed_by ?? null,
      status: row.status,
      rejectionReason: row.rejection_reason ?? null,
      rejectionCode: row.rejection_code ?? null,
      notes: row.notes ?? null,
      documentsSubmitted: row.documents_submitted ?? [],
      irsVerified: row.irs_verified ?? false,
      irsEinMatch: row.irs_ein_match ?? null,
      history: row.history ?? [],
      createdAt: row.created_at.toISOString(),
      updatedAt: row.updated_at.toISOString(),
    };
  }
}

export const onboardingRepository = new OnboardingRepository();
