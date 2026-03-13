-- Make slug unique constraints soft-delete safe across all entity tables.
-- This allows reuse of slugs from soft-deleted records.

-- Events: drop deferrable constraint, replace with partial unique index
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'events_org_slug_unique' AND table_name = 'events'
  ) THEN
    ALTER TABLE events DROP CONSTRAINT events_org_slug_unique;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS events_org_slug_unique
  ON events (organization_id, slug)
  WHERE deleted_at IS NULL;

-- Organizations: replace global slug unique with partial index
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'organizations_slug_key' AND table_name = 'organizations'
  ) THEN
    ALTER TABLE organizations DROP CONSTRAINT organizations_slug_key;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS organizations_slug_unique
  ON organizations (slug)
  WHERE deleted_at IS NULL;

-- Forms: replace constraint with partial index
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'forms_org_slug_unique' AND table_name = 'forms'
  ) THEN
    ALTER TABLE forms DROP CONSTRAINT forms_org_slug_unique;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS forms_org_slug_unique
  ON forms (organization_id, slug)
  WHERE deleted_at IS NULL;

-- Event tickets: make name unique per event only for non-deleted
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'event_tickets_event_id_name_key' AND table_name = 'event_tickets'
  ) THEN
    ALTER TABLE event_tickets DROP CONSTRAINT event_tickets_event_id_name_key;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS event_tickets_event_name_unique
  ON event_tickets (event_id, name)
  WHERE deleted_at IS NULL;

-- Event attendees: allow re-registration after cancellation
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'event_attendees_event_id_email_key' AND table_name = 'event_attendees'
  ) THEN
    ALTER TABLE event_attendees DROP CONSTRAINT event_attendees_event_id_email_key;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS event_attendees_event_email_active
  ON event_attendees (event_id, email)
  WHERE status != 'cancelled';
