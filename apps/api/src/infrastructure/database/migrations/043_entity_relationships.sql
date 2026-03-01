-- Entity Relationships: semantic relationship ledger between domain entities
CREATE TABLE IF NOT EXISTS entity_relationships (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  source_type       text NOT NULL,
  source_id         text NOT NULL,
  target_type       text NOT NULL,
  target_id         text NOT NULL,
  relationship_type text NOT NULL,
  strength          numeric(4,3) NOT NULL DEFAULT 1.0,
  properties        jsonb NOT NULL DEFAULT '{}'::jsonb,
  started_at        timestamptz NOT NULL DEFAULT now(),
  ended_at          timestamptz,
  last_activity_at  timestamptz NOT NULL DEFAULT now(),
  created_at        timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT uq_entity_relationship
    UNIQUE (organization_id, source_type, source_id, target_type, target_id, relationship_type)
);

-- Lookup by source entity
CREATE INDEX idx_entity_rel_source
  ON entity_relationships (organization_id, source_type, source_id);

-- Lookup by target entity
CREATE INDEX idx_entity_rel_target
  ON entity_relationships (organization_id, target_type, target_id);

-- Filter by relationship type
CREATE INDEX idx_entity_rel_type
  ON entity_relationships (organization_id, relationship_type);

-- Active relationships only (ended_at IS NULL)
CREATE INDEX idx_entity_rel_active
  ON entity_relationships (organization_id, source_type, source_id)
  WHERE ended_at IS NULL;
