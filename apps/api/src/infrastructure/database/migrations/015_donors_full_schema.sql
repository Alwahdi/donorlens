-- Migration: Recreate contacts table with donor fields
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- REMOVED: DROP TABLE IF EXISTS contacts CASCADE;
-- (was destroying production data when re-run)

CREATE TABLE IF NOT EXISTS contacts (
  id              UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID          NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,

  -- Identity
  first_name      VARCHAR(100),
  last_name       VARCHAR(100),
  email           VARCHAR(255),
  phone           VARCHAR(50),

  -- Address
  address_line1   VARCHAR(255),
  address_line2   VARCHAR(255),
  city            VARCHAR(100),
  state           VARCHAR(50),
  postal_code     VARCHAR(20),
  country         VARCHAR(100)  DEFAULT 'US',

  -- Donor-specific
  donor_status    VARCHAR(20)   NOT NULL DEFAULT 'prospect'
                    CHECK (donor_status IN ('active', 'lapsed', 'prospect', 'inactive')),
  total_given     NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_gifts     INTEGER       NOT NULL DEFAULT 0,
  last_gift_date  DATE,
  notes           TEXT,

  -- Flexible fields
  tags            JSONB         NOT NULL DEFAULT '[]',
  custom_fields   JSONB         NOT NULL DEFAULT '{}',

  -- Audit fields
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  deleted_at      TIMESTAMPTZ,
  created_by      UUID          REFERENCES users(id),
  updated_by      UUID          REFERENCES users(id)
);

-- Indexes
CREATE UNIQUE INDEX idx_contacts_org_email
  ON contacts(organization_id, lower(email))
  WHERE deleted_at IS NULL AND email IS NOT NULL;

CREATE INDEX idx_contacts_organization_id ON contacts(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_contacts_donor_status    ON contacts(donor_status)    WHERE deleted_at IS NULL;
CREATE INDEX idx_contacts_last_gift_date  ON contacts(last_gift_date DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_contacts_created_at      ON contacts(created_at DESC);
CREATE INDEX idx_contacts_search ON contacts
  USING gin(to_tsvector('english',
    coalesce(first_name, '') || ' ' ||
    coalesce(last_name,  '') || ' ' ||
    coalesce(email,      '')
  ));

-- Auto-update updated_at
DROP TRIGGER IF EXISTS contacts_updated_at_trigger ON contacts;
CREATE TRIGGER contacts_updated_at_trigger
  BEFORE UPDATE ON contacts
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
