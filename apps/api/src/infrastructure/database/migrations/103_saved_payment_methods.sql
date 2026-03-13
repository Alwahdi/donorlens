-- Migration: Saved payment methods (Stripe) per contact per org
CREATE TABLE IF NOT EXISTS saved_payment_methods (
  id              UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID          NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  contact_id      UUID          NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  stripe_customer_id   VARCHAR(255) NOT NULL,
  stripe_payment_method_id VARCHAR(255) NOT NULL UNIQUE,
  stripe_account_id    VARCHAR(255) NOT NULL,
  type            VARCHAR(20)   NOT NULL DEFAULT 'card',
  brand           VARCHAR(30),
  last4           VARCHAR(4),
  exp_month       INTEGER,
  exp_year        INTEGER,
  is_default      BOOLEAN       NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_saved_pm_org_contact ON saved_payment_methods(organization_id, contact_id) WHERE TRUE;
CREATE INDEX idx_saved_pm_stripe_customer ON saved_payment_methods(stripe_customer_id);

CREATE TRIGGER saved_payment_methods_updated_at_trigger
  BEFORE UPDATE ON saved_payment_methods
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
