-- Migration: Payment Records + Webhook Events + Subscriptions

-- ─── payment_records ────────────────────────────────────────────────────────
-- Canonical ledger for every Stripe PaymentIntent we create.
-- One row per charge attempt; links back to the domain entity (donation / ticket).

CREATE TABLE IF NOT EXISTS payment_records (
  id                        UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id           UUID         NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  reference_type            VARCHAR(50)  NOT NULL,   -- 'donation' | 'ticket' | 'subscription'
  reference_id              UUID,                     -- donations.id / event_attendees.id
  stripe_payment_intent_id  VARCHAR(255) UNIQUE,
  stripe_charge_id          VARCHAR(255),
  stripe_customer_id        VARCHAR(255),
  stripe_account_id         VARCHAR(255),             -- Connected account (acct_xxx)
  amount_cents              INTEGER      NOT NULL,
  currency                  VARCHAR(3)   NOT NULL DEFAULT 'usd',
  platform_fee_cents        INTEGER,
  status                    VARCHAR(50)  NOT NULL DEFAULT 'pending',
  -- pending → processing → succeeded | failed | refunded | partially_refunded
  failure_code              VARCHAR(100),
  failure_message           TEXT,
  refunded_at               TIMESTAMPTZ,
  refund_amount_cents       INTEGER,
  stripe_refund_id          VARCHAR(255),
  metadata                  JSONB        NOT NULL DEFAULT '{}',
  created_at                TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at                TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_records_org       ON payment_records(organization_id);
CREATE INDEX IF NOT EXISTS idx_payment_records_ref       ON payment_records(reference_type, reference_id);
CREATE INDEX IF NOT EXISTS idx_payment_records_intent    ON payment_records(stripe_payment_intent_id);
CREATE INDEX IF NOT EXISTS idx_payment_records_status    ON payment_records(status);
CREATE INDEX IF NOT EXISTS idx_payment_records_created   ON payment_records(created_at DESC);

CREATE OR REPLACE FUNCTION update_payment_records_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$;
DROP TRIGGER IF EXISTS payment_records_updated_at ON payment_records;
CREATE TRIGGER payment_records_updated_at
  BEFORE UPDATE ON payment_records
  FOR EACH ROW EXECUTE FUNCTION update_payment_records_updated_at();

-- ─── stripe_webhook_events ───────────────────────────────────────────────────
-- Idempotency log: we record every Stripe webhook event ID so we never
-- double-process a delivery (Stripe retries on non-2xx responses).

CREATE TABLE IF NOT EXISTS stripe_webhook_events (
  id               UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
  stripe_event_id  VARCHAR(255) NOT NULL UNIQUE,  -- evt_xxx
  event_type       VARCHAR(100) NOT NULL,
  livemode         BOOLEAN      NOT NULL DEFAULT FALSE,
  processed_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  payload          JSONB        NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_webhook_events_type ON stripe_webhook_events(event_type);

-- ─── subscriptions ───────────────────────────────────────────────────────────
-- Org SaaS subscriptions to DonorLens platform plans.

CREATE TABLE IF NOT EXISTS subscriptions (
  id                      UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id         UUID         NOT NULL UNIQUE REFERENCES organizations(id) ON DELETE CASCADE,
  stripe_subscription_id  VARCHAR(255) UNIQUE,
  stripe_customer_id      VARCHAR(255) NOT NULL,
  plan                    VARCHAR(50)  NOT NULL DEFAULT 'free',
  -- free | starter | growth | enterprise
  status                  VARCHAR(50)  NOT NULL DEFAULT 'active',
  -- active | past_due | canceled | trialing | unpaid
  current_period_start    TIMESTAMPTZ,
  current_period_end      TIMESTAMPTZ,
  trial_ends_at           TIMESTAMPTZ,
  cancel_at_period_end    BOOLEAN      NOT NULL DEFAULT FALSE,
  canceled_at             TIMESTAMPTZ,
  created_at              TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_org    ON subscriptions(organization_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);

CREATE OR REPLACE FUNCTION update_subscriptions_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$;
DROP TRIGGER IF EXISTS subscriptions_updated_at ON subscriptions;
CREATE TRIGGER subscriptions_updated_at
  BEFORE UPDATE ON subscriptions
  FOR EACH ROW EXECUTE FUNCTION update_subscriptions_updated_at();

GRANT SELECT, INSERT, UPDATE ON payment_records TO authenticated;
GRANT ALL ON payment_records TO service_role;
GRANT SELECT, INSERT ON stripe_webhook_events TO service_role;
GRANT SELECT, INSERT, UPDATE ON subscriptions TO authenticated;
GRANT ALL ON subscriptions TO service_role;
