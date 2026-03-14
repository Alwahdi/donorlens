-- Seed runtime feature flags for safe rollout of new features
-- These flags use the v2 key-based schema from migration 081

INSERT INTO feature_flags (id, key, flag_name, name, description, enabled, enabled_globally, rollout_percentage, metadata, created_at, updated_at)
VALUES
  (gen_random_uuid(), 'ai.streaming', 'ai.streaming', 'AI Streaming', 'AI streaming responses', true, true, 100, '{}', NOW(), NOW()),
  (gen_random_uuid(), 'ai.intelligence', 'ai.intelligence', 'AI Intelligence Hub', 'AI intelligence hub features', true, true, 100, '{}', NOW(), NOW()),
  (gen_random_uuid(), 'payments.refunds', 'payments.refunds', 'Refund Processing', 'Allow refund processing', true, true, 100, '{}', NOW(), NOW()),
  (gen_random_uuid(), 'dashboard.builder', 'dashboard.builder', 'Dashboard Builder', 'Drag-and-drop dashboard builder', true, true, 100, '{}', NOW(), NOW()),
  (gen_random_uuid(), 'imports.ai_mapping', 'imports.ai_mapping', 'AI Import Mapping', 'AI-powered import field mapping', false, false, 0, '{}', NOW(), NOW()),
  (gen_random_uuid(), 'webhooks.outbound', 'webhooks.outbound', 'Outbound Webhooks', 'Outbound webhook delivery', true, true, 100, '{}', NOW(), NOW()),
  (gen_random_uuid(), 'communications.bulk', 'communications.bulk', 'Bulk Communications', 'Bulk email campaigns', false, false, 0, '{}', NOW(), NOW())
ON CONFLICT DO NOTHING;
