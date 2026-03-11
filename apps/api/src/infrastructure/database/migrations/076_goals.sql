CREATE TABLE IF NOT EXISTS fundraising_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  goal_type TEXT NOT NULL CHECK (goal_type IN ('annual', 'quarterly', 'campaign', 'custom')),
  metric TEXT NOT NULL CHECK (metric IN ('total_raised', 'donor_count', 'new_donors', 'recurring_donors', 'avg_gift')),
  target_value NUMERIC(12,2) NOT NULL,
  current_value NUMERIC(12,2) NOT NULL DEFAULT 0,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  campaign_id UUID REFERENCES campaigns(id) ON DELETE SET NULL,
  milestones JSONB NOT NULL DEFAULT '[]',
  status TEXT NOT NULL CHECK (status IN ('active', 'completed', 'missed', 'paused')) DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_goals_org ON fundraising_goals(organization_id);
CREATE INDEX IF NOT EXISTS idx_goals_status ON fundraising_goals(organization_id, status);

CREATE TABLE IF NOT EXISTS goal_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id UUID NOT NULL REFERENCES fundraising_goals(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL,
  current_value NUMERIC(12,2) NOT NULL,
  pace_score NUMERIC(5,4) NOT NULL DEFAULT 0,
  projected_value NUMERIC(12,2) NOT NULL DEFAULT 0,
  ai_commentary TEXT,
  snapshot_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(goal_id, snapshot_date)
);
CREATE INDEX IF NOT EXISTS idx_goal_snapshots_goal ON goal_snapshots(goal_id, snapshot_date DESC);
