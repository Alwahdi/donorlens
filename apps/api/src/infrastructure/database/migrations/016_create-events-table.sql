-- Migration: Create events table
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS events (
  id              UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID          NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,

  -- Core fields
  name            VARCHAR(255)  NOT NULL,
  slug            VARCHAR(100)  NOT NULL,
  description     TEXT,
  type            VARCHAR(50)
                    CHECK (type IN ('gala','auction','walk_run','virtual','conference','other')),
  status          VARCHAR(20)   NOT NULL DEFAULT 'draft'
                    CHECK (status IN ('draft','published','cancelled','completed')),

  -- Venue / virtual
  venue_name      VARCHAR(255),
  venue_address   TEXT,
  is_virtual      BOOLEAN       NOT NULL DEFAULT FALSE,
  virtual_url     TEXT,

  -- Scheduling
  start_date      TIMESTAMPTZ   NOT NULL,
  end_date        TIMESTAMPTZ,

  -- Capacity
  capacity        INTEGER,

  -- Media
  cover_image_url TEXT,

  -- Registration
  registration_required    BOOLEAN     NOT NULL DEFAULT FALSE,
  registration_deadline    TIMESTAMPTZ,

  -- Campaign linkage
  campaign_id     UUID          REFERENCES campaigns(id) ON DELETE SET NULL,

  -- Audit fields
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  deleted_at      TIMESTAMPTZ,
  created_by      UUID          REFERENCES users(id),
  updated_by      UUID          REFERENCES users(id),

  CONSTRAINT events_org_slug_unique UNIQUE (organization_id, slug) DEFERRABLE INITIALLY DEFERRED
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_events_organization_id ON events(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_events_status          ON events(status)          WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_events_start_date      ON events(start_date)      WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_events_campaign_id     ON events(campaign_id)     WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_events_created_at      ON events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_events_search ON events
  USING gin(to_tsvector('english', coalesce(name,'') || ' ' || coalesce(description,'')));

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_events_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$;

DROP TRIGGER IF EXISTS events_updated_at_trigger ON events;
CREATE TRIGGER events_updated_at_trigger
  BEFORE UPDATE ON events
  FOR EACH ROW EXECUTE FUNCTION update_events_updated_at();

-- Grants
GRANT SELECT, INSERT, UPDATE, DELETE ON events TO authenticated;
GRANT ALL ON events TO service_role;
