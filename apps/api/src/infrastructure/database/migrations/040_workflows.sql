CREATE TABLE IF NOT EXISTS workflows (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  name            TEXT NOT NULL,
  description     TEXT,
  status          TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','paused','archived')),
  trigger_type    TEXT NOT NULL CHECK (trigger_type IN ('event','schedule','segment_enter','manual')),
  trigger_config  JSONB NOT NULL DEFAULT '{}',
  steps           JSONB NOT NULL DEFAULT '[]',
  template_id     TEXT,
  run_count       INTEGER DEFAULT 0,
  last_run_at     TIMESTAMPTZ,
  created_by      UUID REFERENCES users(id),
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW(),
  deleted_at      TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_workflows_active ON workflows(organization_id, status) WHERE status = 'active';

CREATE TABLE IF NOT EXISTS workflow_runs (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_id   UUID NOT NULL REFERENCES workflows(id),
  contact_id    UUID REFERENCES contacts(id),
  status        TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running','completed','failed','canceled')),
  current_step  INTEGER DEFAULT 0,
  step_results  JSONB DEFAULT '[]',
  started_at    TIMESTAMPTZ DEFAULT NOW(),
  completed_at  TIMESTAMPTZ,
  next_step_at  TIMESTAMPTZ,
  error_message TEXT
);
CREATE INDEX IF NOT EXISTS idx_runs_resume ON workflow_runs(next_step_at) WHERE status = 'running' AND next_step_at IS NOT NULL;
