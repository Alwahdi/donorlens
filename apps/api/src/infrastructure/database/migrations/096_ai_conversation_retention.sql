-- Conversation retention & cleanup policy
-- Adds soft-delete and archival support to ai_conversations

ALTER TABLE ai_conversations ADD COLUMN IF NOT EXISTS is_archived BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE ai_conversations ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;
ALTER TABLE ai_conversations ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE ai_conversations ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
ALTER TABLE ai_conversations ADD COLUMN IF NOT EXISTS message_count INTEGER NOT NULL DEFAULT 0;

-- Index for active conversation listing (most common query)
CREATE INDEX IF NOT EXISTS idx_ai_conv_active
  ON ai_conversations(organization_id, user_id, updated_at DESC)
  WHERE is_deleted = FALSE;

-- Index for cleanup jobs
CREATE INDEX IF NOT EXISTS idx_ai_conv_archived
  ON ai_conversations(is_archived, updated_at)
  WHERE is_deleted = FALSE;

-- Backfill message_count for existing conversations
UPDATE ai_conversations c
SET message_count = (
  SELECT COUNT(*) FROM ai_messages m WHERE m.conversation_id = c.id
)
WHERE c.message_count = 0;
