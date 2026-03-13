import { pool } from '../../infrastructure/database/client.js';

export const authRepository = {
  async upsertUser(userId: string, email: string, displayName: string) {
    await pool.query(
      `INSERT INTO users (id, email, first_name, role)
       VALUES ($1, $2, $3, 'owner')
       ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, first_name = COALESCE(EXCLUDED.first_name, users.first_name)`,
      [userId, email, displayName]
    );
  },

  async findUserOrganization(userId: string): Promise<string | null> {
    const result = await pool.query(
      `SELECT organization_id FROM organization_members WHERE user_id = $1 LIMIT 1`,
      [userId]
    );
    return result.rows.length > 0 ? (result.rows[0].organization_id as string) : null;
  },

  async createOrganization(name: string, slug: string, email: string): Promise<string> {
    const result = await pool.query(
      `INSERT INTO organizations (name, slug, email)
       VALUES ($1, $2, $3)
       RETURNING id`,
      [name, slug, email]
    );
    return result.rows[0].id as string;
  },

  async addOrganizationMember(organizationId: string, userId: string, role: string) {
    await pool.query(
      `INSERT INTO organization_members (organization_id, user_id, role)
       VALUES ($1, $2, $3)
       ON CONFLICT (organization_id, user_id) DO NOTHING`,
      [organizationId, userId, role]
    );
  },

  async updateUserOrganization(userId: string, organizationId: string) {
    await pool.query(`UPDATE users SET organization_id = $1 WHERE id = $2`, [
      organizationId,
      userId,
    ]);
  },

  async bootstrapOnboarding(organizationId: string, userId: string) {
    await pool.query(
      `INSERT INTO organization_onboarding (organization_id, user_id)
       VALUES ($1, $2)
       ON CONFLICT (organization_id) DO NOTHING`,
      [organizationId, userId]
    );
  },

  async bootstrapVerification(organizationId: string) {
    await pool.query(
      `INSERT INTO organization_verifications (organization_id, status)
       VALUES ($1, 'not_submitted')
       ON CONFLICT (organization_id) DO NOTHING`,
      [organizationId]
    );
  },

  async updateUserName(userId: string, name: string) {
    await pool.query(`UPDATE users SET first_name = $1 WHERE id = $2`, [name, userId]);
  },

  async isPlatformAdmin(userId: string): Promise<boolean> {
    const result = await pool.query(
      `SELECT EXISTS(SELECT 1 FROM platform_admins WHERE user_id = $1) as is_admin`,
      [userId]
    );
    return (result.rows[0] as any).is_admin === true;
  },

  async getOrgStatus(organizationId: string) {
    const [orgResult, onboardingResult] = await Promise.all([
      pool.query(`SELECT verification_status, slug FROM organizations WHERE id = $1`, [
        organizationId,
      ]),
      pool.query(
        `SELECT is_complete,
                step_org_profile IS NOT NULL AS step_org_profile,
                step_nonprofit_details IS NOT NULL AS step_nonprofit_details,
                step_address IS NOT NULL AS step_address,
                step_leadership IS NOT NULL AS step_leadership,
                step_review_submit IS NOT NULL AS step_review_submit
         FROM organization_onboarding
         WHERE organization_id = $1`,
        [organizationId]
      ),
    ]);

    let verificationStatus = 'unverified';
    let orgSlug: string | null = null;
    let onboardingCompleted = false;
    let onboardingSteps: Record<string, boolean> = {};

    if (orgResult.rows.length > 0) {
      verificationStatus = orgResult.rows[0].verification_status;
      orgSlug = orgResult.rows[0].slug ?? null;
    }
    if (onboardingResult.rows.length > 0) {
      const row = onboardingResult.rows[0];
      onboardingCompleted = row.is_complete;
      onboardingSteps = {
        orgProfile: row.step_org_profile,
        nonprofitDetails: row.step_nonprofit_details,
        address: row.step_address,
        leadership: row.step_leadership,
        reviewSubmit: row.step_review_submit,
      };
    }

    return { verificationStatus, orgSlug, onboardingCompleted, onboardingSteps };
  },
};
