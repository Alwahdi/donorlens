-- Migration: Full-text search with tsvector + GIN indexes
-- Adds search_vector columns to contacts, campaigns, donations
-- with automatic trigger-based updates and backfill of existing rows.

-- ── tsvector columns ─────────────────────────────────────────────────────────

ALTER TABLE contacts ADD COLUMN IF NOT EXISTS search_vector tsvector;
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS search_vector tsvector;
ALTER TABLE donations ADD COLUMN IF NOT EXISTS search_vector tsvector;

-- ── GIN indexes ──────────────────────────────────────────────────────────────

CREATE INDEX IF NOT EXISTS idx_contacts_search ON contacts USING gin(search_vector);
CREATE INDEX IF NOT EXISTS idx_campaigns_search ON campaigns USING gin(search_vector);
CREATE INDEX IF NOT EXISTS idx_donations_search ON donations USING gin(search_vector);

-- ── Update functions ─────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION contacts_search_update() RETURNS trigger AS $$
BEGIN
  NEW.search_vector := to_tsvector('english',
    COALESCE(NEW.first_name, '') || ' ' ||
    COALESCE(NEW.last_name, '') || ' ' ||
    COALESCE(NEW.email, '') || ' ' ||
    COALESCE(NEW.phone, '') || ' ' ||
    COALESCE(NEW.notes, '')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION campaigns_search_update() RETURNS trigger AS $$
BEGIN
  NEW.search_vector := to_tsvector('english',
    COALESCE(NEW.name, '') || ' ' ||
    COALESCE(NEW.description, '') || ' ' ||
    COALESCE(NEW.slug, '')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION donations_search_update() RETURNS trigger AS $$
BEGIN
  NEW.search_vector := to_tsvector('english',
    COALESCE(NEW.notes, '') || ' ' ||
    COALESCE(NEW.payment_method, '') || ' ' ||
    COALESCE(NEW.receipt_number, '') || ' ' ||
    COALESCE(NEW.status, '')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ── Triggers ─────────────────────────────────────────────────────────────────

DROP TRIGGER IF EXISTS contacts_search_trigger ON contacts;
CREATE TRIGGER contacts_search_trigger BEFORE INSERT OR UPDATE ON contacts
FOR EACH ROW EXECUTE FUNCTION contacts_search_update();

DROP TRIGGER IF EXISTS campaigns_search_trigger ON campaigns;
CREATE TRIGGER campaigns_search_trigger BEFORE INSERT OR UPDATE ON campaigns
FOR EACH ROW EXECUTE FUNCTION campaigns_search_update();

DROP TRIGGER IF EXISTS donations_search_trigger ON donations;
CREATE TRIGGER donations_search_trigger BEFORE INSERT OR UPDATE ON donations
FOR EACH ROW EXECUTE FUNCTION donations_search_update();

-- ── Backfill existing rows ───────────────────────────────────────────────────

UPDATE contacts SET search_vector = to_tsvector('english',
  COALESCE(first_name, '') || ' ' || COALESCE(last_name, '') || ' ' ||
  COALESCE(email, '') || ' ' || COALESCE(phone, '') || ' ' || COALESCE(notes, '')
) WHERE search_vector IS NULL;

UPDATE campaigns SET search_vector = to_tsvector('english',
  COALESCE(name, '') || ' ' || COALESCE(description, '') || ' ' || COALESCE(slug, '')
) WHERE search_vector IS NULL;

UPDATE donations SET search_vector = to_tsvector('english',
  COALESCE(notes, '') || ' ' || COALESCE(payment_method, '') || ' ' ||
  COALESCE(receipt_number, '') || ' ' || COALESCE(status, '')
) WHERE search_vector IS NULL;
