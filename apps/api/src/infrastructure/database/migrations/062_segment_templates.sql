-- Segment Templates
-- Pre-built and user-created segment rule templates for one-click segment creation.

CREATE TABLE IF NOT EXISTS segment_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  category VARCHAR(50) NOT NULL DEFAULT 'custom',
  icon VARCHAR(50),
  rules JSONB NOT NULL DEFAULT '{"combinator":"and","rules":[]}',
  is_global BOOLEAN NOT NULL DEFAULT FALSE,
  usage_count INTEGER NOT NULL DEFAULT 0,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_segment_templates_org
  ON segment_templates(organization_id) WHERE organization_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_segment_templates_global
  ON segment_templates(is_global) WHERE is_global = TRUE;

CREATE INDEX IF NOT EXISTS idx_segment_templates_category
  ON segment_templates(category);

-- Seed global starter templates
INSERT INTO segment_templates (name, description, category, icon, rules, is_global) VALUES
  ('High-Value Donors', 'Donors who have given more than $1,000 total', 'engagement', 'trophy', '{"combinator":"and","rules":[{"field":"totalGiven","operator":">","value":1000}]}', TRUE),
  ('Lapsed Donors', 'Donors with no gift in the last 12 months', 'retention', 'clock', '{"combinator":"and","rules":[{"field":"donorStatus","operator":"=","value":"lapsed"}]}', TRUE),
  ('Recent First-Time Donors', 'First-time donors from the last 30 days', 'acquisition', 'sparkles', '{"combinator":"and","rules":[{"field":"totalGifts","operator":"=","value":1}]}', TRUE),
  ('Major Gift Prospects', 'Active donors with $500+ in total giving', 'engagement', 'target', '{"combinator":"and","rules":[{"field":"totalGiven","operator":">","value":500},{"field":"donorStatus","operator":"=","value":"active"}]}', TRUE),
  ('Inactive Contacts', 'Contacts marked as inactive', 'retention', 'user-x', '{"combinator":"and","rules":[{"field":"donorStatus","operator":"=","value":"inactive"}]}', TRUE),
  ('Mid-Level Donors', 'Donors who have given between $100 and $999', 'engagement', 'trending-up', '{"combinator":"and","rules":[{"field":"totalGiven","operator":">=","value":100},{"field":"totalGiven","operator":"<","value":1000}]}', TRUE),
  ('Repeat Donors', 'Donors with 3 or more gifts', 'loyalty', 'repeat', '{"combinator":"and","rules":[{"field":"totalGifts","operator":">=","value":3}]}', TRUE),
  ('New Prospects', 'Contacts added recently with no donations yet', 'acquisition', 'user-plus', '{"combinator":"and","rules":[{"field":"totalGifts","operator":"=","value":0},{"field":"donorStatus","operator":"=","value":"prospect"}]}', TRUE);
