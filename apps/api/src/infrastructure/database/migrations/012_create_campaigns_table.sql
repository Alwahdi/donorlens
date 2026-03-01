-- Migration: Create campaigns table (full schema)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS campaigns (
  id              UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID          NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,

  -- Core fields
  name            VARCHAR(255)  NOT NULL,
  slug            VARCHAR(100)  NOT NULL,
  description     TEXT,
  type            VARCHAR(50),
  status          VARCHAR(20)   NOT NULL DEFAULT 'draft'
                    CHECK (status IN ('draft', 'active', 'paused', 'completed')),

  -- Fundraising
  goal_amount     NUMERIC(12,2),
  start_date      DATE,
  end_date        DATE,
  image_url       TEXT,
  settings        JSONB         DEFAULT '{}',

  -- Audit fields
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  deleted_at      TIMESTAMPTZ,
  created_by      UUID          REFERENCES users(id),
  updated_by      UUID          REFERENCES users(id),

  CONSTRAINT campaigns_org_slug_unique UNIQUE (organization_id, slug) DEFERRABLE INITIALLY DEFERRED
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_campaigns_organization_id ON campaigns(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_campaigns_status          ON campaigns(status)          WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_campaigns_slug            ON campaigns(slug)            WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_campaigns_created_at      ON campaigns(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_campaigns_search ON campaigns
  USING gin(to_tsvector('english', coalesce(name,'') || ' ' || coalesce(description,'')));

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_campaigns_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$;

DROP TRIGGER IF EXISTS campaigns_updated_at_trigger ON campaigns;
CREATE TRIGGER campaigns_updated_at_trigger
  BEFORE UPDATE ON campaigns
  FOR EACH ROW EXECUTE FUNCTION update_campaigns_updated_at();

-- Grants
GRANT SELECT, INSERT, UPDATE, DELETE ON campaigns TO authenticated;
GRANT ALL ON campaigns TO service_role;
