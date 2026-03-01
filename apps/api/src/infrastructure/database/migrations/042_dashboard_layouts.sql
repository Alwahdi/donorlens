-- Dashboard layout persistence for customizable page builder
CREATE TABLE IF NOT EXISTS dashboard_layouts (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL,
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name            text NOT NULL DEFAULT 'default',
  widgets         jsonb NOT NULL DEFAULT '[]'::jsonb,
  global_filters  jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_default      boolean NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, organization_id, name)
);

CREATE INDEX idx_dashboard_layouts_user_org ON dashboard_layouts(user_id, organization_id);
