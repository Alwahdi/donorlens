-- Migration: Create event_tickets table
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS event_tickets (
  id              UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_id        UUID          NOT NULL REFERENCES events(id) ON DELETE CASCADE,

  -- Core fields
  name            VARCHAR(255)  NOT NULL,
  description     TEXT,
  price           NUMERIC(10,2) NOT NULL DEFAULT 0,
  capacity        INTEGER,
  sold_count      INTEGER       NOT NULL DEFAULT 0,
  is_active       BOOLEAN       NOT NULL DEFAULT TRUE,
  sort_order      INTEGER       NOT NULL DEFAULT 0,
  registration_date TIMESTAMPTZ DEFAULT NOW(),

  -- Audit fields
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  created_by      UUID          REFERENCES users(id),
  updated_by      UUID          REFERENCES users(id),

  CONSTRAINT event_tickets_event_name_unique UNIQUE (event_id, name),
  CONSTRAINT event_tickets_sold_count_non_negative CHECK (sold_count >= 0),
  CONSTRAINT event_tickets_price_non_negative CHECK (price >= 0)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_event_tickets_event_id  ON event_tickets(event_id);
CREATE INDEX IF NOT EXISTS idx_event_tickets_is_active ON event_tickets(event_id, is_active);

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_event_tickets_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$;

DROP TRIGGER IF EXISTS event_tickets_updated_at_trigger ON event_tickets;
CREATE TRIGGER event_tickets_updated_at_trigger
  BEFORE UPDATE ON event_tickets
  FOR EACH ROW EXECUTE FUNCTION update_event_tickets_updated_at();

-- Grants
GRANT SELECT, INSERT, UPDATE, DELETE ON event_tickets TO authenticated;
GRANT ALL ON event_tickets TO service_role;
