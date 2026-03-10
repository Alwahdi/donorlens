-- Agent Runs: Multi-step agentic execution tracking
-- Phase 1 of Agentic CRM

CREATE TYPE agent_run_status AS ENUM ('planning', 'executing', 'paused', 'completed', 'failed', 'cancelled');
CREATE TYPE agent_step_status AS ENUM ('pending', 'running', 'completed', 'failed', 'skipped');

CREATE TABLE agent_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  conversation_id UUID REFERENCES ai_conversations(id) ON DELETE SET NULL,
  status agent_run_status NOT NULL DEFAULT 'planning',
  goal TEXT NOT NULL,
  plan JSONB DEFAULT '[]',
  current_step INT NOT NULL DEFAULT 0,
  total_steps INT NOT NULL DEFAULT 0,
  max_steps INT NOT NULL DEFAULT 20,
  result_summary TEXT,
  error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);

CREATE TABLE agent_run_steps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID NOT NULL REFERENCES agent_runs(id) ON DELETE CASCADE,
  step_index INT NOT NULL,
  tool_name TEXT NOT NULL,
  tool_input JSONB NOT NULL DEFAULT '{}',
  tool_result JSONB,
  status agent_step_status NOT NULL DEFAULT 'pending',
  reasoning TEXT,
  duration_ms INT,
  error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_agent_runs_org ON agent_runs(organization_id);
CREATE INDEX idx_agent_runs_user ON agent_runs(user_id, organization_id);
CREATE INDEX idx_agent_runs_conversation ON agent_runs(conversation_id);
CREATE INDEX idx_agent_runs_status ON agent_runs(status) WHERE status IN ('planning', 'executing', 'paused');
CREATE INDEX idx_agent_run_steps_run ON agent_run_steps(run_id, step_index);
