CREATE TABLE IF NOT EXISTS saved_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  module varchar(50) NOT NULL,
  name varchar(100) NOT NULL,
  description varchar(500),
  state jsonb NOT NULL DEFAULT '{}',
  is_default boolean NOT NULL DEFAULT false,
  is_shared boolean NOT NULL DEFAULT false,
  icon varchar(50),
  color varchar(50),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, organization_id, module, name)
);

CREATE INDEX idx_saved_views_user_org_module ON saved_views(user_id, organization_id, module);
CREATE INDEX idx_saved_views_shared ON saved_views(organization_id, module) WHERE is_shared = true;
