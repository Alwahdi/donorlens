-- =============================================
-- 058: Matching Gifts
-- =============================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE IF NOT EXISTS matching_gift_companies (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name                    TEXT NOT NULL,
  domain                  TEXT,
  match_ratio             NUMERIC(5,2) NOT NULL DEFAULT 1.00,
  min_amount              NUMERIC(12,2) DEFAULT 0,
  max_amount              NUMERIC(12,2),
  annual_max              NUMERIC(12,2),
  eligibility_notes       TEXT,
  submission_url          TEXT,
  verification_required   BOOLEAN NOT NULL DEFAULT FALSE,
  is_active               BOOLEAN NOT NULL DEFAULT TRUE,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_mgc_name_trgm ON matching_gift_companies USING gin (name gin_trgm_ops);
CREATE INDEX idx_mgc_domain ON matching_gift_companies (domain) WHERE domain IS NOT NULL;

CREATE TRIGGER mgc_updated_at BEFORE UPDATE ON matching_gift_companies
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TABLE IF NOT EXISTS matching_gift_requests (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id       UUID NOT NULL REFERENCES organizations(id),
  donation_id           UUID NOT NULL REFERENCES donations(id),
  contact_id            UUID REFERENCES contacts(id),
  company_id            UUID NOT NULL REFERENCES matching_gift_companies(id),
  company_name          TEXT NOT NULL,
  donor_email           TEXT,
  status                TEXT NOT NULL DEFAULT 'pending'
                          CHECK (status IN ('pending','submitted','approved','received','denied','expired')),
  estimated_amount      NUMERIC(12,2),
  received_amount       NUMERIC(12,2),
  matched_donation_id   UUID REFERENCES donations(id),
  submitted_at          TIMESTAMPTZ,
  approved_at           TIMESTAMPTZ,
  received_at           TIMESTAMPTZ,
  denied_at             TIMESTAMPTZ,
  denied_reason         TEXT,
  notes                 TEXT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by            UUID,
  updated_by            UUID,
  deleted_at            TIMESTAMPTZ
);

CREATE INDEX idx_mgr_org ON matching_gift_requests (organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_mgr_donation ON matching_gift_requests (donation_id);
CREATE INDEX idx_mgr_contact ON matching_gift_requests (contact_id) WHERE contact_id IS NOT NULL;
CREATE INDEX idx_mgr_status ON matching_gift_requests (organization_id, status) WHERE deleted_at IS NULL;
CREATE INDEX idx_mgr_company ON matching_gift_requests (company_id);

CREATE TRIGGER mgr_updated_at BEFORE UPDATE ON matching_gift_requests
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Seed well-known companies
INSERT INTO matching_gift_companies (name, domain, match_ratio, max_amount, annual_max, eligibility_notes) VALUES
  ('Microsoft', 'microsoft.com', 1.00, 15000, 15000, 'Full-time and part-time employees'),
  ('Google', 'google.com', 1.00, 10000, 10000, 'Full-time employees'),
  ('Apple', 'apple.com', 1.00, 10000, 10000, 'Full-time employees'),
  ('General Electric', 'ge.com', 1.00, 5000, 5000, 'Employees and retirees'),
  ('Johnson & Johnson', 'jnj.com', 2.00, 20000, 20000, 'Employees; 2:1 match'),
  ('Boeing', 'boeing.com', 1.00, 10000, 10000, 'Active employees and retirees'),
  ('Disney', 'disney.com', 1.00, 25000, 25000, 'Full-time and part-time employees'),
  ('ExxonMobil', 'exxonmobil.com', 3.00, NULL, 22500, 'Employees and retirees; 3:1 match'),
  ('Meta', 'meta.com', 1.00, 20000, 20000, 'Full-time employees'),
  ('Amazon', 'amazon.com', 1.00, 10000, 10000, 'Full-time employees'),
  ('Salesforce', 'salesforce.com', 1.00, 5000, 5000, 'Full-time employees'),
  ('Goldman Sachs', 'goldmansachs.com', 1.00, NULL, 20000, 'Employees and retirees'),
  ('JPMorgan Chase', 'jpmorganchase.com', 1.00, NULL, 10000, 'Full-time employees'),
  ('Bank of America', 'bankofamerica.com', 1.00, 5000, 5000, 'Full-time and part-time employees'),
  ('State Farm', 'statefarm.com', 1.00, 3000, 3000, 'Employees and retirees'),
  ('IBM', 'ibm.com', 1.00, 10000, 10000, 'Active employees and retirees'),
  ('Coca-Cola', 'coca-cola.com', 1.00, 20000, 20000, 'Full-time employees'),
  ('Verizon', 'verizon.com', 1.00, 5000, 5000, 'Full-time and part-time employees'),
  ('Home Depot', 'homedepot.com', 1.00, 3000, 3000, 'Full-time employees'),
  ('BP', 'bp.com', 1.00, 5000, 5000, 'Full-time employees')
ON CONFLICT DO NOTHING;
