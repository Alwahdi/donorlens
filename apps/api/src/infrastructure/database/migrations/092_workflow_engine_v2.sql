-- 092_workflow_engine_v2.sql
-- Durable execution, retries, heartbeats, batches, parallel state, error recovery

-- ── workflows additions ──────────────────────────────────────────────
ALTER TABLE workflows
  ADD COLUMN IF NOT EXISTS retry_policy JSONB DEFAULT '{"maxAttempts":3,"backoff":"exponential","initialDelayMs":1000}',
  ADD COLUMN IF NOT EXISTS on_failure_steps JSONB;

-- ── workflow_runs additions ──────────────────────────────────────────
ALTER TABLE workflow_runs
  ADD COLUMN IF NOT EXISTS snapshot_steps JSONB,
  ADD COLUMN IF NOT EXISTS snapshot_config JSONB,
  ADD COLUMN IF NOT EXISTS retry_count INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_heartbeat_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS batch_id UUID,
  ADD COLUMN IF NOT EXISTS parallel_state JSONB,
  ADD COLUMN IF NOT EXISTS error_history JSONB DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS parent_run_id UUID REFERENCES workflow_runs(id);

-- ── Indexes ──────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_workflow_runs_batch
  ON workflow_runs (batch_id) WHERE batch_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_workflow_runs_heartbeat
  ON workflow_runs (last_heartbeat_at) WHERE status = 'running';

CREATE INDEX IF NOT EXISTS idx_workflow_runs_parent
  ON workflow_runs (parent_run_id) WHERE parent_run_id IS NOT NULL;
