-- Platform Settings
CREATE TABLE IF NOT EXISTS platform_settings (
  key VARCHAR(100) PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}',
  description TEXT,
  updated_by UUID REFERENCES users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed default settings
INSERT INTO platform_settings (key, value, description) VALUES
  ('platform_fee_percent', '0.029', 'Platform fee percentage on donations'),
  ('maintenance_mode', 'false', 'Enable/disable maintenance mode'),
  ('maintenance_message', '"Platform is under maintenance. Please try again later."', 'Maintenance mode banner message'),
  ('signup_enabled', 'true', 'Allow new user registrations'),
  ('require_email_verification', 'true', 'Require email verification for new users'),
  ('max_orgs_per_user', '5', 'Maximum organizations a user can create'),
  ('platform_name', '"DonorLens"', 'Platform display name'),
  ('support_email', '"support@donorlens.com"', 'Platform support email')
ON CONFLICT (key) DO NOTHING;

-- Feature Flags v2 (keyed table) — only create if key column doesn't exist on feature_flags
-- The original feature_flags table (migration 007) uses id/flag_name, not key.
-- Add key column to existing table instead of recreating.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'feature_flags' AND column_name = 'key'
  ) THEN
    ALTER TABLE feature_flags ADD COLUMN key VARCHAR(100) UNIQUE;
    ALTER TABLE feature_flags ADD COLUMN name VARCHAR(255);
    ALTER TABLE feature_flags ADD COLUMN enabled_globally BOOLEAN NOT NULL DEFAULT false;
    -- Backfill key from flag_name
    UPDATE feature_flags SET key = flag_name, name = flag_name WHERE key IS NULL;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS org_feature_flags (
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  flag_key VARCHAR(100) NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT false,
  overridden_by UUID REFERENCES users(id),
  overridden_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (organization_id, flag_key)
);

-- Seed default feature flags (using key column)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'feature_flags' AND column_name = 'key'
  ) THEN
    INSERT INTO feature_flags (id, key, flag_name, name, description, enabled, enabled_globally, metadata, created_at, updated_at) VALUES
      (gen_random_uuid(), 'ai_features', 'ai_features', 'AI Features', 'Claude AI integration for insights and analytics', true, true, '{}', NOW(), NOW()),
      (gen_random_uuid(), 'webhooks', 'webhooks', 'Outbound Webhooks', 'Allow organizations to configure outbound webhooks', true, true, '{}', NOW(), NOW()),
      (gen_random_uuid(), 'forms_builder', 'forms_builder', 'Forms Builder', 'Drag-and-drop form builder', true, true, '{}', NOW(), NOW()),
      (gen_random_uuid(), 'matching_gifts', 'matching_gifts', 'Matching Gifts', 'Corporate matching gift tracking', true, true, '{}', NOW(), NOW()),
      (gen_random_uuid(), 'recurring_donations', 'recurring_donations', 'Recurring Donations', 'Support for recurring donation schedules', true, true, '{}', NOW(), NOW()),
      (gen_random_uuid(), 'custom_branding', 'custom_branding', 'Custom Branding', 'Allow organizations to customize branding', false, false, '{}', NOW(), NOW()),
      (gen_random_uuid(), 'api_access', 'api_access', 'API Access', 'Allow organizations to generate API keys', false, false, '{}', NOW(), NOW()),
      (gen_random_uuid(), 'advanced_reports', 'advanced_reports', 'Advanced Reports', 'Advanced reporting and analytics features', false, false, '{}', NOW(), NOW())
    ON CONFLICT DO NOTHING;
  END IF;
END $$;
