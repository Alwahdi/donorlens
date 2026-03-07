-- =============================================
-- 056: Tax Receipt Generation
-- =============================================

CREATE TABLE IF NOT EXISTS receipt_settings (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  header_text       TEXT,
  footer_text       TEXT,
  legal_text        TEXT,
  signature_name    VARCHAR(255),
  signature_title   VARCHAR(255),
  logo_url          VARCHAR(1024),
  receipt_prefix    VARCHAR(20) DEFAULT 'RCP',
  next_sequence     INTEGER DEFAULT 1,
  include_ein       BOOLEAN DEFAULT TRUE,
  include_address   BOOLEAN DEFAULT TRUE,
  include_logo      BOOLEAN DEFAULT TRUE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id)
);

CREATE TRIGGER update_receipt_settings_updated_at
  BEFORE UPDATE ON receipt_settings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TABLE IF NOT EXISTS tax_receipt_log (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  contact_id        UUID REFERENCES contacts(id) ON DELETE SET NULL,
  receipt_type      VARCHAR(20) NOT NULL CHECK (receipt_type IN ('individual', 'year_end')),
  donation_id       UUID REFERENCES donations(id) ON DELETE SET NULL,
  fiscal_year       INTEGER,
  receipt_number    VARCHAR(100) NOT NULL,
  total_amount      NUMERIC(14,2) NOT NULL,
  donation_count    INTEGER NOT NULL DEFAULT 1,
  status            VARCHAR(20) NOT NULL DEFAULT 'generated'
                      CHECK (status IN ('generated', 'sent', 'failed', 'downloaded')),
  sent_to_email     VARCHAR(255),
  sent_at           TIMESTAMPTZ,
  downloaded_at     TIMESTAMPTZ,
  error_message     TEXT,
  batch_id          UUID,
  generated_by      UUID REFERENCES users(id),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_tax_receipt_log_org ON tax_receipt_log(organization_id);
CREATE INDEX idx_tax_receipt_log_contact ON tax_receipt_log(contact_id) WHERE contact_id IS NOT NULL;
CREATE INDEX idx_tax_receipt_log_batch ON tax_receipt_log(batch_id) WHERE batch_id IS NOT NULL;
CREATE INDEX idx_tax_receipt_log_year ON tax_receipt_log(organization_id, fiscal_year) WHERE fiscal_year IS NOT NULL;

CREATE TRIGGER update_tax_receipt_log_updated_at
  BEFORE UPDATE ON tax_receipt_log
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Bootstrap: create default receipt_settings for existing orgs
INSERT INTO receipt_settings (organization_id)
SELECT id FROM organizations WHERE deleted_at IS NULL
ON CONFLICT (organization_id) DO NOTHING;
