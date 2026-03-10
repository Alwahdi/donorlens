-- AI message feedback: thumbs up/down on assistant messages
CREATE TABLE IF NOT EXISTS ai_message_feedback (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id         uuid NOT NULL REFERENCES users(id) ON DELETE SET NULL,
  message_id      uuid NOT NULL REFERENCES ai_messages(id) ON DELETE CASCADE,
  conversation_id uuid NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
  rating          smallint NOT NULL CHECK (rating IN (-1, 1)),
  comment         text,
  tags            text[] DEFAULT '{}',
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_ai_feedback_unique ON ai_message_feedback(user_id, message_id);
CREATE INDEX idx_ai_feedback_org ON ai_message_feedback(organization_id, created_at DESC);
CREATE INDEX idx_ai_feedback_conv ON ai_message_feedback(conversation_id);
