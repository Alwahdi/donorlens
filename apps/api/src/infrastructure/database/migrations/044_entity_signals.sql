-- Entity Signals: computed intelligence scores per entity
CREATE TABLE IF NOT EXISTS entity_signals (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  entity_type       text NOT NULL,
  entity_id         text NOT NULL,
  signal_name       text NOT NULL,
  signal_value      numeric(10,4) NOT NULL,
  signal_metadata   jsonb NOT NULL DEFAULT '{}'::jsonb,
  computed_at       timestamptz NOT NULL DEFAULT now(),
  expires_at        timestamptz,

  CONSTRAINT uq_entity_signal
    UNIQUE (organization_id, entity_type, entity_id, signal_name)
);

-- Lookup signals for a specific entity
CREATE INDEX idx_entity_signal_entity
  ON entity_signals (organization_id, entity_type, entity_id);

-- Lookup by signal name (leaderboard queries)
CREATE INDEX idx_entity_signal_name
  ON entity_signals (organization_id, signal_name, signal_value DESC);

-- Cleanup expired signals
CREATE INDEX idx_entity_signal_expiry
  ON entity_signals (expires_at)
  WHERE expires_at IS NOT NULL;
