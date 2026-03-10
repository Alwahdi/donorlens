-- A/B experiment definitions for AI features
CREATE TABLE IF NOT EXISTS ai_experiments (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   uuid REFERENCES organizations(id) ON DELETE CASCADE,
  name              text NOT NULL,
  description       text,
  status            text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','running','paused','completed')),
  experiment_type   text NOT NULL CHECK (experiment_type IN ('prompt','model','tool_order','temperature','system_prompt')),
  target_flag       text,
  variants          jsonb NOT NULL,
  min_sample_size   integer DEFAULT 100,
  confidence_level  numeric(3,2) DEFAULT 0.95,
  winner_variant    text,
  results           jsonb DEFAULT '{}',
  started_at        timestamptz,
  ended_at          timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_experiments_status ON ai_experiments(status) WHERE status = 'running';
CREATE INDEX idx_experiments_org ON ai_experiments(organization_id);

-- Per-user experiment variant assignment (sticky for consistency)
CREATE TABLE IF NOT EXISTS ai_experiment_assignments (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  experiment_id   uuid NOT NULL REFERENCES ai_experiments(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  variant_id      text NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_experiment_assignment_unique ON ai_experiment_assignments(experiment_id, user_id);
CREATE INDEX idx_experiment_assignment_exp ON ai_experiment_assignments(experiment_id);
