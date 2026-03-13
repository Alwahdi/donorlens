-- Support Role Separation: agent, manager, admin
-- Agents can view/reply tickets and chat
-- Managers can also assign, escalate, manage SLA/canned responses, view analytics
-- Platform admins retain full access

CREATE TABLE IF NOT EXISTS support_agents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role VARCHAR(20) NOT NULL DEFAULT 'agent' CHECK (role IN ('agent', 'manager')),
  is_available BOOLEAN NOT NULL DEFAULT true,
  max_concurrent_chats INT NOT NULL DEFAULT 5,
  specialties TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id)
);

CREATE INDEX idx_support_agents_user ON support_agents(user_id);
CREATE INDEX idx_support_agents_available ON support_agents(is_available) WHERE is_available = true;
