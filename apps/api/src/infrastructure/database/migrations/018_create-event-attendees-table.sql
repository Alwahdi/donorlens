-- Migration: Create event_attendees table
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS event_attendees (
  id              UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_id        UUID          NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  contact_id      UUID          REFERENCES contacts(id) ON DELETE SET NULL,
  ticket_id       UUID          REFERENCES event_tickets(id) ON DELETE SET NULL,

  -- Identity
  first_name      VARCHAR(100)  NOT NULL,
  last_name       VARCHAR(100)  NOT NULL,
  email           VARCHAR(255)  NOT NULL,
  phone           VARCHAR(50),

  -- Status
  status          VARCHAR(20)   NOT NULL DEFAULT 'registered'
                    CHECK (status IN ('registered','checked_in','cancelled','no_show')),
  registration_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  check_in_date   TIMESTAMPTZ,
  notes           TEXT,

  -- Audit fields
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  created_by      UUID          REFERENCES users(id),
  updated_by      UUID          REFERENCES users(id),

  CONSTRAINT event_attendees_event_email_unique UNIQUE (event_id, email)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_event_attendees_event_id   ON event_attendees(event_id);
CREATE INDEX IF NOT EXISTS idx_event_attendees_contact_id ON event_attendees(contact_id) WHERE contact_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_event_attendees_status     ON event_attendees(event_id, status);
CREATE INDEX IF NOT EXISTS idx_event_attendees_email      ON event_attendees(event_id, email);

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_event_attendees_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$;

DROP TRIGGER IF EXISTS event_attendees_updated_at_trigger ON event_attendees;
CREATE TRIGGER event_attendees_updated_at_trigger
  BEFORE UPDATE ON event_attendees
  FOR EACH ROW EXECUTE FUNCTION update_event_attendees_updated_at();

-- Grants
GRANT SELECT, INSERT, UPDATE, DELETE ON event_attendees TO authenticated;
GRANT ALL ON event_attendees TO service_role;
