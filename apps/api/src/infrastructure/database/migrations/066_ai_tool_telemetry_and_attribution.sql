-- Tool execution telemetry: every AI tool call tracked
CREATE TABLE IF NOT EXISTS ai_tool_telemetry (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  conversation_id   uuid REFERENCES ai_conversations(id) ON DELETE SET NULL,
  message_id        uuid REFERENCES ai_messages(id) ON DELETE SET NULL,
  user_id           uuid REFERENCES users(id) ON DELETE SET NULL,
  tool_name         text NOT NULL,
  tool_input        jsonb NOT NULL DEFAULT '{}',
  tool_result_summary text,
  success           boolean NOT NULL,
  error_message     text,
  duration_ms       integer NOT NULL,
  model_tier        text,
  round             smallint,
  experiment_id     uuid REFERENCES ai_experiments(id) ON DELETE SET NULL,
  variant           text,
  created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_tool_telemetry_org ON ai_tool_telemetry(organization_id, created_at DESC);
CREATE INDEX idx_tool_telemetry_tool ON ai_tool_telemetry(tool_name, created_at DESC);
CREATE INDEX idx_tool_telemetry_user ON ai_tool_telemetry(organization_id, user_id, created_at DESC);
CREATE INDEX idx_tool_telemetry_experiment ON ai_tool_telemetry(experiment_id) WHERE experiment_id IS NOT NULL;

-- Outcome attribution: links AI recommendations to real domain outcomes
CREATE TABLE IF NOT EXISTS ai_outcome_attributions (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id     uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  conversation_id     uuid REFERENCES ai_conversations(id) ON DELETE SET NULL,
  message_id          uuid REFERENCES ai_messages(id) ON DELETE SET NULL,
  tool_telemetry_id   uuid REFERENCES ai_tool_telemetry(id) ON DELETE SET NULL,
  user_id             uuid REFERENCES users(id) ON DELETE SET NULL,
  ai_action           text NOT NULL,
  ai_action_input     jsonb DEFAULT '{}',
  outcome_event       text NOT NULL,
  outcome_entity_type text NOT NULL,
  outcome_entity_id   uuid NOT NULL,
  outcome_value       numeric(12,2),
  outcome_metadata    jsonb DEFAULT '{}',
  attribution_type    text NOT NULL CHECK (attribution_type IN ('direct','assisted','influenced')),
  attribution_window_hours integer DEFAULT 72,
  attributed_at       timestamptz NOT NULL DEFAULT now(),
  created_at          timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_attribution_org ON ai_outcome_attributions(organization_id, created_at DESC);
CREATE INDEX idx_attribution_outcome ON ai_outcome_attributions(outcome_event, created_at DESC);
CREATE INDEX idx_attribution_conversation ON ai_outcome_attributions(conversation_id);
CREATE INDEX idx_attribution_value ON ai_outcome_attributions(organization_id, outcome_value DESC NULLS LAST)
  WHERE outcome_value IS NOT NULL;
