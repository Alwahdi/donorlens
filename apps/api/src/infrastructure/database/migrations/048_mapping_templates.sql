-- Saved column mapping templates per organization
CREATE TABLE IF NOT EXISTS import_mapping_templates (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  entity_type     TEXT NOT NULL CHECK (entity_type IN ('contacts', 'donations', 'campaigns', 'events')),
  column_mapping  JSONB NOT NULL DEFAULT '{}',
  source_platform TEXT,
  is_default      BOOLEAN NOT NULL DEFAULT false,
  created_by      UUID REFERENCES users(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mapping_templates_org ON import_mapping_templates(organization_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_mapping_templates_org_name ON import_mapping_templates(organization_id, name);

-- Add progress tracking column to import_jobs
ALTER TABLE import_jobs
  ADD COLUMN IF NOT EXISTS progress INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS processed_rows INT NOT NULL DEFAULT 0;
