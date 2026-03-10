-- Domain Events Outbox
-- Ensures financial events survive process restarts by writing to DB
-- within the same transaction as the domain change, then polling to Bull queue.

CREATE TABLE IF NOT EXISTS domain_events_outbox (
  id            BIGSERIAL PRIMARY KEY,
  event_name    TEXT NOT NULL,
  payload       JSONB NOT NULL DEFAULT '{}',
  organization_id UUID,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at  TIMESTAMPTZ,
  error         TEXT
);

CREATE INDEX idx_outbox_unprocessed ON domain_events_outbox (created_at)
  WHERE processed_at IS NULL;

CREATE INDEX idx_outbox_org ON domain_events_outbox (organization_id, created_at);
