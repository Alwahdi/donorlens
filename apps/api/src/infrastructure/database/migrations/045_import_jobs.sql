-- Import/Export Jobs
CREATE TABLE IF NOT EXISTS import_jobs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  entity_type     TEXT NOT NULL CHECK (entity_type IN ('contacts', 'donations', 'campaigns', 'events')),
  status          TEXT NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending','validating','ready','processing','completed','failed')),
  file_name       TEXT NOT NULL,
  total_rows      INT NOT NULL DEFAULT 0,
  valid_rows      INT NOT NULL DEFAULT 0,
  invalid_rows    INT NOT NULL DEFAULT 0,
  imported_rows   INT NOT NULL DEFAULT 0,
  skipped_rows    INT NOT NULL DEFAULT 0,
  updated_rows    INT NOT NULL DEFAULT 0,
  error_rows      INT NOT NULL DEFAULT 0,
  column_mapping  JSONB NOT NULL DEFAULT '{}',
  duplicate_strategy TEXT NOT NULL DEFAULT 'skip'
                    CHECK (duplicate_strategy IN ('skip', 'update', 'create')),
  validation_errors JSONB NOT NULL DEFAULT '[]',
  created_by      UUID REFERENCES users(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_import_jobs_org ON import_jobs(organization_id);
CREATE INDEX idx_import_jobs_status ON import_jobs(organization_id, status);
