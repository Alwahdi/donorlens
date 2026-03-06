-- Organization Payment Methods — per-org config for which methods are enabled
CREATE TABLE IF NOT EXISTS organization_payment_methods (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  method        TEXT NOT NULL CHECK (method IN (
    'stripe_card', 'stripe_ach', 'zelle', 'venmo', 'paypal', 'cash', 'check'
  )),
  enabled       BOOLEAN NOT NULL DEFAULT true,
  display_name  TEXT,
  instructions  TEXT,
  account_identifier TEXT,
  check_payable_to   TEXT,
  check_mail_address TEXT,
  sort_order    INT NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(organization_id, method)
);

CREATE INDEX idx_org_payment_methods_org ON organization_payment_methods(organization_id);

-- Offline Payment Reports — donor self-reported payments awaiting review
CREATE TABLE IF NOT EXISTS offline_payment_reports (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  campaign_id     UUID REFERENCES campaigns(id) ON DELETE SET NULL,
  donor_name      TEXT NOT NULL,
  donor_email     TEXT,
  donor_phone     TEXT,
  payment_method  TEXT NOT NULL CHECK (payment_method IN (
    'zelle', 'venmo', 'paypal', 'cash', 'check'
  )),
  amount_cents    INT NOT NULL CHECK (amount_cents > 0),
  transaction_ref TEXT,
  paid_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  notes           TEXT,
  review_status   TEXT NOT NULL DEFAULT 'pending' CHECK (review_status IN (
    'pending', 'confirmed', 'rejected'
  )),
  reviewed_by     UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at     TIMESTAMPTZ,
  review_notes    TEXT,
  donation_id     UUID REFERENCES donations(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_offline_reports_org ON offline_payment_reports(organization_id);
CREATE INDEX idx_offline_reports_status ON offline_payment_reports(organization_id, review_status);

-- Extend payment_records with payment_method_type and offline_report_id
ALTER TABLE payment_records
  ADD COLUMN IF NOT EXISTS payment_method_type TEXT NOT NULL DEFAULT 'stripe_card',
  ADD COLUMN IF NOT EXISTS offline_report_id UUID REFERENCES offline_payment_reports(id) ON DELETE SET NULL;
