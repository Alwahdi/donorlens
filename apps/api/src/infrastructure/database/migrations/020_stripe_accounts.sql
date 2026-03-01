-- Migration: Stripe Connected Accounts
-- Maps each verified org to their Stripe Express account for fund collection

CREATE TABLE IF NOT EXISTS stripe_accounts (
  id                  UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id     UUID        NOT NULL UNIQUE REFERENCES organizations(id) ON DELETE CASCADE,
  stripe_account_id   VARCHAR(255) NOT NULL,          -- acct_xxx
  access_mode         VARCHAR(20)  NOT NULL DEFAULT 'express',
  charges_enabled     BOOLEAN      NOT NULL DEFAULT FALSE,
  payouts_enabled     BOOLEAN      NOT NULL DEFAULT FALSE,
  onboarding_complete BOOLEAN      NOT NULL DEFAULT FALSE,
  details_submitted   BOOLEAN      NOT NULL DEFAULT FALSE,
  metadata            JSONB        NOT NULL DEFAULT '{}',
  created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_stripe_accounts_org ON stripe_accounts(organization_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_stripe_accounts_stripe_id ON stripe_accounts(stripe_account_id);

CREATE OR REPLACE FUNCTION update_stripe_accounts_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$;
DROP TRIGGER IF EXISTS stripe_accounts_updated_at ON stripe_accounts;
CREATE TRIGGER stripe_accounts_updated_at
  BEFORE UPDATE ON stripe_accounts
  FOR EACH ROW EXECUTE FUNCTION update_stripe_accounts_updated_at();

GRANT SELECT, INSERT, UPDATE ON stripe_accounts TO authenticated;
GRANT ALL ON stripe_accounts TO service_role;
