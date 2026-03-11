-- Workflow hardening: execution limits, cancellation audit trail, org-scoped runs
-- Phase 1: Add missing columns to workflows table
ALTER TABLE workflows
  ADD COLUMN IF NOT EXISTS approval_required BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_template BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS category VARCHAR(50),
  ADD COLUMN IF NOT EXISTS success_metric VARCHAR(200),
  ADD COLUMN IF NOT EXISTS success_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS max_runs_per_day INTEGER,
  ADD COLUMN IF NOT EXISTS max_concurrent_runs INTEGER,
  ADD COLUMN IF NOT EXISTS max_steps INTEGER,
  ADD COLUMN IF NOT EXISTS step_timeout_seconds INTEGER DEFAULT 300;

-- Phase 2: Add org denorm + cancellation to workflow_runs
ALTER TABLE workflow_runs
  ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id),
  ADD COLUMN IF NOT EXISTS triggered_by UUID,
  ADD COLUMN IF NOT EXISTS contact_ids UUID[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS canceled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS canceled_by UUID,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- Phase 3: Backfill organization_id from workflows
UPDATE workflow_runs wr
SET organization_id = w.organization_id
FROM workflows w
WHERE wr.workflow_id = w.id
  AND wr.organization_id IS NULL;

-- Phase 4: Indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_workflow_runs_org_id ON workflow_runs(organization_id);
CREATE INDEX IF NOT EXISTS idx_workflow_runs_active ON workflow_runs(workflow_id, status)
  WHERE status IN ('running', 'pending_approval', 'approved');
CREATE INDEX IF NOT EXISTS idx_workflow_runs_pending_resume ON workflow_runs(next_step_at)
  WHERE status = 'running' AND next_step_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_workflow_runs_created_today ON workflow_runs(workflow_id, created_at);
