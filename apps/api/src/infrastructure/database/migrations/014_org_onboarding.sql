-- =============================================================================
-- Migration 014: Organization Onboarding & Verification
--
-- Implements enterprise org setup + KYC verification gate for payment collection.
-- New orgs are created in an 'unverified' state. They must complete the onboarding
-- form and pass admin review before payment collection is enabled.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Extend organizations table with nonprofit profile + verification status
-- ---------------------------------------------------------------------------
ALTER TABLE organizations
  ADD COLUMN IF NOT EXISTS verification_status VARCHAR(50) NOT NULL DEFAULT 'unverified',
  ADD COLUMN IF NOT EXISTS onboarding_completed_at TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS ein_number VARCHAR(20),
  ADD COLUMN IF NOT EXISTS nonprofit_type VARCHAR(50),   -- 501c3, 501c4, fiscal_sponsor, other
  ADD COLUMN IF NOT EXISTS mission_statement TEXT,
  ADD COLUMN IF NOT EXISTS address_line1 VARCHAR(255),
  ADD COLUMN IF NOT EXISTS address_line2 VARCHAR(255),
  ADD COLUMN IF NOT EXISTS city VARCHAR(100),
  ADD COLUMN IF NOT EXISTS state VARCHAR(50),
  ADD COLUMN IF NOT EXISTS postal_code VARCHAR(20),
  ADD COLUMN IF NOT EXISTS country VARCHAR(100) DEFAULT 'US',
  ADD COLUMN IF NOT EXISTS founded_year INTEGER,
  ADD COLUMN IF NOT EXISTS annual_budget_range VARCHAR(50);
  -- Budget ranges: under_100k, 100k_500k, 500k_1m, 1m_5m, over_5m

-- Constraint: verification_status must be one of the valid states
ALTER TABLE organizations
  DROP CONSTRAINT IF EXISTS organizations_verification_status_check;

ALTER TABLE organizations
  ADD CONSTRAINT organizations_verification_status_check
  CHECK (verification_status IN ('unverified', 'pending', 'verified', 'rejected', 'suspended'));

-- ---------------------------------------------------------------------------
-- 2. organization_verifications — detailed KYC tracking per org
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS organization_verifications (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id     UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  submitted_at        TIMESTAMP WITH TIME ZONE,
  reviewed_at         TIMESTAMP WITH TIME ZONE,
  reviewed_by         UUID REFERENCES users(id) ON DELETE SET NULL,
  status              VARCHAR(50) NOT NULL DEFAULT 'not_submitted',
  rejection_reason    TEXT,
  rejection_code      VARCHAR(100),     -- EIN_INVALID, DOCS_MISSING, SUSPICIOUS_ACTIVITY, etc.
  notes               TEXT,             -- Internal admin notes
  -- Document checklist (IRS determination letter, articles of incorporation, etc.)
  documents_submitted JSONB DEFAULT '[]',
  -- IRS/external verification results
  irs_verified        BOOLEAN DEFAULT FALSE,
  irs_verified_at     TIMESTAMP WITH TIME ZONE,
  irs_ein_match       BOOLEAN,
  -- Verification attempt history (JSON array of {status, reason, reviewed_by, at})
  history             JSONB DEFAULT '[]',
  created_at          TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at          TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE (organization_id)
);

ALTER TABLE organization_verifications
  DROP CONSTRAINT IF EXISTS org_verifications_status_check;

ALTER TABLE organization_verifications
  ADD CONSTRAINT org_verifications_status_check
  CHECK (status IN ('not_submitted', 'pending', 'verified', 'rejected', 'info_requested'));

-- ---------------------------------------------------------------------------
-- 3. organization_onboarding — step-by-step progress tracking
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS organization_onboarding (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id       UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id               UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- Step completion timestamps (null = not yet completed)
  step_org_profile      TIMESTAMP WITH TIME ZONE,  -- Basic org info
  step_nonprofit_details TIMESTAMP WITH TIME ZONE, -- EIN, mission, type
  step_address          TIMESTAMP WITH TIME ZONE,  -- Physical address
  step_leadership       TIMESTAMP WITH TIME ZONE,  -- Primary contact / authorized rep
  step_review_submit    TIMESTAMP WITH TIME ZONE,  -- Final submission
  -- Overall status
  is_complete           BOOLEAN DEFAULT FALSE,
  completed_at          TIMESTAMP WITH TIME ZONE,
  -- Partial data saved during wizard (draft state)
  draft_data            JSONB DEFAULT '{}',
  created_at            TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at            TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE (organization_id)
);

-- ---------------------------------------------------------------------------
-- 4. organization_leadership — authorized representative / primary contact
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS organization_leadership (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id         UUID REFERENCES users(id) ON DELETE SET NULL,
  title           VARCHAR(100),        -- Executive Director, CEO, President, etc.
  first_name      VARCHAR(100) NOT NULL,
  last_name       VARCHAR(100) NOT NULL,
  email           VARCHAR(255) NOT NULL,
  phone           VARCHAR(50),
  is_primary      BOOLEAN DEFAULT TRUE,
  is_authorized_signer BOOLEAN DEFAULT TRUE,
  created_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE (organization_id, email)
);

-- ---------------------------------------------------------------------------
-- 5. Indexes
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_organizations_verification_status
  ON organizations(verification_status)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_org_verifications_organization
  ON organization_verifications(organization_id);

CREATE INDEX IF NOT EXISTS idx_org_verifications_status
  ON organization_verifications(status);

CREATE INDEX IF NOT EXISTS idx_org_verifications_submitted_at
  ON organization_verifications(submitted_at DESC)
  WHERE submitted_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_org_onboarding_organization
  ON organization_onboarding(organization_id);

CREATE INDEX IF NOT EXISTS idx_org_onboarding_incomplete
  ON organization_onboarding(organization_id)
  WHERE is_complete = FALSE;

CREATE INDEX IF NOT EXISTS idx_org_leadership_organization
  ON organization_leadership(organization_id);

-- ---------------------------------------------------------------------------
-- 6. updated_at triggers
-- ---------------------------------------------------------------------------
CREATE TRIGGER update_org_verifications_updated_at
  BEFORE UPDATE ON organization_verifications
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_org_onboarding_updated_at
  BEFORE UPDATE ON organization_onboarding
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_org_leadership_updated_at
  BEFORE UPDATE ON organization_leadership
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ---------------------------------------------------------------------------
-- 7. Bootstrap: create onboarding + verification rows for existing orgs
--    (safe to run; uses ON CONFLICT DO NOTHING)
-- ---------------------------------------------------------------------------
INSERT INTO organization_verifications (organization_id, status)
SELECT id, 'not_submitted'
FROM organizations
WHERE deleted_at IS NULL
ON CONFLICT (organization_id) DO NOTHING;

-- Note: organization_onboarding rows are created at provision time by the API
-- (we need user_id which isn't available here without joining)
