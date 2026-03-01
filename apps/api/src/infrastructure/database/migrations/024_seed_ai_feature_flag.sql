-- Ensure ai-assistant feature flag exists and is enabled globally
-- Idempotent: safe to re-run even if 007_feature_flags.sql already seeded it

INSERT INTO feature_flags (flag_name, description, enabled, organization_id, rollout_percentage)
SELECT 'ai-assistant', 'AI-powered assistant chat', true, NULL, 100
WHERE NOT EXISTS (
  SELECT 1 FROM feature_flags WHERE flag_name = 'ai-assistant' AND organization_id IS NULL
);

-- Always ensure it's enabled (in case it was disabled)
UPDATE feature_flags
SET enabled = true, rollout_percentage = 100, updated_at = NOW()
WHERE flag_name = 'ai-assistant' AND organization_id IS NULL;
