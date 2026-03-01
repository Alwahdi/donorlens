-- =============================================================================
-- Migration 020: Patch — Add missing organization columns from migration 014
--
-- Migration 014 created the onboarding/verification tables but the ALTER TABLE
-- statements for the organizations table were not applied. This patches that.
-- =============================================================================

ALTER TABLE organizations
  ADD COLUMN IF NOT EXISTS verification_status     VARCHAR(50) NOT NULL DEFAULT 'unverified',
  ADD COLUMN IF NOT EXISTS onboarding_completed_at TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS ein_number              VARCHAR(20),
  ADD COLUMN IF NOT EXISTS nonprofit_type          VARCHAR(50),
  ADD COLUMN IF NOT EXISTS mission_statement       TEXT,
  ADD COLUMN IF NOT EXISTS address_line1           VARCHAR(255),
  ADD COLUMN IF NOT EXISTS address_line2           VARCHAR(255),
  ADD COLUMN IF NOT EXISTS city                    VARCHAR(100),
  ADD COLUMN IF NOT EXISTS state                   VARCHAR(50),
  ADD COLUMN IF NOT EXISTS postal_code             VARCHAR(20),
  ADD COLUMN IF NOT EXISTS country                 VARCHAR(100) DEFAULT 'US',
  ADD COLUMN IF NOT EXISTS founded_year            INTEGER,
  ADD COLUMN IF NOT EXISTS annual_budget_range     VARCHAR(50);

ALTER TABLE organizations
  DROP CONSTRAINT IF EXISTS organizations_verification_status_check;

ALTER TABLE organizations
  ADD CONSTRAINT organizations_verification_status_check
  CHECK (verification_status IN ('unverified', 'pending', 'verified', 'rejected', 'suspended'));

CREATE INDEX IF NOT EXISTS idx_organizations_verification_status
  ON organizations(verification_status)
  WHERE deleted_at IS NULL;
