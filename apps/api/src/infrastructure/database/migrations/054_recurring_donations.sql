-- =============================================
-- 054: Recurring Donation Lifecycle
-- =============================================

CREATE TABLE IF NOT EXISTS recurring_donation_subscriptions (
  id                          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id             UUID         NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  contact_id                  UUID         REFERENCES contacts(id) ON DELETE SET NULL,
  campaign_id                 UUID         REFERENCES campaigns(id) ON DELETE SET NULL,
  stripe_subscription_id      VARCHAR(255) NOT NULL,
  stripe_customer_id          VARCHAR(255) NOT NULL,
  stripe_account_id           VARCHAR(255) NOT NULL,
  stripe_price_id             VARCHAR(255),
  amount_cents                INTEGER      NOT NULL,
  currency                    VARCHAR(3)   NOT NULL DEFAULT 'usd',
  frequency                   VARCHAR(20)  NOT NULL CHECK (frequency IN ('monthly','quarterly','annually')),
  status                      VARCHAR(30)  NOT NULL DEFAULT 'active'
    CHECK (status IN ('active','past_due','paused','canceled','incomplete','unpaid')),
  current_period_start        TIMESTAMPTZ,
  current_period_end          TIMESTAMPTZ,
  next_billing_date           TIMESTAMPTZ,
  retry_count                 INTEGER      NOT NULL DEFAULT 0,
  last_failure_at             TIMESTAMPTZ,
  last_failure_code           VARCHAR(100),
  last_failure_message        TEXT,
  dunning_stage               VARCHAR(30)  DEFAULT NULL
    CHECK (dunning_stage IN ('gentle_reminder','urgent','final_notice','canceled')),
  dunning_started_at          TIMESTAMPTZ,
  paused_at                   TIMESTAMPTZ,
  resume_at                   TIMESTAMPTZ,
  cancel_at_period_end        BOOLEAN      NOT NULL DEFAULT FALSE,
  canceled_at                 TIMESTAMPTZ,
  cancellation_reason         TEXT,
  donor_email                 VARCHAR(255),
  donor_name                  VARCHAR(255),
  portal_token_hash           VARCHAR(128) UNIQUE,
  portal_token_expires_at     TIMESTAMPTZ,
  total_collected_cents       BIGINT       NOT NULL DEFAULT 0,
  total_payments              INTEGER      NOT NULL DEFAULT 0,
  created_at                  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at                  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_rds_org ON recurring_donation_subscriptions(organization_id);
CREATE INDEX idx_rds_contact ON recurring_donation_subscriptions(contact_id);
CREATE INDEX idx_rds_stripe_sub ON recurring_donation_subscriptions(stripe_subscription_id);
CREATE INDEX idx_rds_status ON recurring_donation_subscriptions(organization_id, status);
CREATE INDEX idx_rds_next_billing ON recurring_donation_subscriptions(next_billing_date) WHERE status = 'active';
CREATE INDEX idx_rds_dunning ON recurring_donation_subscriptions(dunning_stage) WHERE dunning_stage IS NOT NULL;

CREATE TRIGGER rds_updated_at BEFORE UPDATE ON recurring_donation_subscriptions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TABLE IF NOT EXISTS dunning_events (
  id                          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  recurring_subscription_id   UUID         NOT NULL REFERENCES recurring_donation_subscriptions(id) ON DELETE CASCADE,
  organization_id             UUID         NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  event_type                  VARCHAR(50)  NOT NULL
    CHECK (event_type IN ('payment_failed','gentle_reminder_sent','urgent_notice_sent','final_notice_sent','subscription_canceled','payment_recovered','manual_retry')),
  metadata                    JSONB        NOT NULL DEFAULT '{}',
  created_at                  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_dunning_events_sub ON dunning_events(recurring_subscription_id);
CREATE INDEX idx_dunning_events_org ON dunning_events(organization_id);
