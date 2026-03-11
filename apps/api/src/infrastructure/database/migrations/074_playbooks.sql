CREATE TABLE IF NOT EXISTS playbooks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL CHECK (category IN ('retention', 'acquisition', 'engagement', 'campaign', 'event')),
  trigger_conditions JSONB NOT NULL DEFAULT '{}',
  steps JSONB NOT NULL DEFAULT '[]',
  is_template BOOLEAN NOT NULL DEFAULT false,
  approval_required BOOLEAN NOT NULL DEFAULT true,
  success_metric TEXT,
  run_count INT NOT NULL DEFAULT 0,
  success_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_playbooks_org ON playbooks(organization_id);
CREATE INDEX IF NOT EXISTS idx_playbooks_category ON playbooks(category);
CREATE INDEX IF NOT EXISTS idx_playbooks_template ON playbooks(is_template) WHERE is_template = true;
CREATE UNIQUE INDEX IF NOT EXISTS idx_playbooks_template_name ON playbooks(name) WHERE is_template = true;

CREATE TABLE IF NOT EXISTS playbook_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  playbook_id UUID NOT NULL REFERENCES playbooks(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('pending_approval', 'approved', 'running', 'paused', 'completed', 'failed', 'rejected')) DEFAULT 'pending_approval',
  triggered_by UUID,
  contact_ids UUID[] NOT NULL DEFAULT '{}',
  current_step INT NOT NULL DEFAULT 0,
  step_results JSONB NOT NULL DEFAULT '[]',
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_playbook_runs_org ON playbook_runs(organization_id);
CREATE INDEX IF NOT EXISTS idx_playbook_runs_status ON playbook_runs(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_playbook_runs_playbook ON playbook_runs(playbook_id);
