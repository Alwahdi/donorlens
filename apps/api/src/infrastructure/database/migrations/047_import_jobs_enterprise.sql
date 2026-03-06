-- Enterprise hardening for import jobs
-- 1. Track imported record IDs for undo/rollback
-- 2. Support concurrent import lock per org

ALTER TABLE import_jobs
  ADD COLUMN IF NOT EXISTS imported_record_ids JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;

-- Partial index: only one processing import per org at a time
CREATE UNIQUE INDEX IF NOT EXISTS idx_import_jobs_org_processing
  ON import_jobs(organization_id)
  WHERE status = 'processing';
