-- Merge playbooks into workflows: add approval + template columns to workflows,
-- expand workflow_runs statuses, then drop playbook tables.

-- Add playbook-specific columns to workflows
ALTER TABLE workflows ADD COLUMN IF NOT EXISTS approval_required BOOLEAN DEFAULT false;
ALTER TABLE workflows ADD COLUMN IF NOT EXISTS is_template BOOLEAN DEFAULT false;
ALTER TABLE workflows ADD COLUMN IF NOT EXISTS category TEXT;
ALTER TABLE workflows ADD COLUMN IF NOT EXISTS success_metric TEXT;
ALTER TABLE workflows ADD COLUMN IF NOT EXISTS success_count INTEGER DEFAULT 0;

-- Expand workflow_runs: add pending_approval/rejected statuses, triggered_by, contact_ids
ALTER TABLE workflow_runs DROP CONSTRAINT IF EXISTS workflow_runs_status_check;
ALTER TABLE workflow_runs ADD CONSTRAINT workflow_runs_status_check
  CHECK (status IN ('pending_approval','approved','running','paused','completed','failed','canceled','rejected'));

ALTER TABLE workflow_runs ADD COLUMN IF NOT EXISTS triggered_by UUID REFERENCES users(id);
ALTER TABLE workflow_runs ADD COLUMN IF NOT EXISTS contact_ids UUID[] DEFAULT '{}';

-- Index for pending approval lookups
CREATE INDEX IF NOT EXISTS idx_workflow_runs_pending
  ON workflow_runs(workflow_id) WHERE status = 'pending_approval';

-- Index for template lookups
CREATE INDEX IF NOT EXISTS idx_workflows_templates
  ON workflows(is_template) WHERE is_template = true AND deleted_at IS NULL;

-- Drop playbook tables (data migrated manually if needed)
DROP TABLE IF EXISTS playbook_runs CASCADE;
DROP TABLE IF EXISTS playbooks CASCADE;
