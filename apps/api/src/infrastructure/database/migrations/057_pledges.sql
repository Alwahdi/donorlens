-- =============================================
-- 057: Pledge Tracking
-- =============================================

CREATE TABLE IF NOT EXISTS pledges (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id       UUID NOT NULL REFERENCES organizations(id),
  contact_id            UUID NOT NULL REFERENCES contacts(id),
  campaign_id           UUID REFERENCES campaigns(id),
  total_amount          NUMERIC(12,2) NOT NULL CHECK (total_amount > 0),
  currency              VARCHAR(3) NOT NULL DEFAULT 'USD',
  paid_amount           NUMERIC(12,2) NOT NULL DEFAULT 0,
  status                VARCHAR(20) NOT NULL DEFAULT 'active'
                          CHECK (status IN ('active','fulfilled','overdue','cancelled','written_off')),
  schedule              VARCHAR(20) NOT NULL DEFAULT 'one_time'
                          CHECK (schedule IN ('one_time','monthly','quarterly','annual')),
  start_date            DATE NOT NULL,
  end_date              DATE,
  notes                 TEXT,
  reminder_days_before  INT NOT NULL DEFAULT 7,
  created_by            UUID,
  updated_by            UUID,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at            TIMESTAMPTZ
);

CREATE INDEX idx_pledges_org ON pledges(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_pledges_contact ON pledges(contact_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_pledges_campaign ON pledges(campaign_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_pledges_status ON pledges(organization_id, status) WHERE deleted_at IS NULL;

CREATE TRIGGER pledges_updated_at BEFORE UPDATE ON pledges
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TABLE IF NOT EXISTS pledge_installments (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pledge_id         UUID NOT NULL REFERENCES pledges(id) ON DELETE CASCADE,
  organization_id   UUID NOT NULL REFERENCES organizations(id),
  amount            NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  due_date          DATE NOT NULL,
  status            VARCHAR(20) NOT NULL DEFAULT 'pending'
                      CHECK (status IN ('pending','paid','overdue','cancelled','written_off')),
  paid_amount       NUMERIC(12,2) NOT NULL DEFAULT 0,
  paid_date         DATE,
  donation_id       UUID REFERENCES donations(id),
  reminder_sent     BOOLEAN NOT NULL DEFAULT FALSE,
  reminder_sent_at  TIMESTAMPTZ,
  notes             TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_installments_pledge ON pledge_installments(pledge_id);
CREATE INDEX idx_installments_due ON pledge_installments(organization_id, due_date, status);
CREATE INDEX idx_installments_donation ON pledge_installments(donation_id) WHERE donation_id IS NOT NULL;

CREATE TRIGGER pledge_installments_updated_at BEFORE UPDATE ON pledge_installments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
